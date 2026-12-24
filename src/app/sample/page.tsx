import Link from "next/link";
import { notFound } from "next/navigation";
import { createAdminClient } from "@/lib/supabase/admin";
import Report from "@/components/Report";
import type { CheckReport } from "@/lib/ai";
import { SAMPLE_SESSION_ID } from "@/lib/sample";

export const metadata = { title: "Sample report · AI Haircut Coach" };
export const dynamic = "force-dynamic"; // photo links are short-lived, so build them per visit

// A real report anyone can open without signing in: the marked-up photos,
// the suggested fixes and what the score means.
export default async function Sample() {
  const admin = createAdminClient();
  const [{ data: session }, { data: result }] = await Promise.all([
    admin.from("sessions").select("notes").eq("id", SAMPLE_SESSION_ID).maybeSingle(),
    admin.from("ai_results").select("result").eq("session_id", SAMPLE_SESSION_ID).eq("kind", "check")
      .order("created_at", { ascending: false }).limit(1).maybeSingle(),
  ]);
  const report = result?.result as CheckReport | undefined;
  if (!report) notFound();
  const paths = report.frame_paths ?? [];
  const { data: signed } = paths.length ? await admin.storage.from("scans").createSignedUrls(paths, 3600) : { data: [] };
  const photos = (signed ?? []).map((d) => d.signedUrl ?? "");

  return (
    <div className="space-y-5">
      <div className="space-y-2">
        <p className="text-sm font-medium uppercase tracking-widest text-amber-400">Sample report</p>
        <h1 className="text-2xl font-bold">A real check of a real haircut</h1>
        <p className="text-sm text-neutral-300">
          This is Josh&apos;s own self-cut. Each check can use up to 30 photos or a video, which the AI watches itself. This is the same report you&apos;d get: the AI&apos;s read of the
          cut, each problem marked on the photo with a suggested fix, and the steps that would improve it most.
        </p>
        {session?.notes && <p className="text-sm text-neutral-300"><span className="text-neutral-100">What he was going for:</span> “{session.notes.trim()}”</p>}
      </div>

      <div className="space-y-2 rounded-2xl border border-neutral-800 p-4 text-sm text-neutral-300">
        <p className="font-semibold text-neutral-100">What the score measures</p>
        <p>How close the cut in these photos is to what the person described, judged on the blend, dark spots, height,
          transition, bottom, neckline and left-vs-right. 92–100 is clean and client-ready, 85–91 good with a couple of
          touch-ups. Points only come off for clear mistakes: things that might just be the light are marked
          <span className="text-neutral-100"> Worth a look</span> with no points off, and a deliberate
          <span className="text-neutral-100"> Style choice</span> is labeled as fine to leave. Light and camera angle can move the score a few points, so the fixes matter more than the number.</p>
      </div>

      <Report report={report} photoUrls={photos} />

      <div className="space-y-3 rounded-2xl border border-amber-400/40 p-5 text-center">
        <p className="font-semibold">Want this for your own cut?</p>
        <p className="text-sm text-neutral-300">5 free checks when you sign up. Your photos stay private unless you choose to publish one.</p>
        <Link href="/login?next=/check/new" className="inline-block rounded-xl bg-amber-400 px-5 py-3 font-semibold text-black">Sign in with Google to try it</Link>
        <p className="text-xs text-neutral-300"><Link href="/" className="underline">Back to the homepage</Link> · <Link href="/privacy" className="underline">Privacy</Link></p>
      </div>
    </div>
  );
}
