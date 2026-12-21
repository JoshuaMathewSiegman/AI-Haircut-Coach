import { notFound, redirect } from "next/navigation";
import { getUser } from "@/lib/supabase/server";
import { FOCUS, NECKLINES, targetLabel, type FocusKey } from "@/lib/spec";
import type { CheckReport } from "@/lib/ai";
import Report from "@/components/Report";
import CheckRunner from "@/components/CheckRunner";

export default async function CheckPage({ params }: PageProps<"/check/[id]">) {
  const { id } = await params;
  const { supabase, user } = await getUser();
  if (!user) redirect("/login");

  const [{ data: session }, { data: results }] = await Promise.all([
    supabase.from("sessions").select("*").eq("id", id).single(),
    supabase.from("ai_results").select("*").eq("session_id", id).eq("kind", "check")
      .order("created_at", { ascending: false }),
  ]);
  if (!session) notFound();
  const focus = (session.focus in FOCUS ? session.focus : "whole") as FocusKey;
  const reports = (results ?? []).map((r) => ({ id: r.id as string, report: r.result as CheckReport }))
    .filter((r) => Array.isArray(r.report?.categories));
  const [latest, ...earlier] = reports;

  // Short-lived links to the photos each report was graded on, so flags can be drawn on them.
  const allPaths = [...new Set(reports.flatMap((r) => r.report.frame_paths ?? []))];
  const signed = allPaths.length
    ? (await supabase.storage.from("scans").createSignedUrls(allPaths, 60 * 60)).data ?? []
    : [];
  const urlFor = new Map(signed.filter((x) => x.signedUrl).map((x) => [x.path, x.signedUrl]));
  const photos = (r: CheckReport) => (r.frame_paths ?? []).map((p) => urlFor.get(p) ?? "");
  const neck = NECKLINES.find((n) => n.key === session.neckline)?.name;
  const darkSpots = (r: CheckReport) => r.flags.filter((f) => f.issue === "dark_spot").length;

  return (
    <div className="space-y-6">
      <div>
        <p className="text-sm text-amber-400">
          {session.audience === "barber" ? `Client: ${session.client_name}` : "My haircut"} · {FOCUS[focus].label}
        </p>
        <h1 className="text-2xl font-bold capitalize">{targetLabel(session) || "Haircut"}{neck ? ` · ${neck}` : ""}</h1>
        {session.notes && <p className="mt-1 text-sm text-neutral-400">“{session.notes}”</p>}
      </div>

      {latest && <Report report={latest.report} photos={photos(latest.report)} />}

      <CheckRunner sessionId={id} userId={user.id} audience={session.audience} method={session.method}
        focus={focus} hasReport={!!latest} />

      {reports.length > 1 && (
        <section className="space-y-2">
          <h2 className="font-semibold">Before → after</h2>
          <p className="text-sm text-neutral-400">
            Score {reports.slice().reverse().map((r) => r.report.overall_score).join(" → ")}
            {" · "}dark spots {reports.slice().reverse().map((r) => darkSpots(r.report)).join(" → ")}
          </p>
          <details className="text-sm">
            <summary className="cursor-pointer text-neutral-400">Earlier checks</summary>
            <div className="mt-2 space-y-3">{earlier.map((r) => <Report key={r.id} report={r.report} photos={photos(r.report)} />)}</div>
          </details>
        </section>
      )}
    </div>
  );
}
