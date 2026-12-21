import { NextResponse } from "next/server";
import { getUser } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { loadFrames } from "@/lib/frames";
import { regradeWithContext, type CheckReport } from "@/lib/ai";
import { FOCUS, type FocusKey, type Target } from "@/lib/spec";

export const maxDuration = 60;

// POST { sessionId, resultId, reason }
// Free, once per grade: the AI re-grades the same photos knowing what was intentional.
export async function POST(req: Request) {
  const { supabase, user } = await getUser();
  if (!user) return NextResponse.json({ error: "Sign in first" }, { status: 401 });
  const { sessionId, resultId, reason } = await req.json();
  if (typeof reason !== "string" || reason.trim().length < 5) {
    return NextResponse.json({ error: "Say briefly why the grade is off." }, { status: 400 });
  }

  const [{ data: session }, { data: row }, { data: all }] = await Promise.all([
    supabase.from("sessions").select("*").eq("id", sessionId).single(),
    supabase.from("ai_results").select("*").eq("id", resultId).eq("session_id", sessionId).single(),
    supabase.from("ai_results").select("result").eq("session_id", sessionId).eq("kind", "check"),
  ]);
  if (!session || !row) return NextResponse.json({ error: "Not found" }, { status: 404 });
  const original = row.result as CheckReport & { dispute?: string };
  if (original.dispute) return NextResponse.json({ error: "This grade is already the adjusted one." }, { status: 400 });
  if (all?.some((r) => (r.result as { disputed_from?: string })?.disputed_from === resultId)) {
    return NextResponse.json({ error: "This grade was already disputed." }, { status: 409 });
  }

  const target: Target = {
    focus: (session.focus in FOCUS ? session.focus : "whole") as FocusKey, cut_type: session.cut_type,
    height: session.height, compression: session.compression, finish: session.finish,
    neckline: session.neckline, notes: session.notes,
    step: session.step, question: session.question, lineup_style: session.lineup_style, beard: session.beard,
  };
  const { urls, loaded } = await loadFrames(supabase, original.frame_paths ?? []);
  if (!urls.length) return NextResponse.json({ error: "Photos for this grade are no longer available." }, { status: 400 });

  try {
    const report = await regradeWithContext(urls, target, original, reason.trim().slice(0, 600));
    const result = { ...report, frame_paths: loaded, dispute: reason.trim().slice(0, 600), disputed_from: resultId, original_score: original.overall_score };
    const admin = createAdminClient();
    await admin.from("ai_results").insert({ session_id: sessionId, user_id: user.id, scan_id: row.scan_id, kind: "check", result });
    await admin.from("sessions").update({ score: report.overall_score, adjusted: true }).eq("id", sessionId);
    return NextResponse.json({ ok: true });
  } catch (e) {
    console.error(e);
    return NextResponse.json({ error: "The re-grade failed. Try again." }, { status: 502 });
  }
}
