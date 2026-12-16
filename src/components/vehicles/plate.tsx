import { cn } from "@/lib/utils";

/** Neutral licence plate rendering (no cantonal or federal coats of arms). */
export function Plate({ text, className }: { text: string | null; className?: string }) {
  if (!text) return null;
  return (
    <span
      className={cn(
        "inline-flex items-center rounded-md border-2 border-ink-900 bg-white px-2 py-0.5 font-mono text-sm font-bold tracking-wider text-ink-900",
        className,
      )}
    >
      {text}
    </span>
  );
}
