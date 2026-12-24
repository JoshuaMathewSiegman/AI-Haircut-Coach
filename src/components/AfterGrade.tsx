"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { postJSON } from "@/lib/upload";

// What to do once a haircut is graded: save it, make it public, dispute the
// grade, re-check, discard, or just go home.
export default function AfterGrade(p: {
  sessionId: string; resultId: string; saved: boolean; isPublic: boolean; canDispute: boolean;
  profilePublic: boolean; consentOk: boolean; onRecheck: () => void;
  photos?: string[]; coverIndex?: number;
}) {
  const router = useRouter();
  const [busy, setBusy] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [disputing, setDisputing] = useState(false);
  const [reason, setReason] = useState("");

  async function save(saved: boolean, isPublic: boolean, cover?: number) {
    setBusy("Saving…"); setError(null);
    const r = await postJSON("/api/save", { sessionId: p.sessionId, saved, isPublic, cover });
    setBusy(null);
    if (!r.ok) return setError(r.data.error ?? "Couldn't save.");
    router.refresh();
  }

  async function dispute() {
    setBusy("Re-grading with your explanation…"); setError(null);
    const r = await postJSON("/api/dispute", { sessionId: p.sessionId, resultId: p.resultId, reason });
    setBusy(null);
    if (!r.ok) return setError(r.data.error ?? "Dispute failed.");
    setDisputing(false); setReason("");
    router.refresh();
  }

  async function discard() {
    if (!confirm("Discard this haircut and delete its photos?")) return;
    await postJSON("/api/session-delete", { sessionId: p.sessionId });
    router.push("/dashboard");
    router.refresh();
  }

  const btn = "rounded-xl px-4 py-3 text-sm font-semibold disabled:opacity-40";
  return (
    <div className="space-y-3">
      {p.saved ? (
        <div className="space-y-2 rounded-xl border border-green-900 bg-green-950/40 p-3">
          <p className="text-sm text-green-300">✓ Saved in your grade book</p>
          <label className="flex items-center justify-between gap-3 text-sm">
            <span>Show on my public page</span>
            <input type="checkbox" checked={p.isPublic} disabled={!!busy}
              onChange={(e) => save(true, e.target.checked)} className="h-5 w-5 accent-amber-400" />
          </label>
          <p className="text-xs text-neutral-300">Publishing shares only the cover photo below and the score, never the client&apos;s name. Untick any time to take it down.</p>
          {p.photos && p.photos.length > 0 && (
            <div className="space-y-1">
              <p className="text-xs text-neutral-300">Cover photo (preview of what your public page shows). Tap to change:</p>
              <div className="flex gap-2 overflow-x-auto pb-1">
                {p.photos.map((u, i) => u && (
                  <button key={i} onClick={() => save(true, p.isPublic, i)} disabled={!!busy}
                    className={`h-16 w-16 shrink-0 overflow-hidden rounded-lg border-2 ${i === p.coverIndex ? "border-amber-400" : "border-transparent opacity-70"}`}>
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img src={u} alt={`Photo ${i + 1}`} className="h-full w-full object-cover" />
                  </button>
                ))}
              </div>
            </div>
          )}
          {!p.profilePublic && <p className="text-xs text-neutral-400">Your profile is private. <Link href="/profile" className="text-amber-400 underline">Set up your public page</Link> to share cuts.</p>}
          {p.profilePublic && !p.consentOk && <p className="text-xs text-neutral-400">Can&apos;t be public: this client didn&apos;t agree to photos.</p>}
        </div>
      ) : (
        <button onClick={() => save(true, false)} disabled={!!busy} className={`${btn} w-full bg-amber-400 text-black`}>
          Save to grade book
        </button>
      )}

      <div className="grid grid-cols-3 gap-2">
        <Link href="/dashboard" className={`${btn} border border-neutral-700 text-center`}>Done</Link>
        <button onClick={p.onRecheck} className={`${btn} border border-neutral-700`}>Re-check</button>
        <button onClick={() => setDisputing(!disputing)} disabled={!p.canDispute}
          className={`${btn} border border-neutral-700`} title={p.canDispute ? "" : "Already corrected 3 times"}>
          Dispute
        </button>
      </div>

      {disputing && (
        <div className="space-y-2 rounded-xl border border-neutral-700 p-3">
          <p className="text-sm">Why is the overall grade off? <span className="text-neutral-400">(To fix single points, tap “✗ This isn&apos;t right” under that point instead.)</span></p>
          <textarea value={reason} onChange={(e) => setReason(e.target.value)} rows={3} maxLength={600}
            placeholder="e.g. Client asked for a softer, rounded neckline and wanted the top left heavy — that's their style."
            className="w-full rounded-lg border border-neutral-800 bg-neutral-950 p-2.5 text-sm" />
          <button onClick={dispute} disabled={!!busy || reason.trim().length < 5}
            className={`${btn} w-full bg-white text-black`}>Re-grade with this explanation (free)</button>
        </div>
      )}

      {busy && <p className="text-sm text-amber-300">{busy}</p>}
      {error && <p className="rounded-lg bg-red-950 p-3 text-sm text-red-200">{error}</p>}
      <button onClick={discard} className="text-xs text-neutral-500 hover:text-red-400">Discard this haircut</button>
    </div>
  );
}
