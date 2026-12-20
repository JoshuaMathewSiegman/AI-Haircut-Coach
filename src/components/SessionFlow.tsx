"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import Scanner from "./Scanner";
import BuyButton from "./BuyButton";
import type { Style } from "@/lib/cutmaps";
import type { Analysis, CheckReport } from "@/lib/ai";

type Props = {
  sessionId: string;
  userId: string;
  style: Style;
  credits: number;
  hand: string;
  analysis: Analysis | null;
  beforeScanId: string | null;
  previewUrl: string | null;
  hasPreview: boolean;
  beforeFrames: string[];
  checks: { id: string; created_at: string; report: CheckReport }[];
};

const SEVERITY: Record<string, string> = {
  high: "bg-red-500/20 text-red-300",
  medium: "bg-amber-500/20 text-amber-300",
  low: "bg-neutral-700/60 text-neutral-300",
};

const ISSUE: Record<string, string> = {
  dark_spot: "Dark spot", long_hair: "Long hair", uneven_fade: "Fade line", lineup: "Line-up",
  box_up: "Box-up", asymmetry: "Uneven sides", other: "Other",
};

async function post(url: string, body: object) {
  const res = await fetch(url, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) });
  const data = await res.json().catch(() => ({}));
  return { ok: res.ok, status: res.status, data };
}

