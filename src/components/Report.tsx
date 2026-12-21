"use client";

import { useState } from "react";
import type { CheckReport, Flag } from "@/lib/ai";

const SEVERITY: Record<string, string> = {
  high: "bg-red-500/20 text-red-300",
  medium: "bg-amber-500/20 text-amber-300",
  low: "bg-neutral-700/60 text-neutral-300",
};
const ISSUE: Record<string, string> = {
  dark_spot: "Dark spot", line_in_fade: "Line in fade", long_hair: "Long hair", uneven_height: "Uneven height",
  neckline: "Neckline", lineup: "Line-up", scissor_work: "Scissor work", asymmetry: "Uneven sides", other: "Other",
};

const scoreColor = (n: number) => (n >= 8 ? "bg-green-500" : n >= 6 ? "bg-amber-400" : "bg-red-500");

const BOX: Record<string, string> = { high: "#ef4444", medium: "#f59e0b", low: "#a3a3a3" };
const clamp = (n: number) => Math.min(1, Math.max(0, Number(n) || 0));

// One photo with the AI's numbered boxes drawn on top.
function Annotated({ url, marks, active, onPick }: {
  url: string; marks: { n: number; flag: Flag }[]; active: number | null; onPick: (n: number) => void;
}) {
  return (
    <div className="relative overflow-hidden rounded-xl bg-black">
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src={url} alt="Checked photo" className="block w-full" />
      <svg viewBox="0 0 100 100" preserveAspectRatio="none" className="absolute inset-0 h-full w-full">
        {marks.map(({ n, flag }) => {
          const [x, y, w, h] = (flag.box ?? [0, 0, 0, 0]).map(clamp);
          const on = active === null || active === n;
          return (
            <rect key={n} x={x * 100} y={y * 100} width={Math.max(2, w * 100)} height={Math.max(2, h * 100)}
              fill="none" stroke={BOX[flag.severity] ?? BOX.low} strokeWidth={on ? 0.9 : 0.4}
              vectorEffect="non-scaling-stroke" opacity={on ? 1 : 0.35} rx="1" />
          );
        })}
      </svg>
      {marks.map(({ n, flag }) => {
        const [x, y] = (flag.box ?? [0, 0]).map(clamp);
        return (
          <button key={n} onClick={() => onPick(n)}
            style={{ left: `${x * 100}%`, top: `${y * 100}%`, background: BOX[flag.severity] ?? BOX.low }}
            className={`absolute -translate-x-1/2 -translate-y-1/2 grid h-6 w-6 place-items-center rounded-full text-xs font-bold text-black shadow ${active === n ? "ring-2 ring-white" : ""}`}>
            {n}
          </button>
        );
      })}
    </div>
  );
}

