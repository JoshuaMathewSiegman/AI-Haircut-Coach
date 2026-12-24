import { NextResponse } from "next/server";
import { getUser } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";
import type { CheckReport } from "@/lib/ai";

// POST { sessionId, saved, isPublic }
// Saves a graded haircut to the grade book and optionally shows it on the
// public barber page. Going public copies ONE photo (the cover) into the
// public "showcase" bucket; everything else stays private.
export async function POST(req: Request) {
  const { supabase, user } = await getUser();
  if (!user) return NextResponse.json({ error: "Sign in first" }, { status: 401 });
  const { sessionId, saved, isPublic, cover: coverIndex } = await req.json();
  const admin = createAdminClient();

  const [{ data: session }, { data: latest }, { data: profile }] = await Promise.all([
    supabase.from("sessions").select("*").eq("id", sessionId).single(),
    supabase.from("ai_results").select("result").eq("session_id", sessionId).eq("kind", "check")
      .order("created_at", { ascending: false }).limit(1).maybeSingle(),
    supabase.from("profiles").select("handle, is_public").eq("id", user.id).single(),
  ]);
  if (!session) return NextResponse.json({ error: "Not found" }, { status: 404 });
  const report = latest?.result as CheckReport | undefined;
  if (!report) return NextResponse.json({ error: "Grade the haircut first." }, { status: 400 });

  // Cover photo: the one the barber picked; otherwise the photo of the first flagged point
  // (a clear view of the cut, not a dark first video frame); otherwise the first photo.
  const frames = report.frame_paths ?? [];
  const picked = typeof coverIndex === "number" ? frames[coverIndex] : undefined;
  const firstFlag = report.flags?.find((f) => typeof f.frame === "number" && frames[f.frame!])?.frame;
  const cover = picked ?? session.cover_path ?? (firstFlag != null ? frames[firstFlag] : frames[0]) ?? null;
  const coverChanged = cover !== session.cover_path;

  let publicCover: string | null = session.public_cover ?? null;
  const wantPublic = !!isPublic && !!saved;
  if (wantPublic) {
    if (!profile?.is_public || !profile.handle) {
      return NextResponse.json({ error: "Turn on your public profile (and pick a username) first." }, { status: 400 });
    }
    if (session.audience === "barber" && !session.client_consent) {
      return NextResponse.json({ error: "This client didn't agree to photos, so it can't be public." }, { status: 400 });
    }
    if ((!publicCover || coverChanged) && cover) {
      const { data: file } = await admin.storage.from("scans").download(cover);
      if (file) {
        if (publicCover) await admin.storage.from("showcase").remove([publicCover]);
        publicCover = `${user.id}/${sessionId}-${Date.now()}.jpg`; // new name so the new cover shows right away
        await admin.storage.from("showcase").upload(publicCover, file, { contentType: "image/jpeg", upsert: true });
      }
    }
  } else if (publicCover) {
    await admin.storage.from("showcase").remove([publicCover]);
    publicCover = null;
  }

  // Written by the server (users can't set saved / public / cover fields themselves).
  await admin.from("sessions").update({
    saved: !!saved,
    saved_at: saved ? session.saved_at ?? new Date().toISOString() : null,
    is_public: wantPublic,
    public_consent: session.audience === "barber" ? session.client_consent : true,
    cover_path: cover,
    public_cover: publicCover,
  }).eq("id", sessionId).eq("user_id", user.id);

  return NextResponse.json({ ok: true });
}
