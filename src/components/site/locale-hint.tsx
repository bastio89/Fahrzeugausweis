import { getTranslations } from "next-intl/server";
import { locales, type Locale } from "@/i18n/routing";
import { LocaleHintToast, type HintCopy } from "./locale-hint-toast";

/**
 * Suggests the visitor's browser language when the page is in another one (never redirects).
 * Each suggestion is written in the language it offers, so all three texts are passed along.
 */
export async function LocaleHint() {
  const entries = await Promise.all(
    locales.map(async (l) => {
      const t = await getTranslations({ locale: l, namespace: "localeHint" });
      return [l, { text: t("text"), action: t("action"), dismiss: t("dismiss") }] as const;
    }),
  );
  return <LocaleHintToast copy={Object.fromEntries(entries) as Record<Locale, HintCopy>} />;
}
