import Link from "next/link";
import { targetLabel, FOCUS, type FocusKey } from "@/lib/spec";

export type Cut = {
  id: string; score: number | null; created_at: string; adjusted?: boolean; is_public?: boolean;
  cut_type: string; height: string | null; compression: string | null; client_name?: string | null; focus?: string | null;
};

// One tile in a collage: photo, score badge, style, date.
// "Mid stretched drop fade · Full fade" — the style they chose plus what was judged (instead of a generic "Haircut").
function describe(cut: Cut) {
  const area = cut.focus && cut.focus in FOCUS ? FOCUS[cut.focus as FocusKey].label : "";
  return [targetLabel({ cut_type: cut.cut_type, height: cut.height, compression: cut.compression }), area].filter(Boolean).join(" · ") || "Haircut";
}

export default function CutCard({ cut, img, href, showClient = true }: { cut: Cut; img: string | null; href?: string; showClient?: boolean }) {
  const s = cut.score;
  const badge = s == null ? "bg-neutral-700" : s >= 90 ? "bg-green-500 text-black" : s >= 70 ? "bg-amber-400 text-black" : "bg-red-500";
  const body = (
    <div className="overflow-hidden rounded-xl border border-neutral-800 bg-neutral-950">
      <div className="relative aspect-square bg-neutral-900">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        {img ? <img src={img} alt={describe(cut)} className="h-full w-full object-cover" />
          : <span className="grid h-full w-full place-items-center text-xs text-neutral-400">No photo</span>}
        <span className={`absolute right-2 top-2 rounded-full px-2 py-0.5 text-sm font-bold ${badge}`}>{s ?? "—"}</span>
        {cut.adjusted && <span title="Re-graded after the barber corrected the AI" className="absolute left-2 top-2 rounded bg-black/70 px-1.5 text-[10px]">re-graded</span>}
        {cut.is_public && <span className="absolute bottom-2 left-2 rounded bg-black/70 px-1.5 text-[10px]">public</span>}
      </div>
      <div className="p-2 text-xs">
        <p className="truncate font-medium capitalize">{showClient && cut.client_name ? cut.client_name : describe(cut)}</p>
        <p className="text-neutral-400">{new Date(cut.created_at).toLocaleDateString()}</p>
      </div>
    </div>
  );
  return href ? <Link href={href}>{body}</Link> : body;
}
