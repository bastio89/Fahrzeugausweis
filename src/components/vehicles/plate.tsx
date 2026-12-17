import { cn } from "@/lib/utils";

/** Neutral licence plate rendering (no cantonal or federal coats of arms). */
export function Plate({ text, className }: { text: string | null; className?: string }) {
  if (!text) return null;
  return (
    <span
      className={cn(
        "inline-flex items-center rounded-[0.4rem] border-[1.5px] border-ink-900 bg-white px-2 py-0.5 font-mono text-sm font-bold tracking-[0.08em] text-ink-900 shadow-[0_1px_0_rgb(15_18_22/0.06)]",
        className,
      )}
    >
      {text}
    </span>
  );
}
