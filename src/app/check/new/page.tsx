"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { createClient } from "@/lib/supabase/client";
import { FOCUS, STYLES, HEIGHTS, COMPRESSIONS, FINISHES, NECKLINES, LINEUPS, BEARDS, STEPS, type FocusKey, type Opt } from "@/lib/spec";

// Optional choice row: nothing pre-selected; tap again to unselect.
function Row({ label, opts, value, set }: { label: string; opts: Opt[]; value: string | null; set: (v: string | null) => void }) {
  const pill = (on: boolean) => `rounded-lg px-3 py-1.5 text-sm ${on ? "bg-amber-400 text-black" : "border border-neutral-700"}`;
  return (
    <div className="space-y-1">
      <p className="text-xs text-neutral-500">{label}</p>
      <div className="flex flex-wrap gap-2">
        {opts.map((o) => (
          <button key={o.key} title={o.def} className={pill(value === o.key)} onClick={() => set(value === o.key ? null : o.key)}>{o.name}</button>
        ))}
      </div>
    </div>
  );
}

// Set up a check: whose hair, WHAT to judge, and what the cut is supposed to be.
export default function NewCheck() {
  const router = useRouter();
  const [audience, setAudience] = useState<"self" | "barber">("self");
  const [clientName, setClientName] = useState("");
  const [clients, setClients] = useState<{ id: string; name: string }[]>([]);
  const [clientId, setClientId] = useState<string>(""); // "" = new client

  // Load this barber's clients; ?client=<id> preselects one ("new cut for this client").
  useEffect(() => {
    const supabase = createClient();
    supabase.from("clients").select("id, name").order("name").then(({ data }) => {
      setClients(data ?? []);
      const pre = new URLSearchParams(window.location.search).get("client");
      if (pre && data?.some((c) => c.id === pre)) { setAudience("barber"); setClientId(pre); }
    });
  }, []);
  const [consent, setConsent] = useState(false);
  const [focus, setFocus] = useState<FocusKey>("back");
  const [step, setStep] = useState<string>("skin_line");
  const [question, setQuestion] = useState("");
  const [cutType, setCutType] = useState<string | null>(null);
  const [height, setHeight] = useState<string | null>(null);
  const [compression, setCompression] = useState<string | null>(null);
  const [finish, setFinish] = useState<string | null>(null);
  const [neckline, setNeckline] = useState<string | null>(null);
  const [lineup, setLineup] = useState<string | null>(null);
  const [beard, setBeard] = useState<string | null>(null);
  const [method, setMethod] = useState<"live" | "upload">("upload");
  const [notes, setNotes] = useState("");
  const [busy, setBusy] = useState(false);

  const isClipper = cutType !== "scissor";
  const customOk = focus !== "custom" || step !== "other" || question.trim().length >= 5;
  const canStart = customOk && (audience === "self" || ((clientId || clientName.trim()) && consent));

  async function create() {
    setBusy(true);
    const supabase = createClient();
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) return router.push("/login");

    // Barber: use the chosen client, or create a new one so future cuts build a history.
    let cid: string | null = null, cname: string | null = null;
    if (audience === "barber") {
      if (clientId) {
        cid = clientId; cname = clients.find((c) => c.id === clientId)?.name ?? null;
      } else {
        const { data: c, error: ce } = await supabase.from("clients")
          .insert({ owner_id: user.id, name: clientName.trim() }).select("id, name").single();
        if (ce || !c) { alert(ce?.message); setBusy(false); return; }
        cid = c.id; cname = c.name;
      }
    }
    const { data, error } = await supabase.from("sessions").insert({
      user_id: user.id, audience, method, focus, cut_type: cutType,
      step: focus === "custom" ? step : null, question: focus === "custom" ? question.trim() || null : null,
      height: isClipper ? height : null, compression: isClipper ? compression : null, finish: isClipper ? finish : null,
      neckline, lineup_style: lineup, beard, target_style: cutType,
      client_id: cid, client_name: cname,
      client_consent: audience === "barber" ? consent : false,
      notes: notes || null, status: "checking",
    }).select("id").single();
    if (error || !data) { alert(error?.message); setBusy(false); return; }
    router.push(`/check/${data.id}`);
  }

  const card = (on: boolean) => `rounded-2xl border p-3 text-left ${on ? "border-amber-400 bg-amber-400/10" : "border-neutral-800"}`;


  return (
    <div className="space-y-7">
      <h1 className="text-2xl font-bold">New haircut check</h1>

      <section className="space-y-2">
        <h2 className="text-sm text-neutral-400">1 · Whose haircut?</h2>
        <div className="grid grid-cols-2 gap-3">
          <button className={card(audience === "self")} onClick={() => setAudience("self")}>
            <p className="font-semibold">My own</p><p className="text-sm text-neutral-400">I cut it myself</p>
          </button>
          <button className={card(audience === "barber")} onClick={() => setAudience("barber")}>
            <p className="font-semibold">A client&apos;s</p><p className="text-sm text-neutral-400">I&apos;m a barber or stylist</p>
          </button>
        </div>
        {audience === "barber" && (
          <div className="space-y-2 rounded-xl border border-neutral-800 p-3">
            {clients.length > 0 && (
              <select value={clientId} onChange={(e) => setClientId(e.target.value)}
                className="w-full rounded-lg border border-neutral-800 bg-neutral-950 p-2.5">
                <option value="">+ New client</option>
                {clients.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
              </select>
            )}
            {!clientId && (
              <input value={clientName} onChange={(e) => setClientName(e.target.value)} placeholder="New client's name"
                className="w-full rounded-lg border border-neutral-800 bg-neutral-950 p-2.5" />
            )}
            <label className="flex items-start gap-2 text-sm text-neutral-300">
              <input type="checkbox" checked={consent} onChange={(e) => setConsent(e.target.checked)} className="mt-1 accent-amber-400" />
              My client agreed to photos of their haircut being taken and checked by AI.
            </label>
          </div>
        )}
      </section>

      <section className="space-y-2">
        <h2 className="text-sm text-neutral-400">2 · What should the AI judge?</h2>
        <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
          {(Object.keys(FOCUS) as FocusKey[]).map((k) => (
            <button key={k} className={card(focus === k)} onClick={() => setFocus(k)}>
              <p className="font-semibold">{FOCUS[k].label}</p>
              <p className="text-xs text-neutral-400">{FOCUS[k].desc}</p>
            </button>
          ))}
        </div>
        {focus === "custom" && (
          <div className="space-y-3 rounded-xl border border-amber-400/40 p-3">
            <p className="text-sm">Which step are you checking? <span className="text-neutral-500">The AI ignores anything that isn&apos;t done yet.</span></p>
            <div className="flex flex-wrap gap-2">
              {STEPS.map((st) => (
                <button key={st.key} title={st.standard} onClick={() => setStep(st.key)}
                  className={`rounded-lg px-3 py-1.5 text-sm ${step === st.key ? "bg-amber-400 text-black" : "border border-neutral-700"}`}>
                  {st.name}
                </button>
              ))}
            </div>
            <textarea value={question} onChange={(e) => setQuestion(e.target.value)} rows={2} maxLength={300}
              placeholder={step === "other" ? "Ask the AI anything, e.g. Is my part straight?" : "Optional: your exact question, e.g. Is my skin line symmetrical on both sides?"}
              className="w-full rounded-lg border border-neutral-800 bg-neutral-950 p-2.5 text-sm" />
          </div>
        )}
      </section>

      <section className="space-y-3">
        <h2 className="text-sm text-neutral-400">3 · Describe the cut{focus === "custom" ? " (the finished look, for context)" : ""}</h2>
        <textarea value={notes} onChange={(e) => setNotes(e.target.value)} rows={3} maxLength={500}
          placeholder="In your own words, e.g. Mid drop fade, #0.5 at the bottom, stretched, textured crop on top, beard faded into the sideburn. Client likes it a bit heavier in the back."
          className="w-full rounded-xl border border-amber-400/50 bg-neutral-950 p-3" />
        <p className="text-xs text-neutral-500">Your words are what the AI grades against. The buttons below are optional extra detail; tap again to unselect.</p>
        <Row label="Style" opts={STYLES} value={cutType} set={setCutType} />
        {isClipper && (
          <>
            <Row label="Height" opts={HEIGHTS} value={height} set={setHeight} />
            <Row label="Bottom" opts={FINISHES} value={finish} set={setFinish} />
            <Row label="Transition" opts={COMPRESSIONS} value={compression} set={setCompression} />
          </>
        )}
        <Row label="Back neckline" opts={NECKLINES} value={neckline} set={setNeckline} />
        <Row label="Line-up" opts={LINEUPS} value={lineup} set={setLineup} />
        <Row label="Beard" opts={BEARDS} value={beard} set={setBeard} />
      </section>

      <section className="space-y-2">
        <h2 className="text-sm text-neutral-400">4 · How?</h2>
        <div className="grid grid-cols-2 gap-3">
          <button className={card(method === "upload")} onClick={() => setMethod("upload")}>
            <p className="font-semibold">Upload</p><p className="text-sm text-neutral-400">Photos or a video</p>
          </button>
          <button className={card(method === "live")} onClick={() => setMethod("live")}>
            <p className="font-semibold">Live scan</p><p className="text-sm text-neutral-400">The AI guides the angles</p>
          </button>
        </div>
      </section>

      <button onClick={create} disabled={busy || !canStart}
        className="w-full rounded-xl bg-amber-400 px-5 py-3 font-semibold text-black disabled:opacity-40">
        {busy ? "Starting…" : "Continue"}
      </button>
    </div>
  );
}
