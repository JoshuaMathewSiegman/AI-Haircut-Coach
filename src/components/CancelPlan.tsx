"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { postJSON } from "@/lib/upload";

// Cancel Unlimited at the end of the paid month, or undo the cancellation.
export default function CancelPlan({ cancelling }: { cancelling: boolean }) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  async function go() {
    if (!cancelling && !confirm("Cancel Unlimited? You keep it until the end of this paid month.")) return;
    setBusy(true);
    await postJSON("/api/subscription", { cancel: !cancelling });
    setBusy(false);
    router.refresh();
  }
  return (
    <button onClick={go} disabled={busy} className="text-xs text-neutral-500 underline disabled:opacity-50">
      {cancelling ? "Keep my subscription" : "Cancel subscription"}
    </button>
  );
}
