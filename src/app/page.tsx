import Link from "next/link";
import { getUser } from "@/lib/supabase/server";
import SignInButton from "@/components/SignInButton";

const STEPS = [
  { n: "1", t: "360 scan", d: "Turn slowly in front of your phone. The AI reads your current cut and shows what the new style will look like." },
  { n: "2", t: "Cut map", d: "A section-by-section plan for your head: which guard, which direction, where to use the finger shear." },
  { n: "3", t: "Check scan", d: "Lift your hair and scan again. The AI flags dark spots, long hairs and grades your fade, line-up and box-up." },
];

export default async function Home() {
  const { user } = await getUser();
  return (
    <div className="space-y-12 py-6">
      <section className="space-y-5">
        <p className="text-sm font-medium uppercase tracking-widest text-amber-400">by Siggy Fades</p>
        <h1 className="text-4xl font-bold leading-tight sm:text-5xl">
          A barber in your phone for the back of your head.
        </h1>
        <p className="text-lg text-neutral-300">
          Self-cuts go wrong where you can&apos;t see: the back, the fade blend, the box-up. AI Haircut Coach watches
          through your camera, maps every section, and checks your work. Pair it with the Siggy Fades finger
          shear for a symmetrical back you can cut yourself.
        </p>
        {user ? (
          <Link href="/dashboard" className="inline-block rounded-xl bg-amber-400 px-5 py-3 font-semibold text-black">
            Go to my cuts →
          </Link>
        ) : (
          <SignInButton />
        )}
        <p className="text-sm text-neutral-500">First coached haircut free. Then $4.99 for 3.</p>
      </section>

      <section className="grid gap-4 sm:grid-cols-3">
        {STEPS.map((s) => (
          <div key={s.n} className="rounded-2xl border border-neutral-800 p-5">
            <div className="mb-3 grid h-8 w-8 place-items-center rounded-full bg-amber-400 font-bold text-black">{s.n}</div>
            <h3 className="font-semibold">{s.t}</h3>
            <p className="mt-1 text-sm text-neutral-400">{s.d}</p>
          </div>
        ))}
      </section>

      <section className="rounded-2xl border border-neutral-800 p-5">
        <h2 className="font-semibold">The finger shear</h2>
        <p className="mt-1 text-sm text-neutral-400">
          Real 2.5&quot; shears mounted on a plate worn between your pointer and middle fingers, closed with your
          pointer. Your hand becomes a steady, level guide, so the back and the box-up come out even. Set up which
          hand you wear it on, and the coach tailors every instruction to it.
        </p>
      </section>
    </div>
  );
}
