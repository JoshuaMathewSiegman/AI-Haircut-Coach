import Link from "next/link";
import { redirect } from "next/navigation";
import { getUser } from "@/lib/supabase/server";
import CutCard, { type Cut } from "@/components/CutCard";

// Grade book: a private collage of every saved haircut, filterable by client.
export default async function GradeBook({ searchParams }: PageProps<"/book">) {
  const { supabase, user } = await getUser();
  if (!user) redirect("/login");
  const sp = await searchParams;
  const clientFilter = typeof sp.client === "string" ? sp.client : null;

  let q = supabase.from("sessions").select("*").eq("saved", true).order("created_at", { ascending: false });
  if (clientFilter === "self") q = q.eq("audience", "self");
  else if (clientFilter) q = q.eq("client_id", clientFilter);
  const [{ data: cuts }, { data: clients }] = await Promise.all([
    q, supabase.from("clients").select("id, name").order("name"),
  ]);

  const paths = (cuts ?? []).map((c) => c.cover_path).filter(Boolean) as string[];
  const { data: signed } = paths.length
    ? await supabase.storage.from("scans").createSignedUrls(paths, 3600)
    : { data: [] as { path: string | null; signedUrl: string }[] };
  const urlFor = (p: string | null) => signed?.find((s) => s.path === p)?.signedUrl ?? null;
  const avg = cuts?.length ? Math.round(cuts.reduce((a, c) => a + (c.score ?? 0), 0) / cuts.length) : null;

  const chip = (on: boolean) => `shrink-0 rounded-full px-3 py-1.5 text-sm ${on ? "bg-amber-400 text-black" : "border border-neutral-700"}`;
  return (
    <div className="space-y-5">
      <div className="flex items-end justify-between">
        <div>
          <h1 className="text-2xl font-bold">Grade book</h1>
          <p className="text-sm text-neutral-400">{cuts?.length ?? 0} cuts{avg != null ? ` · average ${avg}` : ""}</p>
        </div>
        <Link href="/check/new" className="rounded-xl bg-amber-400 px-4 py-2 text-sm font-semibold text-black">New check</Link>
      </div>

      <div className="flex gap-2 overflow-x-auto pb-1">
        <Link href="/book" className={chip(!clientFilter)}>All</Link>
        <Link href="/book?client=self" className={chip(clientFilter === "self")}>My own</Link>
        {clients?.map((c) => (
          <Link key={c.id} href={`/book?client=${c.id}`} className={chip(clientFilter === c.id)}>{c.name}</Link>
        ))}
      </div>
      {clientFilter && clientFilter !== "self" && (
        <Link href={`/clients/${clientFilter}`} className="text-sm text-amber-400">Open client history →</Link>
      )}

      {!cuts?.length ? (
        <p className="text-sm text-neutral-500">Nothing saved yet. After a grade, tap “Save to grade book”.</p>
      ) : (
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
          {cuts.map((c) => <CutCard key={c.id} cut={c as Cut} img={urlFor(c.cover_path)} href={`/check/${c.id}`} />)}
        </div>
      )}
    </div>
  );
}
