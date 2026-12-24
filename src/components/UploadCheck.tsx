"use client";

import { useState } from "react";
import { uploadFrames, toJpeg, postJSON } from "@/lib/upload";
import type { CheckReport } from "@/lib/ai";
import { FOCUS, type FocusKey } from "@/lib/spec";
import Thinking from "./Thinking";

// Upload mode: pick photos and/or a video.
// A video is played through once on the phone. While it plays we
//  1) keep the sharpest frame from each part of the clip (skipping blurry and near-duplicate ones), and
//  2) re-record it small (about 720p) so the AI can also watch the real video without a huge upload.
// If the phone can't do that, we fall back to grabbing evenly spaced frames.

const MAX_FRAMES = 30;
const FRAMES_PER_VIDEO = 16;
const MAX_CLIP_SECONDS = 60;

async function imageToJpeg(file: File) {
  const url = URL.createObjectURL(file);
  const img = new Image();
  img.src = url;
  await img.decode();
  const out = toJpeg(img, img.naturalWidth, img.naturalHeight);
  URL.revokeObjectURL(url);
  return out;
}

// Wait for a media event, but never forever (iPhone Safari sometimes skips events).
function once(el: HTMLMediaElement, events: string[], ms: number) {
  return new Promise<boolean>((resolve) => {
    const done = (ok: boolean) => { events.forEach((e) => el.removeEventListener(e, onOk)); el.removeEventListener("error", onErr); clearTimeout(t); resolve(ok); };
    const onOk = () => done(true);
    const onErr = () => done(false);
    events.forEach((e) => el.addEventListener(e, onOk));
    el.addEventListener("error", onErr);
    const t = setTimeout(() => done(false), ms);
  });
}

// Pull evenly spaced still frames out of a video, on the phone.
// iPhone Safari only decodes a video that's in the page, set to play inline and
// briefly "played", so we do all of that, and give up cleanly instead of hanging.
async function videoToFrames(file: File, count: number, onProgress: (n: number) => void) {
  const url = URL.createObjectURL(file);
  const v = document.createElement("video");
  v.muted = true;
  v.playsInline = true;
  v.setAttribute("playsinline", "");
  v.setAttribute("muted", "");
  v.preload = "auto";
  v.style.cssText = "position:fixed;left:-9999px;top:0;width:2px;height:2px;opacity:0;";
  document.body.appendChild(v);
  v.src = url;
  v.load();
  try {
    if (!(await once(v, ["loadedmetadata"], 15000))) throw new Error("Couldn't open that video.");
    // Prime decoding (needed on iPhone before seeking works).
    try { await v.play(); v.pause(); } catch { /* autoplay can be refused; seeking usually still works */ }
    await once(v, ["loadeddata", "canplay"], 4000);

    let duration = v.duration;
    if (!Number.isFinite(duration) || duration <= 0) {
      // Some recordings report an unknown length until you seek far ahead.
      v.currentTime = 1e6;
      await once(v, ["seeked", "durationchange"], 4000);
      duration = Number.isFinite(v.duration) ? v.duration : 10;
    }

    const frames: string[] = [];
    for (let i = 0; i < count; i++) {
      v.currentTime = Math.min(duration - 0.05, (duration * (i + 0.5)) / count); // evenly spaced
      await once(v, ["seeked"], 5000);
      if (v.videoWidth > 0) frames.push(toJpeg(v, v.videoWidth, v.videoHeight));
      onProgress(i + 1);
    }
    if (!frames.length) throw new Error("Couldn't read frames from that video.");
    return frames;
  } finally {
    v.pause();
    v.removeAttribute("src");
    v.load();
    v.remove();
    URL.revokeObjectURL(url);
  }
}


