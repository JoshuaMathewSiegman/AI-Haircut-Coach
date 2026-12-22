"use client";

import { useEffect, useState } from "react";

// What the AI is doing while the user waits: rotating steps and a progress bar
// that eases toward ~90% (it jumps to done when the report arrives).
const STEPS = [
  "Reading the photos",
  "Working out the style",
  "Checking the blend",
  "Looking for dark spots",
  "Comparing left and right",
  "Checking the edges",
  "Writing your adjustments",
];

export default function Thinking({ label }: { label?: string }) {
  const [t, setT] = useState(0);
  useEffect(() => {
    const id = setInterval(() => setT((x) => x + 1), 1000);
    return () => clearInterval(id);
  }, []);
  const step = STEPS[Math.floor(t / 4) % STEPS.length];
  const pct = Math.round(90 * (1 - Math.exp(-t / 25)));
  return (
    <div className="space-y-2 rounded-xl border border-neutral-800 p-4">
      <div className="flex items-center gap-3">
        <span className="relative grid h-9 w-9 place-items-center">
          <span className="absolute inset-0 animate-ping rounded-full bg-amber-400/30" />
          <span className="h-3 w-3 rounded-full bg-amber-400" />
        </span>
        <div>
          <p className="font-semibold">{label ?? "The AI is checking the haircut"}</p>
          <p key={step} className="fade-in text-sm text-neutral-400">{step}…</p>
        </div>
      </div>
      <div className="h-1.5 overflow-hidden rounded-full bg-neutral-800">
        <div className="h-full rounded-full bg-gradient-to-r from-amber-300 to-amber-500 transition-all duration-1000" style={{ width: `${pct}%` }} />
      </div>
    </div>
  );
}
