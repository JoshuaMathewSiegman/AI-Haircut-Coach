import Link from "next/link";
import { notFound } from "next/navigation";
import { createAdminClient } from "@/lib/supabase/admin";
import CutCard, { type Cut } from "@/components/CutCard";

// Public barber page. Read with the server-side admin client, selecting ONLY
// public-safe columns (no client names, notes or private photos).
export default async function PublicBarber({ params }: PageProps<"/b/[handle]">) {
  const { handle } = await params;
  const admin = createAdminClient();
  const { data: profile } = await admin.from("profiles")
    .select("id, handle, display_name, city, bio").eq("handle", handle.toLowerCase()).eq("is_public", true).maybeSingle();
  if (!profile) notFound();

  const { data: cuts } = await admin.from("sessions")
    .select("id, score, created_at, adjusted, cut_type, height, compression, focus, public_cover")
    .eq("user_id", profile.id).eq("is_public", true).eq("saved", true).not("public_cover", "is", null)
    .order("created_at", { ascending: false }).limit(60);
  const scored = (cuts ?? []).filter((c) => c.score != null);
  const avg = scored.length ? Math.round(scored.reduce((a, c) => a + c.score!, 0) / scored.length) : null;
  const pub = (p: string) => admin.storage.from("showcase").getPublicUrl(p).data.publicUrl;

  return (
    <div className="space-y-5">
      <div className="flex items-center gap-4">
        <div className="grid h-16 w-16 place-items-center rounded-full bg-amber-400 text-2xl font-bold text-black">
          {(profile.display_name ?? profile.handle ?? "?")[0].toUpperCase()}
        </div>
        <div>
          <h1 className="text-2xl font-bold">{profile.display_name ?? profile.handle}</h1>
          <p className="text-sm text-neutral-400">@{profile.handle}{profile.city ? ` · ${profile.city}` : ""}</p>
        </div>
      </div>
      {profile.bio && <p className="text-neutral-300">{profile.bio}</p>}
      <div className="flex gap-3">
        <div className="rounded-xl bg-neutral-900 px-4 py-2"><p className="text-xs text-neutral-300">Average AI score</p><p className="text-xl font-bold">{avg ?? "—"}</p></div>
        <div className="rounded-xl bg-neutral-900 px-4 py-2"><p className="text-xs text-neutral-300">Graded cuts</p><p className="text-xl font-bold">{scored.length}</p></div>
      </div>
      {!cuts?.length ? <p className="text-sm text-neutral-500">No public cuts yet.</p> : (
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
          {cuts.map((c) => <CutCard key={c.id} cut={c as Cut} img={pub(c.public_cover!)} showClient={false} />)}
        </div>
      )}
      <div className="space-y-1 rounded-xl border border-neutral-800 p-3 text-xs text-neutral-300">
        <p><span className="font-semibold text-neutral-100">These photos were published by the barber.</span> Each one is a single cover photo they chose to share, with the client&apos;s permission. All other scan photos stay private.</p>
        <p>Scores are AI grades of the cut in the photos against the barber&apos;s own description, not customer reviews. “Re-graded” means the barber corrected the AI (for example, a client&apos;s style choice) and the cut was graded again.</p>
        <p><Link href="/privacy" className="underline">Privacy</Link></p>
      </div>
      <Link href="/barbers" className="text-sm text-amber-400">← Find other barbers</Link>
    </div>
  );
}
