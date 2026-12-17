import { getTranslations } from "next-intl/server";
import { answerSwitchAction } from "@/app/[locale]/app/offers/actions";
import { Button } from "@/components/ui/button";

/** «Hast du die Versicherung gewechselt?» after a click on an offer (docs/AFFILIATE.md 4.5). */
export async function SwitchPrompt({ vehicleId, locale }: { vehicleId: string; locale: string }) {
  const t = await getTranslations("offers");
  return (
    <form
      action={answerSwitchAction}
      data-testid="switch-prompt"
      className="flex flex-col gap-3 rounded-3xl border border-violet-200/80 bg-violet-50/60 p-4 sm:flex-row sm:items-center"
    >
      <input type="hidden" name="vehicleId" value={vehicleId} />
      <input type="hidden" name="locale" value={locale} />
      <p className="flex-1 text-sm text-ink-800">
        <span className="font-semibold text-ink-950">{t("switchTitle")}</span> {t("switchText")}
      </p>
      <div className="flex shrink-0 gap-2">
        <Button type="submit" name="answer" value="yes" size="sm">
          {t("switchYes")}
        </Button>
        <Button type="submit" name="answer" value="no" variant="outline" size="sm">
          {t("switchNo")}
        </Button>
      </div>
    </form>
  );
}
