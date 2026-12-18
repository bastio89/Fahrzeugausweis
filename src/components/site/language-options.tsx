"use client";

import { Check } from "lucide-react";
import { useLocale } from "next-intl";
import { useState, useTransition } from "react";
import { getPathname, usePathname, useRouter } from "@/i18n/navigation";
import { savePreferredLocale } from "@/i18n/actions";
import { locales, localeNames, type Locale } from "@/i18n/routing";
import { cn } from "@/lib/utils";

/** Set once someone picked or dismissed a language; the browser-language hint then stays away. */
export const LOCALE_CHOICE_KEY = "veholio.locale-choice";

export function rememberLocaleChoice(value: "chosen" | "dismissed") {
  try {
    localStorage.setItem(LOCALE_CHOICE_KEY, value);
  } catch {
    // private mode or storage disabled: the hint may show again, nothing breaks
  }
}

/**
 * Switches the language of the current page. Signed in, the account follows first (app,
 * emails, reminders), then the page reloads in the new language with path and query kept.
 */
export function useLocaleSwitch() {
  const locale = useLocale() as Locale;
  const pathname = usePathname();
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const [target, setTarget] = useState<Locale | null>(null);

  function switchTo(next: Locale) {
    if (next === locale || pending) return;
    setTarget(next);
    rememberLocaleChoice("chosen");
    startTransition(async () => {
      try {
        await savePreferredLocale(next);
      } catch {
        // offline or server hiccup: still switch the page
      }
      startTransition(() => {
        router.replace(`${pathname}${window.location.search}`, { locale: next, scroll: false });
      });
    });
  }

  return {
    locale,
    pending,
    /** The language to show as selected: the new one as soon as it was picked */
    selected: pending && target ? target : locale,
    switchTo,
    hrefFor: (l: Locale) => getPathname({ href: pathname, locale: l }),
  };
}

/** True for a plain left click; modified clicks keep the browser's own link behaviour. */
export function isPlainClick(e: React.MouseEvent) {
  return !e.defaultPrevented && e.button === 0 && !e.metaKey && !e.ctrlKey && !e.shiftKey && !e.altKey;
}

/**
 * The one language list used everywhere (header, footer, login, account menu): each language in
 * its own words, a check on the current one. Real links with hreflang, so they also work without
 * JavaScript and for search engines.
 */
export function LanguageOptions({ autoFocusCurrent = false }: { autoFocusCurrent?: boolean }) {
  const { selected, pending, switchTo, hrefFor } = useLocaleSwitch();
  return (
    <ul className="grid gap-0.5" aria-busy={pending || undefined}>
      {locales.map((l) => {
        const current = l === selected;
        return (
          <li key={l}>
            <a
              href={hrefFor(l)}
              hrefLang={l}
              lang={l}
              aria-current={current ? "true" : undefined}
              data-autofocus={current && autoFocusCurrent ? "" : undefined}
              onClick={(e) => {
                if (!isPlainClick(e)) return;
                e.preventDefault();
                switchTo(l);
              }}
              className={cn(
                "pressable flex items-center justify-between gap-3 rounded-xl px-3 font-medium text-ink-800 outline-none",
                "hover:bg-ink-900/[0.05] focus-visible:bg-ink-900/[0.05] focus-visible:ring-2 focus-visible:ring-brand-500/60",
                // bigger rows in the phone sheet
                "min-h-10 text-[0.9375rem] max-sm:min-h-[3.25rem] max-sm:rounded-2xl max-sm:px-4 max-sm:text-[1.0625rem]",
                current && "bg-brand-50 font-semibold text-ink-950 hover:bg-brand-50 focus-visible:bg-brand-50",
              )}
            >
              {localeNames[l]}
              {current ? (
                <Check className="h-[1.125rem] w-[1.125rem] text-brand-700" strokeWidth={2.5} aria-hidden="true" />
              ) : (
                <span aria-hidden="true" className="text-[0.6875rem] font-semibold tracking-[0.06em] text-ink-400">
                  {l.toUpperCase()}
                </span>
              )}
            </a>
          </li>
        );
      })}
    </ul>
  );
}
