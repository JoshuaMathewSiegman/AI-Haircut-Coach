import "server-only";
import OpenAI from "openai";
import type { Style } from "./cutmaps";

const openai = new OpenAI(); // reads OPENAI_API_KEY from the environment
const MODEL = process.env.OPENAI_MODEL || "gpt-5.5";

// ---- Result shapes (also used by the pages that display them) ----

export type Analysis = {
  current_cut: {
    summary: string;
    top_length: string;
    sides_length: string;
    back_length: string;
    hair_type: string;
  };
  target_summary: string;
  cut_map: {
    section_id: string;
    guard: string;
    personalized_tip: string;
  }[];
  tool_tips: string[];
  warnings: string[];
  confidence: number; // 0..1
};

export type Flag = {
  zone: string;
  issue: "dark_spot" | "long_hair" | "uneven_fade" | "lineup" | "box_up" | "asymmetry" | "other";
  severity: "low" | "medium" | "high";
  where: string;
  fix: string;
};

export type CheckReport = {
  overall_score: number; // 0..100
  verdict: string;
  flags: Flag[];
  fade: { score: number; notes: string };
  lineup: { score: number; notes: string };
  box_up: { score: number; notes: string };
  symmetry: { score: number; notes: string };
  next_step: string;
};

type Tool = { hand: string; mount: string };

const COACH = `You are a master barber coaching someone who cuts their OWN hair.
They film a slow 360-degree turn of their head with a phone; you receive still frames
in order (front, then turning, back, other side). They use clippers plus a hand-worn
"finger shear": real 2.5-inch shears mounted on a plate worn on one hand, closed by
the pointer finger. Worn on the back of the hand it gives a steady, level reference,
which makes the back of the head and the box-up (squared back neckline) symmetrical.
Be practical, specific about WHERE on the head (e.g. "left side, 2 cm above the ear"),
and honest when the frames are blurry or a zone is not visible. Reply with JSON only.`;

function images(frames: string[]) {
  return frames.map((url) => ({ type: "input_image" as const, image_url: url, detail: "low" as const }));
}

function parse<T>(text: string): T {
  const start = text.indexOf("{");
  const end = text.lastIndexOf("}");
  return JSON.parse(text.slice(start, end + 1)) as T;
}

// Step 1 + 2: read the current cut and personalize the cut map for the target style.
export async function analyzeScan(frames: string[], style: Style, tool: Tool, notes?: string) {
  const sections = style.sections
    .map((s) => `- ${s.id}: ${s.name} (${s.tool}${s.guard ? ", default " + s.guard : ""})`)
    .join("\n");

  const prompt = `Target style: ${style.name} — ${style.description}
The user's finger shear is on the ${tool.hand} hand, mounted on the ${tool.mount}.
${notes ? `User notes: ${notes}\n` : ""}
Fixed cut map sections for this style (use EXACTLY these section_ids, same order):
${sections}

Look at the frames and return JSON:
{
 "current_cut": {"summary": str, "top_length": str, "sides_length": str, "back_length": str, "hair_type": str},
 "target_summary": str,            // what will change, in 1-2 sentences
 "cut_map": [{"section_id": str, "guard": str, "personalized_tip": str}],
 "tool_tips": [str],               // how to use the finger shear for THIS head, esp. the back
 "warnings": [str],                // e.g. cowlick at crown, target not reachable from current length
 "confidence": number              // 0-1, lower if frames are blurry or zones missing
}`;

  const res = await openai.responses.create({
    model: MODEL,
    instructions: COACH,
    input: [{ role: "user", content: [{ type: "input_text", text: prompt }, ...images(frames)] }],
    text: { format: { type: "json_object" } },
  });
  return parse<Analysis>(res.output_text);
}

// Step 3: check scan, hair raised with comb/hands. Find dark spots, long hairs,
// grade the fade, line-up, box-up and left/right symmetry.
export async function checkScan(frames: string[], style: Style, analysis: Analysis | null) {
  const prompt = `Target style: ${style.name}.
${analysis ? `Earlier reading of the cut: ${analysis.target_summary}` : ""}
In these frames the user has raised the hair with a comb or hands to expose problems.
Find: dark spots (patches left longer / darker than the surrounding fade), long stray hairs,
visible lines in the fade, a crooked or uneven line-up, and whether the box-up (back neckline)
is level and centered. Compare the left and right sides for symmetry.

Return JSON:
{
 "overall_score": number,          // 0-100, how close to a clean ${style.name}
 "verdict": str,                   // one sentence
 "flags": [{"zone": "top|crown|left_side|right_side|back|nape|lineup",
            "issue": "dark_spot|long_hair|uneven_fade|lineup|box_up|asymmetry|other",
            "severity": "low|medium|high", "where": str, "fix": str}],
 "fade": {"score": number, "notes": str},
 "lineup": {"score": number, "notes": str},
 "box_up": {"score": number, "notes": str},
 "symmetry": {"score": number, "notes": str},
 "next_step": str                  // the single most important fix to do now
}
Scores 0-10. Order flags from most to least important.`;

  const res = await openai.responses.create({
    model: MODEL,
    instructions: COACH,
    input: [{ role: "user", content: [{ type: "input_text", text: prompt }, ...images(frames)] }],
    text: { format: { type: "json_object" } },
  });
  return parse<CheckReport>(res.output_text);
}

// Extra: an AI picture of the user with the finished style (from the front frame).
// Returns base64 PNG, or null if the model declines or fails.
export async function previewImage(frontFrame: string, style: Style): Promise<string | null> {
  try {
    const res = await openai.responses.create({
      model: MODEL,
      input: [
        {
          role: "user",
          content: [
            {
              type: "input_text",
              text: `Edit this photo so the same person has a fresh ${style.name} haircut (${style.description}). Keep their face, skin, expression, clothing and background exactly the same; change only the hair. Realistic barbershop result.`,
            },
            { type: "input_image", image_url: frontFrame, detail: "auto" },
          ],
        },
      ],
      tools: [{ type: "image_generation", size: "1024x1024", quality: "medium" }],
    });
    for (const item of res.output) {
      if (item.type === "image_generation_call" && item.result) return item.result;
    }
    return null;
  } catch (e) {
    console.error("preview failed", e);
    return null;
  }
}
