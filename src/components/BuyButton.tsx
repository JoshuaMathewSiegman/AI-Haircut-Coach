"use client";

import { useState } from "react";

// Sends the user to Stripe Checkout (test mode: card 4242 4242 4242 4242).
export default function BuyButton({ plan = "pack", label }: { plan?: "pack" | "unlimited"; label: string }) {
  const [busy, setBusy] = useState(false);
  async function buy() {
    setBusy(true);
    const res = await fetch("/api/checkout", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ plan }) });
    const data = await res.json();
    if (data.url) window.location.href = data.url;
    else { alert(data.error ?? "Checkout failed"); setBusy(false); }
  }
  return (
    <button onClick={buy} disabled={busy}
      className={`rounded-xl px-4 py-2.5 font-semibold disabled:opacity-50 ${plan === "unlimited" ? "bg-amber-400 text-black" : "border border-amber-400 text-amber-400"}`}>
      {busy ? "Opening checkout…" : label}
    </button>
  );
}
