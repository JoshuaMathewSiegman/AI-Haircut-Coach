"use client";

import { useEffect, useRef, useState } from "react";
import type { CheckReport, Flag } from "@/lib/ai";

// Quick view first: score, then the photos with an arrow + short label pointing
// at each problem, then the one thing to fix next. All the written detail
// (categories, full flag list) is folded under "Details".

const COLOR: Record<string, string> = { high: "#ef4444", medium: "#f59e0b", low: "#d4d4d4" };
const ISSUE: Record<string, string> = {
  dark_spot: "Dark spot", line_in_fade: "Line in fade", long_hair: "Long hair", uneven_height: "Uneven height",
  neckline: "Neckline", lineup: "Line-up", scissor_work: "Scissor work", asymmetry: "Uneven sides", other: "Fix",
};
const clamp = (n: unknown) => Math.min(1, Math.max(0, Number(n) || 0));
const scoreColor = (n: number) => (n >= 8 ? "bg-green-500" : n >= 6 ? "bg-amber-400" : "bg-red-500");

type Mark = { n: number; flag: Flag };

type Rect = { x: number; y: number; w: number; h: number };
const overlaps = (a: Rect, b: Rect, pad = 0) =>
  a.x < b.x + b.w + pad && b.x < a.x + a.w + pad && a.y < b.y + b.h + pad && b.y < a.y + a.h + pad;

// Place each label near its problem without covering another label or another problem.
function layout(marks: Mark[], W: number, H: number, fs: number) {
  const boxes = marks.map(({ flag }) => {
    const [bx, by, bw, bh] = (flag.box ?? [0, 0, 0, 0]).map(clamp);
    return { x: bx * W, y: by * H, w: Math.max(bw * W, W * 0.04), h: Math.max(bh * H, H * 0.04) };
  });
  const placed: Rect[] = [];
  return marks.map((m, i) => {
    const b = boxes[i];
    const text = `${m.n}  ${m.flag.label || ISSUE[m.flag.issue] || "Fix"}`;
    const w = Math.min(text.length * fs * 0.56 + fs, W * 0.96), h = fs * 1.6;
    const gx = W * 0.1, gy = H * 0.1;
    const fit = (r: Rect) => ({ ...r, x: Math.min(Math.max(r.x, W * 0.02), W - r.w - W * 0.02), y: Math.min(Math.max(r.y, H * 0.01), H - r.h - H * 0.01) });
    const candidates: Rect[] = [];
    for (const k of [1, 2, 3]) {
      candidates.push(
        { x: b.x + b.w + gx, y: b.y - gy * k, w, h }, { x: b.x - gx - w, y: b.y - gy * k, w, h },
        { x: b.x + b.w + gx, y: b.y + b.h + gy * (k - 1), w, h }, { x: b.x - gx - w, y: b.y + b.h + gy * (k - 1), w, h },
      );
    }
    const others = boxes.filter((_, j) => j !== i);
    const label = candidates.map(fit).find((r) => !placed.some((p) => overlaps(r, p, fs * 0.3)) && !others.some((o) => overlaps(r, o)) && !overlaps(r, b))
      ?? fit(candidates[0]);
    placed.push(label);
    return { ...m, box: b, label: { ...label, text } };
  });
}

