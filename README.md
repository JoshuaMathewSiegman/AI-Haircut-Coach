# AI Haircut Coach

Cut your own hair with a live AI coach. Built for the Siggy Fades finger shear.

**Stack:** Next.js (App Router) · Supabase (Postgres, Google Auth, Storage) · OpenAI (vision + image) · Stripe (test mode) · Vercel

## How it works
1. **360 scan** — the phone camera records a slow turn; 8 frames go to private Supabase Storage.
2. **AI reading + cut map** — OpenAI vision reads the current cut and personalizes a fixed, barber-written cut map for the chosen style (and the user's shear hand).
3. **Check scan** — hair raised, second 360; the AI flags dark spots and long hairs and scores fade, line-up, box-up and symmetry.
4. **AI Cut Pass** — first haircut free, then $4.99 for 3 via Stripe Checkout.

## Setup
- Database: run `supabase/migrations/0001_init.sql` in the Supabase SQL editor.
- Environment variables: see `.env.example` (set real values in Vercel, never in git).
- Test payment card: `4242 4242 4242 4242`, any future date, any CVC.

See `docs/DESIGN.md` for the design document.
