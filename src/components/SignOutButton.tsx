"use client";

import { useRouter } from "next/navigation";
import { createClient } from "@/lib/supabase/client";

// Signs out of this device and returns to the landing page.
export default function SignOutButton({ className = "" }: { className?: string }) {
  const router = useRouter();
  async function signOut() {
    await createClient().auth.signOut();
    router.push("/");
    router.refresh();
  }
  return (
    <button onClick={signOut} className={`rounded-xl border border-neutral-700 px-4 py-2.5 text-sm text-neutral-300 ${className}`}>
      Sign out
    </button>
  );
}
