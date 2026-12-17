import { cn } from "@/lib/utils";

export function Container({ className, ...props }: React.HTMLAttributes<HTMLDivElement>) {
  return <div className={cn("mx-auto w-full max-w-6xl px-5 sm:px-6", className)} {...props} />;
}

/** Large centred page title with a soft alpine glow behind it. */
export function PageHeader({
  title,
  subtitle,
  eyebrow,
  className,
  children,
}: {
  title: string;
  subtitle?: string;
  eyebrow?: string;
  className?: string;
  children?: React.ReactNode;
}) {
  return (
    <div className="relative isolate overflow-hidden">
      <div
        aria-hidden="true"
        className="absolute inset-x-0 -top-40 -z-10 h-[28rem] bg-[radial-gradient(60%_60%_at_50%_30%,rgb(18_181_150/0.16),transparent_70%)]"
      />
      <div className={cn("mx-auto max-w-3xl px-5 pt-12 pb-10 text-center sm:pt-20 sm:pb-14", className)}>
        {eyebrow && <p className="text-eyebrow mb-3 text-brand-700">{eyebrow}</p>}
        <h1 className="text-headline text-balance text-ink-950">{title}</h1>
        {subtitle && <p className="text-lead mx-auto mt-5 max-w-2xl text-pretty text-ink-600">{subtitle}</p>}
        {children}
      </div>
    </div>
  );
}

/** Section heading used across marketing pages. */
export function SectionHeading({
  eyebrow,
  title,
  text,
  align = "center",
  tone = "light",
  className,
}: {
  eyebrow?: string;
  title: string;
  text?: string;
  align?: "center" | "left";
  tone?: "light" | "dark";
  className?: string;
}) {
  return (
    <div className={cn(align === "center" ? "mx-auto max-w-3xl text-center" : "max-w-2xl", className)}>
      {eyebrow && <p className={cn("text-eyebrow mb-3", tone === "dark" ? "text-brand-300" : "text-brand-700")}>{eyebrow}</p>}
      <h2 className={cn("text-headline text-balance", tone === "dark" ? "text-white" : "text-ink-950")}>{title}</h2>
      {text && <p className={cn("text-lead mt-5 text-pretty", tone === "dark" ? "text-white/70" : "text-ink-600", align === "center" && "mx-auto max-w-2xl")}>{text}</p>}
    </div>
  );
}