// How sharp is the current picture? (variance of edges on a tiny grayscale copy; blurry = low)
function sharpness(ctx: CanvasRenderingContext2D, w: number, h: number) {
  const d = ctx.getImageData(0, 0, w, h).data;
  const g = new Float32Array(w * h);
  for (let i = 0; i < w * h; i++) g[i] = d[i * 4] * 0.3 + d[i * 4 + 1] * 0.59 + d[i * 4 + 2] * 0.11;
  let sum = 0, sum2 = 0, n = 0;
  for (let y = 1; y < h - 1; y++) for (let x = 1; x < w - 1; x++) {
    const i = y * w + x;
    const lap = 4 * g[i] - g[i - 1] - g[i + 1] - g[i - w] - g[i + w];
    sum += lap; sum2 += lap * lap; n++;
  }
  const mean = sum / n;
  return sum2 / n - mean * mean;
}

// A 16x16 grayscale "fingerprint" to spot near-duplicate frames.
function fingerprint(src: CanvasImageSource) {
  const c = document.createElement("canvas"); c.width = 16; c.height = 16;
  const x = c.getContext("2d", { willReadFrequently: true })!; x.drawImage(src, 0, 0, 16, 16);
  const d = x.getImageData(0, 0, 16, 16).data; const f: number[] = [];
  for (let i = 0; i < 256; i++) f.push(d[i * 4] * 0.3 + d[i * 4 + 1] * 0.59 + d[i * 4 + 2] * 0.11);
  return f;
}
const diff = (a: number[], b: number[]) => a.reduce((s, v, i) => s + Math.abs(v - b[i]), 0) / a.length;

function pickRecorderType() {
  if (typeof MediaRecorder === "undefined") return null;
  for (const t of ["video/mp4;codecs=avc1", "video/mp4", "video/webm;codecs=vp9", "video/webm;codecs=vp8", "video/webm"]) {
    if (MediaRecorder.isTypeSupported(t)) return t;
  }
  return null;
}

