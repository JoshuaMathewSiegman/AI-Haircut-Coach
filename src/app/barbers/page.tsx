import Link from "next/link";
import { createAdminClient } from "@/lib/supabase/admin";

// Find a barber: public barbers, optionally by city, ranked by average AI score.
export default async function Barbers({ searchParams }: PageProps<"/barbers">) {
  const sp = await searchParams;
  const city = typeof sp.city === "string" ? sp.city.trim() : "";
  const admin = createAdminClient();

  let q = admin.from("profiles").select("id, handle, display_name, city").eq("is_public", true).not("handle", "is", null).limit(200);
  if (city) q = q.ilike("city", `%${city.replace(/[%_]/g, "")}%`);
  const { data: barbers } = await q;
  const ids = (barbers ?? []).map((b) => b.id);
  const { data: cuts } = ids.length
    ? await admin.from("sessions").select("user_id, score").in("user_id", ids).eq("is_public", true).eq("saved", true).not("score", "is", null)
    : { data: [] as { user_id: string; score: number }[] };

  const rows = (barbers ?? []).map((b) => {
    const mine = (cuts ?? []).filter((c) => c.user_id === b.id);
    const avg = mine.length ? Math.round(mine.reduce((a, c) => a + c.score, 0) / mine.length) : null;
    return { ...b, avg, count: mine.length };
  }).filter((b) => b.count > 0)
    .sort((a, b) => (b.avg ?? 0) - (a.avg ?? 0) || b.count - a.count);

  return (
    <div className="space-y-5">
      <h1 className="text-2xl font-bold">Find a barber</h1>
      <form className="space-y-1">
        <label htmlFor="city" className="text-sm text-neutral-300">City</label>
        <div className="flex gap-2">
        <input id="city" name="city" defaultValue={city} placeholder="e.g. New York"
          className="flex-1 rounded-lg border border-neutral-800 bg-neutral-950 p-2.5" />
        <button className="rounded-lg bg-amber-400 px-4 font-semibold text-black">Search</button>
        </div>
      </form>
      {!rows.length ? (
        <div className="space-y-3 rounded-xl border border-neutral-800 p-4">
          <p className="text-sm text-neutral-300">No public barbers{city ? ` in “${city}”` : ""} yet. The app is new, so there are only a few public pages so far.</p>
          <div className="flex flex-wrap gap-2">
            {city && <Link href="/barbers" className="rounded-lg bg-amber-400 px-4 py-2 text-sm font-semibold text-black">See all barbers</Link>}
            <Link href="/b/siggyfades" className="rounded-lg border border-neutral-700 px-4 py-2 text-sm">View a sample portfolio</Link>
          </div>
        </div>
      ) : (
        <ul className="space-y-2">
          {rows.map((b, i) => (
            <li key={b.id}>
              <Link href={`/b/${b.handle}`} className="flex items-center gap-3 rounded-xl border border-neutral-800 p-3 hover:border-neutral-600">
                <span className="w-6 text-neutral-500">{i + 1}</span>
                <span className="flex-1">
                  <span className="font-medium">{b.display_name ?? b.handle}</span>
                  <span className="block text-xs text-neutral-500">@{b.handle}{b.city ? ` · ${b.city}` : ""} · {b.count} graded cuts</span>
                </span>
                <span className="rounded-full bg-amber-400 px-2.5 py-1 text-sm font-bold text-black">{b.avg}</span>
              </Link>
            </li>
          ))}
        </ul>
      )}
      <p className="text-xs text-neutral-300">Ranked by the average AI score of the cuts each barber chose to publish. An AI score measures the cut in the photos against the barber&apos;s description; it is not a customer review.</p>
    </div>
  );
}
