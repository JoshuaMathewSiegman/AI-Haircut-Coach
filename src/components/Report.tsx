"use client";

import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { MapPin, Scissors, Info } from "lucide-react";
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
                {/* dark outline under each mark so it stays visible on light or busy photos */}
                <ellipse cx={cx} cy={cy} rx={w / 2 + sw} ry={h / 2 + sw} fill="none" stroke="#000" strokeOpacity={0.55} strokeWidth={sw * 2.2} />
                <ellipse cx={cx} cy={cy} rx={w / 2 + sw} ry={h / 2 + sw} fill="none" stroke={color} strokeWidth={sw} />
                <line x1={ax} y1={ay} x2={tx} y2={ty} stroke="#000" strokeOpacity={0.55} strokeWidth={sw * 2.2} />
                <line x1={ax} y1={ay} x2={tx} y2={ty} stroke={color} strokeWidth={sw} markerEnd={`url(#head-${sev})`} />
                <rect x={label.x} y={label.y} width={label.w} height={label.h} rx={label.h / 2} fill={color} stroke="#000" strokeOpacity={0.35} strokeWidth={sw * 0.8} />
                <text x={label.x + fs / 2} y={label.y + label.h * 0.68} fontSize={fs} fontWeight="700" fill="#000">{label.text}</text>
              </g>
            );
          })}
        </svg>
      )}
    </div>
  );
}

const KIND = {
  fix: { text: "Fix", cls: "bg-red-500/20 text-red-300" },
  preference: { text: "Style choice", cls: "bg-sky-500/20 text-sky-300" },
  look: { text: "Worth a look · no points off", cls: "bg-neutral-500/20 text-neutral-300" },
};

// The full report, teacher-style:
// 1) how the AI read the cut + score (or ✓/✗ for step checks)
// 2) photos with arrows, each number explained right under the photo
// 3) Path to 100: ordered steps with points
// 4) Left vs right: photos side by side + every difference
// 5) Details folded away
const REASONS = [
  "That's loose hair, not uncut",
  "Intentional / client's preference",
  "That's lighting or a shadow",
  "It's not there",
  "Wrong spot or wrong side",
];

