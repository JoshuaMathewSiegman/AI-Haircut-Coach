import { NextResponse } from "next/server";
import { getUser } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { loadFrames } from "@/lib/frames";
import { guidedCheck, gradeUpload, type VideoClip } from "@/lib/ai";
import { hasUnlimited } from "@/lib/plan";
import { UNLIMITED } from "@/lib/pricing";
import { FOCUS, type Target, type FocusKey } from "@/lib/spec";

export const maxDuration = 300; // vision grading of many photos can take over a minute
const MAX_ROUNDS = 2;   // guided scan: first pass + at most one round of extra angles
const MAX_FRAMES = 30;  // cap what we send to the AI (cost + speed)

// POST { sessionId, scanIds: string[], round }
// Live mode: the AI either asks for more angles ({ status: "need_more", requests })
// or returns the graded report ({ status: "done", report }).
// Upload mode: always returns the report. One credit is spent per finished report.
export async function POST(req: Request) {
  const { supabase, user } = await getUser();
  if (!user) return NextResponse.json({ error: "Sign in first" }, { status: 401 });

  const { sessionId, scanIds, round = 1 } = await req.json();
  const admin = createAdminClient();

  const [{ data: session }, { data: scans }, { data: profile }] = await Promise.all([
    supabase.from("sessions").select("*").eq("id", sessionId).single(),
    supabase.from("scans").select("*").in("id", scanIds ?? []).order("created_at"),
    admin.from("profiles").select("credits").eq("id", user.id).single(),
  ]);
  if (!session || !scans?.length) return NextResponse.json({ error: "Not found" }, { status: 404 });
  // Unlimited plan: no credits spent (fair use: 100 checks per 30 days). Otherwise one credit per graded check.
  const unlimited = await hasUnlimited(admin, user.id);
  if (unlimited) {
    const since = new Date(Date.now() - 30 * 864e5).toISOString();
    const { count } = await admin.from("ai_results").select("id", { count: "exact", head: true })
      .eq("user_id", user.id).eq("kind", "check").gte("created_at", since);
    if ((count ?? 0) >= UNLIMITED.fairUse) {
      return NextResponse.json({ error: "You've hit the fair-use limit of 100 checks this month." }, { status: 429 });
    }
  } else if ((profile?.credits ?? 0) < 1) {
    return NextResponse.json({ error: "no_credits" }, { status: 402 });
  }

  if (!(session.focus in FOCUS)) return NextResponse.json({ error: "Unknown focus" }, { status: 400 });
  const target: Target = {
    focus: session.focus as FocusKey, cut_type: session.cut_type, height: session.height,
    compression: session.compression, finish: session.finish, neckline: session.neckline, notes: session.notes,
    step: session.step, question: session.question, lineup_style: session.lineup_style, beard: session.beard,
    photos_clean: session.photos_clean,
  };

  // Keep the first pass and the newest follow-up angles if there are too many.
  const paths = scans.flatMap((s) => s.frame_paths as string[]);
  const chosen = paths.length > MAX_FRAMES ? [...paths.slice(0, 12), ...paths.slice(-(MAX_FRAMES - 12))] : paths;
  const { urls: frames, loaded } = await loadFrames(supabase, chosen);
  if (frames.length < 1) return NextResponse.json({ error: "Add at least one photo." }, { status: 400 });

  try {
    let report;
    if (session.method === "live") {
      const reply = await guidedCheck(frames, target, round, MAX_ROUNDS);
      if (reply.status === "need_more") {
        await admin.from("ai_results").insert({
          session_id: sessionId, user_id: user.id, scan_id: scans.at(-1)!.id, kind: "guide", result: reply,
        });
        return NextResponse.json(reply);
      }
      report = reply.report;
    } else {
      report = await gradeUpload(frames, target, await loadVideo(supabase, `${user.id}/${sessionId}`, scans.map((s) => s.id)));
    }

    report.frame_paths = loaded; // so the report page can draw the AI's boxes on the right photos
    await admin.from("ai_results").insert({
      session_id: sessionId, user_id: user.id, scan_id: scans.at(-1)!.id, kind: "check", result: report,
    });
    await admin.from("sessions").update({ status: "done", score: report.overall_score }).eq("id", sessionId);
    if (!unlimited) await admin.from("profiles").update({ credits: (profile?.credits ?? 1) - 1 }).eq("id", user.id);
    return NextResponse.json({ status: "done", report });
  } catch (e) {
    console.error(e);
    const detail = e instanceof Error ? e.message.slice(0, 160) : "unknown";
    return NextResponse.json({ error: `The AI check failed (${detail}). Try again; if it repeats, send Josh a screenshot.` }, { status: 502 });
  }
}

// An upload can include the original clip, saved next to its photos as "video-<scanId>.<ext>".
// Read it as the signed-in user (RLS applies). Skipped if missing or too big to send.
async function loadVideo(supabase: Awaited<ReturnType<typeof getUser>>["supabase"], folder: string, scanIds: string[]): Promise<VideoClip | null> {
  const { data: files } = await supabase.storage.from("scans").list(folder, { limit: 1000, search: "video-" });
  const file = files?.find((f) => scanIds.some((id) => f.name.startsWith(`video-${id}`)));
  if (!file) return null;
  const { data } = await supabase.storage.from("scans").download(`${folder}/${file.name}`);
  if (!data || data.size > 60 * 1024 * 1024) return null;
  return { bytes: await data.arrayBuffer(), mime: file.name.endsWith(".webm") ? "video/webm" : "video/mp4" };
}