export default function SessionFlow(p: Props) {
  const router = useRouter();
  const [busy, setBusy] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [noCredits, setNoCredits] = useState(false);
  const [scanning, setScanning] = useState<"before" | "check" | null>(p.analysis ? null : "before");
  const [done, setDone] = useState<Record<string, boolean>>({});
  const [mirror, setMirror] = useState(false);

  async function analyze(scanId: string) {
    setScanning(null);
    setBusy("Reading your cut and building your cut map…");
    setError(null);
    const r = await post("/api/analyze", { sessionId: p.sessionId, scanId });
    setBusy(null);
    if (r.status === 402) { setNoCredits(true); return; }
    if (!r.ok) { setError(r.data.error ?? "Something went wrong."); return; }
    router.refresh();
  }

  async function check(scanId: string) {
    setScanning(null);
    setBusy("Checking for dark spots, long hairs and grading your fade…");
    setError(null);
    const r = await post("/api/check", { sessionId: p.sessionId, scanId });
    setBusy(null);
    if (!r.ok) { setError(r.data.error ?? "Something went wrong."); return; }
    router.refresh();
  }

  async function makePreview() {
    setBusy("Drawing your new cut (about 30 s)…");
    setError(null);
    const r = await post("/api/preview", { sessionId: p.sessionId });
    setBusy(null);
    if (!r.ok) { setError(r.data.error ?? "Preview failed."); return; }
    router.refresh();
  }

  async function remove() {
    if (!confirm("Delete this haircut and all its photos?")) return;
    await post("/api/session-delete", { sessionId: p.sessionId });
    router.push("/dashboard");
    router.refresh();
  }

  const mapBySection = new Map(p.analysis?.cut_map.map((c) => [c.section_id, c]) ?? []);
  const latest = p.checks[0]?.report;

  return (
    <div className="space-y-8">
      <div className="flex items-start justify-between gap-4">
        <div>
          <p className="text-sm text-amber-400">Target style</p>
          <h1 className="text-2xl font-bold">{p.style.name}</h1>
        </div>
        <button onClick={remove} className="text-sm text-neutral-500 hover:text-red-400">Delete</button>
      </div>

      {busy && (
        <div className="flex items-center gap-3 rounded-xl border border-neutral-800 p-4">
          <span className="h-4 w-4 animate-spin rounded-full border-2 border-amber-400 border-t-transparent" />
          {busy}
        </div>
      )}
      {error && <p className="rounded-lg bg-red-950 p-3 text-sm text-red-200">{error}</p>}
      {noCredits && (
        <div className="space-y-3 rounded-2xl border border-amber-400/50 p-5">
          <p>You&apos;re out of coached haircuts. Your scan is saved, so buy a pass and tap Analyze.</p>
          <div className="flex flex-wrap gap-2">
            <BuyButton />
            {p.beforeScanId && (
              <button onClick={() => { setNoCredits(false); analyze(p.beforeScanId!); }}
                className="rounded-xl border border-neutral-700 px-4 py-2.5">Analyze</button>
            )}
          </div>
        </div>
      )}

      {/* STEP 1 — before scan */}
      {scanning === "before" && !busy && (
        <section className="space-y-3">
          <h2 className="font-semibold">Step 1 · 360 scan of your current hair</h2>
          {p.credits < 1 && <p className="text-sm text-amber-300">You have 0 coached cuts left; you can scan now and buy before analysis.</p>}
          <Scanner sessionId={p.sessionId} userId={p.userId} kind="before" onDone={analyze} />
        </section>
      )}
      {!p.analysis && !scanning && !busy && p.beforeScanId && !noCredits && (
        <button onClick={() => analyze(p.beforeScanId!)} className="rounded-xl bg-amber-400 px-5 py-3 font-semibold text-black">
          Analyze my scan
        </button>
      )}

      {p.analysis && (
        <>
          {/* STEP 1 result — reading + preview */}
          <section className="space-y-4 rounded-2xl border border-neutral-800 p-5">
            <h2 className="font-semibold">Step 1 · Where you are → where you&apos;re going</h2>
            <p className="text-neutral-300">{p.analysis.current_cut.summary}</p>
            <div className="grid grid-cols-2 gap-2 text-sm sm:grid-cols-4">
              {[["Top", p.analysis.current_cut.top_length], ["Sides", p.analysis.current_cut.sides_length],
                ["Back", p.analysis.current_cut.back_length], ["Hair", p.analysis.current_cut.hair_type]].map(([k, v]) => (
                <div key={k} className="rounded-lg bg-neutral-900 p-2">
                  <p className="text-neutral-500">{k}</p><p>{v}</p>
                </div>
              ))}
            </div>
            <p className="text-amber-200">{p.analysis.target_summary}</p>
            {p.analysis.warnings.length > 0 && (
              <ul className="list-disc space-y-1 pl-5 text-sm text-amber-300">
                {p.analysis.warnings.map((w, i) => <li key={i}>{w}</li>)}
              </ul>
            )}
            <p className="text-xs text-neutral-500">AI confidence {Math.round(p.analysis.confidence * 100)}%</p>

            <div className="grid gap-3 sm:grid-cols-2">
              {p.beforeFrames[0] && (
                <figure>
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img src={p.beforeFrames[0]} alt="Before" className="w-full rounded-xl -scale-x-100" />
                  <figcaption className="mt-1 text-xs text-neutral-500">Now</figcaption>
                </figure>
              )}
              <figure>
                {p.previewUrl ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img src={p.previewUrl} alt="AI preview" className="w-full rounded-xl" />
                ) : (
                  <button onClick={makePreview} disabled={!!busy || p.hasPreview}
                    className="grid aspect-square w-full place-items-center rounded-xl border border-dashed border-neutral-700 text-sm text-neutral-400 hover:border-amber-400">
                    Show me the finished cut (AI preview)
                  </button>
                )}
                <figcaption className="mt-1 text-xs text-neutral-500">After (AI preview)</figcaption>
              </figure>
            </div>
          </section>

          {/* STEP 2 — cut map */}
          <section className="space-y-3 rounded-2xl border border-neutral-800 p-5">
            <h2 className="font-semibold">Step 2 · Your cut map</h2>
            <ol className="space-y-2">
              {p.style.sections.map((s, i) => {
                const ai = mapBySection.get(s.id);
                return (
                  <li key={s.id}
                    className={`rounded-xl border p-3 ${done[s.id] ? "border-green-800 bg-green-950/30" : "border-neutral-800"}`}>
                    <label className="flex gap-3">
                      <input type="checkbox" checked={!!done[s.id]} className="mt-1 h-5 w-5 accent-amber-400"
                        onChange={(e) => setDone({ ...done, [s.id]: e.target.checked })} />
                      <span className="flex-1">
                        <span className="font-medium">{i + 1}. {s.name}</span>
                        <span className="ml-2 rounded bg-neutral-800 px-1.5 py-0.5 text-xs">
                          {s.tool === "finger_shear" ? `finger shear (${p.hand} hand)` : s.tool}
                          {(ai?.guard || s.guard) && ` · ${ai?.guard || s.guard}`}
                        </span>
                        <span className="mt-1 block text-sm text-neutral-400">{s.direction}</span>
                        <span className="mt-1 block text-sm text-neutral-200">{ai?.personalized_tip || s.tip}</span>
                        {s.symmetryCheck && <span className="mt-1 block text-xs text-amber-400">↔ check both sides match</span>}
                      </span>
                    </label>
                  </li>
                );
              })}
            </ol>
            {p.analysis.tool_tips.length > 0 && (
              <div className="rounded-xl bg-neutral-900 p-3 text-sm">
                <p className="mb-1 font-medium text-amber-400">Finger shear tips for your head</p>
                <ul className="list-disc space-y-1 pl-5 text-neutral-300">
                  {p.analysis.tool_tips.map((t, i) => <li key={i}>{t}</li>)}
                </ul>
              </div>
            )}
            {p.beforeFrames.length >= 7 && (
              <div>
                <button onClick={() => setMirror(!mirror)} className="text-sm text-amber-400">
                  {mirror ? "Hide" : "Compare"} left vs right side
                </button>
                {mirror && (
                  <div className="mt-2 grid grid-cols-2 gap-2">
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img src={p.beforeFrames[2]} alt="Left side" className="rounded-xl -scale-x-100" />
                    {/* Right side shown flipped so both sides face the same way */}
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img src={p.beforeFrames[6]} alt="Right side (mirrored)" className="rounded-xl" />
                  </div>
                )}
              </div>
            )}
          </section>

          {/* STEP 3 — check scans */}
          <section className="space-y-4">
            <h2 className="font-semibold">Step 3 · Check my work</h2>
            {scanning === "check" ? (
              <Scanner sessionId={p.sessionId} userId={p.userId} kind="check" onDone={check} />
            ) : (
              <button onClick={() => setScanning("check")} disabled={!!busy}
                className="w-full rounded-xl bg-amber-400 px-5 py-3 font-semibold text-black disabled:opacity-50">
                {p.checks.length ? "Run another check scan" : "Start check scan"}
              </button>
            )}

            {latest && (
              <div className="space-y-4 rounded-2xl border border-neutral-800 p-5">
                <div className="flex items-center gap-4">
                  <div className={`grid h-16 w-16 place-items-center rounded-full text-xl font-bold ${latest.overall_score >= 90 ? "bg-green-500 text-black" : latest.overall_score >= 70 ? "bg-amber-400 text-black" : "bg-red-500 text-white"}`}>
                    {latest.overall_score}
                  </div>
                  <p className="flex-1">{latest.verdict}</p>
                </div>
                <div className="grid grid-cols-2 gap-2 text-sm sm:grid-cols-4">
                  {([["Fade", latest.fade], ["Line-up", latest.lineup], ["Box-up", latest.box_up], ["Symmetry", latest.symmetry]] as const).map(([k, v]) => (
                    <div key={k} className="rounded-lg bg-neutral-900 p-2">
                      <p className="text-neutral-500">{k}</p>
                      <p className="text-lg font-semibold">{v.score}/10</p>
                      <p className="text-xs text-neutral-400">{v.notes}</p>
                    </div>
                  ))}
                </div>
                {latest.flags.length > 0 && (
                  <ul className="space-y-2">
                    {latest.flags.map((f, i) => (
                      <li key={i} className="rounded-xl border border-neutral-800 p-3 text-sm">
                        <span className={`mr-2 rounded px-1.5 py-0.5 text-xs ${SEVERITY[f.severity] ?? SEVERITY.low}`}>
                          {ISSUE[f.issue] ?? f.issue}
                        </span>
                        <span className="font-medium">{f.where}</span>
                        <p className="mt-1 text-neutral-400">Fix: {f.fix}</p>
                      </li>
                    ))}
                  </ul>
                )}
                <p className="rounded-lg bg-amber-400/10 p-3 text-amber-200"><b>Next:</b> {latest.next_step}</p>
              </div>
            )}

            {p.checks.length > 1 && (
              <div className="text-sm text-neutral-400">
                Progress: {p.checks.slice().reverse().map((c) => c.report.overall_score).join(" → ")}
              </div>
            )}
          </section>
        </>
      )}
    </div>
  );
}
