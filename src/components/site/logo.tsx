import { brand } from "@/config/brand";
import { cn } from "@/lib/utils";

/** Neutral logo mark: a stylised vehicle document. No official symbols. */
export function LogoMark({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 32 32" aria-hidden="true" className={cn("h-8 w-8", className)}>
      <rect x="2" y="6" width="28" height="20" rx="4" fill="currentColor" />
      <rect x="6" y="11" width="9" height="2.5" rx="1.25" fill="#fff" opacity="0.95" />
      <rect x="6" y="16" width="13" height="2" rx="1" fill="#fff" opacity="0.7" />
      <rect x="6" y="20" width="10" height="2" rx="1" fill="#fff" opacity="0.7" />
      <circle cx="24" cy="17" r="3.5" fill="none" stroke="#fff" strokeWidth="2" />
    </svg>
  );
}

export function Logo({ className }: { className?: string }) {
  return (
    <span className={cn("inline-flex items-center gap-2 font-semibold text-ink-900", className)}>
      <LogoMark className="text-brand-700" />
      <span className="text-base tracking-tight sm:text-lg">{brand.name}</span>
    </span>
  );
}
