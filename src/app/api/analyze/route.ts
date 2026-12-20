import { NextResponse } from "next/server";
import { getUser } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { loadFrames } from "@/lib/frames";
import { analyzeScan } from "@/lib/ai";
import { getStyle } from "@/lib/cutmaps";

export const maxDuration = 60;

// POST { sessionId, scanId } → reads the "before" 360 scan, returns the cut
// reading + personalized cut map. Spends one AI session credit on success.
export async function POST(req: Request) {
  const { supabase, user } = await getUser();
  if (!user) return NextResponse.json({ error: "Sign in first" }, { status: 401 });

  const { sessionId, scanId } = await req.json();
  const admin = createAdminClient();

  const [{ data: session }, { data: scan }, { data: profile }] = await Promise.all([
    supabase.from("sessions").select("*").eq("id", sessionId).single(),
    supabase.from("scans").select("*").eq("id", scanId).single(),
    admin.from("profiles").select("credits, dominant_hand, tool_mount").eq("id", user.id).single(),
  ]);
  if (!session || !scan) return NextResponse.json({ error: "Not found" }, { status: 404 });

  // A session is only charged once: re-analyzing the same session is free.
  const { count: already } = await admin
    .from("ai_results").select("id", { count: "exact", head: true })
    .eq("session_id", sessionId).eq("kind", "analysis");
  if (!already && (profile?.credits ?? 0) < 1) {
    return NextResponse.json({ error: "no_credits" }, { status: 402 });
  }

  const style = getStyle(session.target_style);
  if (!style) return NextResponse.json({ error: "Unknown style" }, { status: 400 });

  const frames = await loadFrames(supabase, scan.frame_paths);
  if (frames.length < 3) return NextResponse.json({ error: "Scan has too few frames — record again." }, { status: 400 });

  try {
    const result = await analyzeScan(
      frames, style,
      { hand: profile?.dominant_hand ?? "right", mount: profile?.tool_mount ?? "back" },
      session.notes ?? undefined,
    );
    await admin.from("ai_results").insert({
      session_id: sessionId, user_id: user.id, scan_id: scanId, kind: "analysis", result,
    });
    await admin.from("sessions").update({ status: "mapped" }).eq("id", sessionId);
    if (!already) {
      await admin.from("profiles").update({ credits: (profile?.credits ?? 1) - 1 }).eq("id", user.id);
    }
    return NextResponse.json({ result });
  } catch (e) {
    console.error(e);
    return NextResponse.json({ error: "The AI could not read this scan. Try again in better light." }, { status: 502 });
  }
}
