import Link from "next/link";
import { redirect } from "next/navigation";
import { getUser } from "@/lib/supabase/server";
import { FOCUS, targetLabel, type FocusKey } from "@/lib/spec";
import BuyButton from "@/components/BuyButton";
import CancelPlan from "@/components/CancelPlan";
import SignOutButton from "@/components/SignOutButton";

export default async function Dashboard({ searchParams }: PageProps<"/dashboard">) {
  const { supabase, user } = await getUser();
  if (!user) redirect("/login");
  const sp = await searchParams;

  const [{ data: profile }, { data: sessions }] = await Promise.all([
    supabase.from("profiles").select("*").eq("id", user.id).single(),
    supabase.from("sessions").select("*").order("created_at", { ascending: false }),
  ]);
  const credits = profile?.credits ?? 0;
  const unlimitedUntil = profile?.unlimited_until ? new Date(profile.unlimited_until) : null;
  const unlimited = !!unlimitedUntil && unlimitedUntil > new Date();
  const drafts = sessions?.filter((s) => !s.saved) ?? [];
  const savedCount = (sessions?.length ?? 0) - drafts.length;

  const row = (s: NonNullable<typeof sessions>[number]) => (
    <li key={s.id}>
      <Link href={`/check/${s.id}`}
        className="flex items-center justify-between rounded-xl border border-neutral-800 px-4 py-3 hover:border-neutral-600">
        <span>
          <span className="font-medium capitalize">{s.client_name ?? (targetLabel(s) || "Haircut")}</span>
          <span className="ml-2 text-sm text-neutral-500">
            {FOCUS[s.focus as FocusKey]?.label ?? ""} · {new Date(s.created_at).toLocaleDateString()}
          </span>
        </span>
        <span className={`text-sm font-semibold ${s.score == null ? "text-neutral-500" : s.score >= 90 ? "text-green-400" : "text-amber-400"}`}>
          {s.score ?? "—"}
        </span>
      </Link>
    </li>
  );

  return (
    <div className="space-y-8">
      <div>
        <h1 className="text-2xl font-bold">Hey {profile?.full_name?.split(" ")[0] ?? "there"}</h1>
        <p className="text-neutral-400">Let&apos;s see how clean that cut is. <Link href="/?about" className="text-amber-400/80 underline">How it works</Link></p>
      </div>

      {sp.checkout === "success" && <p className="rounded-lg bg-green-950 p-3 text-sm text-green-200">Payment received. Checks added.</p>}
      {sp.checkout === "unlimited" && <p className="rounded-lg bg-green-950 p-3 text-sm text-green-200">You&apos;re on Unlimited. Check as much as you like.</p>}
      {sp.checkout === "cancelled" && <p className="rounded-lg bg-neutral-900 p-3 text-sm text-neutral-300">Checkout cancelled. No charge.</p>}

      <section className="space-y-4 rounded-2xl border border-neutral-800 p-5">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            {unlimited ? (
              <>
                <p className="text-sm text-neutral-400">Plan</p>
                <p className="text-3xl font-bold">Unlimited</p>
                <p className="text-xs text-neutral-500">
                  {profile?.unlimited_cancelling ? "Ends" : "Renews"} {unlimitedUntil!.toLocaleDateString()}
                </p>
              </>
            ) : (
              <>
                <p className="text-sm text-neutral-400">AI checks left</p>
                <p className="text-3xl font-bold">{credits}</p>
              </>
            )}
          </div>
          <Link href="/check/new" className="rounded-xl bg-amber-400 px-5 py-3 font-semibold text-black">
            New check
          </Link>
        </div>
        {unlimited ? (
          <div className="border-t border-neutral-800 pt-3"><CancelPlan cancelling={!!profile?.unlimited_cancelling} /></div>
        ) : (
          <div className="flex flex-wrap gap-2 border-t border-neutral-800 pt-4">
            <BuyButton plan="unlimited" label="Unlimited — $8.99/month" />
            <BuyButton plan="pack" label="5 checks — $4.95" />
          </div>
        )}
      </section>

      <Link href="/book" className="flex items-center justify-between rounded-2xl border border-neutral-800 p-5 hover:border-neutral-600">
        <span><span className="font-semibold">Grade book</span><span className="block text-sm text-neutral-400">{savedCount} saved cuts · clients &amp; history</span></span>
        <span className="text-amber-400">→</span>
      </Link>

      <section>
        <h2 className="mb-1 font-semibold">Unsaved</h2>
        <p className="mb-3 text-xs text-neutral-500">Checks you haven&apos;t saved or discarded yet.</p>
        {drafts.length ? <ul className="space-y-2">{drafts.map(row)}</ul> : <p className="text-sm text-neutral-500">None.</p>}
      </section>
      <SignOutButton className="w-full" />
    </div>
  );
}
