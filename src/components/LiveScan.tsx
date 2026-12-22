"use client";

import { useEffect, useRef, useState } from "react";
import { uploadFrames, toJpeg, postJSON } from "@/lib/upload";
import type { CheckReport, GuideReply } from "@/lib/ai";
import { FOCUS, type FocusKey } from "@/lib/spec";
import Thinking from "./Thinking";

// Guided live scan.
// The app talks the person (or the barber) around the head, shows a big arrow
// for which way to turn, and only takes each photo once the camera is STEADY
// (no blur). Before sending, you can review the photos and drop bad ones.
// The AI then grades, or asks for one more round of specific angles.

type Props = {
  sessionId: string;
  userId: string;
  audience: "self" | "barber";
  focus: FocusKey;
  onDone: (report: CheckReport) => void;
  onNoCredits: () => void;
};

type Dir = "left" | "right" | "down" | "up" | "around" | "center" | "hold";

// Which arrow to show for a spoken instruction.
function arrowFor(text: string): Dir {
  const t = text.toLowerCase();
  if (/tilt|down|nape/.test(t)) return "down";
  if (/chin up|look up/.test(t)) return "up";
  if (/back of your head|turn your back|straight back|^back /.test(t)) return "around";
  if (/left/.test(t)) return "left";
  if (/right/.test(t)) return "right";
  if (/face|front/.test(t)) return "center";
  return "hold";
}

const ARROW: Record<Dir, string> = { left: "⬅", right: "➡", down: "⬇", up: "⬆", around: "↻", center: "◉", hold: "✋" };

const wait = (ms: number) => new Promise((r) => setTimeout(r, ms));

// A short "click" so you know a photo was taken without looking.
function shutter() {
  try {
    const Ctx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    const ctx = new Ctx();
    const o = ctx.createOscillator(), g = ctx.createGain();
    o.frequency.value = 1200; g.gain.value = 0.15;
    o.connect(g); g.connect(ctx.destination);
    o.start(); o.stop(ctx.currentTime + 0.06);
    setTimeout(() => ctx.close(), 200);
  } catch { /* sound not available */ }
  navigator.vibrate?.(40);
}

