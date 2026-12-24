# AI Haircut Coach — Design Document

**Team:** Joshua Siegman (solo)
**Live app:** https://ai-haircut-coach.vercel.app
**Repository:** https://github.com/JoshuaMathewSiegman/AI-Haircut-Coach
**Built with:** Next.js, Supabase, Stripe (test mode), OpenAI, Google Gemini, GitHub and Vercel

---

## 1. The problem

A haircut is judged from angles the person holding the clippers often can't see, and even when
they can see it, the eye and the camera see it differently. The eye looks at the cut up close, from
one angle at a time, and fills in what it expects to see. A camera sees it the way everyone else
will: from a fresh perspective, at a distance, with every line, dark spot and uneven edge showing.
That's why a cut can look clean in the chair and different in a photo.

**People who cut their own hair** can't see the back of their head at all. Dark spots, a line where
two guard lengths meet, a crooked box-up, or one side sitting higher than the other are easy to miss
in a bathroom mirror and obvious to everyone else. Tutorials teach the steps, but nothing tells you
*after* you cut what you actually got wrong and how to fix it.

**Barbers and stylists** see the cut every day from the chair, but not from the camera's perspective.
The camera gives them a new angle on their own work, and the AI turns it into a clear list of every
adjustment that would make the cut perfect, in seconds. It also keeps a record of their work for
each client.

I run a mobile barbering business (Siggy Fades), so I see both sides: clients who tried to fix their
own fade, and the details barbers check on every cut.

## 2. Who the customers are

| Customer | What they need | Why they'd pay |
|---|---|---|
| **Self-cutters** (mostly men 16–35: students, military, people far from a good barber, people saving $30–40 a cut) | Know what's wrong with the back and sides they can't see, and how to fix it | One bad self-cut costs more than a month of the app |
| **Barbers and stylists** (new barbers, apprentices, mobile barbers) | A fast quality check, a client history, a public portfolio of graded work | Fewer unhappy clients; a visible quality score helps win new clients |
| **People looking for a barber** | Find a barber nearby whose work is consistently good | Free for them; this brings traffic to barbers' public pages |

## 3. What the app does

