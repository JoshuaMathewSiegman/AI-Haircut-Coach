"use client";

import { useEffect, useRef, useState } from "react";
import { createClient } from "@/lib/supabase/client";

// Live camera 360 scan.
// The phone's front camera streams live video. When the user starts, the app
// speaks turn-by-turn directions and grabs a still frame every ~1.9 s for 15 s
// (8 frames: front → left → back → right → front). Frames are uploaded to the
// private "scans" bucket and a scans row is saved. The parent then asks the AI.

const DURATION_MS = 15000;
const FRAME_COUNT = 8;
const PROMPTS = [
  "Face the camera",
  "Turn slowly to your left",
  "Keep turning",
  "Back of your head to the camera",
  "Keep turning",
  "Right side to the camera",
  "Keep turning",
  "Face the camera again",
];

type Props = {
  sessionId: string;
  userId: string;
  kind: "before" | "check";
  onDone: (scanId: string) => void;
};

function speak(text: string) {
  if (typeof window === "undefined" || !("speechSynthesis" in window)) return;
  window.speechSynthesis.cancel();
  window.speechSynthesis.speak(new SpeechSynthesisUtterance(text));
}

export default function Scanner({ sessionId, userId, kind, onDone }: Props) {
  const videoRef = useRef<HTMLVideoElement>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const [ready, setReady] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [phase, setPhase] = useState<"idle" | "countdown" | "recording" | "uploading">("idle");
  const [prompt, setPrompt] = useState("");
  const [count, setCount] = useState(3);
  const [frames, setFrames] = useState<string[]>([]);
  const [level, setLevel] = useState(false);
  const [tilt, setTilt] = useState(0);

  // Start the front camera.
  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const stream = await navigator.mediaDevices.getUserMedia({
          video: { facingMode: "user", width: { ideal: 1280 }, height: { ideal: 720 } },
          audio: false,
        });
        if (cancelled) return stream.getTracks().forEach((t) => t.stop());
        streamRef.current = stream;
        if (videoRef.current) {
          videoRef.current.srcObject = stream;
          await videoRef.current.play();
        }
        setReady(true);
      } catch {
        setError(
          "Camera blocked. Open this page in Safari or Chrome (not inside Instagram/Messages) and allow camera access.",
        );
      }
    })();
    return () => {
      cancelled = true;
      streamRef.current?.getTracks().forEach((t) => t.stop());
      if (typeof window !== "undefined" && "speechSynthesis" in window) window.speechSynthesis.cancel();
    };
  }, []);

  // Level line: uses the phone's tilt sensor so the box-up line is truly level.
  useEffect(() => {
    if (!level) return;
    const onTilt = (e: DeviceOrientationEvent) => setTilt(e.gamma ?? 0);
    window.addEventListener("deviceorientation", onTilt);
    return () => window.removeEventListener("deviceorientation", onTilt);
  }, [level]);

  async function toggleLevel() {
    // iPhone asks for motion permission first.
    const D = DeviceOrientationEvent as unknown as { requestPermission?: () => Promise<string> };
    if (!level && typeof D.requestPermission === "function") {
      try { await D.requestPermission(); } catch { /* ignore */ }
    }
    setLevel((v) => !v);
  }

  function grab(): string {
    const v = videoRef.current!;
    const canvas = document.createElement("canvas");
    const scale = Math.min(1, 768 / v.videoWidth);
    canvas.width = Math.round(v.videoWidth * scale);
    canvas.height = Math.round(v.videoHeight * scale);
    canvas.getContext("2d")!.drawImage(v, 0, 0, canvas.width, canvas.height);
    return canvas.toDataURL("image/jpeg", 0.8);
  }

  async function start() {
    setError(null);
    setFrames([]);
    setPhase("countdown");
    for (let i = 3; i > 0; i--) {
      setCount(i);
      speak(String(i));
      await new Promise((r) => setTimeout(r, 900));
    }

    setPhase("recording");
    const shots: string[] = [];
    const gap = DURATION_MS / FRAME_COUNT;
    for (let i = 0; i < FRAME_COUNT; i++) {
      setPrompt(PROMPTS[i]);
      speak(PROMPTS[i]);
      await new Promise((r) => setTimeout(r, gap));
      shots.push(grab());
      setFrames([...shots]);
    }
    speak("Done. Analyzing.");
    await upload(shots);
  }

  async function upload(shots: string[]) {
    setPhase("uploading");
    const supabase = createClient();
    const scanId = crypto.randomUUID();
    const paths: string[] = [];

    for (let i = 0; i < shots.length; i++) {
      const blob = await (await fetch(shots[i])).blob();
      const path = `${userId}/${sessionId}/${kind}-${scanId}-${i}.jpg`;
      const { error: upErr } = await supabase.storage
        .from("scans")
        .upload(path, blob, { contentType: "image/jpeg" });
      if (upErr) {
        setError("Upload failed: " + upErr.message);
        setPhase("idle");
        return;
      }
      paths.push(path);
    }

    const { error: dbErr } = await supabase.from("scans").insert({
      id: scanId, session_id: sessionId, user_id: userId, kind, frame_paths: paths,
    });
    if (dbErr) {
      setError("Could not save scan: " + dbErr.message);
      setPhase("idle");
      return;
    }
    streamRef.current?.getTracks().forEach((t) => t.stop());
    onDone(scanId);
  }

  return (
    <div className="space-y-3">
      <div className="relative overflow-hidden rounded-2xl bg-black aspect-[3/4] sm:aspect-video">
        <video
          ref={videoRef}
          playsInline
          muted
          className="h-full w-full object-cover -scale-x-100"
        />

        {level && (
          <div
            className="pointer-events-none absolute left-0 right-0 top-1/2 h-0.5"
            style={{
              transform: `rotate(${-tilt}deg)`,
              background: Math.abs(tilt) < 1.5 ? "#22c55e" : "#f59e0b",
            }}
          >
            <span className="absolute right-3 -top-6 rounded bg-black/70 px-2 text-xs text-white">
              {Math.abs(tilt) < 1.5 ? "Level" : `${tilt.toFixed(1)}°`}
            </span>
          </div>
        )}

        {phase === "countdown" && (
          <div className="absolute inset-0 grid place-items-center bg-black/40 text-7xl font-bold text-white">
            {count}
          </div>
        )}
        {phase === "recording" && (
          <div className="absolute inset-x-0 bottom-0 bg-black/60 p-3 text-center text-lg font-semibold text-white">
            <span className="mr-2 inline-block h-3 w-3 animate-pulse rounded-full bg-red-500" />
            {prompt}
          </div>
        )}
        {phase === "uploading" && (
          <div className="absolute inset-0 grid place-items-center bg-black/60 text-white">
            Saving your scan…
          </div>
        )}
        {!ready && !error && (
          <div className="absolute inset-0 grid place-items-center text-neutral-400">Starting camera…</div>
        )}
      </div>

      {frames.length > 0 && (
        <div className="flex gap-1 overflow-x-auto">
          {frames.map((f, i) => (
            // eslint-disable-next-line @next/next/no-img-element
            <img key={i} src={f} alt={`frame ${i + 1}`} className="h-16 rounded -scale-x-100" />
          ))}
        </div>
      )}

      {error && <p className="rounded-lg bg-red-950 p-3 text-sm text-red-200">{error}</p>}

      <div className="flex flex-wrap gap-2">
        <button
          onClick={start}
          disabled={!ready || phase !== "idle"}
          className="flex-1 rounded-xl bg-amber-400 px-5 py-3 font-semibold text-black disabled:opacity-40"
        >
          {kind === "before" ? "Start 360 scan" : "Start check scan"}
        </button>
        <button
          onClick={toggleLevel}
          className="rounded-xl border border-neutral-700 px-4 py-3 text-sm"
        >
          {level ? "Hide level" : "Level line"}
        </button>
      </div>
      <p className="text-xs text-neutral-500">
        {kind === "before"
          ? "Prop the phone at head height. Turn slowly in a full circle while the app talks you through it (15 s)."
          : "Lift your hair with a comb or your hand, then turn slowly so the AI can find dark spots and long hairs."}
      </p>
    </div>
  );
}
