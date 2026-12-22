"use client";

import { useEffect, useRef, useState } from "react";
import { uploadFrames, toJpeg, postJSON } from "@/lib/upload";
import type { CheckReport, GuideReply } from "@/lib/ai";
import { FOCUS, type FocusKey } from "@/lib/spec";

// Guided live scan.
// Round 1: the app talks the person around the head and grabs a frame per
// direction. The frames go to the AI, which either grades the cut or asks for
// specific extra angles ("tilt your head down so I can see the nape").
// The app speaks those requests, captures them, and asks again (max 3 rounds).

const GAP_MS = 1800;

type Props = {
  sessionId: string;
  userId: string;
  audience: "self" | "barber";
  focus: FocusKey;
  onDone: (report: CheckReport) => void;
  onNoCredits: () => void;
};

function speak(text: string) {
  return new Promise<void>((resolve) => {
    if (!("speechSynthesis" in window)) return resolve();
    window.speechSynthesis.cancel();
    const u = new SpeechSynthesisUtterance(text);
    u.onend = () => resolve();
    u.onerror = () => resolve();
    window.speechSynthesis.speak(u);
    setTimeout(resolve, 4000); // never hang if the voice engine misbehaves
  });
}
const wait = (ms: number) => new Promise((r) => setTimeout(r, ms));

export default function LiveScan({ sessionId, userId, audience, focus, onDone, onNoCredits }: Props) {
  const videoRef = useRef<HTMLVideoElement>(null);
  const streamRef = useRef<MediaStream | null>(null);
  // Default: selfie camera for your own hair, main (back) camera for a client.
  // Either can be switched; the back camera is sharper and better for the AI.
  const [front, setFront] = useState(audience === "self");
  const self = audience === "self";
  const [ready, setReady] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [phase, setPhase] = useState<"idle" | "countdown" | "capturing" | "thinking">("idle");
  const [caption, setCaption] = useState("");
  const [round, setRound] = useState(0);
  const [shots, setShots] = useState<string[]>([]);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        // Ask firmly for the chosen camera first; some phones ignore a soft request.
        const want = front ? "user" : "environment";
        const size = { width: { ideal: 1920 }, height: { ideal: 1080 } };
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

  function grab() {
    const v = videoRef.current!;
    // Save frames the way the person sees themselves (mirrored for selfie mode).
    return toJpeg(v, v.videoWidth, v.videoHeight, 900, front);
  }

  async function capture(prompts: string[], gap: number, perPrompt = 1) {
    setPhase("capturing");
    const frames: string[] = [];
    for (const p of prompts) {
      setCaption(p);
      await speak(p);
      await wait(gap);
      for (let k = 0; k < perPrompt; k++) {
        frames.push(grab());
        setShots((s) => [...s, frames.at(-1)!]);
        if (k < perPrompt - 1) await wait(600);
      }
    }
    return frames;
  }

  async function run() {
    setError(null);
    setShots([]);
    setPhase("countdown");
    for (let i = 3; i > 0; i--) { setCaption(String(i)); await speak(String(i)); await wait(400); }

    const scanIds: string[] = [];
    try {
      let frames = await capture(self ? FOCUS[focus].selfPass : FOCUS[focus].barberPass, GAP_MS);
      for (let r = 1; r <= 2; r++) {
        setRound(r);
        setPhase("thinking");
        setCaption(r === 1 ? "Looking at your haircut…" : "Checking those angles…");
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
          await speak(`Done. Score ${reply.report.overall_score}. ${reply.report.next_step}`);
          streamRef.current?.getTracks().forEach((t) => t.stop());
          onDone(reply.report);
          return;
        }
        // The AI needs specific extra angles: speak each one and capture it.
        await speak(reply.reason);
        frames = await capture(reply.requests.map((q) => q.instruction), 2500, 2);
      }
    } catch (e) {
      setError(e instanceof Error ? e.message : "Something went wrong.");
      setPhase("idle");
    }
  }

  return (
    <div className="space-y-3">
      <div className="relative aspect-[3/4] overflow-hidden rounded-2xl bg-black sm:aspect-video">
        <video ref={videoRef} playsInline muted className={`h-full w-full object-cover ${front ? "-scale-x-100" : ""}`} />
        {phase !== "idle" && (
          <div className={`absolute inset-x-0 bottom-0 p-3 text-center text-lg font-semibold text-white ${phase === "countdown" ? "inset-y-0 grid place-items-center bg-black/40 text-6xl" : "bg-black/65"}`}>
            {phase === "capturing" && <span className="mr-2 inline-block h-3 w-3 animate-pulse rounded-full bg-red-500" />}
            {phase === "thinking" && <span className="mr-2 inline-block h-4 w-4 animate-spin rounded-full border-2 border-amber-400 border-t-transparent align-middle" />}
            {caption}
          </div>
        )}
        {round > 1 && phase !== "idle" && (
          <span className="absolute left-3 top-3 rounded bg-amber-400 px-2 py-0.5 text-xs font-semibold text-black">
            AI asked for more angles · round {round}
          </span>
        )}
        {!ready && !error && <div className="absolute inset-0 grid place-items-center text-neutral-400">Starting camera…</div>}
      </div>

      {shots.length > 0 && (
        <div className="flex gap-1 overflow-x-auto">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          {shots.map((f, i) => <img key={i} src={f} alt={`frame ${i + 1}`} className="h-14 rounded" />)}
        </div>
      )}
      {error && <p className="rounded-lg bg-red-950 p-3 text-sm text-red-200">{error}</p>}

      <div className="flex gap-2">
        <button onClick={run} disabled={!ready || phase !== "idle"}
          className="flex-1 rounded-xl bg-amber-400 px-5 py-3 font-semibold text-black disabled:opacity-40">
          Start live scan
        </button>
        <button onClick={() => { setReady(false); setFront((f) => !f); }} disabled={phase !== "idle"}
          className="rounded-xl border border-neutral-700 px-4 py-3 text-sm disabled:opacity-40">
          {front ? "Use back camera" : "Use selfie camera"}
        </button>
      </div>
      <p className="text-xs text-neutral-500">
        {self
          ? `Prop the phone at head height, 2–3 feet away, good light. The app will only look at: ${FOCUS[focus].zones}. Hair dry.`
          : `Hold the phone 2–3 feet from the client's head, good light, hair dry. Covering: ${FOCUS[focus].zones}.`}
      </p>
    </div>
  );
}
