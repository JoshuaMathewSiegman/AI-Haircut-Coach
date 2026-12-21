// What the user wants judged and what the cut is supposed to be.
// Everything the AI grades against lives here, in plain barber language,
// so Josh can tune the standard without touching the AI code.

export type FocusKey = "back" | "sides" | "fade_all" | "lineup" | "top" | "beard" | "whole" | "custom";

export const CATEGORIES: Record<string, { name: string; standard: string }> = {
  blend: { name: "Blend", standard: "Smooth gradient with no visible lines or shelves where one guard length meets the next." },
  dark_spots: { name: "Dark spots", standard: "No patches left longer/darker than the gradient around them. Normal shadow from head shape or lighting is NOT a dark spot." },
  height: { name: "Height consistency", standard: "The fade/taper starts at the same height all the way around and on both sides; no dips or climbs." },
  compression: { name: "Compression", standard: "The length of the transition matches the target: compressed = short, tight transition over a small area; stretched = long, gradual transition over a large area." },
  bottom: { name: "Bottom / skin band", standard: "The shortest band is clean and even: no stubble patches, no uneven skin line, no nicks." },
  neckline: { name: "Neckline", standard: "Matches the target neckline. Box-up: straight, level, centered on the spine, matching sharp corners. Taper: fades to skin with no hard line, even both sides. Rounded: smooth symmetrical curve, centered." },
  symmetry: { name: "Left vs right", standard: "Both sides match in height, length and shape." },
  lineup: { name: "Line-up", standard: "Crisp, symmetrical edges at the forehead, temples and around the ears; corners match; not pushed back too far." },
  scissor: { name: "Scissor work", standard: "Even length on top, no steps, holes or choppy weight lines; clean weight line." },
  beard_blend: { name: "Sideburn-to-beard blend", standard: "The haircut's fade flows into the beard with no gap, step or hard line; same blend height on both sides." },
  beard_lines: { name: "Beard lines", standard: "Cheek lines and neck line are clean, natural for the face, and mirror each other; neck line sits about a finger or two above the Adam's apple unless asked otherwise." },
  connection: { name: "Top-to-sides connection", standard: "The top connects to the sides without a hard shelf unless a disconnect is the intended style." },
};

