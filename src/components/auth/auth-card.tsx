export function AuthCard({ title, subtitle, children, footer }: { title: string; subtitle?: string; children: React.ReactNode; footer?: React.ReactNode }) {
  return (
    <div className="mx-auto w-full max-w-[26rem]">
      <div className="rounded-[2rem] border border-white/70 bg-white/90 p-6 shadow-lift backdrop-blur-xl sm:p-8">
        <h1 className="font-display text-[1.75rem] leading-tight font-bold tracking-[-0.028em] text-ink-950">{title}</h1>
        {subtitle && <p className="mt-1.5 text-[0.9375rem] text-ink-500">{subtitle}</p>}
        <div className="mt-6">{children}</div>
      </div>
      {footer && <div className="mt-6 text-center text-sm text-ink-600">{footer}</div>}
    </div>
  );
}