// Play the clip once: pick the sharpest frame per segment and re-record a small copy.
async function playThrough(file: File, count: number, onProgress: (pct: number) => void) {
  const url = URL.createObjectURL(file);
  const v = document.createElement("video");
  v.muted = true; v.playsInline = true;
  v.setAttribute("playsinline", ""); v.setAttribute("muted", "");
  v.preload = "auto";
  v.style.cssText = "position:fixed;left:-9999px;top:0;width:2px;height:2px;opacity:0;";
  document.body.appendChild(v);
  v.src = url; v.load();
  let recorder: MediaRecorder | null = null;
  try {
    if (!(await once(v, ["loadedmetadata"], 15000))) throw new Error("Couldn't open that video.");
    const duration = Number.isFinite(v.duration) && v.duration > 0 ? v.duration : 0;
    if (!duration) throw new Error("unknown length");
    const limit = Math.min(duration, MAX_CLIP_SECONDS);

    // Canvas the clip is drawn onto (recorded), ~720p on its long side.
    const scale = Math.min(1, 720 / Math.max(v.videoWidth || 720, v.videoHeight || 720));
    const cw = Math.round((v.videoWidth || 720) * scale), ch = Math.round((v.videoHeight || 1280) * scale);
    const canvas = document.createElement("canvas"); canvas.width = cw; canvas.height = ch;
    const ctx = canvas.getContext("2d")!;
    const tiny = document.createElement("canvas"); tiny.width = 96; tiny.height = Math.round(96 * ch / cw);
    const tctx = tiny.getContext("2d", { willReadFrequently: true })!;

    const chunks: Blob[] = [];
    const type = pickRecorderType();
    if (type && "captureStream" in canvas) {
      try {
        recorder = new MediaRecorder((canvas as HTMLCanvasElement & { captureStream(fps: number): MediaStream }).captureStream(24),
          { mimeType: type, videoBitsPerSecond: 2_500_000 });
        recorder.ondataavailable = (e) => { if (e.data.size) chunks.push(e.data); };
        recorder.start(1000);
      } catch { recorder = null; }
    }

    const best: { score: number; jpeg: string; fp: number[] }[] = Array.from({ length: count }, () => ({ score: -1, jpeg: "", fp: [] }));
    let lastSample = -1;
    const tick = () => {
      if (v.readyState < 2) return;
      ctx.drawImage(v, 0, 0, cw, ch);
      if (v.currentTime - lastSample >= 0.12) {
        lastSample = v.currentTime;
        tctx.drawImage(v, 0, 0, tiny.width, tiny.height);
        const s = sharpness(tctx, tiny.width, tiny.height);
        const seg = Math.min(count - 1, Math.floor((v.currentTime / limit) * count));
        if (s > best[seg].score) best[seg] = { score: s, jpeg: toJpeg(v, v.videoWidth, v.videoHeight), fp: fingerprint(tiny) };
        onProgress(Math.min(99, Math.round((v.currentTime / limit) * 100)));
      }
    };
    type RVFC = HTMLVideoElement & { requestVideoFrameCallback?: (cb: () => void) => number };
    const rv = v as RVFC;
    let running = true;
    const loop = () => { if (!running) return; tick(); if (rv.requestVideoFrameCallback) rv.requestVideoFrameCallback(loop); else requestAnimationFrame(loop); };

    await v.play(); // muted + inline, so phones allow it
    loop();
    await new Promise<void>((resolve) => {
      const stop = () => { running = false; resolve(); };
      v.addEventListener("ended", stop, { once: true });
      const watch = setInterval(() => { if (v.currentTime >= limit) { clearInterval(watch); v.pause(); stop(); } }, 200);
      setTimeout(() => { clearInterval(watch); stop(); }, (limit + 20) * 1000); // never hang
    });

    let clip: Blob | null = null;
    if (recorder && recorder.state !== "inactive") {
      const stopped = new Promise((r) => recorder!.addEventListener("stop", r, { once: true }));
      recorder.stop(); await stopped;
      clip = chunks.length ? new Blob(chunks, { type: type!.split(";")[0] }) : null;
    }

    // Keep the sharp frames, dropping near-duplicates of the previous kept frame.
    const frames: string[] = []; let prev: number[] | null = null;
    for (const b of best) {
      if (!b.jpeg) continue;
      if (prev && diff(prev, b.fp) < 4) continue;
      frames.push(b.jpeg); prev = b.fp;
    }
    if (frames.length < 2) throw new Error("too few frames");
    return { frames, clip };
  } finally {
    try { if (recorder && recorder.state !== "inactive") recorder.stop(); } catch { /* already stopped */ }
    v.pause(); v.removeAttribute("src"); v.load(); v.remove();
    URL.revokeObjectURL(url);
  }
}

type Props = {
  sessionId: string;
  userId: string;
  focus: FocusKey;
  onDone: (report: CheckReport) => void;
  onNoCredits: () => void;
};

