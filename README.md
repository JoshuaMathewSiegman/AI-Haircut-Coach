# AI Haircut Coach

AI quality checks for haircuts, for people who cut their own hair and for barbers and stylists.
Point a phone at a haircut (photos, video or a guided live scan) and the AI shows, on the photo,
what to fix, marked on the photo, with a suggested fix for each point.

**Live app:** https://ai-haircut-coach.vercel.app

**Stack:** Next.js (App Router) · Supabase (Postgres, Google sign-in, Storage) · OpenAI vision · Google Gemini (video) · Stripe (test mode) · Vercel

## Features
- **Describe the cut** in your own words, plus optional details (style, height, bottom, transition, neckline, line-up, beard).
- **Choose what to judge:** back only, sides only, full fade, line-up, top, beard, whole haircut, or a custom / in-progress step (e.g. "is my skin line symmetrical?").
- **Photos / video upload** (frames pulled from video on the phone) or a **guided live scan** (voice, arrows, auto-capture when steady, review before sending).
- **Report:** how the AI read the cut, arrows on the photos, Path to 100, fix vs style choice, left-vs-right comparison.
- **Correct the AI** point by point (loose hair, intentional, lighting…) for a free re-grade.
- **Grade book**, **clients with history**, **public barber pages** and **Find a barber**.
- **Payments:** 5 free checks (once), then 5 for $4.95 or Unlimited $8.99/month (Stripe test mode).
- **Video:** up to 30 photos per check; with a video, Google Gemini watches the clip (OpenAI grades photos and is the fallback).
- **Public pages:** sample report at /sample and a privacy page at /privacy, no sign-in needed.

## Project layout
- `src/app` — pages and API routes (`api/check` grading, `api/dispute` re-grade, `api/save`, `api/checkout`).
- `src/lib/ai.ts` — prompts and OpenAI calls. `src/lib/gemini.ts` — video checks with Gemini. `src/lib/spec.ts` — the grading standard in barber language.
- `supabase/migrations` — database schema, security rules and storage buckets, in order.
- `docs/DESIGN.md` — design document.

## Setup
- Run the SQL files in `supabase/migrations/` in order.
- Environment variables: see `.env.example` (real values live in Vercel, never in git).
- Test card: `4242 4242 4242 4242`, any future date, any CVC.
