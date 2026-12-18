export default function ConfidenceBar({
  label,
  score,
  highlight = false,
}: {
  label: string;
  score: number;
  highlight?: boolean;
}) {
  const pct = Math.round(score * 100);
  return (
    <div>
      <div className="mb-1 flex justify-between text-sm">
        <span className={highlight ? "font-semibold text-maroon-700" : "text-stone-600"}>
          {label}
        </span>
        <span className="tabular-nums text-stone-500">{pct}%</span>
      </div>
      <div className="h-2 overflow-hidden rounded-full bg-stone-200">
        <div
          className={`h-full rounded-full ${highlight ? "bg-gold-500" : "bg-stone-400"}`}
          style={{ width: `${pct}%` }}
        />
      </div>
    </div>
  );
}