// The graded report: overall score, what the AI sees vs the target,
// the photos with each problem boxed and numbered, a bar per category,
// then the numbered flags with locations and fixes.
export default function Report({ report, photoUrls = [] }: { report: CheckReport; photoUrls?: string[] }) {
  const [active, setActive] = useState<number | null>(null);
  const [showAll, setShowAll] = useState(false);
  const numbered = (report.flags ?? []).map((flag, i) => ({ n: i + 1, flag }));
  const byFrame = new Map<number, { n: number; flag: Flag }[]>();
  for (const m of numbered) {
    if (m.flag.box && typeof m.flag.frame === "number" && photoUrls[m.flag.frame]) {
      byFrame.set(m.flag.frame, [...(byFrame.get(m.flag.frame) ?? []), m]);
    }
  }
  const flaggedFrames = [...byFrame.keys()].sort((a, b) => a - b);
  const otherFrames = photoUrls.map((_, i) => i).filter((i) => !byFrame.has(i));
  const overall = report.overall_score;
  const ring = overall >= 90 ? "bg-green-500 text-black" : overall >= 70 ? "bg-amber-400 text-black" : "bg-red-500 text-white";
  const o = report.observed;

  return (
    <div className="space-y-5 rounded-2xl border border-neutral-800 p-5">
      <div className="flex items-center gap-4">
        <div className={`grid h-16 w-16 shrink-0 place-items-center rounded-full text-xl font-bold ${ring}`}>{overall}</div>
        <p className="flex-1">{report.verdict}</p>
      </div>

      {o && (
        <div className="rounded-xl bg-neutral-900 p-3 text-sm">
          <p className="mb-1 text-neutral-500">What the AI sees</p>
          <p>
            {[o.height, o.compression, o.cut_type].filter(Boolean).join(" · ")}
            {o.finish ? ` · ${o.finish} bottom` : ""}{o.neckline ? ` · ${o.neckline} neckline` : ""}
          </p>
          <p className={`mt-1 ${o.matches_target ? "text-green-400" : "text-amber-300"}`}>
            {o.matches_target ? "✓ Matches what you asked for" : "≠ Different from what you asked for"}
            {o.notes ? ` — ${o.notes}` : ""}
          </p>
        </div>
      )}

      {flaggedFrames.length > 0 && (
        <div className="space-y-3">
          <p className="text-sm text-neutral-400">Tap a number to see that problem.</p>
          <div className="grid gap-3 sm:grid-cols-2">
            {flaggedFrames.map((f) => (
              <Annotated key={f} url={photoUrls[f]} marks={byFrame.get(f)!} active={active}
                onPick={(n) => setActive(active === n ? null : n)} />
            ))}
          </div>
        </div>
      )}
      {otherFrames.length > 0 && (
        <div>
          <button onClick={() => setShowAll(!showAll)} className="text-sm text-neutral-400">
            {showAll ? "Hide" : "Show"} {otherFrames.length} photo{otherFrames.length > 1 ? "s" : ""} with no problems marked
          </button>
          {showAll && (
            <div className="mt-2 grid grid-cols-3 gap-2 sm:grid-cols-4">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              {otherFrames.map((f) => <img key={f} src={photoUrls[f]} alt={`Photo ${f + 1}`} className="rounded-lg" />)}
            </div>
          )}
        </div>
      )}

      <div className="space-y-3">
        {report.categories?.map((c) => (
          <div key={c.key}>
            <div className="flex justify-between text-sm">
              <span className="font-medium">{c.name}</span>
              <span className="text-neutral-400">{c.score}/10</span>
            </div>
            <div className="mt-1 h-2 rounded-full bg-neutral-800">
              <div className={`h-2 rounded-full ${scoreColor(c.score)}`} style={{ width: `${Math.max(4, c.score * 10)}%` }} />
            </div>
            <p className="mt-1 text-xs text-neutral-400">{c.notes}</p>
          </div>
        ))}
      </div>

      {report.flags?.length > 0 ? (
        <ul className="space-y-2">
          {numbered.map(({ n, flag: f }) => (
            <li key={n} onClick={() => setActive(active === n ? null : n)}
              className={`cursor-pointer rounded-xl border p-3 text-sm ${active === n ? "border-white" : "border-neutral-800"}`}>
              <span className="mr-2 inline-grid h-5 w-5 place-items-center rounded-full text-xs font-bold text-black"
                style={{ background: BOX[f.severity] ?? BOX.low }}>{n}</span>
              <span className={`mr-2 rounded px-1.5 py-0.5 text-xs ${SEVERITY[f.severity] ?? SEVERITY.low}`}>
                {ISSUE[f.issue] ?? f.issue}
              </span>
              <span className="font-medium">{f.where}</span>
              <p className="mt-1 text-neutral-400">Fix: {f.fix}</p>
            </li>
          ))}
        </ul>
      ) : (
        <p className="text-sm text-green-400">No problems flagged.</p>
      )}

      <p className="rounded-lg bg-amber-400/10 p-3 text-amber-200"><b>Next:</b> {report.next_step}</p>
      <p className="text-xs text-neutral-500">
        AI confidence {Math.round((report.confidence ?? 0) * 100)}%
        {report.not_visible?.length ? ` · Couldn't see: ${report.not_visible.join(", ")}` : ""}
      </p>
    </div>
  );
}
