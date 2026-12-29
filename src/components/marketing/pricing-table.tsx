"use client";

import { useState } from "react";
import { useLocale, useTranslations } from "next-intl";
import { Check } from "lucide-react";
import { BETA_PLAN, PLANS, PLAN_IDS, type BillingInterval, type PlanId } from "@/lib/plans";
import { cn, formatBytes, formatChf } from "@/lib/utils";
import { Link } from "@/i18n/navigation";
import { Button, buttonClasses } from "@/components/ui/button";

export function PricingTable({
  currentPlan,
  currentInterval,
  checkoutAction,
  initialInterval = "year",
  highlight,
  compact = false,
  beta = false,
}: {
  currentPlan?: PlanId;
  /** Billing interval of the running subscription; the same plan with the other interval can be switched to. */
  currentInterval?: BillingInterval | null;
  initialInterval?: BillingInterval;
  /** Smaller cards for narrow containers such as the settings page. */
  compact?: boolean;
  /** Plan to emphasise, e.g. after "Plus wählen" on the public pricing page. */
  highlight?: PlanId;
  /** In the app: server action that starts checkout (receives plan + interval). */
  checkoutAction?: (formData: FormData) => void | Promise<void>;
  /** Beta: nothing is for sale yet, prices are only a preview. */
  beta?: boolean;
}) {
  const t = useTranslations("pricing");
  const locale = useLocale();
  const [interval, setInterval] = useState<BillingInterval>(initialInterval);
  const PlanHeading = compact ? "h3" : "h2";

  return (
    <div>
      <div className="flex justify-center">
        <div role="radiogroup" aria-label={t("title")} className="inline-flex rounded-full bg-ink-900/[0.06] p-1">
          {(["month", "year"] as const).map((i) => (
            <button
              key={i}
              type="button"
              role="radio"
              aria-checked={interval === i}
              onClick={() => setInterval(i)}
              className={cn(
                "pressable min-h-9 rounded-full px-4 py-1.5 text-sm font-semibold",
                interval === i ? "bg-white text-ink-950 shadow-soft" : "text-ink-600 hover:text-ink-900",
              )}
            >
              {i === "month" ? t("monthly") : t("yearly")}
              {i === "year" && (
                <span className={cn("ml-2 rounded-full bg-brand-50 px-2 py-0.5 text-xs text-brand-800")}>
                  {t("yearlySave")}
                </span>
              )}
            </button>
          ))}
        </div>
      </div>

      <div className={cn("grid", compact ? "mt-6 gap-4 md:grid-cols-3" : "mt-10 gap-6 lg:grid-cols-3")}>
        {PLAN_IDS.map((id) => {
          const plan = PLANS[id];
          const popular = highlight ? id === highlight : id === "plus";
          const price = interval === "month" ? plan.priceMonthly : plan.priceYearly / 12;
          const features = [
            t("vehicles", { count: plan.limits.vehicles }),
            t("storage", { size: formatBytes(plan.limits.storageBytes, locale) }),
            t(plan.limits.receiptScan ? "scansWithReceipts" : "scans", { count: plan.limits.scansPerMonth }),
            t("allReminders"),
            t("costsFuel"),
            t("csvExport"),
            ...(plan.limits.receiptScan ? [t("receiptScan")] : []),
            ...(plan.limits.pdfExport ? [t("pdfExport")] : []),
            ...(plan.limits.shareLinks ? [t("shareLinks")] : []),
            ...(plan.limits.householdMembers > 0 ? [t("household", { count: plan.limits.householdMembers })] : []),
            ...(plan.limits.prioritySupport ? [t("prioritySupport")] : []),
          ];
          const samePlan = currentPlan === id;
          const isCurrent = samePlan && (id === "free" || !currentInterval || currentInterval === interval);
          return (
            <div
              key={id}
              className={cn(
                "relative flex flex-col rounded-[1.75rem] border bg-white",
                compact ? "p-4" : "p-6 sm:p-7",
                popular ? "border-brand-600 shadow-lift ring-4 ring-brand-500/15" : "border-ink-200/70 shadow-soft",
              )}
              data-testid={`plan-${id}`}
            >
              {popular && (
                <span className="absolute -top-3 left-6 rounded-full bg-brand-700 px-3 py-1 text-xs font-semibold text-white shadow-[0_6px_14px_-6px_rgb(10_117_101/0.8)]">
                  {t("popular")}
                </span>
              )}
              <PlanHeading className={cn("font-semibold", compact ? "text-base" : "text-lg")}>{t(id)}</PlanHeading>
              <p className="mt-1 text-sm text-ink-500">{t(`${id}Description`)}</p>
              <p className={cn("flex flex-wrap items-baseline gap-x-1", compact ? "mt-4" : "mt-6")}>
                <span className={cn("font-display font-bold tracking-[-0.03em]", compact ? "text-2xl" : "text-[2.5rem] leading-none")}>{formatChf(price, locale)}</span>
                {id !== "free" && <span className="text-sm text-ink-500">{t("perMonthShort")}</span>}
              </p>
              <p className="mt-1 h-5 text-xs text-ink-500">
                {id !== "free" && interval === "year" ? t("billedYearly", { price: formatChf(plan.priceYearly, locale) }) : ""}
              </p>
              <ul className={cn("flex-1", compact ? "mt-4 space-y-2" : "mt-6 space-y-2.5")}>
                {features.map((f) => (
                  <li key={f} className="flex gap-2 text-sm text-ink-700">
                    <Check className="mt-0.5 h-4 w-4 shrink-0 text-brand-700" aria-hidden="true" />
                    {f}
                  </li>
                ))}
              </ul>
              <div className={compact ? "mt-5" : "mt-8"}>
                {isCurrent ? (
                  <span className={buttonClasses("secondary", "md", "w-full cursor-default")}>{t("current")}</span>
                ) : checkoutAction ? (
                  id === "free" ? null : (
                    <form action={checkoutAction}>
                      <input type="hidden" name="locale" value={locale} />
                      <input type="hidden" name="plan" value={id} />
                      <input type="hidden" name="interval" value={interval} />
                      <Button type="submit" variant={popular ? "primary" : "outline"} className="h-auto min-h-10 w-full whitespace-normal py-2">
                        {samePlan ? (interval === "year" ? t("switchToYearly") : t("switchToMonthly")) : t("ctaPaid", { plan: t(id) })}
                      </Button>
                    </form>
                  )
                ) : beta && id !== "free" ? (
                  id === BETA_PLAN ? (
                    <Link href="/register" className={buttonClasses("primary", "md", "w-full")}>
                      {t("ctaBeta")}
                    </Link>
                  ) : (
                    <span className={buttonClasses("secondary", "md", "w-full cursor-default")}>{t("afterBeta")}</span>
                  )
                ) : (
                  <Link
                    href={id === "free" ? "/register" : `/register?plan=${id}&interval=${interval}`}
                    className={buttonClasses(popular ? "primary" : "outline", "md", "w-full")}
                  >
                    {id === "free" ? t("ctaFree") : t("ctaPaid", { plan: t(id) })}
                  </Link>
                )}
              </div>
            </div>
          );
        })}
      </div>
      {!beta && <p className={cn("text-center text-sm text-ink-500", compact ? "mt-4" : "mt-6")}>{t("paymentMethods")}</p>}
    </div>
  );
}
