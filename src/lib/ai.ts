import "server-only";
import OpenAI from "openai";
import { CATEGORIES, FOCUS, describeTarget, getStep, type Target } from "./spec";

// Created on first use (not at build time), reading OPENAI_API_KEY from the environment.
let client: OpenAI | null = null;
const openai = () => (client ??= new OpenAI());
const MODEL = process.env.OPENAI_MODEL || "gpt-5.5";

export type Flag = {
  zone: string;
  issue: "dark_spot" | "line_in_fade" | "long_hair" | "uneven_height" | "neckline" | "lineup" | "scissor_work" | "asymmetry" | "other";
  severity: "low" | "medium" | "high";
  where: string; // plain-language location, e.g. "back left, just above the occipital bone"
  fix: string;
  label?: string; // 2-4 word tag drawn on the photo, e.g. "Dark spot — blend up"
  frame?: number; // which photo shows it best
  box?: [number, number, number, number]; // x, y, width, height as fractions (0-1) of that photo
};

export type CategoryScore = { key: string; name: string; score: number; notes: string }; // score 0-10

export type CheckReport = {
  answer?: { pass: boolean; headline: string }; // custom / in-progress checks: a straight yes-or-no answer
  frame_paths?: string[]; // storage paths of the photos the AI saw, in Frame order (added by the server)
  dispute?: string;        // set on a re-grade: the barber's explanation
  disputed_from?: string;  // id of the grade that was disputed
  original_score?: number; // score before the dispute
  overall_score: number; // 0-100
  verdict: string;
  observed: {               // what the AI thinks it is looking at
    cut_type: string;
    height: string;
    compression: string;
    finish: string;
    neckline: string;
    matches_target: boolean;
    notes: string;
  };
  categories: CategoryScore[];
  flags: Flag[];
  next_step: string;
  confidence: number; // 0-1
  not_visible: string[];
};

export type GuideReply =
  | { status: "need_more"; reason: string; requests: { instruction: string; zone: string }[] }
  | { status: "done"; report: CheckReport };

const SYSTEM = `You are a master barber grading a haircut from photos, using the shop standard below.
Photos come from a phone: either a person filming their own head (selfie camera, frames are mirrored)
or a barber photographing a client. Judge hair as it appears dry.

How to grade:
- Only grade the areas and categories you are asked to. Ignore everything else.
- Grade against the TARGET cut, not your own taste. A stretched taper is not "wrong" for being long.
- Distinguish real problems from lighting: a shadow cast by the head shape or a lamp is not a dark spot.
  A dark spot is a patch where the hair is visibly LONGER than the gradient around it.
- Always say WHERE in plain words ("back left, 2 cm above the occipital bone").
- For every flag, name the frame that shows it best and give a tight box around the exact problem area
  in that frame (x, y, width, height as fractions of the image, origin top-left). Keep boxes small and precise.
- Never guess about areas you cannot see clearly: list them in not_visible and lower confidence.
- Scores: 10 = shop-quality, 8 = good with tiny touch-ups, 6 = noticeable issues, 4 or less = needs real work.
Always reply with a single json object and nothing else.`;

// Each photo is preceded by its label ("Frame 0", "Frame 1", ...) so the AI can
// say which photo a problem is in and draw a box around it.
function images(frames: string[]) {
  return frames.flatMap((url, i) => [
    { type: "input_text" as const, text: `Frame ${i}:` },
    { type: "input_image" as const, image_url: url, detail: "high" as const },
  ]);
}

function parse<T>(text: string): T {
  return JSON.parse(text.slice(text.indexOf("{"), text.lastIndexOf("}") + 1)) as T;
}

function brief(t: Target) {
  if (t.focus === "custom") return customBrief(t);
  const focus = FOCUS[t.focus];
  const cats = focus.categories
    .map((k) => `- ${k} ("${CATEGORIES[k].name}"): ${CATEGORIES[k].standard}`)
    .join("\n");
  return {
    focus,
    text: `WHAT TO JUDGE: ${focus.label} — only ${focus.zones}.
TARGET CUT: ${describeTarget(t)}

Grade ONLY these categories, in this order:
${cats}`,
    shape: `{
 "overall_score": number,     // 0-100 for the judged area only
 "verdict": string,           // one honest sentence, barber to barber
 "observed": {                // what you actually see, in barber terms
   "cut_type": string, "height": string, "compression": string, "finish": string, "neckline": string,
   "matches_target": boolean, "notes": string   // e.g. "reads as a mid taper, more stretched than asked"
 },
 "categories": [{"key": string, "name": string, "score": number, "notes": string}],  // exactly the keys above
 "flags": [{"zone": string, "issue": "dark_spot|line_in_fade|long_hair|uneven_height|neckline|lineup|scissor_work|asymmetry|other",
            "severity": "low|medium|high", "where": string, "fix": string,
            "label": string,                       // 2-4 words drawn on the photo, problem + quick fix, e.g. "Dark spot, blend up"
            "frame": number,                       // the Frame number that shows this problem best
            "box": [x, y, width, height]}],        // tight box around the problem in that frame, fractions 0-1 from the top-left corner
                                                   // most important first; empty if clean
 "next_step": string,         // the single most important fix right now
 "confidence": number,        // 0-1
 "not_visible": [string]
}`,
  };
}

