"use client";

import { useState } from "react";
import { uploadFrames, toJpeg, postJSON } from "@/lib/upload";
import type { CheckReport } from "@/lib/ai";
import { FOCUS, type FocusKey } from "@/lib/spec";
import Thinking from "./Thinking";

// Upload mode: pick photos and/or a video. Videos are turned into still frames
// right on the phone (so we never upload huge files), then everything is graded.

const MAX_FRAMES = 12;
const FRAMES_PER_VIDEO = 8;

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
  const [error, setError] = useState<string | null>(null);

  async function addFiles(files: FileList | null) {
    if (!files?.length) return;
    setError(null);
    setBusy("Preparing photos…");
    try {
      const next: string[] = [];
      for (const f of Array.from(files)) {
        if (f.type.startsWith("video/") || /\.(mov|mp4|m4v|webm)$/i.test(f.name)) {
          setBusy("Reading video…");
          next.push(...(await videoToFrames(f, FRAMES_PER_VIDEO, (n) => setBusy(`Reading video… ${n}/${FRAMES_PER_VIDEO}`))));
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
      const scanId = await uploadFrames(frames, userId, sessionId, "upload");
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
      <p className="text-xs text-neutral-500">{FOCUS[focus].uploadHint}</p>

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

      {busy && (busy.startsWith("The AI") ? <Thinking /> : <p className="text-sm text-amber-300">{busy}</p>)}
      {error && <p className="rounded-lg bg-red-950 p-3 text-sm text-red-200">{error}</p>}

      <button onClick={submit} disabled={frames.length < 1 || !!busy}
        className="w-full rounded-xl bg-amber-400 px-5 py-3 font-semibold text-black disabled:opacity-40">
        Check this haircut
      </button>
    </div>
  );
}
