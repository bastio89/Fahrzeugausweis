"use client";

import { Globe, X } from "lucide-react";
import { useLocale } from "next-intl";
import { useEffect, useState } from "react";
import { isLocale, type Locale } from "@/i18n/routing";
import { LOCALE_CHOICE_KEY, isPlainClick, rememberLocaleChoice, useLocaleSwitch } from "./language-options";

export type HintCopy = { text: string; action: string; dismiss: string };

/**
 * First browser language the site offers, e.g. "fr" for ["fr-CH", "de"], or null when the
 * visitor also reads the page's language: many people here keep their phone in English but
 * read German, French or Italian just as well, and do not need the hint.
 */
function browserLocale(current: Locale): Locale | null {
  const offered = (navigator.languages ?? [navigator.language])
    .map((tag) => tag.toLowerCase().split("-")[0])
    .filter(isLocale);
  if (offered.includes(current)) return null;
  return offered[0] ?? null;
}

export function LocaleHintToast({ copy }: { copy: Record<Locale, HintCopy> }) {
  const locale = useLocale();
  const { switchTo, hrefFor, pending } = useLocaleSwitch();
  const [suggest, setSuggest] = useState<Locale | null>(null);

  useEffect(() => {
    let decided: string | null = null;
    try {
      decided = localStorage.getItem(LOCALE_CHOICE_KEY);
    } catch {
      return;
    }
    const preferred = browserLocale(locale as Locale);
    if (decided || !preferred || preferred === locale) return;
    // Let the page settle first; the hint is an offer, not the first thing to read
    const timer = setTimeout(() => setSuggest(preferred), 900);
    return () => clearTimeout(timer);
  }, [locale]);

  if (!suggest) return null;
  const c = copy[suggest];

  return (
    <aside
      lang={suggest}
      aria-label={c.text}
      className="glass-menu fixed inset-x-3 bottom-[calc(env(safe-area-inset-bottom)+0.75rem)] z-30 rounded-[1.375rem] p-3 shadow-lift no-print sm:inset-x-auto sm:top-20 sm:right-5 sm:bottom-auto sm:max-w-sm sm:rounded-2xl motion-safe:animate-[hint-in_420ms_var(--ease-out-soft)]"
    >
      <div className="flex items-start gap-2.5 pl-1">
        <Globe className="mt-0.5 h-[1.125rem] w-[1.125rem] shrink-0 text-brand-700" aria-hidden="true" />
        <p className="flex-1 text-[0.9375rem] leading-snug font-medium text-ink-900">{c.text}</p>
        <button
          type="button"
          aria-label={c.dismiss}
          title={c.dismiss}
          onClick={() => {
            rememberLocaleChoice("dismissed");
            setSuggest(null);
          }}
          className="pressable -mt-1.5 -mr-1.5 inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-full text-ink-500 hover:bg-ink-900/5 hover:text-ink-900"
        >
          <X className="h-4 w-4" aria-hidden="true" />
        </button>
      </div>
      <a
        href={hrefFor(suggest)}
        hrefLang={suggest}
        aria-disabled={pending || undefined}
        onClick={(e) => {
          if (!isPlainClick(e)) return;
          e.preventDefault();
          switchTo(suggest);
        }}
        className="pressable mt-3 flex h-11 items-center justify-center rounded-full bg-brand-700 px-5 text-sm font-semibold text-white shadow-[0_6px_16px_-6px_rgb(10_117_101/0.6)] hover:bg-brand-800 aria-disabled:opacity-70 sm:mt-2.5 sm:ml-[1.875rem] sm:inline-flex sm:h-9 sm:px-4"
      >
        {c.action}
      </a>
    </aside>
  );
}
