import { getTranslations } from "next-intl/server";
import { Check } from "lucide-react";
import { cn } from "@/lib/utils";

export async function ScanSteps({ current }: { current: 1 | 2 | 3 }) {
  const t = await getTranslations("scan");
  const steps = [t("stepPhoto"), t("stepReview"), t("stepSave")];
  return (
    <ol className="flex items-center gap-2 text-sm" aria-label="Steps">
      {steps.map((label, i) => {
        const n = i + 1;
        const done = n < current;
        const active = n === current;
        return (
          <li key={label} className="flex items-center gap-2" aria-current={active ? "step" : undefined}>
            <span
              className={cn(
                "flex h-6 w-6 items-center justify-center rounded-full text-xs font-semibold",
                done ? "bg-brand-700 text-white" : active ? "bg-brand-100 text-brand-800 ring-2 ring-brand-700" : "bg-ink-100 text-ink-500",
              )}
            >
              {done ? <Check className="h-3.5 w-3.5" aria-hidden="true" /> : n}
            </span>
            <span className={cn(active ? "font-medium text-ink-900" : "text-ink-500")}>{label}</span>
            {n < steps.length && <span className="mx-1 h-px w-6 bg-ink-200" aria-hidden="true" />}
          </li>
        );
      })}
    </ol>
  );
}
