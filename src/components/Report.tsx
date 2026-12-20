import type { CheckReport } from "@/lib/ai";

const SEVERITY: Record<string, string> = {
  high: "bg-red-500/20 text-red-300",
  medium: "bg-amber-500/20 text-amber-300",
  low: "bg-neutral-700/60 text-neutral-300",
};
const ISSUE: Record<string, string> = {
  dark_spot: "Dark spot", line_in_fade: "Line in fade", long_hair: "Long hair", uneven_neckline: "Neckline",
  lineup: "Line-up", scissor_work: "Scissor work", asymmetry: "Uneven sides", other: "Other",
};
const ZONE: Record<string, string> = {
  top: "Top", crown: "Crown", left_side: "Left side", right_side: "Right side",
  back: "Back", nape: "Nape", front_lineup: "Front",
};

// The graded report: overall score, five part scores, flags with locations and fixes.
export default function Report({ report, necklineName }: { report: CheckReport; necklineName: string }) {
  const s = report.scores;
  const parts = [
    ["Fade", s.fade], [necklineName, s.neckline], ["Line-up", s.lineup],
    ["Scissor work", s.scissor_work], ["Symmetry", s.symmetry],
  ] as const;
  const color = report.overall_score >= 90 ? "bg-green-500 text-black"
    : report.overall_score >= 70 ? "bg-amber-400 text-black" : "bg-red-500 text-white";

  return (
    <div className="space-y-4 rounded-2xl border border-neutral-800 p-5">
      <div className="flex items-center gap-4">
        <div className={`grid h-16 w-16 shrink-0 place-items-center rounded-full text-xl font-bold ${color}`}>
          {report.overall_score}
        </div>
        <p className="flex-1">{report.verdict}</p>
      </div>

      <div className="grid grid-cols-2 gap-2 text-sm sm:grid-cols-5">
        {parts.map(([k, v]) => (
          <div key={k} className="rounded-lg bg-neutral-900 p-2">
            <p className="text-neutral-500">{k}</p>
            <p className="text-lg font-semibold">{v?.score ?? "–"}/10</p>
            <p className="text-xs text-neutral-400">{v?.notes}</p>
          </div>
        ))}
      </div>

      {report.flags.length > 0 ? (
        <ul className="space-y-2">
          {report.flags.map((f, i) => (
            <li key={i} className="rounded-xl border border-neutral-800 p-3 text-sm">
              <span className={`mr-2 rounded px-1.5 py-0.5 text-xs ${SEVERITY[f.severity] ?? SEVERITY.low}`}>
                {ISSUE[f.issue] ?? f.issue}
              </span>
              <span className="mr-2 text-xs text-neutral-500">{ZONE[f.zone] ?? f.zone}</span>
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
