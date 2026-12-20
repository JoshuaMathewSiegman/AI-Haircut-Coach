import { NextResponse } from "next/server";
import { getUser } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { loadFrames } from "@/lib/frames";
import { checkScan, type Analysis } from "@/lib/ai";
import { getStyle } from "@/lib/cutmaps";

export const maxDuration = 60;
const MAX_CHECKS = 6;

// POST { sessionId, scanId } → check scan with hair raised: dark spots, long
// hairs, fade, line-up, box-up, symmetry. Included in the session's credit.
export async function POST(req: Request) {
  const { supabase, user } = await getUser();
  if (!user) return NextResponse.json({ error: "Sign in first" }, { status: 401 });

  const { sessionId, scanId } = await req.json();
  const admin = createAdminClient();

  const [{ data: session }, { data: scan }, { data: results }] = await Promise.all([
    supabase.from("sessions").select("*").eq("id", sessionId).single(),
    supabase.from("scans").select("*").eq("id", scanId).single(),
    supabase.from("ai_results").select("kind, result").eq("session_id", sessionId),
  ]);
  if (!session || !scan) return NextResponse.json({ error: "Not found" }, { status: 404 });

  const analysis = results?.find((r) => r.kind === "analysis")?.result as Analysis | undefined;
  if (!analysis) return NextResponse.json({ error: "Do the first 360 scan before a check." }, { status: 400 });
  if ((results?.filter((r) => r.kind === "check").length ?? 0) >= MAX_CHECKS) {
    return NextResponse.json({ error: `This session already used its ${MAX_CHECKS} checks.` }, { status: 429 });
  }

  const style = getStyle(session.target_style)!;
  const frames = await loadFrames(supabase, scan.frame_paths);
  if (frames.length < 3) return NextResponse.json({ error: "Scan has too few frames — record again." }, { status: 400 });

  try {
    const result = await checkScan(frames, style, analysis);
    await admin.from("ai_results").insert({
      session_id: sessionId, user_id: user.id, scan_id: scanId, kind: "check", result,
    });
    await admin.from("sessions")
      .update({ status: result.overall_score >= 90 ? "done" : "checking" })
      .eq("id", sessionId);
    return NextResponse.json({ result });
  } catch (e) {
    console.error(e);
    return NextResponse.json({ error: "The AI could not check this scan. Try again." }, { status: 502 });
  }
}
