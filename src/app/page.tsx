import Link from "next/link";
import { redirect } from "next/navigation";
import { Camera, ScanEye, Scissors } from "lucide-react";
import { getUser } from "@/lib/supabase/server";
import SignInButton from "@/components/SignInButton";
import { FileSearch } from "lucide-react";

const CHECKS = [
  ["Fade", "Dark spots, visible lines between guards, an uneven blend height."],
  ["Box-up / taper", "Is the back neckline level, centered, with matching corners?"],
  ["Line-up", "Clean, symmetrical edges at the front, temples and ears."],
  ["Scissor work", "Steps, holes and choppy weight lines on top."],
  ["Symmetry", "Left side vs right side, the thing you can't see yourself."],
];

const HOW = [
  { Icon: Camera, t: "Show it the cut", d: "Take a few photos, a short video, or let the live scan guide you around the head." },
  { Icon: ScanEye, t: "The AI sees what you can't", d: "Your eye sees the cut up close. The camera sees it the way everyone else will." },
  { Icon: Scissors, t: "Fix it, step by step", d: "Arrows on the photo show every adjustment, with the guard and motion to fix it." },
];

// Signed-in people go straight to their home screen; the landing page is for
// new visitors (and stays reachable from Home → "How it works").
export default async function Home({ searchParams }: PageProps<"/">) {
  const { user } = await getUser();
  const sp = await searchParams;
  if (user && sp.about === undefined) redirect("/dashboard");
  return (
    <div className="space-y-12 py-6">
      <section className="space-y-5">
        <p className="text-sm font-medium uppercase tracking-widest text-amber-400">by Siggy Fades</p>
        <h1 className="text-gradient text-4xl font-bold leading-tight sm:text-5xl">A second pair of barber&apos;s eyes on every cut.</h1>
        <p className="text-lg text-neutral-300">
          Point your camera at a haircut. The AI flags likely dark spots, blend lines and uneven edges, marks them on
          the photo, and suggests the guard and motion to fix each one. If a photo is too dark or the angle is off,
          it tells you what to retake.
        </p>
        <div className="flex flex-wrap items-center gap-3">
          {user ? (
            <Link href="/dashboard" className="inline-block rounded-xl bg-amber-400 px-5 py-3 font-semibold text-black">Back to my home →</Link>
          ) : (
            <SignInButton />
          )}
          <SampleButton />
        </div>
        <p className="text-sm text-neutral-300">
          5 free checks when you sign up (one time). Then 5 checks for $4.95 ($0.99 each) or unlimited for $8.99/month.
          A Re-check with new photos uses a check; correcting a grade is always free.
        </p>
      </section>

      <section className="space-y-3">
        <h2 className="text-xl font-semibold">How it works</h2>
        <div className="grid gap-3 sm:grid-cols-3">
          {HOW.map(({ Icon, t, d }, i) => (
            <div key={t} className="rounded-2xl border border-neutral-800 p-5">
              <div className="mb-3 flex items-center gap-2">
                <span className="grid h-9 w-9 place-items-center rounded-full bg-amber-400 text-black"><Icon size={18} /></span>
                <span className="text-xs text-neutral-300">Step {i + 1}</span>
              </div>
              <h3 className="font-semibold">{t}</h3>
              <p className="mt-1 text-sm text-neutral-300">{d}</p>
            </div>
          ))}
        </div>
      </section>

      <section className="grid gap-4 sm:grid-cols-2">
        <div className="rounded-2xl border border-neutral-800 p-5">
          <h3 className="font-semibold">Cutting your own hair</h3>
          <p className="mt-1 text-sm text-neutral-300">
            You can&apos;t see the back. The coach can. Scan, fix what it flags, scan again until it&apos;s clean.
          </p>
        </div>
        <div className="rounded-2xl border border-neutral-800 p-5">
          <h3 className="font-semibold">Barbers and stylists</h3>
          <p className="mt-1 text-sm text-neutral-300">
            A quick quality check before the client leaves the chair, and a history of your work per client.
          </p>
        </div>
      </section>

      <section>
        <h2 className="mb-3 font-semibold">What it checks</h2>
        <div className="grid gap-2 sm:grid-cols-2">
          {CHECKS.map(([t, d]) => (
            <div key={t} className="rounded-xl bg-neutral-900 p-4">
              <p className="font-medium">{t}</p>
              <p className="text-sm text-neutral-300">{d}</p>
            </div>
          ))}
        </div>
      </section>

      <section className="grid gap-4 sm:grid-cols-2">
        <div className="rounded-2xl border border-neutral-800 p-5">
          <h3 className="font-semibold">Live scan</h3>
          <p className="mt-1 text-sm text-neutral-300">The AI talks you around the head and asks for more angles when it isn&apos;t sure, like tilting down to show the nape.</p>
        </div>
        <div className="rounded-2xl border border-neutral-800 p-5">
          <h3 className="font-semibold">Upload</h3>
          <p className="mt-1 text-sm text-neutral-300">Already have photos or a video? Drop them in and get the same report. With a video, the AI watches the clip itself.</p>
        </div>
      </section>

      <section className="space-y-3 rounded-2xl border border-neutral-800 p-5 text-center">
        <h2 className="text-xl font-semibold">See it before you sign up</h2>
        <p className="text-sm text-neutral-300">A real check of a real haircut: the marked-up photos, the suggested fixes and what the score means.</p>
        <div className="flex flex-wrap justify-center gap-3">
          <SampleButton />
          {!user && <SignInButton />}
        </div>
        <p className="text-xs text-neutral-300"><Link href="/privacy" className="underline">How your photos and data are handled</Link></p>
      </section>
    </div>
  );
}

function SampleButton() {
  return (
    <Link href="/sample" className="inline-flex items-center gap-2 rounded-xl border border-amber-400/60 px-5 py-3 font-semibold text-amber-300 hover:bg-amber-400/10">
      <FileSearch size={18} /> View a sample report
    </Link>
  );
}