// One photo with arrows. Drawn in the photo's own pixel space so arrows keep their shape.
function MarkedPhoto({ url, marks, active, onPick }: {
  url: string; marks: Mark[]; active: number | null; onPick: (n: number) => void;
}) {
  const [size, setSize] = useState<{ w: number; h: number } | null>(null);
  const imgRef = useRef<HTMLImageElement>(null);
  // The photo may finish loading before React attaches onLoad, so also check once on mount.
  useEffect(() => {
    const img = imgRef.current;
    if (img?.complete && img.naturalWidth) setSize({ w: img.naturalWidth, h: img.naturalHeight });
  }, [url]);
  const W = size?.w ?? 1000, H = size?.h ?? 1000;
  const fs = Math.round(W * 0.042);   // label font size
  const sw = Math.max(3, W * 0.007);  // line width

  return (
    <div className="relative overflow-hidden rounded-xl bg-black">
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img ref={imgRef} src={url} alt="Checked photo" className="block w-full"
        onLoad={(e) => setSize({ w: e.currentTarget.naturalWidth, h: e.currentTarget.naturalHeight })} />
      {size && (
        <svg viewBox={`0 0 ${W} ${H}`} className="absolute inset-0 h-full w-full">
          <defs>
            {Object.entries(COLOR).map(([k, c]) => (
              <marker key={k} id={`head-${k}`} viewBox="0 0 10 10" refX="9" refY="5" markerWidth="4" markerHeight="4" orient="auto-start-reverse">
                <path d="M0,0 L10,5 L0,10 z" fill={c} />
              </marker>
            ))}
          </defs>
          {layout(marks, W, H, fs).map(({ n, flag, box, label }) => {
            const { x, y, w, h } = box;
            const cx = x + w / 2, cy = y + h / 2;
            const sev = COLOR[flag.severity] ? flag.severity : "low";
            const color = COLOR[sev];
            // Arrow from the label's closest point to the edge of the circled problem.
            const ax = Math.min(Math.max(cx, label.x + label.h / 2), label.x + label.w - label.h / 2);
            const ay = Math.min(Math.max(cy, label.y), label.y + label.h);
            const rx = w / 2 + sw * 2, ry = h / 2 + sw * 2;
            const dx = ax - cx, dy = ay - cy;
            const k = 1 / Math.sqrt((dx * dx) / (rx * rx) + (dy * dy) / (ry * ry) || 1);
            const tx = cx + dx * k, ty = cy + dy * k;
            const dim = active !== null && active !== n;
            return (
              <g key={n} opacity={dim ? 0.25 : 1} onClick={() => onPick(n)} style={{ cursor: "pointer" }}>
                <ellipse cx={cx} cy={cy} rx={w / 2 + sw} ry={h / 2 + sw} fill="none" stroke={color} strokeWidth={sw} />
                <line x1={ax} y1={ay} x2={tx} y2={ty} stroke={color} strokeWidth={sw} markerEnd={`url(#head-${sev})`} />
                <rect x={label.x} y={label.y} width={label.w} height={label.h} rx={label.h / 2} fill={color} />
                <text x={label.x + fs / 2} y={label.y + label.h * 0.68} fontSize={fs} fontWeight="700" fill="#000">{label.text}</text>
              </g>
            );
          })}
        </svg>
      )}
    </div>
  );
}

