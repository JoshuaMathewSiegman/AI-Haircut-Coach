import "server-only";
import OpenAI from "openai";
import type { Style } from "./styles";

// Created on first use (not at build time), reading OPENAI_API_KEY from the environment.
let client: OpenAI | null = null;
const openai = () => (client ??= new OpenAI());
const MODEL = process.env.OPENAI_MODEL || "gpt-5.5";

export type Zone = "top" | "crown" | "left_side" | "right_side" | "back" | "nape" | "front_lineup";

export type Flag = {
  zone: Zone;
  issue: "dark_spot" | "line_in_fade" | "long_hair" | "uneven_neckline" | "lineup" | "scissor_work" | "asymmetry" | "other";
  severity: "low" | "medium" | "high";
  where: string; // plain-language location, e.g. "left side, 2 cm above the ear"
  fix: string;
};

export type Score = { score: number; notes: string }; // score 0-10

export type CheckReport = {
  overall_score: number; // 0-100
  verdict: string;
  scores: {
    fade: Score;
    neckline: Score; // box-up / taper / rounded
    lineup: Score;
    scissor_work: Score;
    symmetry: Score;
  };
  flags: Flag[];
  next_step: string;
  confidence: number; // 0-1
  not_visible: string[]; // zones the AI could not judge
};

// What the guided scan gets back each round: either "show me more" or the report.
export type GuideReply =
  | { status: "need_more"; reason: string; requests: { instruction: string; zone: Zone }[] }
  | { status: "done"; report: CheckReport };

const SYSTEM = `You are a master barber grading a haircut from photos.
The photos may be taken by the person themselves (phone front camera, slow 360 turn)
or by a barber photographing a client. Judge the hair DRY.
Grade like a strict, fair barber: look for dark spots (patches left longer/darker
than the gradient around them), visible lines between guard lengths, long stray
hairs, the back neckline (box-up, taper or rounded), the front line-up, scissor
work on top (steps, holes, choppy weight lines), and left/right symmetry.
Always say WHERE on the head in plain words ("back left, just above the occipital
bone"). Never guess about areas you cannot see: list them in not_visible and lower
your confidence. Reply with JSON only.`;

function images(frames: string[]) {
  return frames.map((url) => ({ type: "input_image" as const, image_url: url, detail: "high" as const }));
}

function parse<T>(text: string): T {
  return JSON.parse(text.slice(text.indexOf("{"), text.lastIndexOf("}") + 1)) as T;
}

const REPORT_SHAPE = `{
 "overall_score": number,       // 0-100: how close to a clean, finished version of the target
 "verdict": str,                // one honest sentence
 "scores": {                    // each 0-10 with a short note; score 10 with note "n/a" if a part doesn't apply
   "fade": {"score": n, "notes": str},
   "neckline": {"score": n, "notes": str},
   "lineup": {"score": n, "notes": str},
   "scissor_work": {"score": n, "notes": str},
   "symmetry": {"score": n, "notes": str}
 },
 "flags": [{"zone": "top|crown|left_side|right_side|back|nape|front_lineup",
            "issue": "dark_spot|line_in_fade|long_hair|uneven_neckline|lineup|scissor_work|asymmetry|other",
            "severity": "low|medium|high", "where": str, "fix": str}],   // most important first
 "next_step": str,              // the single most important fix right now
 "confidence": number,          // 0-1
 "not_visible": [str]
}`;

function target(style: Style, neckline: string, notes?: string | null) {
  return `Target: ${style.name}. Standard: ${style.standard}
Back neckline: ${neckline}
${notes ? `Notes from the user: ${notes}` : ""}`;
}

// Guided live scan: decide if the frames cover the head well enough to grade.
// If not (and rounds remain), ask for specific angles; otherwise grade.
export async function guidedCheck(
  frames: string[], style: Style, neckline: string, notes: string | null, round: number, maxRounds: number,
): Promise<GuideReply> {
  const canAsk = round < maxRounds;
  const prompt = `${target(style, neckline, notes)}

This is round ${round} of a guided scan. The frames are in capture order.
${canAsk
    ? `First decide: can you grade the fade, the back neckline, the line-up and both sides with confidence?
If an important zone is missing, blurry, too dark, or hair is lying flat over a possible dark spot, ask for
up to 3 specific new angles. Instructions must be short and spoken-friendly, e.g.
"Tilt your head down so I can see the nape", "Turn your right side to the camera",
"Lift the hair at the crown with your hand". Reply:
{"status": "need_more", "reason": str, "requests": [{"instruction": str, "zone": "<zone>"}]}
Otherwise reply {"status": "done", "report": ${REPORT_SHAPE}}`
    : `This is the last round: grade now with what you have. Reply {"status": "done", "report": ${REPORT_SHAPE}}`}`;

  const res = await openai().responses.create({
    model: MODEL,
    instructions: SYSTEM,
    input: [{ role: "user", content: [{ type: "input_text", text: prompt }, ...images(frames)] }],
    text: { format: { type: "json_object" } },
  });
  const reply = parse<GuideReply>(res.output_text);
  if (reply.status === "need_more" && !canAsk) throw new Error("model asked for more on last round");
  return reply;
}

// Upload mode: grade the photos / video frames as they are.
export async function gradeUpload(frames: string[], style: Style, neckline: string, notes: string | null) {
  const prompt = `${target(style, neckline, notes)}

Grade the haircut in these photos. Reply ${REPORT_SHAPE}`;
  const res = await openai().responses.create({
    model: MODEL,
    instructions: SYSTEM,
    input: [{ role: "user", content: [{ type: "input_text", text: prompt }, ...images(frames)] }],
    text: { format: { type: "json_object" } },
  });
  return parse<CheckReport>(res.output_text);
}
