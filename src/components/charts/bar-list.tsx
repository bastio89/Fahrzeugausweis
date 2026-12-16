/** Horizontal bars (e.g. costs by category): name and value above, bar below. Single series. */
export function BarList({ items, ariaLabel }: { items: { key: string; label: string; value: number; valueText: string }[]; ariaLabel: string }) {
  const max = Math.max(0, ...items.map((i) => i.value));
  return (
    <ul className="space-y-3" aria-label={ariaLabel}>
      {items.map((i) => (
        <li key={i.key} className="text-sm">
          <div className="flex items-baseline justify-between gap-3">
            <span className="min-w-0 break-words text-ink-700">{i.label}</span>
            <span className="shrink-0 font-medium text-ink-900 tabular-nums">{i.valueText}</span>
          </div>
          <div
            className="mt-1 h-2 rounded-r-full bg-brand-600"
            style={{ width: max > 0 ? `${(i.value / max) * 100}%` : 0, minWidth: i.value > 0 ? 3 : 0 }}
            aria-hidden="true"
          />
        </li>
      ))}
    </ul>
  );
}
