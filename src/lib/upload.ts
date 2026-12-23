"use client";

import { createClient } from "@/lib/supabase/client";

// Upload JPEG data-URL frames to the private "scans" bucket under
// <userId>/<sessionId>/..., then save a scans row. Returns the scan id.
export async function uploadFrames(frames: string[], userId: string, sessionId: string, kind: string, clip?: Blob | null) {
  const supabase = createClient();
  const scanId = crypto.randomUUID();
  const paths = frames.map((_, i) => `${userId}/${sessionId}/${kind}-${scanId}-${i}.jpg`);
  // Up to 30 photos: upload 6 at a time instead of one by one.
  for (let i = 0; i < frames.length; i += 6) {
    await Promise.all(frames.slice(i, i + 6).map(async (f, k) => {
      const blob = await (await fetch(f)).blob();
      const { error } = await supabase.storage.from("scans").upload(paths[i + k], blob, { contentType: "image/jpeg" });
      if (error) throw new Error("Upload failed: " + error.message);
    }));
  }
  // The original clip (re-encoded small on the phone) goes next to its photos so the AI can watch it.
  // If it fails, the check still works from the photos.
  if (clip && clip.size > 10_000) {
    const ext = clip.type.includes("webm") ? "webm" : "mp4";
    await supabase.storage.from("scans")
      .upload(`${userId}/${sessionId}/video-${scanId}.${ext}`, clip, { contentType: ext === "webm" ? "video/webm" : "video/mp4" })
      .catch(() => {});
  }
  const { error } = await supabase.from("scans").insert({
    id: scanId, session_id: sessionId, user_id: userId, kind, frame_paths: paths,
  });
  if (error) throw new Error("Could not save photos: " + error.message);
  return scanId;
}

// Draw any image/video source onto a canvas, scaled down, as a JPEG data URL.
export function toJpeg(source: CanvasImageSource, w: number, h: number, max = 1024, mirror = false) {
  const scale = Math.min(1, max / Math.max(w, h));
  const canvas = document.createElement("canvas");
  canvas.width = Math.round(w * scale);
  canvas.height = Math.round(h * scale);
  const ctx = canvas.getContext("2d")!;
  if (mirror) { ctx.translate(canvas.width, 0); ctx.scale(-1, 1); }
  ctx.drawImage(source, 0, 0, canvas.width, canvas.height);
  return canvas.toDataURL("image/jpeg", 0.85);
}

export async function postJSON(url: string, body: object) {
  const res = await fetch(url, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) });
  const data = await res.json().catch(() => ({}));
  return { ok: res.ok, status: res.status, data };
}
