/** A small number with a label and a line under it, for the top of a page. */
export function StatBox({
  label,
  value,
  hint,
  tone,
}: {
  label: string;
  value: string;
  hint: string;
  tone?: string;
}) {
  return (
    <div className="border-border bg-surface flex flex-col gap-1 rounded-2xl border p-4">
      <span className="text-subtle text-xs">{label}</span>
      <span className={`font-display text-2xl font-semibold ${tone ?? ''}`}>{value}</span>
      <span className="text-subtle truncate text-xs">{hint}</span>
    </div>
  );
}