export const FOCUS: Record<FocusKey, {
  label: string; desc: string; categories: string[]; zones: string;
  selfPass: string[]; barberPass: string[]; uploadHint: string;
}> = {
  back: {
    label: "Back only", desc: "Taper / fade in the back and the neckline",
    categories: ["blend", "dark_spots", "compression", "bottom", "neckline"],
    zones: "the back of the head, both back corners and the nape",
    selfPass: ["Turn your back to the camera", "Hold still", "Turn a little left, back right corner to the camera", "Turn a little right, back left corner to the camera", "Back to the camera, tilt your head down", "Back straight on again"],
    barberPass: ["Straight back", "Back left corner", "Back right corner", "Nape, head tilted down", "Closer on the neckline"],
    uploadHint: "Straight back, both back corners, and the nape with the head tilted down.",
  },
  sides: {
    label: "Sides only", desc: "Left vs right fade, height and blend",
    categories: ["blend", "dark_spots", "height", "compression", "symmetry"],
    zones: "the left side, right side and both back corners",
    selfPass: ["Left side to the camera", "Hold still", "Back left corner", "Face the camera", "Right side to the camera", "Hold still", "Back right corner"],
    barberPass: ["Their left side", "Back left corner", "Their right side", "Back right corner", "Front, to compare heights"],
    uploadHint: "Left side, right side, both back corners — same distance and light for each.",
  },
  fade_all: {
    label: "Full fade", desc: "The fade all the way around",
    categories: ["blend", "dark_spots", "height", "compression", "bottom", "symmetry", "neckline"],
    zones: "the whole fade: both sides, back, back corners and nape",
    selfPass: ["Face the camera", "Turn slowly to your left", "Left side to the camera", "Back left corner", "Back of your head to the camera", "Back right corner", "Right side to the camera", "Tilt your head down"],
    barberPass: ["Their left side", "Back left corner", "Straight back", "Nape, head tilted down", "Back right corner", "Their right side", "Front"],
    uploadHint: "Both sides, the back, both back corners and the nape.",
  },
  lineup: {
    label: "Line-up only", desc: "Forehead, temples, around the ears",
    categories: ["lineup", "symmetry"],
    zones: "the front hairline, both temples and around both ears",
    selfPass: ["Face the camera", "Chin up a little", "Turn slightly, left temple to the camera", "Turn slightly, right temple to the camera", "Face the camera again"],
    barberPass: ["Front hairline", "Left temple", "Right temple", "Around the left ear", "Around the right ear"],
    uploadHint: "Straight-on front, both temples and around both ears.",
  },
  top: {
    label: "Top / scissor work", desc: "Length on top and the connection",
    categories: ["scissor", "connection", "symmetry"],
    zones: "the top, crown and where the top meets the sides",
    selfPass: ["Face the camera", "Tilt your head down to show the top", "Left side to the camera", "Right side to the camera", "Back of your head to the camera"],
    barberPass: ["Top from above", "Front", "Their left side", "Their right side", "Crown"],
    uploadHint: "From above, front, both sides and the crown.",
  },
  beard: {
    label: "Beard & blend", desc: "Sideburn-to-beard fade, cheek and neck lines",
    categories: ["beard_blend", "beard_lines", "symmetry"],
    zones: "the sideburns, beard, cheek lines and neck line",
    selfPass: ["Face the camera", "Left side to the camera", "Hold still", "Right side to the camera", "Hold still", "Chin up a little"],
    barberPass: ["Front", "Their left side", "Their right side", "Chin up, neck line", "Left cheek line close", "Right cheek line close"],
    uploadHint: "Front, both sides (same distance), and chin up for the neck line.",
  },
  custom: {
    label: "Custom / in progress", desc: "Check one step or ask your own question",
    categories: [],
    zones: "only what the question or step is about",
    selfPass: ["Left side to the camera", "Back left corner", "Back of your head to the camera", "Back right corner", "Right side to the camera", "Face the camera"],
    barberPass: ["Their left side", "Back left corner", "Straight back", "Back right corner", "Their right side", "Front"],
    uploadHint: "Photos that clearly show the part you're asking about, from both sides if it's about symmetry.",
  },
  whole: {
    label: "Whole haircut", desc: "Everything",
    categories: ["blend", "dark_spots", "height", "compression", "neckline", "lineup", "scissor", "symmetry", "beard_blend", "beard_lines"],
    zones: "the entire head",
    selfPass: ["Face the camera", "Turn slowly to your left", "Left side to the camera", "Back of your head to the camera", "Keep turning", "Right side to the camera", "Tilt your head down", "Face the camera again"],
    barberPass: ["Front", "Their left side", "Back left corner", "Straight back", "Nape, head tilted down", "Back right corner", "Their right side", "Top from above"],
    uploadHint: "Front, both sides, back, both back corners, nape and top.",
  },
};

// Work-in-progress steps: what "done right" means at that point of the cut.
// "uses" picks which angles the live scan asks for.
export const STEPS: { key: string; name: string; standard: string; uses: FocusKey }[] = [
  { key: "skin_line", name: "Skin line / guideline", uses: "fade_all",
    standard: "The lowest line (skin line or guideline) sits at the same height on both sides, runs level across the back, and is straight and unbroken with no skipped patches. Nothing above it is finished yet." },
  { key: "bulk", name: "Bulk removed", uses: "fade_all",
    standard: "Weight has been taken out evenly: same length at the same height on both sides and the back, no missed patches. Blending has not started yet." },
  { key: "first_blend", name: "First blend pass", uses: "fade_all",
    standard: "The main transition has been started at an even height all around; hard lines are softened but do not need to be perfect yet. Detailing is not done." },
  { key: "boxup_outline", name: "Box-up outline", uses: "back",
    standard: "The back neckline outline is straight, level, centered on the spine, with both corners at the same height and angle." },
  { key: "lineup_shape", name: "Line-up shape", uses: "lineup",
    standard: "The front and temple shape is symmetrical, corners at the same height, not pushed back too far; edges clean." },
  { key: "other", name: "Something else", uses: "custom", standard: "" },
];
export const getStep = (k: string | null) => STEPS.find((x) => x.key === k);

