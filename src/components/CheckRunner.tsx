"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import LiveScan from "./LiveScan";
import UploadCheck from "./UploadCheck";
import BuyButton from "./BuyButton";
import AfterGrade from "./AfterGrade";
import type { FocusKey } from "@/lib/spec";
import { createClient } from "@/lib/supabase/client";

// Runs a check (live or upload). Once graded, shows the after-grade actions;
// "Re-check" opens the camera/upload again for an updated version of the cut.
export default function CheckRunner(p: {
  sessionId: string; userId: string; audience: "self" | "barber"; method: "live" | "upload"; focus: FocusKey;
  latestResultId: string | null; canDispute: boolean; saved: boolean; isPublic: boolean;
  profilePublic: boolean; consentOk: boolean; photosClean: boolean | null;
  photos?: string[]; coverIndex?: number;
}) {
  const router = useRouter();
  const [open, setOpen] = useState(!p.latestResultId);
  const [method, setMethod] = useState(p.method);
  const [noCredits, setNoCredits] = useState(false);
  const [clean, setClean] = useState<boolean | null>(p.photosClean);
  const done = () => { setOpen(false); router.refresh(); };

  // Tell the AI whether loose clippings may still be on the skin, so it doesn't mistake them for uncut hair.
  async function setPhotosClean(v: boolean) {
    const next = clean === v ? null : v;
    setClean(next);
    await createClient().from("sessions").update({ photos_clean: next }).eq("id", p.sessionId);
  }

  return (
    <div className="space-y-4">
      {noCredits && (
        <div className="space-y-3 rounded-2xl border border-amber-400/50 p-5">
          <p>You&apos;re out of checks. Your photos are saved; grab a pack and run the check again.</p>
          <div className="flex flex-wrap gap-2">
            <BuyButton plan="unlimited" label="Unlimited — $8.99/month" />
            <BuyButton plan="pack" label="5 checks — $4.95" />
          </div>
        </div>
      )}

      {open ? (
        <>
          <div className="space-y-1">
            <p className="text-xs text-neutral-500">Is the hair dusted off in these photos?</p>
            <div className="flex gap-2">
              {([[true, "Dusted clean"], [false, "Loose hair still on"]] as const).map(([v, label]) => (
                <button key={label} onClick={() => setPhotosClean(v)}
                  className={`rounded-lg px-3 py-1.5 text-sm ${clean === v ? "bg-amber-400 text-black" : "border border-neutral-700"}`}>{label}</button>
              ))}
            </div>
          </div>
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
          canDispute={p.canDispute} profilePublic={p.profilePublic} consentOk={p.consentOk} onRecheck={() => setOpen(true)} photos={p.photos} coverIndex={p.coverIndex} />
      ) : null}
    </div>
  );
}
