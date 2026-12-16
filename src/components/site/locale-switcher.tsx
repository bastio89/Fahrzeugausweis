"use client";

import { useLocale, useTranslations } from "next-intl";
import { useTransition } from "react";
import { usePathname, useRouter } from "@/i18n/navigation";
import { routing } from "@/i18n/routing";
import { cn } from "@/lib/utils";

const labels: Record<string, string> = { de: "DE", fr: "FR", it: "IT" };
const names: Record<string, string> = { de: "Deutsch", fr: "Français", it: "Italiano" };

export function LocaleSwitcher({ className }: { className?: string }) {
  const locale = useLocale();
  const pathname = usePathname();
  const router = useRouter();
  const t = useTranslations("common");
  const [pending, startTransition] = useTransition();

  return (
    <div role="group" aria-label={t("language")} className={cn("flex items-center gap-0.5", className)}>
      {routing.locales.map((l) => (
        <button
          key={l}
          type="button"
          lang={l}
          title={names[l]}
          aria-current={l === locale ? "true" : undefined}
          disabled={pending}
          onClick={() =>
            startTransition(() => {
              const search = typeof window !== "undefined" ? window.location.search : "";
              router.replace(`${pathname}${search}`, { locale: l });
            })
          }
          className={cn(
            "rounded-md px-2 py-1 text-xs font-semibold transition-colors",
            l === locale ? "bg-ink-900 text-white" : "text-ink-600 hover:bg-ink-100",
          )}
        >
          {labels[l]}
        </button>
      ))}
    </div>
  );
}
