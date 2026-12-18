"use client";

import { Check } from "lucide-react";
import { useTranslations } from "next-intl";
import { locales, localeNames } from "@/i18n/routing";
import { useLocaleSwitch } from "@/components/site/language-options";
import { cn } from "@/lib/utils";

/** Language for app, emails and reminders: applies on selection, no save button. */
export function LanguageSetting() {
  const t = useTranslations("settings");
  const { selected, pending, switchTo } = useLocaleSwitch();
  return (
    <fieldset aria-busy={pending || undefined}>
      <legend className="sr-only">{t("language")}</legend>
      <p className="text-sm text-ink-500">{t("languageHint")}</p>
      <div className="mt-4 grid gap-2.5 sm:grid-cols-3">
        {locales.map((l) => {
          const on = l === selected;
          return (
            <label
              key={l}
              lang={l}
              className={cn(
                "pressable relative flex min-h-16 cursor-pointer items-center justify-between gap-3 rounded-2xl border px-4 py-3",
                "has-focus-visible:ring-2 has-focus-visible:ring-brand-500/60 has-focus-visible:ring-offset-2",
                on ? "border-brand-600 bg-brand-50 shadow-[0_0_0_3px_rgb(18_181_150/0.16)]" : "border-ink-200 bg-white hover:border-ink-300",
              )}
            >
              <input type="radio" name="locale" value={l} checked={on} onChange={() => switchTo(l)} className="sr-only" />
              <span>
                <span className="block text-[0.9375rem] font-semibold text-ink-900">{localeNames[l]}</span>
                <span aria-hidden="true" className="block text-xs font-semibold tracking-[0.06em] text-ink-400">
                  {l.toUpperCase()}
                </span>
              </span>
              <span
                aria-hidden="true"
                className={cn(
                  "inline-flex h-5 w-5 shrink-0 items-center justify-center rounded-full transition-colors",
                  on ? "bg-brand-700 text-white" : "border border-ink-300 bg-white",
                )}
              >
                {on && <Check className="h-3 w-3" strokeWidth={3.5} />}
              </span>
            </label>
          );
        })}
      </div>
    </fieldset>
  );
}
