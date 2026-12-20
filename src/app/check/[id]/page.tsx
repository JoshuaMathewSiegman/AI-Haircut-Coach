import { notFound, redirect } from "next/navigation";
import { getUser } from "@/lib/supabase/server";
import { getStyle, getNeckline } from "@/lib/styles";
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
  const style = getStyle(session.target_style);
  const neckline = getNeckline(session.neckline);
  const reports = (results ?? []).map((r) => ({ id: r.id as string, at: r.created_at as string, report: r.result as CheckReport }));
  const [latest, ...earlier] = reports;

  return (
    <div className="space-y-6">
      <div>
        <p className="text-sm text-amber-400">
          {session.audience === "barber" ? `Client: ${session.client_name}` : "My haircut"}
        </p>
        <h1 className="text-2xl font-bold">{style?.name} · {neckline?.name}</h1>
      </div>

      {latest && <Report report={latest.report} necklineName={neckline?.name ?? "Neckline"} />}

      <CheckRunner sessionId={id} userId={user.id} audience={session.audience} method={session.method} hasReport={!!latest} />

      {reports.length > 1 && (
        <section className="space-y-2">
          <h2 className="font-semibold">Before → after</h2>
          <p className="text-sm text-neutral-400">
            Score {reports.slice().reverse().map((r) => r.report.overall_score).join(" → ")}
            {" · "}dark spots {reports.slice().reverse().map((r) => r.report.flags.filter((f) => f.issue === "dark_spot").length).join(" → ")}
          </p>
          <details className="text-sm">
            <summary className="cursor-pointer text-neutral-400">Earlier checks</summary>
            <div className="mt-2 space-y-3">
              {earlier.map((r) => <Report key={r.id} report={r.report} necklineName={neckline?.name ?? "Neckline"} />)}
            </div>
          </details>
        </section>
      )}
    </div>
  );
}
