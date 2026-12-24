import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { getUser } from "@/lib/supabase/server";
import { FOCUS, NECKLINES, targetLabel, anglesFor, getStep, type FocusKey } from "@/lib/spec";
import type { CheckReport } from "@/lib/ai";
import Report from "@/components/Report";
import CheckRunner from "@/components/CheckRunner";
import ShareCard from "@/components/ShareCard";

export default async function CheckPage({ params }: PageProps<"/check/[id]">) {
  const { id } = await params;
  const { supabase, user } = await getUser();
  if (!user) redirect("/login");

  const [{ data: session }, { data: results }, { data: profile }] = await Promise.all([
    supabase.from("sessions").select("*, clients(id, name)").eq("id", id).single(),
    supabase.from("ai_results").select("*").eq("session_id", id).eq("kind", "check")
      .order("created_at", { ascending: false }),
    supabase.from("profiles").select("handle, is_public").eq("id", user.id).single(),
  ]);
  if (!session) notFound();
  const focus = (session.focus in FOCUS ? session.focus : "whole") as FocusKey;
  const reports = (results ?? []).map((r) => ({ id: r.id as string, report: r.result as CheckReport }))
    .filter((r) => Array.isArray(r.report?.categories));
  const [latest, ...earlier] = reports;

  // Short-lived links (1 hour) to the private photos each report was based on.
  const sign = async (paths: string[] = []) => {
    if (!paths.length) return [];
    const { data } = await supabase.storage.from("scans").createSignedUrls(paths, 3600);
    return (data ?? []).map((d) => d.signedUrl ?? "");
  };
  const photoSets = await Promise.all(reports.map((r) => sign(r.report.frame_paths)));
  const neck = NECKLINES.find((n) => n.key === session.neckline)?.name;
  const darkSpots = (r: CheckReport) => r.flags.filter((f) => f.issue === "dark_spot").length;
  const disputeCount = reports.filter((r) => r.report.disputed_from).length;
  const canDispute = !!latest && disputeCount < 3;
  const client = session.clients as { id: string; name: string } | null;
  const clientName = client?.name ?? session.client_name;

  return (
    <div className="space-y-5">
      <div className="flex items-center justify-between">
        <Link href="/dashboard" className="text-sm text-neutral-400">← Home</Link>
        {session.saved && <Link href="/book" className="text-sm text-amber-400">Grade book →</Link>}
      </div>
      <div>
        <p className="text-sm text-amber-400">
          {session.audience === "barber"
            ? <>Client: {client ? <Link href={`/clients/${client.id}`} className="underline">{clientName}</Link> : clientName}</>
            : "My haircut"} · {FOCUS[focus].label}
        </p>
        {focus === "custom" ? (
          <>
            <h1 className="text-2xl font-bold">{getStep(session.step)?.key !== "other" ? getStep(session.step)?.name ?? "Custom check" : "Custom check"}</h1>
            {session.question && <p className="mt-1 text-neutral-300">“{session.question}”</p>}
          </>
        ) : (
          <h1 className="text-2xl font-bold capitalize">{targetLabel(session) || "Haircut"}{neck ? ` · ${neck}` : ""}</h1>
        )}
        {session.notes && <p className="mt-1 text-sm text-neutral-400">“{session.notes}”</p>}
      </div>

      {latest?.report.dispute && (
        <p className="rounded-xl bg-neutral-900 p-3 text-sm">
          <span className="text-amber-300">Re-graded with your corrections</span> (was {latest.report.original_score})
          {latest.report.corrections?.length ? (
            <span className="mt-1 block text-neutral-400">
              {latest.report.corrections.map((c) => `#${c.n}${c.what ? ` ${c.what}` : ""}: ${c.reason}`).join(" · ")}
            </span>
          ) : <span className="text-neutral-400"> — “{latest.report.dispute}”</span>}
        </p>
      )}
      {latest && <Report report={latest.report} photoUrls={photoSets[0]} correct={canDispute ? { sessionId: id, resultId: latest.id } : undefined} />}

      {latest && photoSets[0]?.[0] && (
        <ShareCard
          after={photoSets[0][0]}
          before={reports.length > 1 ? photoSets[reports.length - 1]?.[0] ?? null : null}
          score={latest.report.overall_score}
          title={(focus === "custom" ? getStep(session.step)?.name : targetLabel(session)) || "Fresh cut"} />
      )}

      <CheckRunner sessionId={id} userId={user.id} audience={session.audience} method={session.method} focus={anglesFor(focus, session.step)} photosClean={session.photos_clean}
        latestResultId={latest?.id ?? null} canDispute={canDispute}
        saved={session.saved} isPublic={session.is_public} profilePublic={!!profile?.is_public && !!profile?.handle}
        consentOk={session.audience !== "barber" || session.client_consent}
        photos={photoSets[0]} coverIndex={Math.max(0, latest?.report.frame_paths?.indexOf(session.cover_path) ?? 0)} />

      {reports.length > 1 && (
        <section className="space-y-2">
          <h2 className="font-semibold">History of this cut</h2>
          <p className="text-sm text-neutral-400">
            Score {reports.slice().reverse().map((r) => r.report.overall_score).join(" → ")}
            {" · "}dark spots {reports.slice().reverse().map((r) => darkSpots(r.report)).join(" → ")}
          </p>
          <details className="text-sm">
            <summary className="cursor-pointer text-neutral-400">Earlier grades</summary>
            <div className="mt-2 space-y-3">{earlier.map((r, i) => <Report key={r.id} report={r.report} photoUrls={photoSets[i + 1]} />)}</div>
          </details>
        </section>
      )}
    </div>
  );
}
