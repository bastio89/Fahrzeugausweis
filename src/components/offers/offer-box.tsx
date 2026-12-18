import { getTranslations } from "next-intl/server";
import { ArrowUpRight } from "lucide-react";
import { dismissOfferAction } from "@/app/[locale]/app/offers/actions";
import type { OfferPlacement, OfferState } from "@/lib/offers/eligibility";
import type { OfferLink } from "@/lib/offers/service";
import { countImpression } from "@/lib/offers/tracking";
import { formatDate, cn } from "@/lib/utils";
import { Button, buttonClasses } from "@/components/ui/button";
import { OfferCta } from "./offer-cta";

/**
 * The partner offer for one vehicle (P1 vehicle card, P3 dashboard). Always marked as
 * advertising with the commission disclosed (UWG Art. 3 Abs. 1 lit. o). In the window
 * it is highlighted, otherwise only a subtle link remains.
 */
export async function OfferBox({
  state,
  link,
  vehicleId,
  placement,
  locale,
  className,
  variant = "inset",
  showDate = false,
}: {
  state: OfferState;
  link: OfferLink;
  vehicleId: string;
  placement: OfferPlacement;
  locale: string;
  className?: string;
  /** inset: highlighted box inside another card; plain: the card itself is the frame */
  variant?: "inset" | "plain";
  /** Show the last day to give notice (where no other element shows it) */
  showDate?: boolean;
}) {
  const t = await getTranslations("offers");
  if (state.kind === "link") {
    return (
      <p className={cn("text-xs text-ink-500", className)} data-testid="offer-link">
        <OfferCta link={link} className="font-medium text-brand-700 hover:underline">
          {t("compareLink")}
        </OfferCta>{" "}
        · {t("labelShort", { partner: link.partnerName })}
      </p>
    );
  }
  if (state.kind !== "window") return null;
  countImpression(link.partnerId, placement);
  return (
    <div
      className={cn(variant === "inset" && "rounded-2xl border border-violet-200/80 bg-violet-50/60 p-4", "space-y-3", className)}
      data-testid="offer-box"
      data-placement={placement}
    >
      <div className="space-y-1">
        <p className="text-xs font-semibold tracking-wide text-violet-700 uppercase">{t("label")}</p>
        <p className="font-semibold text-ink-950">{t("boxTitle", { days: state.daysLeft })}</p>
      </div>
      <p className="text-sm text-ink-700">
        {showDate ? t("windowTextDate", { date: formatDate(state.noticeDate, locale) }) : t("windowText")}
      </p>
      <div className="flex flex-wrap items-center gap-2">
        <OfferCta link={link} className={buttonClasses("primary", "sm")} testId="offer-cta">
          {t("compare")}
          {link.direct && <ArrowUpRight className="h-4 w-4" aria-hidden="true" />}
        </OfferCta>
        <form action={dismissOfferAction}>
          <input type="hidden" name="vehicleId" value={vehicleId} />
          <Button type="submit" variant="ghost" size="sm">
            {t("notNow")}
          </Button>
        </form>
      </div>
      <p className="text-xs text-ink-500">{t("disclosure", { partner: link.partnerName })}</p>
    </div>
  );
}
