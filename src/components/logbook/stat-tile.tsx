export function StatTile({ label, value, hint, testId }: { label: string; value: string; hint?: string; testId?: string }) {
  return (
    <div className="min-w-0 rounded-3xl border border-ink-200/70 bg-white p-4 shadow-soft sm:p-5" data-testid={testId}>
      <p className="text-[0.8125rem] font-medium text-ink-500">{label}</p>
      <p className="mt-1 text-[1.25rem] leading-tight font-semibold tracking-[-0.025em] text-ink-950 tabular-nums sm:text-2xl">{value}</p>
      {hint && <p className="mt-1 text-xs text-ink-500">{hint}</p>}
    </div>
  );
}