// Score counts up when the report appears.
function CountUp({ to }: { to: number }) {
  const [n, setN] = useState(0);
  useEffect(() => {
    let raf = 0;
    const start = performance.now();
    const tick = (now: number) => {
      const k = Math.min(1, (now - start) / 900);
      setN(Math.round(to * (1 - Math.pow(1 - k, 3))));
      if (k < 1) raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [to]);
  return <>{n}</>;
}

export default function Report({ report, photoUrls = [], correct }: {
  report: CheckReport; photoUrls?: string[];
  correct?: { sessionId: string; resultId: string }; // set = this grade can be corrected point by point
}) {
  const router = useRouter();
  const [active, setActive] = useState<number | null>(null);
  const [fixes, setFixes] = useState<Record<number, { reason: string; note: string }>>({});
  const [editing, setEditing] = useState<number | null>(null);
  const [sending, setSending] = useState(false);
  const [sendError, setSendError] = useState<string | null>(null);

  async function sendCorrections() {
    if (!correct) return;
    setSending(true); setSendError(null);
    const corrections = Object.entries(fixes).map(([n, v]) => ({ n: Number(n), reason: v.reason, note: v.note || undefined }));
    const res = await fetch("/api/dispute", {
      method: "POST", headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ sessionId: correct.sessionId, resultId: correct.resultId, corrections }),
    });
    const data = await res.json().catch(() => ({}));
    setSending(false);
    if (!res.ok) return setSendError(data.error ?? "Couldn't re-grade.");
    setFixes({}); setEditing(null);
    router.refresh();
  }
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
  // Show the photo with problem 1 first, then 2, ...
  const frames = [...byFrame.keys()].sort((a, b) => byFrame.get(a)![0].n - byFrame.get(b)![0].n);

  const overall = report.overall_score;
  const ring = overall >= 90 ? "bg-green-500 text-black" : overall >= 70 ? "bg-amber-400 text-black" : "bg-red-500 text-white";
  const lr = report.left_right;
  const path = report.path_to_100 ?? [];
  const o = report.observed;

  const FlagLine = ({ m }: { m: Mark }) => {
    const f = m.flag;
    const k = KIND[f.kind ?? "fix"] ?? KIND.fix;
    const fixed = fixes[m.n];
    return (
      <li onClick={() => pick(m.n)} className={`cursor-pointer rounded-xl border p-3 text-sm ${fixed ? "border-sky-500 opacity-70" : active === m.n ? "border-white" : "border-neutral-800"}`}>
        <div className="flex items-center gap-2">
          <span className="grid h-6 w-6 shrink-0 place-items-center rounded-full text-xs font-bold text-black" style={{ background: COLOR[f.severity] ?? COLOR.low }}>{m.n}</span>
          <span className="font-semibold">{f.what || f.label || ISSUE[f.issue]}</span>
          <span className={`ml-auto shrink-0 rounded px-1.5 py-0.5 text-[10px] ${k.cls}`}>{k.text}</span>
        </div>
        <p className="mt-1 flex gap-1.5 text-neutral-400"><MapPin size={15} className="mt-0.5 shrink-0" />{f.where}</p>
        <p className="mt-1 flex gap-1.5"><Scissors size={15} className="mt-0.5 shrink-0 text-amber-300" />{f.fix}</p>
        {f.why && <p className="mt-1 flex gap-1.5 text-neutral-400"><Info size={15} className="mt-0.5 shrink-0" />{f.why}</p>}
        {f.kind === "preference" && f.preference_note && <p className="mt-1 text-sky-300">Fine to leave if: {f.preference_note}</p>}

        {correct && (
          <div className="mt-2" onClick={(e) => e.stopPropagation()}>
            {fixed ? (
              <p className="text-sky-300">
                ✎ Marked wrong: {fixed.reason}{fixed.note ? ` (${fixed.note})` : ""}{" "}
                <button className="text-neutral-400 underline" onClick={() => { const c = { ...fixes }; delete c[m.n]; setFixes(c); }}>undo</button>
              </p>
            ) : editing === m.n ? (
              <div className="space-y-2">
                <div className="flex flex-wrap gap-1.5">
                  {REASONS.map((r) => (
                    <button key={r} className="rounded-full border border-neutral-600 px-2.5 py-1 text-xs hover:border-sky-400"
                      onClick={() => { setFixes({ ...fixes, [m.n]: { reason: r, note: (document.getElementById(`note-${m.n}`) as HTMLInputElement | null)?.value ?? "" } }); setEditing(null); }}>
                      {r}
                    </button>
                  ))}
                </div>
                <input id={`note-${m.n}`} placeholder="Optional: say more, then tap a reason"
                  className="w-full rounded-lg border border-neutral-800 bg-neutral-950 p-2 text-xs" />
              </div>
            ) : (
              <button className="text-xs text-neutral-400 underline" onClick={() => setEditing(m.n)}>✗ This isn&apos;t right</button>
            )}
          </div>
        )}
      </li>
    );
  };

  return (
    <div className="space-y-5 rounded-2xl border border-neutral-800 p-4">
      {/* 1. Answer / score + how the AI read the cut */}
      {report.answer ? (
        <div className={`rounded-xl p-4 ${report.answer.pass ? "bg-green-600 text-black" : "bg-red-600 text-white"}`}>
          <p className="text-2xl font-bold">{report.answer.pass ? "✓ Good" : "✗ Not yet"}</p>
          <p className="mt-1 font-medium">{report.answer.headline}</p>
        </div>
      ) : (
        <div className="flex items-center gap-3">
          <div className="shrink-0 text-center">
            <div className={`grid h-14 w-14 place-items-center rounded-full font-display text-xl font-bold ${ring}`}><CountUp to={overall} /></div>
            <p className="mt-1 text-[10px] leading-tight text-neutral-500">a guide,<br />not the goal</p>
          </div>
          <p className="flex-1 text-sm">{report.verdict}</p>
        </div>
      )}
      {report.read && (
        <div className={`rounded-xl p-3 text-sm ${report.matches_description === false ? "bg-amber-950 text-amber-200" : "bg-neutral-900"}`}>
          <span className="text-neutral-400">How I read this cut: </span>{report.read}
          {report.engine === "gemini-video" && <p className="mt-1 text-xs text-sky-300">🎬 Watched your video, plus the photos from it</p>}
          {report.engine_note && <p className="mt-1 text-xs text-neutral-400">{report.engine_note}</p>}
          {report.matches_description === false && report.mismatch_note && (
            <p className="mt-1">≠ {report.mismatch_note} <span className="text-neutral-400">If I read it wrong, tap Dispute and tell me.</span></p>
          )}
        </div>
      )}

      {/* 2. Photos with arrows, each number explained right underneath */}
      {frames.map((f) => (
        <div key={f} className="space-y-2">
          <MarkedPhoto url={photoUrls[f]} marks={byFrame.get(f)!} active={active} onPick={pick} />
          <ul className="space-y-2">{byFrame.get(f)!.map((m) => <FlagLine key={m.n} m={m} />)}</ul>
        </div>
      ))}
      {unplaced.length > 0 && <ul className="space-y-2">{unplaced.map((m) => <FlagLine key={m.n} m={m} />)}</ul>}
      {marks.length === 0 && !report.answer && (
        <p className="rounded-xl bg-green-950 p-4 text-center font-semibold text-green-300">Clean: nothing to fix ✓</p>
      )}

      {/* 3. Path to 100 */}
      {path.length > 0 && (
        <section className="space-y-2">
          <h3 className="font-semibold">Top adjustments</h3>
          <ol className="space-y-2">
            {path.map((p, i) => (
              <li key={i} className="flex gap-3 rounded-xl bg-neutral-900 p-3 text-sm">
                <span className="grid h-7 w-7 shrink-0 place-items-center rounded-full bg-amber-400 font-bold text-black">{i + 1}</span>
                <div className="flex-1">
                  <p className="font-semibold">{p.step} {Number(p.points) > 0 && <span className="text-xs font-normal text-green-400">+{p.points}</span>}
                    {p.kind === "preference" && <span className="ml-2 rounded bg-sky-500/20 px-1.5 py-0.5 text-[10px] text-sky-300">Style choice</span>}</p>
                  <p className="flex gap-1.5 text-neutral-400"><MapPin size={15} className="mt-0.5 shrink-0" />{p.where}</p>
                  <p className="flex gap-1.5"><Scissors size={15} className="mt-0.5 shrink-0 text-amber-300" />{p.how}</p>
                  {p.kind === "preference" && p.preference_note && <p className="text-sky-300">Fine to skip if: {p.preference_note}</p>}
                </div>
              </li>
            ))}
          </ol>
          <p className="text-xs text-neutral-500">Small differences in light, angle and how the hair sits can move the grade a few points. Focus on the adjustments.</p>
        </section>
      )}

      {/* 4. Left vs right */}
      {lr && (lr.rows?.length ?? 0) > 0 && (
        <section className="space-y-2">
          <h3 className="font-semibold">Left vs right</h3>
          {lr.left_frame != null && lr.right_frame != null && photoUrls[lr.left_frame] && photoUrls[lr.right_frame] && (
            <div className="grid grid-cols-2 gap-2">
              {[["Client's left", lr.left_frame], ["Client's right", lr.right_frame]].map(([label, f]) => (
                <figure key={label as string}>
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img src={photoUrls[f as number]} alt={label as string} className="aspect-[3/4] w-full rounded-lg object-cover" />
                  <figcaption className="mt-1 text-center text-xs text-neutral-400">{label}</figcaption>
                </figure>
              ))}
            </div>
          )}
          {!lr.comparable && <p className="text-xs text-amber-300">These two photos are at different angles, so this comparison is rough. Same distance and angle on both sides gives a fair check.</p>}
          <div className="overflow-hidden rounded-xl border border-neutral-800 text-sm">
            <div className="grid grid-cols-[1fr_1fr_1fr_auto] gap-2 bg-neutral-900 p-2 text-xs text-neutral-400">
              <span></span><span>Left</span><span>Right</span><span></span>
            </div>
            {lr.rows.map((r, i) => (
              <div key={i} className="grid grid-cols-[1fr_1fr_1fr_auto] gap-2 border-t border-neutral-800 p-2">
                <span className="font-medium">{r.aspect}</span><span>{r.left}</span><span>{r.right}</span>
                <span className={r.match ? "text-green-400" : "text-red-400"}>{r.match ? "✓" : "≠"}</span>
              </div>
            ))}
          </div>
          {lr.summary && <p className="text-sm text-neutral-300">{lr.summary}</p>}
        </section>
      )}

      <p className="rounded-xl bg-amber-400/10 p-3 text-sm text-amber-200"><b>Start here:</b> {report.next_step}</p>

      {Object.keys(fixes).length > 0 && (
        <div className="sticky bottom-3 z-10 space-y-2 rounded-xl bg-sky-600 p-3 text-white shadow-lg">
          <button onClick={sendCorrections} disabled={sending} className="w-full font-semibold disabled:opacity-60">
            {sending ? "Re-grading with your corrections…" : `Re-grade with ${Object.keys(fixes).length} correction${Object.keys(fixes).length > 1 ? "s" : ""} (free)`}
          </button>
          {sendError && <p className="text-xs">{sendError}</p>}
        </div>
      )}

      {/* 5. Details */}
      <button onClick={() => setDetails(!details)} className="text-sm text-neutral-400">
        {details ? "Hide scores by category ▲" : "Scores by category ▼"}
      </button>
      {details && (
        <div className="space-y-3">
          {!report.read && o && (
            <p className="rounded-xl bg-neutral-900 p-3 text-sm">{[o.height, o.compression, o.cut_type].filter(Boolean).join(" · ")} — {o.notes}</p>
          )}
          {report.categories?.map((c) => (
            <div key={c.key + c.name}>
              <div className="flex justify-between text-sm"><span>{c.name}</span><span className="text-neutral-400">{c.score == null ? "n/a" : `${c.score}/10`}</span></div>
              {c.score != null && (
                <div className="mt-1 h-2 rounded-full bg-neutral-800">
                  <div className={`h-2 rounded-full ${scoreColor(c.score)}`} style={{ width: `${Math.max(4, c.score * 10)}%` }} />
                </div>
              )}
              <p className="mt-1 text-xs text-neutral-400">{c.notes}</p>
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