export default function UploadCheck({ sessionId, userId, focus, onDone, onNoCredits }: Props) {
  const [frames, setFrames] = useState<string[]>([]);
  const [busy, setBusy] = useState<string | null>(null);
  const [clip, setClip] = useState<Blob | null>(null);
  const [error, setError] = useState<string | null>(null);

  async function addFiles(files: FileList | null) {
    if (!files?.length) return;
    setError(null);
    setBusy("Preparing photos…");
    try {
      const next: string[] = [];
      for (const f of Array.from(files)) {
        if (f.type.startsWith("video/") || /\.(mov|mp4|m4v|webm)$/i.test(f.name)) {
          const want = Math.max(4, Math.min(FRAMES_PER_VIDEO, MAX_FRAMES - frames.length - next.length));
          setBusy("Watching your video… 0%");
          try {
            const out = await playThrough(f, want, (p) => setBusy(`Watching your video… ${p}%`));
            next.push(...out.frames);
            if (out.clip && !clip) setClip(out.clip); // one clip per check
          } catch {
            // Older phones: grab evenly spaced frames instead (no video for the AI to watch).
            setBusy("Reading video…");
            next.push(...(await videoToFrames(f, want, (n) => setBusy(`Reading video… ${n}/${want}`))));
          }
        }
        else if (f.type.startsWith("image/")) next.push(await imageToJpeg(f));
      }
      setFrames((cur) => [...cur, ...next].slice(0, MAX_FRAMES));
    } catch (e) {
      setError(`${e instanceof Error ? e.message : "Couldn't read that file."} Try a shorter clip, or add photos instead.`);
    }
    setBusy(null);
  }

  async function submit() {
    setError(null);
    try {
      setBusy("Uploading…");
      const scanId = await uploadFrames(frames, userId, sessionId, "upload", clip);
      setBusy("The AI is checking the cut…");
      const res = await postJSON("/api/check", { sessionId, scanIds: [scanId], round: 1 });
      setBusy(null);
      if (res.status === 402) return onNoCredits();
      if (!res.ok) return setError(res.data.error ?? (res.status === 504 ? "The AI took too long. Try again with fewer photos." : `Check failed (error ${res.status}). Try again.`));
      onDone(res.data.report);
    } catch (e) {
      setBusy(null);
      setError(e instanceof Error ? e.message : "Upload failed");
    }
  }

  return (
    <div className="space-y-3">
      <div className="grid grid-cols-2 gap-3">
        {/* capture="environment" opens the phone's main (back) camera directly */}
        <label className="grid cursor-pointer place-items-center rounded-2xl bg-amber-400 p-5 text-center font-semibold text-black">
          <input type="file" accept="image/*" capture="environment" className="hidden"
            onChange={(e) => { addFiles(e.target.files); e.target.value = ""; }} />
          📷 Take photo
          <span className="text-xs font-normal">back camera · tap again for each angle</span>
        </label>
        <label className="grid cursor-pointer place-items-center rounded-2xl border border-dashed border-neutral-700 p-5 text-center hover:border-amber-400">
          <input type="file" accept="image/*,video/*" multiple className="hidden"
            onChange={(e) => { addFiles(e.target.files); e.target.value = ""; }} />
          <span className="font-semibold">Choose photos / video</span>
          <span className="text-xs text-neutral-400">from your library</span>
        </label>
      </div>
      <p className="text-xs text-neutral-500">{FOCUS[focus].uploadHint} Up to {MAX_FRAMES} photos, or a video the AI watches itself.</p>

      {frames.length > 0 && (
        <div className="grid grid-cols-4 gap-2 sm:grid-cols-6">
          {frames.map((f, i) => (
            <div key={i} className="relative">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={f} alt={`photo ${i + 1}`} className="aspect-square w-full rounded-lg object-cover" />
              <button onClick={() => setFrames(frames.filter((_, k) => k !== i))}
                className="absolute right-1 top-1 rounded-full bg-black/70 px-1.5 text-xs">✕</button>
            </div>
          ))}
        </div>
      )}
      <p className="text-xs text-neutral-500">{frames.length}/{MAX_FRAMES} images</p>
      {clip && (
        <p className="flex items-center justify-between rounded-lg border border-neutral-800 bg-neutral-900 px-3 py-2 text-xs text-neutral-300">
          <span>🎬 Video attached: the AI will watch the clip too</span>
          <button onClick={() => setClip(null)} className="text-neutral-500 underline">remove</button>
        </p>
      )}

      {busy && (busy.startsWith("The AI") ? <Thinking /> : <p className="text-sm text-amber-300">{busy}</p>)}
      {error && <p className="rounded-lg bg-red-950 p-3 text-sm text-red-200">{error}</p>}

      <button onClick={submit} disabled={frames.length < 1 || !!busy}
        className="w-full rounded-xl bg-amber-400 px-5 py-3 font-semibold text-black disabled:opacity-40">
        Check this haircut
      </button>
    </div>
  );
}
