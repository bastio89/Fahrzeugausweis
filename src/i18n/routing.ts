import { defineRouting } from "next-intl/routing";

// Active languages at launch: DE, FR, IT. English is prepared (add "en" here, in localeNames and messages/en.json).
export const locales = ["de", "fr", "it"] as const;
export type Locale = (typeof locales)[number];

/** Each language in its own words: what people look for, whatever the page language is. */
export const localeNames: Record<Locale, string> = { de: "Deutsch", fr: "Français", it: "Italiano" };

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