// Optional buttons that describe the cut. Nothing is pre-selected; the user's
// own description always wins. "def" is what the AI is told each option means.
export type Opt = { key: string; name: string; def: string };

export const STYLES: Opt[] = [
  { key: "taper", name: "Taper", def: "short only at the sideburns and nape; the rest of the sides keep length" },
  { key: "low_fade", name: "Low fade", def: "fade wraps around the head starting just above the ear" },
  { key: "mid_fade", name: "Mid fade", def: "fade starts around the temple line" },
  { key: "high_fade", name: "High fade", def: "fade starts at the top corner of the head (parietal ridge)" },
  { key: "drop_fade", name: "Drop fade", def: "fade line drops lower behind the ear toward the nape in a curve" },
  { key: "burst_fade", name: "Burst fade", def: "semicircle fade around the ear only; back left longer" },
  { key: "skin_fade", name: "Skin / bald fade", def: "bottom taken to skin, then a smooth progression" },
  { key: "mullet", name: "Mullet", def: "short sides, length intentionally left long in the back; heavy back is the style, not a mistake" },
  { key: "scissor", name: "Scissor cut", def: "mostly scissor work; no clipper fade, so no skin band" },
  { key: "crew", name: "Crew / Ivy League", def: "short tapered sides and back, slightly longer top" },
  { key: "buzz", name: "Buzz", def: "one even clipper length all over (maybe tapered edges)" },
  { key: "flat_top", name: "Flat top", def: "top cut flat and level, short sides" },
  { key: "shape_up", name: "Shape-up / afro", def: "natural texture kept, edges and shape cleaned up" },
];
export const HEIGHTS: Opt[] = [
  { key: "low", name: "Low", def: "starts just above the ear / low on the nape" },
  { key: "mid", name: "Mid", def: "starts around the temple line" },
  { key: "high", name: "High", def: "starts at the parietal ridge" },
];
export const FINISHES: Opt[] = [
  { key: "skin", name: "Skin", def: "bottom taken to skin" },
  { key: "shadow", name: "Shadow #0–0.5", def: "bottom at #0 to #0.5, a shadow of hair" },
  { key: "one", name: "#1", def: "bottom at a #1 guard" },
  { key: "longer", name: "#1.5+", def: "bottom at #1.5 or longer" },
];
export const COMPRESSIONS: Opt[] = [
  { key: "compressed", name: "Compressed", def: "short, tight transition over a small area" },
  { key: "standard", name: "Standard", def: "medium transition" },
  { key: "stretched", name: "Stretched", def: "long, gradual transition over a large area" },
];
export const NECKLINES: Opt[] = [
  { key: "box_up", name: "Box-up", def: "squared, straight and level with sharp matching corners" },
  { key: "taper", name: "Tapered", def: "fades out to skin with no hard line" },
  { key: "rounded", name: "Rounded", def: "smooth symmetrical curve" },
  { key: "natural", name: "Natural", def: "left natural / not shaped" },
  { key: "long", name: "Left long", def: "back intentionally left long (e.g. mullet); no neckline to judge" },
];
export const LINEUPS: Opt[] = [
  { key: "sharp", name: "Sharp line-up", def: "crisp, defined edges at the forehead and temples" },
  { key: "natural", name: "Natural edges", def: "cleaned but soft, natural hairline" },
  { key: "none", name: "No line-up", def: "front not lined up; do not judge the line-up" },
];
export const BEARDS: Opt[] = [
  { key: "none", name: "No beard", def: "no beard" },
  { key: "faded", name: "Faded into sideburn", def: "haircut fade continues smoothly into the beard" },
  { key: "shaped", name: "Shaped beard", def: "beard with defined cheek and neck lines" },
  { key: "full", name: "Full beard", def: "full beard, lightly cleaned" },
];
// Kept so older saved checks still display.
export const CUT_TYPES: Opt[] = [
  { key: "fade", name: "Fade", def: "gradient wraps all the way around the head" }, ...STYLES,
  { key: "other", name: "Other", def: "see notes" },
];

