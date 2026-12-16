export function ChartTooltip({
  x,
  y,
  width,
  value,
  label,
}: {
  x: number;
  y: number;
  width: number;
  value: string;
  label: string;
}) {
  // Keep the tooltip inside the chart: flip to the left of the pointer near the right edge.
  const flip = x > width - 140;
  return (
    <div
      role="status"
      className="pointer-events-none absolute z-10 rounded-lg border border-ink-200 bg-white px-3 py-2 text-xs whitespace-nowrap shadow-md"
      style={{
        left: flip ? undefined : x + 12,
        right: flip ? width - x + 12 : undefined,
        top: Math.max(0, y - 20),
      }}
    >
      <div className="text-sm font-semibold text-ink-900 tabular-nums">
        {value}
      </div>
      <div className="text-ink-500">{label}</div>
    </div>
  );
}
