"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { createClient } from "@/lib/supabase/client";
import { STYLES, NECKLINES } from "@/lib/styles";

// Set up a check: whose hair, what style it should be, how the photos come in.
export default function NewCheck() {
  const router = useRouter();
  const [audience, setAudience] = useState<"self" | "barber">("self");
  const [clientName, setClientName] = useState("");
  const [consent, setConsent] = useState(false);
  const [style, setStyle] = useState(STYLES[1].key);
  const [neckline, setNeckline] = useState("box_up");
  const [method, setMethod] = useState<"live" | "upload">("live");
  const [notes, setNotes] = useState("");
  const [busy, setBusy] = useState(false);

  const canStart = audience === "self" || (clientName.trim() && consent);

  async function create() {
    setBusy(true);
    const supabase = createClient();
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) return router.push("/login");
    const { data, error } = await supabase.from("sessions").insert({
      user_id: user.id, audience, method, target_style: style, neckline,
      client_name: audience === "barber" ? clientName.trim() : null,
      client_consent: audience === "barber" ? consent : false,
      notes: notes || null, status: "checking",
    }).select("id").single();
    if (error || !data) { alert(error?.message); setBusy(false); return; }
    router.push(`/check/${data.id}`);
  }

  const card = (on: boolean) =>
    `rounded-2xl border p-4 text-left ${on ? "border-amber-400 bg-amber-400/10" : "border-neutral-800"}`;
  const pill = (on: boolean) =>
    `rounded-lg px-3 py-1.5 text-sm ${on ? "bg-amber-400 text-black" : "border border-neutral-700"}`;

  return (
    <div className="space-y-7">
      <h1 className="text-2xl font-bold">New haircut check</h1>

      <section className="space-y-2">
        <h2 className="text-sm text-neutral-400">Whose haircut?</h2>
        <div className="grid grid-cols-2 gap-3">
          <button className={card(audience === "self")} onClick={() => setAudience("self")}>
            <p className="font-semibold">My own</p>
            <p className="text-sm text-neutral-400">I cut it myself</p>
          </button>
          <button className={card(audience === "barber")} onClick={() => setAudience("barber")}>
            <p className="font-semibold">A client&apos;s</p>
            <p className="text-sm text-neutral-400">I&apos;m a barber or stylist</p>
          </button>
        </div>
        {audience === "barber" && (
          <div className="space-y-2 rounded-xl border border-neutral-800 p-3">
            <input value={clientName} onChange={(e) => setClientName(e.target.value)} placeholder="Client name"
              className="w-full rounded-lg border border-neutral-800 bg-neutral-950 p-2.5" />
            <label className="flex items-start gap-2 text-sm text-neutral-300">
              <input type="checkbox" checked={consent} onChange={(e) => setConsent(e.target.checked)} className="mt-1 accent-amber-400" />
              My client agreed to photos of their haircut being taken and checked by AI.
            </label>
          </div>
        )}
      </section>

      <section className="space-y-2">
        <h2 className="text-sm text-neutral-400">What should it be?</h2>
        <div className="flex flex-wrap gap-2">
          {STYLES.map((s) => <button key={s.key} className={pill(style === s.key)} onClick={() => setStyle(s.key)}>{s.name}</button>)}
        </div>
        <div className="flex flex-wrap items-center gap-2 pt-1">
          <span className="text-sm text-neutral-500">Back neckline:</span>
          {NECKLINES.map((n) => <button key={n.key} className={pill(neckline === n.key)} onClick={() => setNeckline(n.key)}>{n.name}</button>)}
        </div>
      </section>

      <section className="space-y-2">
        <h2 className="text-sm text-neutral-400">How do you want to check it?</h2>
        <div className="grid grid-cols-2 gap-3">
          <button className={card(method === "live")} onClick={() => setMethod("live")}>
            <p className="font-semibold">Live scan</p>
            <p className="text-sm text-neutral-400">The AI guides you around the head and asks for the angles it needs</p>
          </button>
          <button className={card(method === "upload")} onClick={() => setMethod("upload")}>
            <p className="font-semibold">Upload</p>
            <p className="text-sm text-neutral-400">Photos or a video you already took</p>
          </button>
        </div>
      </section>

      <label className="block space-y-1">
        <span className="text-sm text-neutral-400">Anything the AI should know? (optional)</span>
        <textarea value={notes} onChange={(e) => setNotes(e.target.value)} rows={2}
          placeholder="e.g. #1 to #3 blend, cowlick at the crown"
          className="w-full rounded-xl border border-neutral-800 bg-neutral-950 p-3" />
      </label>

      <button onClick={create} disabled={busy || !canStart}
        className="w-full rounded-xl bg-amber-400 px-5 py-3 font-semibold text-black disabled:opacity-40">
        {busy ? "Starting…" : "Continue"}
      </button>
    </div>
  );
}
