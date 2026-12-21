import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { getUser } from "@/lib/supabase/server";
import CutCard, { type Cut } from "@/components/CutCard";

// One client's history: every cut, oldest score → newest, and a button to add the next one.
export default async function ClientPage({ params }: PageProps<"/clients/[id]">) {
  const { id } = await params;
  const { supabase, user } = await getUser();
  if (!user) redirect("/login");

  const [{ data: client }, { data: cuts }] = await Promise.all([
    supabase.from("clients").select("*").eq("id", id).single(),
    supabase.from("sessions").select("*").eq("client_id", id).order("created_at", { ascending: false }),
  ]);
  if (!client) notFound();

  const paths = (cuts ?? []).map((c) => c.cover_path).filter(Boolean) as string[];
  const { data: signed } = paths.length
    ? await supabase.storage.from("scans").createSignedUrls(paths, 3600)
    : { data: [] as { path: string | null; signedUrl: string }[] };
  const urlFor = (p: string | null) => signed?.find((s) => s.path === p)?.signedUrl ?? null;
  const scores = (cuts ?? []).filter((c) => c.score != null).slice().reverse().map((c) => c.score);

  return (
    <div className="space-y-5">
      <Link href="/book" className="text-sm text-neutral-400">← Grade book</Link>
      <div>
        <p className="text-sm text-amber-400">Client</p>
        <h1 className="text-2xl font-bold">{client.name}</h1>
        <p className="text-sm text-neutral-400">
          {cuts?.length ?? 0} cuts{scores.length > 1 ? ` · scores ${scores.join(" → ")}` : ""}
        </p>
      </div>
      <Link href={`/check/new?client=${client.id}`} className="block rounded-xl bg-amber-400 px-5 py-3 text-center font-semibold text-black">
        + New cut for {client.name}
      </Link>
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
        {cuts?.map((c) => <CutCard key={c.id} cut={c as Cut} img={urlFor(c.cover_path)} href={`/check/${c.id}`} showClient={false} />)}
      </div>
    </div>
  );
}
