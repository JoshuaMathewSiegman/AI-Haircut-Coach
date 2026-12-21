"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import LiveScan from "./LiveScan";
import UploadCheck from "./UploadCheck";
import BuyButton from "./BuyButton";
import AfterGrade from "./AfterGrade";
import type { FocusKey } from "@/lib/spec";

// Runs a check (live or upload). Once graded, shows the after-grade actions;
// "Re-check" opens the camera/upload again for an updated version of the cut.
export default function CheckRunner(p: {
  sessionId: string; userId: string; audience: "self" | "barber"; method: "live" | "upload"; focus: FocusKey;
  latestResultId: string | null; canDispute: boolean; saved: boolean; isPublic: boolean;
  profilePublic: boolean; consentOk: boolean;
}) {
  const router = useRouter();
  const [open, setOpen] = useState(!p.latestResultId);
  const [method, setMethod] = useState(p.method);
  const [noCredits, setNoCredits] = useState(false);
  const done = () => { setOpen(false); router.refresh(); };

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
          <div className="flex items-center gap-2 text-sm">
            {(["upload", "live"] as const).map((m) => (
              <button key={m} onClick={() => setMethod(m)}
                className={`rounded-lg px-3 py-1.5 ${method === m ? "bg-neutral-800" : "text-neutral-500"}`}>
                {m === "live" ? "Live scan" : "Photos / video"}
              </button>
            ))}
            {p.latestResultId && (
              <button onClick={() => setOpen(false)} className="ml-auto text-neutral-500">Cancel</button>
            )}
          </div>
          {method === "live"
            ? <LiveScan sessionId={p.sessionId} userId={p.userId} audience={p.audience} focus={p.focus} onDone={done} onNoCredits={() => setNoCredits(true)} />
            : <UploadCheck sessionId={p.sessionId} userId={p.userId} focus={p.focus} onDone={done} onNoCredits={() => setNoCredits(true)} />}
        </>
      ) : p.latestResultId ? (
        <AfterGrade sessionId={p.sessionId} resultId={p.latestResultId} saved={p.saved} isPublic={p.isPublic}
          canDispute={p.canDispute} profilePublic={p.profilePublic} consentOk={p.consentOk} onRecheck={() => setOpen(true)} />
      ) : null}
    </div>
  );
}
