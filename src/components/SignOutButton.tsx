"use client";

import { createClient } from "@/lib/supabase/client";

// Signs out of this device and returns to the landing page.
export default function SignOutButton({ className = "" }: { className?: string }) {
  async function signOut() {
    await createClient().auth.signOut();
    window.location.href = "/";
  }
  return (
    <button onClick={signOut} className={`rounded-xl border border-neutral-700 px-4 py-2.5 text-sm text-neutral-300 ${className}`}>
      Sign out
    </button>
  );
}