// Custom question or a work-in-progress step: answer only that, don't grade the rest.
function customBrief(t: Target) {
  const step = getStep(t.step ?? null);
  const stepText = step && step.key !== "other"
    ? `The haircut is UNFINISHED. The barber is at this step: ${step.name}.
What this step should look like when done right: ${step.standard}`
    : "The haircut may be unfinished.";
  const q = t.question?.trim() || (step && step.key !== "other" ? `Is the ${step.name.toLowerCase()} done correctly?` : "Is it done correctly?");
  return {
    focus: FOCUS.custom,
    text: `WHAT TO JUDGE: only the user's question below. ${stepText}
Final target (for context only): ${describeTarget(t)}
THE QUESTION: "${q}"

Judge ONLY what the question / step is about. Anything that belongs to later steps is expected to be unfinished:
do not flag it and do not lower the score for it. Be direct: a barber wants a yes or no and where to fix.`,
    shape: `{
 "answer": {"pass": boolean, "headline": string},   // pass = yes, done right. headline: one short sentence, e.g. "Skin line sits 1 cm higher on the left"
 "overall_score": number,     // 0-100 for this step only
 "verdict": string,           // one or two sentences with the key detail
 "observed": {"cut_type": string, "height": string, "compression": string, "finish": string, "neckline": string,
              "matches_target": boolean, "notes": string},  // use "n/a" where not relevant
 "categories": [{"key": "step", "name": string, "score": number, "notes": string}],   // 1-3 items about this question only
 "flags": [{"zone": string, "issue": "dark_spot|line_in_fade|long_hair|uneven_height|neckline|lineup|scissor_work|asymmetry|other",
            "severity": "low|medium|high", "where": string, "fix": string,
            "label": string,                       // 2-4 words drawn on the photo, e.g. "Higher on this side"
            "frame": number,                       // the Frame number that shows it best
            "box": [x, y, width, height]}],        // tight box, fractions 0-1 from the top-left; empty list if it passes
 "next_step": string,         // what to do now
 "confidence": number,
 "not_visible": [string]
}`,
  };
}

async function ask<T>(prompt: string, frames: string[]) {
  const res = await openai().responses.create({
    model: MODEL,
    instructions: SYSTEM,
    input: [{ role: "user", content: [{ type: "input_text", text: prompt }, ...images(frames)] }],
    text: { format: { type: "json_object" } },
  });
  return parse<T>(res.output_text);
}

// Guided live scan: grade if the frames show the judged area well enough,
// otherwise ask for specific extra angles (only within the chosen area).
export async function guidedCheck(frames: string[], t: Target, round: number, maxRounds: number): Promise<GuideReply> {
  const b = brief(t);
  const canAsk = round < maxRounds;
  const prompt = `${b.text}

This is round ${round} of a guided scan; frames are in capture order.
${canAsk
    ? `First decide: can you confidently grade every category above from these frames?
If part of ${b.focus.zones} is missing, blurry, too dark, or hair is lying flat over a possible problem,
ask for up to 3 specific new angles inside that area only. Instructions must be short and easy to
say out loud, e.g. "Tilt your head down so I can see the nape", "Turn so your back left corner faces the camera".
Reply json: {"status": "need_more", "reason": string, "requests": [{"instruction": string, "zone": string}]}
Otherwise reply json: {"status": "done", "report": ${b.shape}}`
    : `This is the last round: grade now with what you have. Reply json: {"status": "done", "report": ${b.shape}}`}`;

  const reply = await ask<GuideReply>(prompt, frames);
  if (reply.status === "need_more" && !canAsk) throw new Error("model asked for more on last round");
  return reply;
}

// Upload mode: grade the photos / video frames as they are.
export async function gradeUpload(frames: string[], t: Target) {
  const b = brief(t);
  return ask<CheckReport>(`${b.text}\n\nGrade the haircut in these photos. Reply json: ${b.shape}`, frames);
}

// Dispute: the barber explains why part of the cut was intentional (client preference).
// Re-grade the same photos with that context: don't penalize what was asked for,
// still flag real technical mistakes.
export async function regradeWithContext(frames: string[], t: Target, original: CheckReport, reason: string) {
  const b = brief(t);
  const prompt = `${b.text}

You graded this haircut before: overall ${original.overall_score}. Your verdict: "${original.verdict}".
Your flags were: ${original.flags.map((f) => `${f.issue} at ${f.where}`).join("; ") || "none"}.

The barber disputes the grade and explains: "${reason}"

Re-grade the same photos. Where the explanation shows something was an intentional choice or the client's
personal preference, judge it against THAT request instead of the original target and do not penalize it.
Real technical mistakes (dark spots, lines in the blend, uneven or crooked edges) still count.
In the verdict, say briefly what changed and why. Reply json: ${b.shape}`;
  return ask<CheckReport>(prompt, frames);
}
