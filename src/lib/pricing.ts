// Pricing (Stripe test mode):
//  - 5 free checks, once, for every new account
//  - A check = one AI grade of new photos (a Re-check uses one). Correcting / disputing a grade is free.
//  - Pay as you go: 5 checks for $4.95 ($0.99 each, bundled so card fees hit once)
//  - Unlimited: $8.99 / month (fair use: 100 checks per 30 days)
export const PACK = { credits: 5, amount_cents: 495, name: "5 AI haircut checks" };
export const UNLIMITED = { amount_cents: 899, name: "AI Haircut Coach Unlimited", fairUse: 100 };
export type PlanKey = "pack" | "unlimited";
