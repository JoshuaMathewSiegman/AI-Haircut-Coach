import { NextResponse } from "next/server";
import { getUser } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { loadFrames } from "@/lib/frames";
import { regradeWithContext, type CheckReport, type Correction } from "@/lib/ai";
import { FOCUS, type FocusKey, type Target } from "@/lib/spec";

export const maxDuration = 300; // vision grading of many photos can take over a minute

// POST { sessionId, resultId, reason?, corrections?: [{ n, reason, note? }] }
// Free: the AI re-grades the same photos with the barber's corrections.
// Each grade can be corrected once; up to 3 corrections per haircut (the re-grade can itself be corrected).
const MAX_DISPUTES = 3;
export async function POST(req: Request) {
  const { supabase, user } = await getUser();
  if (!user) return NextResponse.json({ error: "Sign in first" }, { status: 401 });
  const body = await req.json();
  const { sessionId, resultId } = body;
  const reason = typeof body.reason === "string" ? body.reason.trim().slice(0, 600) : "";
  const corrections: Correction[] = Array.isArray(body.corrections)
    ? body.corrections.slice(0, 20).map((c: Correction) => ({
        n: Number(c.n), reason: String(c.reason ?? "").slice(0, 120), note: c.note ? String(c.note).slice(0, 300) : undefined,
      })).filter((c: Correction) => c.n > 0 && c.reason)
    : [];
  if (reason.length < 5 && !corrections.length) {
    return NextResponse.json({ error: "Mark at least one point or say briefly why the grade is off." }, { status: 400 });
  }

  const [{ data: session }, { data: row }, { data: all }] = await Promise.all([
    supabase.from("sessions").select("*").eq("id", sessionId).single(),
    supabase.from("ai_results").select("*").eq("id", resultId).eq("session_id", sessionId).single(),
    supabase.from("ai_results").select("result").eq("session_id", sessionId).eq("kind", "check"),
  ]);
  if (!session || !row) return NextResponse.json({ error: "Not found" }, { status: 404 });
  const original = row.result as CheckReport & { dispute?: string };
  const disputes = (all ?? []).filter((r) => (r.result as { disputed_from?: string })?.disputed_from).length;
  if (disputes >= MAX_DISPUTES) return NextResponse.json({ error: "This haircut has already been corrected 3 times." }, { status: 429 });
  if (all?.some((r) => (r.result as { disputed_from?: string })?.disputed_from === resultId)) {
    return NextResponse.json({ error: "This grade was already disputed." }, { status: 409 });
  }

  const target: Target = {
    focus: (session.focus in FOCUS ? session.focus : "whole") as FocusKey, cut_type: session.cut_type,
    height: session.height, compression: session.compression, finish: session.finish,
    neckline: session.neckline, notes: session.notes,
    step: session.step, question: session.question, lineup_style: session.lineup_style, beard: session.beard,
    photos_clean: session.photos_clean,
  };
  const { urls, loaded } = await loadFrames(supabase, original.frame_paths ?? []);
  if (!urls.length) return NextResponse.json({ error: "Photos for this grade are no longer available." }, { status: 400 });

  try {
    const report = await regradeWithContext(urls, target, original, reason, corrections);
    const named = corrections.map((c) => ({ ...c, what: original.flags[c.n - 1]?.what ?? original.flags[c.n - 1]?.label ?? "" }));
    const summary = reason || named.map((c) => `#${c.n} ${c.reason}`).join("; ");
    const result = {
      ...report, frame_paths: loaded, dispute: summary, corrections: named, disputed_from: resultId,
      original_score: original.original_score ?? original.overall_score,
    };
    const admin = createAdminClient();
    await admin.from("ai_results").insert({ session_id: sessionId, user_id: user.id, scan_id: row.scan_id, kind: "check", result });
    await admin.from("sessions").update({ score: report.overall_score, adjusted: true }).eq("id", sessionId);
    return NextResponse.json({ ok: true });
  } catch (e) {
    console.error(e);
    return NextResponse.json({ error: "The re-grade failed. Try again." }, { status: 502 });
  }
}
