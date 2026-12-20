# AI Haircut Coach

AI quality checks for haircuts, for people who cut their own hair and for barbers and stylists.

**Stack:** Next.js (App Router) · Supabase (Postgres, Google Auth, Storage) · OpenAI vision · Stripe (test mode) · Vercel

## How it works
- **Live scan:** the phone camera captures a guided pass around the head. The AI either grades it or asks for specific extra angles (e.g. "tilt your head down so I can see the nape"), up to 3 rounds.
- **Upload:** photos or a video (frames are extracted on the phone).
- **Report:** overall score plus fade, back neckline (box-up / taper / rounded), line-up, scissor work and symmetry, with flags for dark spots, lines and long hairs, each with a location and a fix.
- **Check again** after fixing to see before → after.
- **Barber mode:** client name + photo consent, history per client.
- **Payments:** 2 free checks, then Stripe Checkout packs ($4.99 for 5, $19.99 for 30).

## Setup
- Database: run the files in `supabase/migrations/` in order in the Supabase SQL editor.
- Environment variables: see `.env.example` (real values live in Vercel, never in git).
- Test card: `4242 4242 4242 4242`, any future date, any CVC.
