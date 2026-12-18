"use client";

import { ChevronDown, Globe } from "lucide-react";
import { useLocale, useTranslations } from "next-intl";
import { localeNames, type Locale } from "@/i18n/routing";
import { PopoverPanel, usePopover } from "@/components/ui/popover";
import { cn } from "@/lib/utils";
import { LanguageOptions } from "./language-options";

const tones = {
  /** On the marketing header, which turns light text over dark photos */
  current: "text-current/85 hover:bg-current/8 hover:text-current aria-expanded:bg-current/10 aria-expanded:text-current",
  /** On light surfaces (footer) */
  soft: "bg-ink-900/[0.05] text-ink-800 hover:bg-ink-900/[0.08] aria-expanded:bg-ink-900/10",
  /** Over the photo on phones (login), plain from the laptop layout on */
  floating: "text-ink-900 max-lg:glass max-lg:shadow-soft lg:bg-ink-900/[0.05] lg:hover:bg-ink-900/[0.08] lg:aria-expanded:bg-ink-900/10",
};

/**
 * Globe button with the current language; opens the language list (popover from 640px,
 * bottom sheet on phones). Same button and list on every public page.
 */
export function LocaleMenu({
  tone = "soft",
  label = "code",
  side = "bottom",
  align = "end",
  collapse = false,
  className,
}: {
  tone?: keyof typeof tones;
  /** "code" (DE) where space is short, "name" (Deutsch) where it is not */
  label?: "code" | "name";
  side?: "top" | "bottom";
  align?: "start" | "end";
  /** Globe only on phones (below 440px), where the header has no room for the label with wider system fonts */
  collapse?: boolean;
  className?: string;
}) {
  const locale = useLocale() as Locale;
  const t = useTranslations("common");
  const { triggerProps, panelProps } = usePopover({ side, align });

  return (
    <>
      <button
        {...triggerProps}
        className={cn(
          "pressable group inline-flex h-9 shrink-0 items-center gap-1.5 rounded-full pr-2 pl-2.5 text-sm font-semibold",
          tones[tone],
          collapse && "max-[439px]:w-9 max-[439px]:justify-center max-[439px]:px-0",
          className,
        )}
      >
        <Globe className="h-4 w-4" aria-hidden="true" />
        <span className="sr-only">{t("languageCurrent", { language: localeNames[locale] })}</span>
        <span aria-hidden="true" className={cn(label === "code" && "text-[0.8125rem] tracking-[0.04em]", collapse && "max-[439px]:hidden")}>
          {label === "code" ? locale.toUpperCase() : localeNames[locale]}
        </span>
        <ChevronDown
          className={cn(
            "h-3.5 w-3.5 opacity-60 transition-transform duration-200 group-aria-expanded:rotate-180",
            collapse && "max-[439px]:hidden",
          )}
          aria-hidden="true"
        />
      </button>
      <PopoverPanel {...panelProps} className="sm:w-56">
        <nav aria-label={t("language")}>
          <p className="px-3 pt-1 pb-1.5 text-xs font-semibold tracking-[0.08em] text-ink-500 uppercase max-sm:px-4 max-sm:pb-3 max-sm:text-[1.0625rem] max-sm:tracking-[-0.02em] max-sm:text-ink-900 max-sm:normal-case">
            {t("language")}
          </p>
          <LanguageOptions autoFocusCurrent />
        </nav>
      </PopoverPanel>
    </>
  );
}
