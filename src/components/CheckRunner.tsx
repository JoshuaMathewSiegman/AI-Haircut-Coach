"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import LiveScan from "./LiveScan";
import UploadCheck from "./UploadCheck";
import BuyButton from "./BuyButton";
import { postJSON } from "@/lib/upload";
import type { FocusKey } from "@/lib/spec";

// Runs a check (live or upload) and refreshes the page to show the saved report.
export default function CheckRunner(p: {
  sessionId: string; userId: string; audience: "self" | "barber"; method: "live" | "upload"; focus: FocusKey; hasReport: boolean;
}) {
  const router = useRouter();
  const [open, setOpen] = useState(!p.hasReport);
  const [method, setMethod] = useState(p.method);
  const [noCredits, setNoCredits] = useState(false);

  const done = () => { setOpen(false); router.refresh(); };

  async function remove() {
    if (!confirm("Delete this check and all its photos?")) return;
    await postJSON("/api/session-delete", { sessionId: p.sessionId });
    router.push("/dashboard");
    router.refresh();
  }

  return (
    <div className="space-y-4">
      {noCredits && (
        <div className="space-y-3 rounded-2xl border border-amber-400/50 p-5">
          <p>You&apos;re out of checks. Your photos are saved; grab a pack and run the check again.</p>
          <div className="flex flex-wrap gap-2">
            <BuyButton pack="self" label="5 checks — $4.99" />
            <BuyButton pack="pro" label="Barber Pro: 30 checks — $19.99" />
          </div>
        </div>
      )}

      {open ? (
        <>
          <div className="flex gap-2 text-sm">
            {(["live", "upload"] as const).map((m) => (
              <button key={m} onClick={() => setMethod(m)}
                className={`rounded-lg px-3 py-1.5 ${method === m ? "bg-neutral-800" : "text-neutral-500"}`}>
                {m === "live" ? "Live scan" : "Upload photos / video"}
              </button>
            ))}
          </div>
          {method === "live"
            ? <LiveScan sessionId={p.sessionId} userId={p.userId} audience={p.audience} focus={p.focus} onDone={done} onNoCredits={() => setNoCredits(true)} />
            : <UploadCheck sessionId={p.sessionId} userId={p.userId} focus={p.focus} onDone={done} onNoCredits={() => setNoCredits(true)} />}
        </>
      ) : (
        <button onClick={() => setOpen(true)}
          className="w-full rounded-xl bg-amber-400 px-5 py-3 font-semibold text-black">
          Fixed it? Check again
        </button>
      )}
      <button onClick={remove} className="text-sm text-neutral-500 hover:text-red-400">Delete this check and its photos</button>
    </div>
  );
}
