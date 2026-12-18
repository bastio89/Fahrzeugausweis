import { brand } from "@/config/brand";
import { cn } from "@/lib/utils";

/** Neutral logo mark: a stylised vehicle document. No official symbols. */
export function LogoMark({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 32 32" aria-hidden="true" className={cn("h-8 w-8", className)}>
      <rect x="1" y="1" width="30" height="30" rx="8.5" fill="#0a7565" />
      <path d="M1 9.5A8.5 8.5 0 0 1 9.5 1h13A8.5 8.5 0 0 1 31 9.5V12C22 8 10 8 1 13Z" fill="#fff" opacity=".1" />
      <rect x="6.5" y="9.5" width="8" height="2.4" rx="1.2" fill="#fff" />
      <rect x="6.5" y="14.8" width="11" height="1.9" rx=".95" fill="#fff" opacity=".72" />
      <rect x="6.5" y="19.6" width="8.5" height="1.9" rx=".95" fill="#fff" opacity=".72" />
      <circle cx="22.5" cy="17.5" r="3.6" fill="none" stroke="#fff" strokeWidth="2" />
    </svg>
  );
}

/** Mark and name; with `tagline`, the subtitle (meta.tagline) as a small second line. */
export function Logo({
  className,
  nameClassName,
  tone = "default",
  tagline,
}: {
  className?: string;
  /** e.g. to drop the name on very narrow screens, keeping the mark */
  nameClassName?: string;
  tone?: "default" | "current";
  tagline?: string;
}) {
  return (
    <span className={cn("inline-flex items-center gap-2.5 font-semibold", tone === "default" && "text-ink-900", className)}>
      <LogoMark className="h-8 w-8 drop-shadow-[0_2px_6px_rgb(10_117_101/0.25)]" />
      <span className={cn("flex flex-col", nameClassName)}>
        <span className="text-[1.0625rem] leading-tight tracking-[-0.02em]">{brand.name}</span>
        {tagline && (
          <span className="text-[0.6875rem] leading-tight font-medium opacity-60">{tagline}</span>
        )}
      </span>
    </span>
  );
}
