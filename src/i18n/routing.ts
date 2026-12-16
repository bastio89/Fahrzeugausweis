import { defineRouting } from "next-intl/routing";

// Active languages at launch: DE, FR, IT. English is prepared (add "en" here and messages/en.json).
export const locales = ["de", "fr", "it"] as const;
export type Locale = (typeof locales)[number];

export const routing = defineRouting({
  locales,
  defaultLocale: "de",
  localePrefix: "always",
});
