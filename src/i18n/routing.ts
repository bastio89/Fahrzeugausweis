import { defineRouting } from "next-intl/routing";

// The three national languages plus English for people who live in Switzerland without speaking one of them.
export const locales = ["de", "fr", "it", "en"] as const;
export type Locale = (typeof locales)[number];

/** Each language in its own words: what people look for, whatever the page language is. */
export const localeNames: Record<Locale, string> = { de: "Deutsch", fr: "Français", it: "Italiano", en: "English" };

export function isLocale(value: unknown): value is Locale {
  return (locales as readonly unknown[]).includes(value);
}

export const routing = defineRouting({
  locales,
  defaultLocale: "de",
  localePrefix: "always",
  // Remember the choice for a year instead of until the browser closes
  localeCookie: { maxAge: 60 * 60 * 24 * 365 },
});
