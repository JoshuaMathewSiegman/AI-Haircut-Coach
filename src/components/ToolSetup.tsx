"use client";

import { useState } from "react";
import { createClient } from "@/lib/supabase/client";

// Which hand wears the finger shear, and how it's mounted. The AI uses this
// to phrase every instruction for the user's actual setup.
export default function ToolSetup({ userId, hand, mount }: { userId: string; hand: string; mount: string }) {
  const [h, setH] = useState(hand);
  const [m, setM] = useState(mount);
  const [saved, setSaved] = useState(false);

  async function save(nextH: string, nextM: string) {
    setH(nextH); setM(nextM); setSaved(false);
    const supabase = createClient();
    await supabase.from("profiles").update({ dominant_hand: nextH, tool_mount: nextM }).eq("id", userId);
    setSaved(true);
  }

  const pill = (active: boolean) =>
    `rounded-lg px-3 py-1.5 text-sm ${active ? "bg-amber-400 text-black" : "border border-neutral-700"}`;

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center gap-2">
        <span className="w-28 text-sm text-neutral-400">Shear hand</span>
        {["right", "left"].map((x) => (
          <button key={x} className={pill(h === x)} onClick={() => save(x, m)}>{x}</button>
        ))}
      </div>
      <div className="flex flex-wrap items-center gap-2">
        <span className="w-28 text-sm text-neutral-400">Mount</span>
        {[["back", "back of hand"], ["palm", "palm side"], ["none", "no device"]].map(([x, l]) => (
          <button key={x} className={pill(m === x)} onClick={() => save(h, x)}>{l}</button>
        ))}
      </div>
      {saved && <p className="text-xs text-green-400">Saved</p>}
    </div>
  );
}
