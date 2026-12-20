// Cut map templates. Each style is a fixed, ordered list of sections a barber
// would actually cut. The AI does not invent sections — it picks the template
// for the chosen style and personalizes guard sizes and notes from the scan.
// (Section order and guard numbers will be tuned from Josh's own haircut notes.)

export type Zone =
  | "top"
  | "crown"
  | "left_side"
  | "right_side"
  | "back"
  | "nape"
  | "lineup";

export type CutSection = {
  id: string;
  name: string;
  zone: Zone;
  tool: "clipper" | "finger_shear" | "trimmer";
  guard?: string;          // e.g. "#2", "#1.5", "open lever"
  direction: string;       // which way to move the tool
  tip: string;
  symmetryCheck?: boolean; // compare left vs right / back evenness after this step
};

export type Style = {
  key: string;
  name: string;
  description: string;
  sections: CutSection[];
};

const lineup: CutSection = {
  id: "lineup",
  name: "Line-up and box-up",
  zone: "lineup",
  tool: "trimmer",
  direction: "Edge around the ears, then square the back neckline",
  tip: "Mount the finger shear on your back hand: the plate gives a level reference so the box-up stays straight and centered.",
  symmetryCheck: true,
};

export const STYLES: Style[] = [
  {
    key: "low_taper",
    name: "Low taper fade",
    description: "Short at the sideburns and nape only, length kept on the sides and top.",
    sections: [
      { id: "top", name: "Top length", zone: "top", tool: "finger_shear", direction: "Lift hair between fingers, trim front to back", tip: "Take the same amount from each section; check the fringe last." },
      { id: "sides", name: "Sides bulk", zone: "left_side", tool: "clipper", guard: "#3", direction: "Upward, stop below the temple", tip: "Do the left and right sides with the same number of passes.", symmetryCheck: true },
      { id: "back", name: "Back bulk", zone: "back", tool: "clipper", guard: "#3", direction: "Upward, stop at the occipital bone", tip: "Use the side mirror panels or a second phone." },
      { id: "taper", name: "Taper at sideburns and nape", zone: "nape", tool: "clipper", guard: "#1 → #2", direction: "Short flicking strokes out of the hair", tip: "Keep the taper below the top of the ear.", symmetryCheck: true },
      { id: "crown", name: "Crown blend", zone: "crown", tool: "finger_shear", direction: "Point-cut lifted hair", tip: "The crown is where dark spots hide; check it in the scan." },
      lineup,
    ],
  },
  {
    key: "mid_fade",
    name: "Mid skin fade",
    description: "Fades to skin with the blend at mid-head, around the temple line.",
    sections: [
      { id: "top", name: "Top length", zone: "top", tool: "finger_shear", direction: "Lift hair between fingers, trim front to back", tip: "Decide top length before you fade so the blend matches." },
      { id: "guide", name: "Guideline", zone: "left_side", tool: "clipper", guard: "#1", direction: "Draw a level line around the head at the temple", tip: "Use the level line in the app so both sides match.", symmetryCheck: true },
      { id: "bulk", name: "Below guide", zone: "back", tool: "clipper", guard: "#0.5 → open lever", direction: "Upward to the guideline", tip: "Work left, back, right in the same order every time." },
      { id: "skin", name: "Skin band", zone: "nape", tool: "clipper", guard: "no guard / foil", direction: "Lowest band only", tip: "Keep the skin band the same height all the way around.", symmetryCheck: true },
      { id: "blend", name: "Blend the fade", zone: "back", tool: "clipper", guard: "#1.5, #2", direction: "Flick out at the line between bands", tip: "This is the step the AI check grades most strictly." },
      { id: "crown", name: "Crown and top transition", zone: "crown", tool: "finger_shear", direction: "Point-cut over the guide", tip: "Lift with the comb before cutting." },
      lineup,
    ],
  },
  {
    key: "high_fade",
    name: "High fade",
    description: "Fade climbs high on the head; strong contrast with the top.",
    sections: [
      { id: "top", name: "Top length", zone: "top", tool: "finger_shear", direction: "Lift hair between fingers, trim front to back", tip: "Leave enough length on top for the contrast." },
      { id: "guide", name: "High guideline", zone: "left_side", tool: "clipper", guard: "#1", direction: "Line at the parietal ridge", tip: "Check the guide is level front to back.", symmetryCheck: true },
      { id: "bulk", name: "Sides and back", zone: "back", tool: "clipper", guard: "#0.5", direction: "Upward to the guide", tip: "Same order every time: left, back, right." },
      { id: "blend", name: "Blend", zone: "back", tool: "clipper", guard: "#1 → #2", direction: "Flick out at band lines", tip: "Raise the hair with your hand to spot lines." , symmetryCheck: true },
      lineup,
    ],
  },
  {
    key: "crew",
    name: "Crew cut",
    description: "Short tapered sides, slightly longer top cut even.",
    sections: [
      { id: "sides", name: "Sides and back", zone: "left_side", tool: "clipper", guard: "#2", direction: "Upward all around", tip: "Even passes on both sides.", symmetryCheck: true },
      { id: "top", name: "Top", zone: "top", tool: "clipper", guard: "#4", direction: "Against the grain front to back", tip: "Blend the ridge with the finger shear." },
      { id: "ridge", name: "Blend the ridge", zone: "crown", tool: "finger_shear", direction: "Point-cut corners of the head shape", tip: "Lift with the comb, cut what sticks out." },
      lineup,
    ],
  },
];

export function getStyle(key: string): Style | undefined {
  return STYLES.find((s) => s.key === key);
}
