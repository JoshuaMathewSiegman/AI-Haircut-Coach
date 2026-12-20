"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { createClient } from "@/lib/supabase/client";
import { STYLES } from "@/lib/cutmaps";

// Step 0: choose the target style, then create the session row.
export default function NewSession() {
  const router = useRouter();
  const [style, setStyle] = useState(STYLES[0].key);
  const [notes, setNotes] = useState("");
  const [busy, setBusy] = useState(false);

  async function create() {
    setBusy(true);
    const supabase = createClient();
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) return router.push("/login");
    const { data, error } = await supabase
      .from("sessions").insert({ user_id: user.id, target_style: style, notes: notes || null })
      .select("id").single();
    if (error || !data) { alert(error?.message); setBusy(false); return; }
    router.push(`/session/${data.id}`);
  }

  return (
    <div className="space-y-6">
      <h1 className="text-2xl font-bold">What are we cutting?</h1>
      <div className="grid gap-3 sm:grid-cols-2">
        {STYLES.map((s) => (
          <button key={s.key} onClick={() => setStyle(s.key)}
            className={`rounded-2xl border p-4 text-left ${style === s.key ? "border-amber-400 bg-amber-400/10" : "border-neutral-800"}`}>
            <p className="font-semibold">{s.name}</p>
            <p className="mt-1 text-sm text-neutral-400">{s.description}</p>
            <p className="mt-2 text-xs text-neutral-500">{s.sections.length} sections</p>
          </button>
        ))}
      </div>
      <label className="block space-y-1">
        <span className="text-sm text-neutral-400">Anything the coach should know? (optional)</span>
        <textarea value={notes} onChange={(e) => setNotes(e.target.value)} rows={2}
          placeholder="e.g. keep length on top, cowlick at the crown"
          className="w-full rounded-xl border border-neutral-800 bg-neutral-950 p-3" />
      </label>
      <button onClick={create} disabled={busy}
        className="w-full rounded-xl bg-amber-400 px-5 py-3 font-semibold text-black disabled:opacity-50">
        {busy ? "Starting…" : "Start — open camera"}
      </button>
    </div>
  );
}
