// The haircut the AI grades against. Josh (a working barber) writes what
// "clean" means for each style; the AI uses this as its grading standard.

export type Style = { key: string; name: string; standard: string };

export const STYLES: Style[] = [
  { key: "low_taper", name: "Low taper fade", standard: "Fade only at the sideburns and nape, below the top of the ear. Short, smooth gradient with no visible bands; length kept on the sides above it." },
  { key: "mid_fade", name: "Mid fade", standard: "Gradient starts around the temple line and wraps evenly around the head at the same height on both sides and the back. No lines between guard lengths, no dark patches." },
  { key: "high_fade", name: "High fade", standard: "Fade climbs to the parietal ridge; strong contrast with the top. Transition at the ridge must be blended, not a shelf." },
  { key: "skin_fade", name: "Skin / bald fade", standard: "Lowest band down to skin, then a smooth progression. Skin band the same height all around; no shadow lines or patchy dark spots in the transition." },
  { key: "scissor_cut", name: "Scissor cut / taper", standard: "Mostly scissor work: even length on top, sides tapered with scissor-over-comb, no steps, holes or choppy weight lines; both sides balanced." },
  { key: "crew", name: "Crew cut", standard: "Short tapered sides and back, slightly longer top cut even; ridge corners blended, no shelf." },
];

export const NECKLINES = [
  { key: "box_up", name: "Box-up (squared)", standard: "Back neckline cut square: straight, level horizontal line with sharp, symmetrical corners, centered on the spine." },
  { key: "taper", name: "Tapered", standard: "Back neckline fades out to skin naturally with no hard line; even on both sides." },
  { key: "rounded", name: "Rounded", standard: "Back neckline is a smooth, symmetrical curve, centered." },
];

export const getStyle = (k: string) => STYLES.find((s) => s.key === k);
export const getNeckline = (k: string) => NECKLINES.find((n) => n.key === k);
