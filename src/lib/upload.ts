"use client";

import { createClient } from "@/lib/supabase/client";

// Upload JPEG data-URL frames to the private "scans" bucket under
// <userId>/<sessionId>/..., then save a scans row. Returns the scan id.
export async function uploadFrames(frames: string[], userId: string, sessionId: string, kind: string) {
  const supabase = createClient();
  const scanId = crypto.randomUUID();
  const paths: string[] = [];
  for (let i = 0; i < frames.length; i++) {
    const blob = await (await fetch(frames[i])).blob();
    const path = `${userId}/${sessionId}/${kind}-${scanId}-${i}.jpg`;
    const { error } = await supabase.storage.from("scans").upload(path, blob, { contentType: "image/jpeg" });
    if (error) throw new Error("Upload failed: " + error.message);
    paths.push(path);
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
