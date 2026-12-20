import Link from "next/link";
import { redirect } from "next/navigation";
import { getUser } from "@/lib/supabase/server";
import { getStyle } from "@/lib/cutmaps";
import BuyButton from "@/components/BuyButton";
import ToolSetup from "@/components/ToolSetup";

const STATUS: Record<string, string> = {
  scanning: "Needs 360 scan", mapped: "Cut map ready", checking: "Checking", done: "Done",
};

export default async function Dashboard({ searchParams }: PageProps<"/dashboard">) {
  const { supabase, user } = await getUser();
  if (!user) redirect("/login");
  const sp = await searchParams;

  const [{ data: profile }, { data: sessions }] = await Promise.all([
    supabase.from("profiles").select("*").eq("id", user.id).single(),
    supabase.from("sessions").select("*").order("created_at", { ascending: false }),
  ]);
  const credits = profile?.credits ?? 0;

  return (
    <div className="space-y-8">
      <div>
        <h1 className="text-2xl font-bold">Hey {profile?.full_name?.split(" ")[0] ?? "there"}</h1>
        <p className="text-neutral-400">Ready for a fresh cut?</p>
      </div>

      {sp.checkout === "success" && (
        <p className="rounded-lg bg-green-950 p-3 text-sm text-green-200">Payment received. Credits added.</p>
      )}
      {sp.checkout === "cancelled" && (
        <p className="rounded-lg bg-neutral-900 p-3 text-sm text-neutral-300">Checkout cancelled. No charge.</p>
      )}

      <section className="flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-neutral-800 p-5">
        <div>
          <p className="text-sm text-neutral-400">Coached haircuts left</p>
          <p className="text-3xl font-bold">{credits}</p>
        </div>
        <div className="flex flex-wrap gap-2">
          {credits > 0 && (
            <Link href="/session/new" className="rounded-xl border border-amber-400 px-4 py-2.5 font-semibold text-amber-400">
              New haircut
            </Link>
          )}
          <BuyButton />
        </div>
      </section>

      <section className="rounded-2xl border border-neutral-800 p-5">
        <h2 className="mb-3 font-semibold">My finger shear setup</h2>
        <ToolSetup userId={user.id} hand={profile?.dominant_hand ?? "right"} mount={profile?.tool_mount ?? "back"} />
      </section>

      <section>
        <h2 className="mb-3 font-semibold">History</h2>
        {!sessions?.length && <p className="text-sm text-neutral-500">No haircuts yet.</p>}
        <ul className="space-y-2">
          {sessions?.map((s) => (
            <li key={s.id}>
              <Link href={`/session/${s.id}`}
                className="flex items-center justify-between rounded-xl border border-neutral-800 px-4 py-3 hover:border-neutral-600">
                <span>
                  <span className="font-medium">{getStyle(s.target_style)?.name ?? s.target_style}</span>
                  <span className="ml-2 text-sm text-neutral-500">{new Date(s.created_at).toLocaleDateString()}</span>
                </span>
                <span className="text-sm text-amber-400">{STATUS[s.status] ?? s.status}</span>
              </Link>
            </li>
          ))}
        </ul>
      </section>
    </div>
  );
}
