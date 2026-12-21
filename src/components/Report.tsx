import type { CheckReport } from "@/lib/ai";

const SEVERITY: Record<string, string> = {
  high: "bg-red-500/20 text-red-300",
  medium: "bg-amber-500/20 text-amber-300",
  low: "bg-neutral-700/60 text-neutral-300",
};
const ISSUE: Record<string, string> = {
  dark_spot: "Dark spot", line_in_fade: "Line in fade", long_hair: "Long hair", uneven_height: "Uneven height",
  neckline: "Neckline", lineup: "Line-up", scissor_work: "Scissor work", asymmetry: "Uneven sides", other: "Other",
};

const scoreColor = (n: number) => (n >= 8 ? "bg-green-500" : n >= 6 ? "bg-amber-400" : "bg-red-500");

// The graded report: overall score, what the AI sees vs the target,
// a bar per category, then flags with locations and fixes.
export default function Report({ report }: { report: CheckReport }) {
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

      {report.flags?.length > 0 ? (
        <ul className="space-y-2">
          {report.flags.map((f, i) => (
            <li key={i} className="rounded-xl border border-neutral-800 p-3 text-sm">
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