1. **Sign in with Google.** Each user's checks, photos and clients are private to their account.
2. **Describe the cut** in their own words ("mid drop fade, #0.5 bottom, stretched, beard faded into the
   sideburn"), plus optional buttons: style (13 styles from taper and drop fade to mullet and buzz),
   height, bottom, transition, back neckline, line-up and beard. The user's own words always win.
3. **Choose what to judge:** back only, sides only, the full fade, line-up, top/scissor work, beard,
   the whole haircut, or a **custom / in-progress step**, such as "is my skin line symmetrical?" while
   the cut is still unfinished.
4. **Add photos** in one of two ways:
   - **Photos / video:** take photos with the back camera or pick photos/videos from the library, up to
     30 photos per check. A video is played through once on the phone: the app keeps the sharpest frame from
     each part of the clip (skipping blurry and near-duplicate frames) and re-records a small copy of the
     clip, so the upload stays small.
   - **Real video understanding:** when a video is included, Google's Gemini watches the actual clip, seeing
     blends, dark spots and both sides as the head turns, together with the photos taken from it. The AI
     still points at problems on the photos, so the arrows and circles work the same way. If the video can't
     be processed, the check runs on the photos instead, so it never fails because of the video.
   - **Guided live scan:** the app speaks each instruction, shows a big arrow for which way to turn,
     takes each photo automatically once the camera is steady, and lets the user drop bad photos before
     sending. If the AI needs another angle, it asks for it out loud.
5. **The AI report** (OpenAI vision model for photos; Gemini when there's a video):
   - **How it read the cut**, so the user immediately sees whether it understood what they were going for.
   - **Arrows and circles on the photos** pointing at each problem, with a numbered explanation:
     what's wrong, where (using landmarks like "top of the ear"), the exact fix (tool, guard, motion), and why it matters.
   - Each point is marked **Fix** (a clear technical mistake), **Style choice** (fine to leave if the
     client wants it) or **Worth a look** (might be the photo: no points taken off).
   - **Top adjustments:** the few changes that would improve the cut most, in order.
   - **Left vs right:** both sides' photos next to each other and a row-by-row comparison.
   - For in-progress checks, a straight **✓ Good / ✗ Not yet** answer.
6. **Correct the AI.** Any single point can be marked wrong ("that's loose hair", "intentional",
   "lighting", "it's not there") for a free re-grade. Corrections are saved and shown with the new grade.
7. **Grade book and clients.** Save graded cuts to a photo grade book, filter by client, and open a
   client's history to see every cut and how scores changed over time.
8. **Instagram-ready share card.** One tap makes a before/after image with the style and the AI grade
   (the grade can be hidden) and opens the phone's share sheet, so it goes straight to Instagram,
   Messages or the camera roll.
9. **Public barber page and Find a Barber.** Barbers can publish chosen cuts (one cover photo they pick and the
   score, never the client's name) and appear in a city search ranked by average AI score. Publishing is an
   explicit step with a cover preview, needs the client's photo permission, and can be undone any time. The
   page says plainly that these are photos the barber chose to publish and that an AI score is not a customer review.
10. **Sample report and privacy page, no sign-in needed.** Visitors can open a real sample report (marked-up
   photos, suggested fixes, and what the score measures) and a plain-language privacy page before signing up.

## 4. How the business makes money

| Plan | Price | Who it's for |
|---|---|---|
| Free trial | 5 checks, once, when you sign up | Everyone, to try it |
| Pay as you go | 5 checks for $4.95 ($0.99 each) | Occasional self-cutters |
| Unlimited | $8.99 / month (fair use: 100 checks a month) | Regular self-cutters and barbers |

A check is one AI grade of new photos, so a Re-check with new photos uses a check. Correcting or disputing a
grade is always free. Payments run through **Stripe Checkout** in test mode. The app confirms each payment directly with
Stripe before adding checks or turning on Unlimited, and a payment can never be counted twice.

**Why these prices:**
- Checks are sold in a bundle of 5 rather than one at a time, because Stripe's fixed fee (about 30¢)
  would take a third of a single $0.99 charge.
- The main cost is the AI: roughly 5–40¢ per check, depending on the number of photos (up to 30) and
  whether a video is included. $0.99 per check still leaves a healthy margin, and the Unlimited plan's
  fair-use limit protects against one heavy user costing more than they pay.
- Hosting, the database and sign-in run on free tiers at this size.

**Growth:** public barber pages and graded cuts are shareable, so every barber who publishes their
work advertises the app. "Find a Barber" sends new clients to those barbers, which gives barbers a
reason to stay subscribed.

## 5. How it's built

| Part | Technology | What it does here |
|---|---|---|
| App | Next.js (App Router), TypeScript, Tailwind | Pages, camera, photo markup, API routes |
| Database | Supabase Postgres | Profiles, checks, photos list, AI results, clients, purchases |
| Sign-in | Supabase Auth with Google OAuth | Google accounts only |
| Files | Supabase Storage | `scans` (private photos) and `showcase` (public cover photos) |
| AI | OpenAI Responses API (vision) | Reads the photos, returns a structured JSON report with boxes on photos |
| Video AI | Google Gemini API (File API + generateContent) | Watches the uploaded clip together with its photos and returns the same JSON report; OpenAI is the fallback |
| Payments | Stripe Checkout (test mode) | One-time packs and a monthly subscription |
| Hosting | Vercel, auto-deploy from GitHub | Public URL, server functions for AI and payments |

**Data model (main tables):** `profiles` (credits, plan, public page), `sessions` (one haircut check:
what to judge, the target cut, saved/public status, score), `scans` (the photos sent), `ai_results`
(each report, including re-grades), `clients`, `purchases`.

**Security and privacy:**
- Row Level Security means every user can only read their own data.
- Scores, credits, plans and public status can only be changed by the server, not from the browser.
- Photos live in a private bucket and are shown through links that expire after an hour. Only the
  one cover photo a barber chooses to publish is copied to the public bucket.
- Barbers must confirm their client agreed to photos before a client's cut can be checked or published.
- A plain-language privacy page (/privacy) explains what stays private, what goes public and only when the
  user chooses, how photos are sent to OpenAI and Gemini, and how long things are kept.
- Videos are stored privately next to their photos. The copy sent to Gemini is deleted from Google's side
  right after the check.
- Deleting a check deletes its photos and video. Secret keys live only in Vercel's settings, never in the code.

**The grading standard** is written in plain barber language in `src/lib/spec.ts`, covering what
counts as a dark spot versus a shadow, what compressed versus stretched means, and what a clean box-up
looks like. The AI grades against that standard and the user's own description.

## 6. The grade is a guide, not the goal

The point of the app is a better haircut, not a perfect score. When I used it on my own haircut, the
adjustments it pointed out helped me give myself the best haircut I've ever had. The number was the
least useful part.

A photo can't capture everything about how a haircut looks in person: how the hair sits, differences
in density, cowlicks, the light and the camera angle all change what the camera sees. In testing, the
same haircut got a different grade when I switched cameras or made the light brighter, and sometimes
the AI marked something as off that I knew was fine. So the app is designed around that:

- **Adjustments come first, the grade second.** The report leads with what to fix and where. The grade
  is labeled "a guide, not the goal."
- **Points only come off for clear, real mistakes.** Anything that might just be the photo is shown as
  "Worth a look", with no points taken off. Tiny details nobody would notice at normal talking distance
  cost nothing, and a clean, client-ready cut should score in the 90s.
- **Every point can be corrected.** If the AI is wrong ("that's loose hair", "that's the lighting",
  "intentional"), one tap re-grades it, and those corrections are saved to keep improving the standard.
- **The circles are approximate.** They land in the right area but aren't pixel-perfect, so the
  location is always written out too.
- **It's honest about what it couldn't see.** Missing angles are listed instead of guessed.

## 7. Future versions

1. **Barber Pro and barber schools.** A higher tier ($24.99/month) with team accounts, a dashboard of
   every student's or employee's results over time, and practice assignments checked by the AI. One
   barber-school license is worth hundreds of individual users.
2. **Learning from barbers' corrections.** Every "this isn't right" correction is already saved. These
   become a growing set of examples in barbers' own words, used to sharpen the grading standard, make
   grades more consistent across lighting and angles, and eventually measure and publish the AI's accuracy.
3. **Real-time coaching while cutting.** Video checks already use Gemini to watch real video. The next step
   is Gemini's Live API, which streams the camera to the AI so it can speak up the moment a line or dark spot
   appears, instead of after the cut.
4. **Booking from public pages.** A "book this barber" button on public barber pages and in Find a
   Barber, with the app earning a small fee per booking.
5. **A smart tri-fold mirror.** A large tri-fold mirror with cameras built in at the angles that matter
   (back, both sides, the nape) and built-in even lighting, with the whole app and AI check running inside
   it. You cut, glance at the mirror, and it shows the back of your head with the adjustments marked,
   with no phone to prop up and no lighting to fix. It also becomes a premium product for barbershops.