export type Target = {
  focus: FocusKey; cut_type: string | null; height: string | null; compression: string | null;
  finish: string | null; neckline: string | null; notes: string | null;
  lineup_style?: string | null; beard?: string | null;
  photos_clean?: boolean | null;
  step?: string | null; question?: string | null;
};

// Which categories to grade: start from the chosen area, then drop what the
// cut doesn't have (scissor cuts have no skin band; no beard, no beard grades...).
export function categoriesFor(t: Target): string[] {
  let cats = [...FOCUS[t.focus].categories];
  if (t.cut_type === "scissor") {
    cats = cats.filter((c) => !["blend", "dark_spots", "compression", "bottom", "height"].includes(c));
    if (!cats.includes("scissor")) cats.unshift("scissor");
    if (!cats.includes("connection")) cats.push("connection");
  }
  if (t.cut_type === "buzz") cats = cats.filter((c) => !["compression", "scissor", "connection"].includes(c));
  if (t.neckline === "long" || t.cut_type === "mullet") cats = cats.filter((c) => c !== "neckline");
  if (t.lineup_style === "none") cats = cats.filter((c) => c !== "lineup");
  if (t.focus !== "beard" && (!t.beard || t.beard === "none")) cats = cats.filter((c) => !c.startsWith("beard"));
  return cats.length ? cats : ["symmetry"];
}

// Which angles to ask for / suggest: a custom check borrows them from its step.
export function anglesFor(focus: FocusKey, step?: string | null): FocusKey {
  if (focus !== "custom") return focus;
  return getStep(step ?? null)?.uses ?? "custom";
}

const find = (list: Opt[], k: string | null | undefined) => list.find((x) => x.key === k);

// A plain-language description of the target cut for the AI. The user's own words come first and win.
export function describeTarget(t: Target) {
  const picks = [
    ["Style", find(CUT_TYPES, t.cut_type)], ["Height", find(HEIGHTS, t.height)],
    ["Bottom", find(FINISHES, t.finish)], ["Transition", find(COMPRESSIONS, t.compression)],
    ["Neckline", find(NECKLINES, t.neckline)], ["Line-up", find(LINEUPS, t.lineup_style)], ["Beard", find(BEARDS, t.beard)],
  ].filter(([, o]) => o).map(([label, o]) => `${label}: ${(o as Opt).name} (${(o as Opt).def})`);
  const own = t.notes?.trim() ? `The user's own description (this is the source of truth; if a button below conflicts with it, follow these words): "${t.notes.trim()}"\n` : "";
  return `${own}${picks.length ? `Buttons chosen: ${picks.join("; ")}.` : "No buttons chosen: infer the intended style from the photos and the description, and say what you inferred."}`;
}

export function targetLabel(t: Partial<Target>) {
  const style = find(CUT_TYPES, t.cut_type ?? null)?.name;
  return [find(HEIGHTS, t.height ?? null)?.name, find(COMPRESSIONS, t.compression ?? null)?.name?.toLowerCase(), style?.toLowerCase()]
    .filter(Boolean).join(" ") || (t.notes ? t.notes.slice(0, 40) : "");
}
