"use client";

import { useState } from "react";

// Sends the user to Stripe Checkout (test mode: card 4242 4242 4242 4242).
export default function BuyButton({ label = "Buy AI Cut Pass — $4.99 for 3 cuts" }: { label?: string }) {
  const [busy, setBusy] = useState(false);
  async function buy() {
    setBusy(true);
    const res = await fetch("/api/checkout", { method: "POST" });
    const data = await res.json();
    if (data.url) window.location.href = data.url;
    else { alert(data.error ?? "Checkout failed"); setBusy(false); }
  }
  return (
    <button onClick={buy} disabled={busy}
      className="rounded-xl bg-amber-400 px-4 py-2.5 font-semibold text-black disabled:opacity-50">
      {busy ? "Opening checkout…" : label}
    </button>
  );
}
