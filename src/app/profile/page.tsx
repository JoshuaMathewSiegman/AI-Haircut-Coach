"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { createClient } from "@/lib/supabase/client";
import SignOutButton from "@/components/SignOutButton";

// Public barber page settings: username, name, city, bio, and the public switch.
export default function ProfilePage() {
  const [form, setForm] = useState({ handle: "", display_name: "", city: "", bio: "", is_public: false });
  const [userId, setUserId] = useState<string | null>(null);
  const [msg, setMsg] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    const supabase = createClient();
    supabase.auth.getUser().then(async ({ data: { user } }) => {
      if (!user) return; // the proxy already sends signed-out visitors to /login
      setUserId(user.id);
      const { data } = await supabase.from("profiles").select("handle, display_name, city, bio, is_public, full_name").eq("id", user.id).single();
      if (data) setForm({
        handle: data.handle ?? "", display_name: data.display_name ?? data.full_name ?? "",
        city: data.city ?? "", bio: data.bio ?? "", is_public: data.is_public,
      });
    });
  }, []);

  async function save() {
    if (!userId) return;
    const handle = form.handle.trim().toLowerCase();
    if (form.is_public && !/^[a-z0-9_]{3,30}$/.test(handle)) {
      return setMsg("Username: 3–30 letters, numbers or _ (no spaces).");
    }
    setBusy(true); setMsg(null);
    const supabase = createClient();
    const { error } = await supabase.from("profiles").update({
      handle: handle || null, display_name: form.display_name.trim() || null,
      city: form.city.trim() || null, bio: form.bio.trim() || null, is_public: form.is_public,
    }).eq("id", userId);
    setBusy(false);
    setMsg(error ? (error.message.includes("duplicate") ? "That username is taken." : error.message) : "Saved ✓");
  }

  const input = "w-full rounded-lg border border-neutral-800 bg-neutral-950 p-2.5";
  return (
    <div className="space-y-5">
      <Link href="/dashboard" className="text-sm text-neutral-400">← Home</Link>
      <h1 className="text-2xl font-bold">My public page</h1>
      <p className="text-sm text-neutral-400">
        When public, anyone can see the cuts you choose to share, with their scores, and find you under “Find a barber”.
        Client names are never shown.
      </p>
      <label className="block space-y-1"><span className="text-sm text-neutral-400">Username</span>
        <input className={input} value={form.handle} placeholder="siggyfades"
          onChange={(e) => setForm({ ...form, handle: e.target.value.toLowerCase().replace(/[^a-z0-9_]/g, "") })} /></label>
      <label className="block space-y-1"><span className="text-sm text-neutral-400">Name shown</span>
        <input className={input} value={form.display_name} placeholder="Siggy Fades"
          onChange={(e) => setForm({ ...form, display_name: e.target.value })} /></label>
      <label className="block space-y-1"><span className="text-sm text-neutral-400">City</span>
        <input className={input} value={form.city} placeholder="New York, NY"
          onChange={(e) => setForm({ ...form, city: e.target.value })} /></label>
      <label className="block space-y-1"><span className="text-sm text-neutral-400">Bio</span>
        <textarea className={input} rows={3} value={form.bio} maxLength={300} placeholder="Mobile barber · tapers and fades"
          onChange={(e) => setForm({ ...form, bio: e.target.value })} /></label>
      <label className="flex items-center justify-between rounded-xl border border-neutral-800 p-3">
        <span>Public page {form.is_public ? "on" : "off"}</span>
        <input type="checkbox" checked={form.is_public} onChange={(e) => setForm({ ...form, is_public: e.target.checked })}
          className="h-5 w-5 accent-amber-400" />
      </label>
      <button onClick={save} disabled={busy} className="w-full rounded-xl bg-amber-400 px-5 py-3 font-semibold text-black disabled:opacity-50">
        {busy ? "Saving…" : "Save"}
      </button>
      {msg && <p className="text-sm text-amber-300">{msg}</p>}
      {form.is_public && form.handle && (
        <Link href={`/b/${form.handle}`} className="block text-center text-sm text-amber-400">View my public page →</Link>
      )}
      <div className="border-t border-neutral-800 pt-5">
        <SignOutButton className="w-full" />
      </div>
    </div>
  );
}
