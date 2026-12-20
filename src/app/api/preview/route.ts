import { NextResponse } from "next/server";
import { getUser } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { loadFrames } from "@/lib/frames";
import { previewImage } from "@/lib/ai";
import { getStyle } from "@/lib/cutmaps";

export const maxDuration = 120; // image generation is slow

// POST { sessionId } → AI picture of the finished style, made from the front
// frame of the before-scan. One per session. Saved in private Storage.
export async function POST(req: Request) {
  const { supabase, user } = await getUser();
  if (!user) return NextResponse.json({ error: "Sign in first" }, { status: 401 });

  const { sessionId } = await req.json();
  const admin = createAdminClient();

  const [{ data: session }, { data: scan }, { data: existing }] = await Promise.all([
    supabase.from("sessions").select("*").eq("id", sessionId).single(),
    supabase.from("scans").select("*").eq("session_id", sessionId).eq("kind", "before")
      .order("created_at", { ascending: false }).limit(1).maybeSingle(),
    supabase.from("ai_results").select("id").eq("session_id", sessionId).eq("kind", "preview").maybeSingle(),
  ]);
  if (!session || !scan) return NextResponse.json({ error: "Record the 360 scan first." }, { status: 400 });
  if (existing) return NextResponse.json({ error: "Preview already made for this session." }, { status: 409 });

  const [front] = await loadFrames(supabase, scan.frame_paths.slice(0, 1));
  const b64 = front ? await previewImage(front, getStyle(session.target_style)!) : null;
  if (!b64) return NextResponse.json({ error: "Preview isn't available for this photo. The cut map still works." }, { status: 502 });

  const path = `${user.id}/${sessionId}/preview.png`;
  await admin.storage.from("scans").upload(path, Buffer.from(b64, "base64"), {
    contentType: "image/png", upsert: true,
  });
  await admin.from("ai_results").insert({
    session_id: sessionId, user_id: user.id, kind: "preview", image_path: path,
  });
  return NextResponse.json({ ok: true });
}
