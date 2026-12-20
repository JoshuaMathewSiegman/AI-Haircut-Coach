// Two customers, two packs (Stripe test mode). One credit = one completed AI check.
export const PACKS = {
  self: { credits: 5, amount_cents: 499, name: "Self-Cut Pack — 5 AI checks" },
  pro: { credits: 30, amount_cents: 1999, name: "Barber Pro Pack — 30 AI checks" },
} as const;
export type PackKey = keyof typeof PACKS;
