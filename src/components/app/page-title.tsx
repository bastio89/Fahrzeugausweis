/** iOS-style large title with optional actions on the trailing edge. */
export function PageTitle({ title, subtitle, actions }: { title: string; subtitle?: string; actions?: React.ReactNode }) {
  return (
    <div className="mb-6 flex flex-wrap items-end justify-between gap-x-4 gap-y-3 sm:mb-8">
      <div className="min-w-0">
        <h1 className="font-display text-[1.875rem] leading-[1.1] font-bold tracking-[-0.028em] text-ink-950 sm:text-[2.25rem]">{title}</h1>
        {subtitle && <p className="mt-1.5 text-[0.9375rem] text-ink-500">{subtitle}</p>}
      </div>
      {actions && <div className="flex flex-wrap gap-2">{actions}</div>}
    </div>
  );
}