export default function Report({ report, photoUrls = [] }: { report: CheckReport; photoUrls?: string[] }) {
  const [active, setActive] = useState<number | null>(null);
  const [details, setDetails] = useState(false);
  const pick = (n: number) => setActive(active === n ? null : n);

  const marks: Mark[] = (report.flags ?? []).map((flag, i) => ({ n: i + 1, flag }));
  const byFrame = new Map<number, Mark[]>();
  const unplaced: Mark[] = [];
  for (const m of marks) {
    if (m.flag.box && typeof m.flag.frame === "number" && photoUrls[m.flag.frame]) {
      byFrame.set(m.flag.frame, [...(byFrame.get(m.flag.frame) ?? []), m]);
    } else unplaced.push(m);
  }
  const frames = [...byFrame.keys()].sort((a, b) => a - b);
  const sel = marks.find((m) => m.n === active);

  const overall = report.overall_score;
  const ring = overall >= 90 ? "bg-green-500 text-black" : overall >= 70 ? "bg-amber-400 text-black" : "bg-red-500 text-white";
  const o = report.observed;

  return (
    <div className="space-y-4 rounded-2xl border border-neutral-800 p-4">
      {/* Custom / in-progress checks lead with a straight answer; full grades lead with the score */}
      {report.answer ? (
        <div className={`rounded-xl p-4 ${report.answer.pass ? "bg-green-600 text-black" : "bg-red-600 text-white"}`}>
          <p className="text-2xl font-bold">{report.answer.pass ? "✓ Good" : "✗ Not yet"}</p>
          <p className="mt-1 font-medium">{report.answer.headline}</p>
        </div>
      ) : (
        <div className="flex items-center gap-3">
          <div className={`grid h-14 w-14 shrink-0 place-items-center rounded-full text-xl font-bold ${ring}`}>{overall}</div>
          <p className="flex-1 text-sm">{report.verdict}</p>
        </div>
      )}

      {/* Photos with arrows */}
      {frames.length > 0 ? (
        <div className="space-y-3">
          {frames.map((f) => <MarkedPhoto key={f} url={photoUrls[f]} marks={byFrame.get(f)!} active={active} onPick={pick} />)}
        </div>
      ) : marks.length === 0 ? (
        <p className="rounded-xl bg-green-950 p-4 text-center font-semibold text-green-300">Clean — nothing to fix ✓</p>
      ) : null}

      {/* Tapped problem: just its fix */}
      {sel && (
        <p className="rounded-xl p-3 text-sm text-black" style={{ background: COLOR[sel.flag.severity] ?? COLOR.low }}>
          <b>{sel.n}. {sel.flag.label || ISSUE[sel.flag.issue]}</b> — {sel.flag.fix}
        </p>
      )}

      {/* Problems the AI couldn't place on a photo still get a short line */}
      {unplaced.map(({ n, flag }) => (
        <p key={n} className="text-sm"><b>{n}. {flag.label || ISSUE[flag.issue]}</b> <span className="text-neutral-400">— {flag.where}</span></p>
      ))}

      <p className="rounded-xl bg-amber-400/10 p-3 text-sm text-amber-200"><b>Fix first:</b> {report.next_step}</p>

      <button onClick={() => setDetails(!details)} className="text-sm text-neutral-400">
        {details ? "Hide details ▲" : "Details ▼"}
      </button>

      {details && (
        <div className="space-y-4">
          {o && (
            <div className="rounded-xl bg-neutral-900 p-3 text-sm">
              <p className="text-neutral-500">What the AI sees</p>
              <p>{[o.height, o.compression, o.cut_type].filter(Boolean).join(" · ")}{o.finish ? ` · ${o.finish} bottom` : ""}{o.neckline ? ` · ${o.neckline} neckline` : ""}</p>
              <p className={o.matches_target ? "text-green-400" : "text-amber-300"}>
                {o.matches_target ? "✓ Matches the target" : "≠ Different from the target"}{o.notes ? ` — ${o.notes}` : ""}
              </p>
            </div>
          )}
          {report.categories?.map((c) => (
            <div key={c.key}>
              <div className="flex justify-between text-sm"><span>{c.name}</span><span className="text-neutral-400">{c.score}/10</span></div>
              <div className="mt-1 h-2 rounded-full bg-neutral-800">
                <div className={`h-2 rounded-full ${scoreColor(c.score)}`} style={{ width: `${Math.max(4, c.score * 10)}%` }} />
              </div>
              <p className="mt-1 text-xs text-neutral-400">{c.notes}</p>
            </div>
          ))}
          {marks.map(({ n, flag }) => (
            <div key={n} className="text-sm">
              <b>{n}. {ISSUE[flag.issue] ?? flag.issue}</b> · {flag.where}
              <p className="text-neutral-400">Fix: {flag.fix}</p>
            </div>
          ))}
          <p className="text-xs text-neutral-500">
            AI confidence {Math.round((report.confidence ?? 0) * 100)}%
            {report.not_visible?.length ? ` · Couldn't see: ${report.not_visible.join(", ")}` : ""}
          </p>
        </div>
      )}
    </div>
  );
}
