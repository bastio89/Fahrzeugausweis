import { getTranslations } from "next-intl/server";
import { Mail } from "lucide-react";
import { Link } from "@/i18n/navigation";
import { Button } from "@/components/ui/button";
import { answerOffersPrompt } from "@/app/[locale]/app/settings/actions";

/**
 * One-time question for accounts created before the consent checkbox existed
 * (docs/AFFILIATE.md 4.6). Both answers are stored, so it is never shown again.
 */
export async function OffersConsentPrompt() {
  const t = await getTranslations("offers");
  return (
    <section
      data-testid="offers-consent-prompt"
      aria-labelledby="offers-consent-title"
      className="mb-6 flex flex-col gap-4 rounded-3xl border border-brand-200/70 bg-brand-50/60 p-5 sm:flex-row sm:items-center"
    >
      <span className="flex size-10 shrink-0 items-center justify-center rounded-2xl bg-white text-brand-700 shadow-soft" aria-hidden="true">
        <Mail className="size-5" />
      </span>
      <div className="min-w-0 flex-1">
        <h2 id="offers-consent-title" className="font-semibold text-ink-950">
          {t("promptTitle")}
        </h2>
        <p className="mt-1 text-sm text-ink-600">
          {t.rich("promptText", {
            more: (chunks) => (
              <Link href="/how-we-earn" className="text-brand-700 underline">
                {chunks}
              </Link>
            ),
          })}
        </p>
      </div>
      <form action={answerOffersPrompt} className="flex shrink-0 gap-2">
        <Button type="submit" name="answer" value="yes" size="sm">
          {t("promptYes")}
        </Button>
        <Button type="submit" name="answer" value="no" variant="outline" size="sm">
          {t("promptNo")}
        </Button>
      </form>
    </section>
  );
}
