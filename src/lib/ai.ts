import "server-only";
import OpenAI from "openai";
import { askGeminiWithVideo, geminiReady } from "./gemini";
import { CATEGORIES, FOCUS, categoriesFor, describeTarget, getStep, type Target } from "./spec";

// Created on first use (not at build time), reading OPENAI_API_KEY from the environment.
let client: OpenAI | null = null;
const openai = () => (client ??= new OpenAI());
const MODEL = process.env.OPENAI_MODEL || "gpt-5.5";
// How long the model "thinks". Low keeps a check well under a minute; set OPENAI_REASONING=medium for deeper grading.
const EFFORT = (process.env.OPENAI_REASONING || "low") as "low" | "medium" | "high";

export type Flag = {
  zone: string;
  issue: "dark_spot" | "line_in_fade" | "long_hair" | "uneven_height" | "neckline" | "lineup" | "scissor_work" | "asymmetry" | "beard" | "other";
  severity: "low" | "medium" | "high";
  kind?: "fix" | "preference" | "look"; // fix = clear mistake; preference = style choice; look = worth a look (photo can't confirm), no points off
  label?: string;              // 2-5 words drawn on the photo
  what?: string;               // what is wrong, one plain sentence
  where: string;               // easy landmarks: "back left, just above the bump on the back of the head"
  fix: string;                 // tool + guard + motion
  why?: string;                // why it matters (what people will see)
  preference_note?: string;    // for kind=preference: when it would be fine to leave it
  frame?: number;              // which photo shows it best
  box?: [number, number, number, number]; // x, y, width, height as fractions (0-1) of that photo
};

export type CategoryScore = { key: string; name: string; score: number | null; notes: string }; // 0-10, null = n/a

export type PathStep = { step: string; where: string; how: string; points: number; kind: "fix" | "preference"; preference_note?: string };

export type LeftRight = {
  left_frame: number | null;  // photo that best shows the client's LEFT side
  right_frame: number | null; // photo that best shows the client's RIGHT side
  rows: { aspect: string; left: string; right: string; match: boolean }[];
  summary: string;
  comparable: boolean;        // false if the two views are too different to compare fairly
};

