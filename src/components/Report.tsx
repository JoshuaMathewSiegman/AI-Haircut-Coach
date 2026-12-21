import type { CheckReport, Flag } from "@/lib/ai";

const SEVERITY: Record<string, string> = {
  high: "bg-red-500/20 text-red-300",
  medium: "bg-amber-500/20 text-amber-300",
  low: "bg-neutral-700/60 text-neutral-300",
};
const ISSUE: Record<string, string> = {
  dark_spot: "Dark spot", line_in_fade: "Line in fade", long_hair: "Long hair", uneven_height: "Uneven height",
  neckline: "Neckline", lineup: "Line-up", scissor_work: "Scissor work", asymmetry: "Uneven sides", other: "Other",
};

const BOX: Record<string, string> = { high: "border-red-500", medium: "border-amber-400", low: "border-neutral-300" };
const BADGE: Record<string, string> = { high: "bg-red-500", medium: "bg-amber-400", low: "bg-neutral-300" };

const clamp = (n: number) => Math.min(1, Math.max(0, Number(n) || 0));

// A flag can be drawn if the AI said which photo and gave a sensible box.
function mark(f: Flag, photos: string[]) {
  if (!f.frame || !Array.isArray(f.box) || f.box.length !== 4) return null;
  const url = photos[f.frame - 1];
  if (!url) return null;
  const [x, y, w, h] = f.box.map(clamp);
  if (w < 0.01 || h < 0.01) return null;
  // Pad tiny boxes so they are easy to see on a phone.
  const pw = Math.max(w, 0.08), ph = Math.max(h, 0.08);
  return {
    frame: f.frame, url,
    left: clamp(x - (pw - w) / 2), top: clamp(y - (ph - h) / 2),
    width: Math.min(pw, 1), height: Math.min(ph, 1),
  };
}

// The photos the AI graded, with a numbered box on each problem.
// Numbers match the numbered fixes listed under the photos.
function MarkedPhotos({ flags, photos }: { flags: Flag[]; photos: string[] }) {
  const marks = flags.map((f, i) => ({ f, n: i + 1, m: mark(f, photos) })).filter((x) => x.m);
  if (!marks.length) return null;
  const frames = [...new Set(marks.map((x) => x.m!.frame))];

  return (
    <div className="space-y-2">
      <p className="text-sm text-neutral-500">Where to fix — numbers match the list below</p>
      <div className="grid gap-3 sm:grid-cols-2">
        {frames.map((fr) => (
          <div key={fr} className="relative overflow-hidden rounded-xl bg-black">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={marks.find((x) => x.m!.frame === fr)!.m!.url} alt={`Photo ${fr}`} className="block w-full" />
            {marks.filter((x) => x.m!.frame === fr).map(({ f, n, m }) => (
              <div key={n} className={`absolute rounded-md border-[3px] shadow-[0_0_0_1px_rgba(0,0,0,0.6)] ${BOX[f.severity] ?? BOX.low}`}
                style={{ left: `${m!.left * 100}%`, top: `${m!.top * 100}%`, width: `${m!.width * 100}%`, height: `${m!.height * 100}%` }}>
                <span className={`absolute -left-[3px] -top-[3px] rounded-br-md rounded-tl-md px-1.5 text-xs font-bold text-black ${BADGE[f.severity] ?? BADGE.low}`}>
                  {n}
                </span>
              </div>
            ))}
          </div>
        ))}
      </div>
    </div>
  );
}

const scoreColor = (n: number) => (n >= 8 ? "bg-green-500" : n >= 6 ? "bg-amber-400" : "bg-red-500");

// The graded report: overall score, what the AI sees vs the target,
// a bar per category, then flags with locations and fixes.
export default function Report({ report, photos = [] }: { report: CheckReport; photos?: string[] }) {
  const overall = report.overall_score;
  const ring = overall >= 90 ? "bg-green-500 text-black" : overall >= 70 ? "bg-amber-400 text-black" : "bg-red-500 text-white";
  const o = report.observed;

  return (
    <div className="space-y-5 rounded-2xl border border-neutral-800 p-5">
      <div className="flex items-center gap-4">
        <div className={`grid h-16 w-16 shrink-0 place-items-center rounded-full text-xl font-bold ${ring}`}>{overall}</div>
        <p className="flex-1">{report.verdict}</p>
      </div>

      {o && (
        <div className="rounded-xl bg-neutral-900 p-3 text-sm">
          <p className="mb-1 text-neutral-500">What the AI sees</p>
          <p>
            {[o.height, o.compression, o.cut_type].filter(Boolean).join(" · ")}
            {o.finish ? ` · ${o.finish} bottom` : ""}{o.neckline ? ` · ${o.neckline} neckline` : ""}
          </p>
          <p className={`mt-1 ${o.matches_target ? "text-green-400" : "text-amber-300"}`}>
            {o.matches_target ? "✓ Matches what you asked for" : "≠ Different from what you asked for"}
            {o.notes ? ` — ${o.notes}` : ""}
          </p>
        </div>
      )}

      <div className="space-y-3">
        {report.categories?.map((c) => (
          <div key={c.key}>
            <div className="flex justify-between text-sm">
              <span className="font-medium">{c.name}</span>
              <span className="text-neutral-400">{c.score}/10</span>
            </div>
            <div className="mt-1 h-2 rounded-full bg-neutral-800">
              <div className={`h-2 rounded-full ${scoreColor(c.score)}`} style={{ width: `${Math.max(4, c.score * 10)}%` }} />
            </div>
            <p className="mt-1 text-xs text-neutral-400">{c.notes}</p>
          </div>
        ))}
      </div>

      {report.flags?.length > 0 && <MarkedPhotos flags={report.flags} photos={photos} />}

      {report.flags?.length > 0 ? (
        <ul className="space-y-2">
          {report.flags.map((f, i) => (
            <li key={i} className="rounded-xl border border-neutral-800 p-3 text-sm">
              <span className="mr-2 inline-grid h-5 w-5 place-items-center rounded-full bg-neutral-800 text-xs font-bold">{i + 1}</span>
              <span className={`mr-2 rounded px-1.5 py-0.5 text-xs ${SEVERITY[f.severity] ?? SEVERITY.low}`}>
                {ISSUE[f.issue] ?? f.issue}
              </span>
              <span className="font-medium">{f.where}</span>
              <p className="mt-1 text-neutral-400">Fix: {f.fix}</p>
            </li>
          ))}
        </ul>
      ) : (
        <p className="text-sm text-green-400">No problems flagged.</p>
      )}

      <p className="rounded-lg bg-amber-400/10 p-3 text-amber-200"><b>Next:</b> {report.next_step}</p>
      <p className="text-xs text-neutral-500">
        AI confidence {Math.round((report.confidence ?? 0) * 100)}%
        {report.not_visible?.length ? ` · Couldn't see: ${report.not_visible.join(", ")}` : ""}
      </p>
    </div>
  );
}
