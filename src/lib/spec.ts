// What the user wants judged and what the cut is supposed to be.
// Everything the AI grades against lives here, in plain barber language,
// so Josh can tune the standard without touching the AI code.

export type FocusKey = "back" | "sides" | "fade_all" | "lineup" | "top" | "whole" | "custom";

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
    categories: ["blend", "dark_spots", "height", "compression", "neckline", "lineup", "scissor", "symmetry"],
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

export const CUT_TYPES = [
  { key: "taper", name: "Taper", def: "Short only at the sideburns and nape (the edges); the rest of the sides keep length." },
  { key: "fade", name: "Fade", def: "Gradient wraps all the way around the head." },
  { key: "scissor", name: "Scissor cut", def: "Mostly scissor work, no clipper fade." },
  { key: "other", name: "Other", def: "See notes." },
];
export const HEIGHTS = [
  { key: "low", name: "Low", def: "starts just above the ear / low on the nape" },
  { key: "mid", name: "Mid", def: "starts around the temple line" },
  { key: "high", name: "High", def: "starts at the parietal ridge (top corner of the head)" },
];
export const COMPRESSIONS = [
  { key: "compressed", name: "Compressed", def: "short, tight transition over a small area" },
  { key: "standard", name: "Standard", def: "medium transition" },
  { key: "stretched", name: "Stretched", def: "long, gradual transition over a large area" },
];
export const FINISHES = [
  { key: "skin", name: "Skin / bald", def: "bottom taken to skin" },
  { key: "shadow", name: "Shadow", def: "bottom at #0–#0.5, still a shadow of hair" },
  { key: "guard", name: "Guard", def: "bottom at #1 or longer" },
];
export const NECKLINES = [
  { key: "box_up", name: "Box-up", def: "squared, straight and level with sharp matching corners" },
  { key: "taper", name: "Tapered", def: "fades out to skin with no hard line" },
  { key: "rounded", name: "Rounded", def: "smooth symmetrical curve" },
  { key: "natural", name: "Natural", def: "left natural / not shaped" },
];

export type Target = {
  focus: FocusKey; cut_type: string; height: string | null; compression: string | null;
  finish: string | null; neckline: string; notes: string | null;
  step?: string | null; question?: string | null;
};

// Which angles to ask for / suggest: a custom check borrows them from its step.
export function anglesFor(focus: FocusKey, step?: string | null): FocusKey {
  if (focus !== "custom") return focus;
  return getStep(step ?? null)?.uses ?? "custom";
}

const find = (list: { key: string; name: string; def: string }[], k: string | null) => list.find((x) => x.key === k);

// A plain-language description of the target cut for the AI.
export function describeTarget(t: Target) {
  const parts = [
    find(CUT_TYPES, t.cut_type),
    find(HEIGHTS, t.height),
    find(COMPRESSIONS, t.compression),
    find(FINISHES, t.finish),
  ].filter(Boolean).map((x) => `${x!.name} (${x!.def})`);
  const neck = find(NECKLINES, t.neckline);
  return `${parts.join(", ")}. Neckline: ${neck ? `${neck.name} (${neck.def})` : "n/a"}.${t.notes ? ` Notes from the user: ${t.notes}` : ""}`;
}

export function targetLabel(t: Partial<Target>) {
  return [find(HEIGHTS, t.height ?? null)?.name, find(COMPRESSIONS, t.compression ?? null)?.name?.toLowerCase(),
    find(CUT_TYPES, t.cut_type ?? null)?.name?.toLowerCase()].filter(Boolean).join(" ");
}