export default function LiveScan({ sessionId, userId, audience, focus, onDone, onNoCredits }: Props) {
  const videoRef = useRef<HTMLVideoElement>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const reviewResolve = useRef<((keep: number[] | null) => void) | null>(null);
  const self = audience === "self";
  const [front, setFront] = useState(self);
  const [ready, setReady] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [phase, setPhase] = useState<"idle" | "countdown" | "capturing" | "review" | "thinking">("idle");
  const [caption, setCaption] = useState("");
  const [dir, setDir] = useState<Dir>("hold");
  const [steady, setSteady] = useState<number>(0); // 0..1 how still the camera is
  const [round, setRound] = useState(0);
  const [shots, setShots] = useState<string[]>([]);
  const [keep, setKeep] = useState<boolean[]>([]);

  // Options
  const [voice, setVoice] = useState(true);
  const [arrows, setArrows] = useState(true);
  const [slow, setSlow] = useState(false);
  const [review, setReview] = useState(true);
  const [delay, setDelay] = useState(self ? 5 : 3); // seconds before starting (time to prop the phone)

  useEffect(() => {
    let cancelled = false;
    (async () => {
      const want = front ? "user" : "environment";
      const size = { width: { ideal: 1920 }, height: { ideal: 1080 } };
      try {
        let stream: MediaStream;
        try {
          stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: { exact: want }, ...size }, audio: false });
        } catch {
          stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: want, ...size }, audio: false });
        }
        if (cancelled) return stream.getTracks().forEach((t) => t.stop());
        streamRef.current = stream;
        if (videoRef.current) {
          videoRef.current.srcObject = stream;
          await videoRef.current.play();
        }
        setReady(true);
      } catch {
        setError("Camera blocked. Open this page in Safari or Chrome (not inside Instagram or Messages) and allow camera access.");
      }
    })();
    return () => {
      cancelled = true;
      streamRef.current?.getTracks().forEach((t) => t.stop());
      if ("speechSynthesis" in window) window.speechSynthesis.cancel();
    };
  }, [front]);

  function speak(text: string) {
    return new Promise<void>((resolve) => {
      if (!voice || !("speechSynthesis" in window)) return resolve();
      window.speechSynthesis.cancel();
      const u = new SpeechSynthesisUtterance(text);
      u.rate = slow ? 0.85 : 1;
      u.onend = () => resolve();
      u.onerror = () => resolve();
      window.speechSynthesis.speak(u);
      setTimeout(resolve, 5000); // never hang if the voice engine misbehaves
    });
  }

  function grab() {
    const v = videoRef.current!;
    return toJpeg(v, v.videoWidth, v.videoHeight, 900, front); // mirrored for selfie mode, as the person sees it
  }

  // Wait until the picture stops moving (compares tiny greyscale snapshots), so photos aren't blurry.
  async function waitForSteady(maxMs: number) {
    const v = videoRef.current!;
    const c = document.createElement("canvas");
    c.width = 32; c.height = 24;
    const ctx = c.getContext("2d", { willReadFrequently: true })!;
    let prev: Uint8ClampedArray | null = null;
    let calm = 0;
    const start = Date.now();
    while (Date.now() - start < maxMs) {
      ctx.drawImage(v, 0, 0, 32, 24);
      const cur = ctx.getImageData(0, 0, 32, 24).data;
      if (prev) {
        let diff = 0;
        for (let i = 0; i < cur.length; i += 4) diff += Math.abs(cur[i] - prev[i]);
        const motion = diff / (32 * 24); // average change per pixel, 0..255
        setSteady(Math.max(0, Math.min(1, 1 - motion / 25)));
        calm = motion < 6 ? calm + 1 : 0;
        if (calm >= 4) return; // still for ~0.6 s
      }
      prev = new Uint8ClampedArray(cur);
      await wait(150);
    }
  }

  async function capture(prompts: string[], perPrompt = 1) {
    setPhase("capturing");
    const frames: string[] = [];
    const turnTime = slow ? 2200 : 1300;
    for (const p of prompts) {
      setCaption(p);
      setDir(arrowFor(p));
      await speak(p);
      await wait(turnTime);              // time to turn
      await waitForSteady(slow ? 5000 : 3500);
      for (let k = 0; k < perPrompt; k++) {
        frames.push(grab());
        shutter();
        setShots((s) => [...s, frames.at(-1)!]);
        if (k < perPrompt - 1) { await wait(500); await waitForSteady(1500); }
      }
    }
    setDir("hold");
    return frames;
  }

  // Let the user drop bad photos before anything is sent.
  function askReview(frames: string[]) {
    if (!review) return Promise.resolve(frames.map((_, i) => i));
    setKeep(frames.map(() => true));
    setPhase("review");
    setCaption("Check your photos");
    speak("Done. Check your photos, then send.");
    return new Promise<number[] | null>((resolve) => { reviewResolve.current = resolve; });
  }

  async function run() {
    setError(null);
    setShots([]);
    // Unlock the voice on iPhone: it only talks after a tap.
    if (voice && "speechSynthesis" in window) window.speechSynthesis.speak(new SpeechSynthesisUtterance(""));
    setPhase("countdown");
    for (let i = delay; i > 0; i--) {
      setCaption(String(i));
      if (i <= 3) speak(String(i)); else if (i === delay) speak(`Starting in ${delay}`);
      await wait(1000);
    }

    const scanIds: string[] = [];
    try {
      let frames = await capture(self ? FOCUS[focus].selfPass : FOCUS[focus].barberPass);
      for (let r = 1; r <= 2; r++) {
        const kept = await askReview(frames);
        if (kept === null) { setPhase("idle"); setShots([]); return; } // retake
        frames = kept.map((i) => frames[i]);
        if (!frames.length) { setPhase("idle"); setShots([]); return; }

        setRound(r);
        setPhase("thinking");
        setCaption(r === 1 ? "The AI is looking at the haircut…" : "Checking those angles…");
        scanIds.push(await uploadFrames(frames, userId, sessionId, r === 1 ? "live" : "followup"));

        const res = await postJSON("/api/check", { sessionId, scanIds, round: r });
        if (res.status === 402) { onNoCredits(); setPhase("idle"); return; }
        if (!res.ok) {
          throw new Error(res.data.error ?? (res.status === 504
            ? "The AI took too long. Try again, or use Photos / video for a quicker check."
            : `Check failed (error ${res.status}). Try again.`));
        }
        const reply = res.data as GuideReply;
        if (reply.status === "done") {
          await speak(reply.report.answer
            ? `${reply.report.answer.pass ? "Good" : "Not yet"}. ${reply.report.answer.headline}`
            : `Done. Score ${reply.report.overall_score}. ${reply.report.next_step}`);
          streamRef.current?.getTracks().forEach((t) => t.stop());
          onDone(reply.report);
          return;
        }
        // The AI needs specific extra angles: speak each one and capture it.
        setShots([]);
        await speak(`I need a better look. ${reply.reason}`);
        frames = await capture(reply.requests.map((q) => q.instruction), 2);
      }
    } catch (e) {
      setError(e instanceof Error ? e.message : "Something went wrong.");
      setPhase("idle");
    }
  }

  const toggle = (on: boolean) => `rounded-lg px-3 py-1.5 text-xs ${on ? "bg-neutral-700 text-white" : "border border-neutral-800 text-neutral-500"}`;

  return (
    <div className="space-y-3">
      {phase === "review" ? (
        <div className="space-y-3">
          <p className="text-sm">Tap any blurry or off-target photo to drop it, then send. <span className="text-neutral-500">{keep.filter(Boolean).length} of {shots.length} kept</span></p>
          <div className="grid grid-cols-3 gap-2">
            {shots.map((f, i) => (
              <button key={i} onClick={() => setKeep(keep.map((k, j) => (j === i ? !k : k)))} className="relative">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={f} alt={`photo ${i + 1}`} className={`aspect-[3/4] w-full rounded-lg object-cover ${keep[i] ? "" : "opacity-25"}`} />
                {!keep[i] && <span className="absolute inset-0 grid place-items-center text-2xl">✕</span>}
              </button>
            ))}
          </div>
          <div className="grid grid-cols-2 gap-2">
            <button onClick={() => reviewResolve.current?.(null)} className="rounded-xl border border-neutral-700 px-4 py-3 text-sm">Retake</button>
            <button onClick={() => reviewResolve.current?.(keep.flatMap((k, i) => (k ? [i] : [])))} disabled={!keep.some(Boolean)}
              className="rounded-xl bg-amber-400 px-4 py-3 font-semibold text-black disabled:opacity-40">Send to AI</button>
          </div>
        </div>
      ) : null}

      {/* The camera stays mounted during review so it doesn't restart. */}
      <div className={`relative aspect-[3/4] overflow-hidden rounded-2xl bg-black sm:aspect-video ${phase === "review" ? "hidden" : ""}`}>
        <video ref={videoRef} playsInline muted className={`h-full w-full object-cover ${front ? "-scale-x-100" : ""}`} />

        {/* Framing guide: keep the head inside the oval */}
        {phase !== "thinking" && ready && (
          <div className="pointer-events-none absolute left-1/2 top-[45%] h-[55%] w-[52%] -translate-x-1/2 -translate-y-1/2 rounded-[50%] border-2 border-dashed border-white/40" />
        )}

        {/* Big direction arrow */}
        {arrows && phase === "capturing" && (
          <div className="pointer-events-none absolute inset-0 grid place-items-center">
            <span className="animate-pulse text-8xl text-amber-400 drop-shadow-[0_2px_8px_rgba(0,0,0,0.8)]">{ARROW[dir]}</span>
          </div>
        )}

        {/* Steadiness indicator */}
        {phase === "capturing" && (
          <div className="absolute right-3 top-3 rounded bg-black/70 px-2 py-1 text-xs text-white">
            {steady > 0.75 ? "✓ steady" : "hold still…"}
          </div>
        )}

        {phase !== "idle" && (
          <div className={`absolute inset-x-0 bottom-0 p-3 text-center text-lg font-semibold text-white ${phase === "countdown" ? "inset-y-0 grid place-items-center bg-black/40 text-6xl" : "bg-black/65"}`}>
            {phase === "capturing" && <span className="mr-2 inline-block h-3 w-3 animate-pulse rounded-full bg-red-500" />}
            {phase === "thinking" && <span className="mr-2 inline-block h-4 w-4 animate-spin rounded-full border-2 border-amber-400 border-t-transparent align-middle" />}
            {caption}
          </div>
        )}
        {round > 1 && phase !== "idle" && (
          <span className="absolute left-3 top-3 rounded bg-amber-400 px-2 py-0.5 text-xs font-semibold text-black">AI asked for more angles</span>
        )}
        {!ready && !error && <div className="absolute inset-0 grid place-items-center text-neutral-400">Starting camera…</div>}
      </div>

      {phase === "thinking" && <Thinking label={round > 1 ? "Checking those angles" : undefined} />}

      {shots.length > 0 && phase !== "review" && (
        <div className="flex gap-1 overflow-x-auto">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          {shots.map((f, i) => <img key={i} src={f} alt={`frame ${i + 1}`} className="h-14 rounded" />)}
        </div>
      )}
      {error && <p className="rounded-lg bg-red-950 p-3 text-sm text-red-200">{error}</p>}

      {phase === "idle" && (
        <>
          <div className="flex flex-wrap gap-2">
            <button className={toggle(voice)} onClick={() => setVoice(!voice)}>🔊 Voice {voice ? "on" : "off"}</button>
            <button className={toggle(arrows)} onClick={() => setArrows(!arrows)}>⬅ Arrows {arrows ? "on" : "off"}</button>
            <button className={toggle(slow)} onClick={() => setSlow(!slow)}>🐢 {slow ? "Slow pace" : "Normal pace"}</button>
            <button className={toggle(review)} onClick={() => setReview(!review)}>👀 Review photos {review ? "on" : "off"}</button>
            <button className={toggle(true)} onClick={() => setDelay(delay === 3 ? 5 : delay === 5 ? 10 : 3)}>⏱ Start in {delay}s</button>
          </div>
          <div className="flex gap-2">
            <button onClick={run} disabled={!ready}
              className="flex-1 rounded-xl bg-amber-400 px-5 py-3 font-semibold text-black disabled:opacity-40">
              Start live scan
            </button>
            <button onClick={() => { setReady(false); setFront((f) => !f); }}
              className="rounded-xl border border-neutral-700 px-4 py-3 text-sm">
              {front ? "Use back camera" : "Use selfie camera"}
            </button>
          </div>
          <p className="text-xs text-neutral-500">
            {self
              ? `Prop the phone at head height, 2–3 feet away, light in front of you. Turn when the voice says, then hold still: each photo is taken automatically once the camera is steady (you'll hear a click). Covering: ${FOCUS[focus].zones}.`
              : `Hold the phone 2–3 feet from the client, head inside the oval. Move to each angle, hold still, and the photo is taken automatically (click). Covering: ${FOCUS[focus].zones}.`}
          </p>
        </>
      )}
    </div>
  );
}