export type CheckReport = {
  read?: string;                          // "I read this as a mid drop fade into a mullet, #0.5 bottom"
  matches_description?: boolean;
  mismatch_note?: string;
  answer?: { pass: boolean; headline: string }; // custom / in-progress checks
  path_to_100?: PathStep[];
  left_right?: LeftRight | null;
  engine?: "openai" | "gemini-video"; // which AI made it (gemini-video = it watched the clip)
  engine_note?: string;    // e.g. why video fell back to photos
  frame_paths?: string[];  // storage paths of the photos the AI saw, in Frame order (added by the server)
  dispute?: string;        // set on a re-grade: the barber's explanation
  corrections?: { n: number; reason: string; note?: string; what?: string }[]; // per-point corrections that led to this re-grade
  disputed_from?: string;  // id of the grade that was disputed
  original_score?: number; // score before the dispute
  overall_score: number;   // 0-100
  verdict: string;
  observed?: {             // older reports
    cut_type: string; height: string; compression: string; finish: string; neckline: string;
    matches_target: boolean; notes: string;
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

const SYSTEM = `You are a master barber and a patient TEACHER. Someone shows you photos of a haircut
(their own, or a client's) and wants to learn exactly how to make it perfect.

Your job, in order:
1. Understand what they were going for. Their own description is the source of truth; buttons only add
   detail and are ignored where they conflict with the description. Say in one sentence how you read the cut.
2. Judge it against THAT goal, not your own taste. A heavy back on a mullet, a soft natural neckline,
   a stretched or bulky fade can all be intentional.
3. Teach: give the exact steps that would make it a 100, in order, each with where, how (tool, guard,
   motion) and roughly how many points it adds.

How to judge:
- The goal is a BETTER haircut, not a perfect score. Your most valuable output is the adjustments, not the number.
- Be generous and fair with the score. Judge the cut the way a client and their friends see it at normal
  talking distance. Tiny imperfections invisible at that distance cost nothing.
- Photos can't capture everything: how hair sits, density differences, cowlicks, lighting and camera angle
  all change how a cut LOOKS in a photo. If something MIGHT be a problem but could be the photo, mark it
  kind="look" ("worth a look") and take NO points off for it.
- Only take points off for clear, real mistakes you are confident about. The same haircut photographed in
  different light or at a different angle should get about the same score.
- Only flag what a skilled barber would actually go back and fix. ZERO flags is a valid, good answer.
- Separate TECHNICAL mistakes (dark spots, lines/shelves in a blend, crooked or uneven edges, missed
  patches) from STYLE CHOICES (more or less weight, more compressed or stretched, higher or lower).
  Mark style choices kind="preference" and say plainly when leaving it would be fine.
- Lighting is not a mistake: a shadow from head shape or a lamp is not a dark spot. A dark spot is a
  patch that is visibly LONGER than the gradient around it.
- Left vs right: compare carefully and note EVERY difference (fade height, bottom length, sideburn length,
  temple corner, line-up corner, beard line). Only claim a difference when the two views are taken at a
  similar angle and distance; otherwise say you can't compare them fairly.
- Plain words, not shop shorthand. Locations by easy landmarks: top of the ear, the bump on the back of
  the head (occipital bone), the temple, the hairline, the sideburn, the corner behind the ear.
  "Left" and "right" always mean the CLIENT's left and right.
- Selfie photos are mirrored. Account for that when saying left or right.
- Scores: 92-100 a clean, client-ready cut (most good cuts belong here); 85-91 good with a couple of touch-ups;
  70-84 noticeable fixes needed; under 70 clear problems most people would notice.
  Category scores 0-10 on the same generous scale; use null when a category does not apply.
- Loose clippings are not uncut hair: cut hairs lying on the neck, ears, skin or clothes are NOT part of the
  haircut. Only judge hair growing from the scalp. If you can't tell loose hair from uncut hair, say so
  instead of flagging it.
- Never guess about areas you cannot see: list them in not_visible and lower confidence.
- If photos are too dark, blurry, too far away or at the wrong angle to judge part of the cut, say so plainly and
  make next_step a specific retake ("Retake the back in brighter light, phone at head height").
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

const FLAG_SHAPE = `{"zone": string, "issue": "dark_spot|line_in_fade|long_hair|uneven_height|neckline|lineup|scissor_work|asymmetry|beard|other",
   "severity": "low|medium|high", "kind": "fix|preference|look",   // look = worth a look, photo can't confirm, no points off
   "label": string,            // 2-5 words drawn on the photo, problem + fix, e.g. "Dark spot: blend with #1.5"
   "what": string,             // what is wrong, one plain sentence
   "where": string,            // easy landmarks, client's left/right
   "fix": string,              // exact fix: tool, guard number, motion
   "why": string,              // what people will notice if it's left
   "preference_note": string,  // only for kind=preference: when it's fine to leave it; else ""
   "frame": number,            // the Frame number that shows it best
   "box": [x, y, width, height]}  // tight box around it in that frame, fractions 0-1 from the top-left`;

function shape(extra = "") {
  return `{
 "read": string,                 // one sentence: how you read this cut (style, height, bottom, transition, neckline, beard)
 "matches_description": boolean, // does the cut look like what they described / chose?
 "mismatch_note": string,        // if not, what's different, in one sentence; else ""
 ${extra}"overall_score": number,  // 0-100 against their goal, for the judged area only
 "verdict": string,              // one or two honest, encouraging sentences
 "path_to_100": [{"step": string, "where": string, "how": string, "points": number,
                  "kind": "fix|preference", "preference_note": string}],   // ordered, most important first; only real fixes earn points
 "left_right": {"left_frame": number|null, "right_frame": number|null, "comparable": boolean, "summary": string,
                "rows": [{"aspect": string, "left": string, "right": string, "match": boolean}]} | null,  // null if sides aren't in the judged area
 "categories": [{"key": string, "name": string, "score": number|null, "notes": string}],
 "flags": [${FLAG_SHAPE}],       // most important first; empty if clean
 "next_step": string,            // the single first thing to do now
 "confidence": number,           // 0-1
 "not_visible": [string]
}`;
}

function photoNote(t: Target) {
  if (t.photos_clean === false) return "\nPHOTO NOTE: the user says loose cut hair is still on the neck/skin (not dusted off). Expect loose clippings; do NOT flag them as uncut hair or dark spots.";
  if (t.photos_clean === true) return "\nPHOTO NOTE: the user says the hair was dusted clean before these photos.";
  return "";
}

function brief(t: Target) {
  const b = briefInner(t);
  return { ...b, text: b.text + photoNote(t) };
}

function briefInner(t: Target) {
  if (t.focus === "custom") return customBrief(t);
  const focus = FOCUS[t.focus];
  const cats = categoriesFor(t)
    .map((k) => `- ${k} ("${CATEGORIES[k].name}"): ${CATEGORIES[k].standard}`)
    .join("\n");
  return {
    focus,
    text: `WHAT TO JUDGE: ${focus.label} — only ${focus.zones}.
WHAT THEY WERE GOING FOR:
${describeTarget(t)}

Grade these categories (score null if one doesn't apply to this cut):
${cats}`,
    shape: shape(),
  };
}

// Custom question or a work-in-progress step: answer only that, don't grade the rest.
function customBrief(t: Target) {
  const step = getStep(t.step ?? null);
  const stepText = step && step.key !== "other"
    ? `The haircut is UNFINISHED. They are at this step: ${step.name}.
What this step should look like when done right: ${step.standard}`
    : "The haircut may be unfinished.";
  const q = t.question?.trim() || (step && step.key !== "other" ? `Is the ${step.name.toLowerCase()} done correctly?` : "Is it done correctly?");
  return {
    focus: FOCUS.custom,
    text: `WHAT TO JUDGE: only the question below. ${stepText}
The finished goal, for context only:
${describeTarget(t)}
THE QUESTION: "${q}"

Judge ONLY what the question / step is about. Anything that belongs to later steps is expected to be
unfinished: do not flag it and do not lower the score for it. Answer yes or no first, then teach.
Use categories with key "step" (1-3 items about this question only).`,
    shape: shape(`"answer": {"pass": boolean, "headline": string},  // pass = yes, done right. headline: one sentence, e.g. "Skin line sits a finger-width higher on the left"
 `),
  };
}

async function ask<T>(prompt: string, frames: string[]) {
  const res = await openai().responses.create({
    model: MODEL,
    instructions: SYSTEM,
    input: [{ role: "user", content: [{ type: "input_text", text: prompt }, ...images(frames)] }],
    text: { format: { type: "json_object" } },
    reasoning: { effort: EFFORT },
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
    ? `First decide: can you confidently judge everything above from these frames, including a fair left-vs-right
comparison? If part of ${b.focus.zones} is missing, blurry, too dark, or hair is lying flat over a possible problem,
ask for up to 2 specific new angles inside that area only. Only ask if it truly matters: if you can judge
reasonably well, grade now (note anything unclear in not_visible). Instructions must be short and easy to say out loud,
e.g. "Tilt your head down so I can see the nape", "Turn so your left side faces the camera, same distance as before".
Reply json: {"status": "need_more", "reason": string, "requests": [{"instruction": string, "zone": string}]}
Otherwise reply json: {"status": "done", "report": ${b.shape}}`
    : `This is the last round: judge now with what you have. Reply json: {"status": "done", "report": ${b.shape}}`}`;

  const reply = await ask<GuideReply>(prompt, frames);
  if (reply.status === "need_more" && !canAsk) throw new Error("model asked for more on last round");
  return reply;
}

export type VideoClip = { bytes: ArrayBuffer; mime: string };

const VIDEO_NOTE = `\n\nYou also have the original VIDEO of the haircut. Watch it to see the cut from every angle as the head
turns: blends, dark spots and lines often show best in motion and changing light, and left-vs-right is easier to compare.
But point at problems using the labeled Frames: every "frame" number and "box" must refer to one of the Frames, never
to a moment in the video. If the video shows something no Frame shows well, describe it in words and pick the closest Frame.`;

// Upload mode: judge the photos / video frames as they are.
// With a video clip (and a Gemini key), Gemini watches the real video too;
// if that fails for any reason, the check still runs on the photos with OpenAI.
export async function gradeUpload(frames: string[], t: Target, video?: VideoClip | null) {
  const b = brief(t);
  const single = frames.length === 1
    ? "\nOnly ONE photo was sent: judge only what this photo shows, list everything else in not_visible, set left_right to null unless both sides are in this photo, and don't lower the score for what you can't see."
    : "";
  const prompt = `${b.text}${single}\n\nJudge the haircut in these photos. Reply json: ${b.shape}`;
  let note: string | undefined;
  if (video && geminiReady()) {
    try {
      const report = parse<CheckReport>(await askGeminiWithVideo(SYSTEM, prompt + VIDEO_NOTE, video, frames));
      return { ...report, engine: "gemini-video" as const };
    } catch (e) {
      console.error("Gemini video check failed, using photos:", e);
      note = "The video couldn't be watched this time, so this check used the photos from it.";
    }
  }
  const report = await ask<CheckReport>(prompt, frames);
  return { ...report, engine: "openai" as const, engine_note: note };
}

export type Correction = { n: number; reason: string; note?: string };

// Dispute: the barber corrects specific points (and/or adds an overall note).
// Re-grade the same photos: accept the corrections unless the photos clearly
// contradict them, don't penalize intentional choices, still flag real mistakes.
export async function regradeWithContext(frames: string[], t: Target, original: CheckReport, reason: string, corrections: Correction[] = []) {
  const b = brief(t);
  const points = corrections.map((c) => {
    const f = original.flags[c.n - 1];
    return f ? `- Point ${c.n} ("${f.what || f.label || f.issue}", ${f.where}): the barber says ${c.reason}${c.note ? `: "${c.note}"` : ""}.` : "";
  }).filter(Boolean).join("\n");
  const prompt = `${b.text}

You judged this haircut before: overall ${original.overall_score}. Your verdict: "${original.verdict}".
${original.read ? `You read it as: "${original.read}".` : ""}
Your points were:
${original.flags.map((f, i) => `${i + 1}. ${f.what || f.issue} at ${f.where}`).join("\n") || "none"}

The barber corrects you.
${points ? `Point by point:\n${points}` : ""}
${reason ? `Overall note: "${reason}"` : ""}

Re-judge the same photos. Accept each correction unless the photos clearly show otherwise (then say why, kindly).
Remove corrected points, don't let them lower the score, and don't re-add them in other words. Where something was
intentional or the client's preference, judge it against THAT. If they correct how you read the cut, use their reading.
Real technical mistakes that were not corrected still count. In the verdict, say briefly what changed. Reply json: ${b.shape}`;
  return ask<CheckReport>(prompt, frames);
}
