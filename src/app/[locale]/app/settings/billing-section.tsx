import { getTranslations } from "next-intl/server";
import { AlertTriangle } from "lucide-react";
import { Alert } from "@/components/ui/alert";
import { Button, buttonClasses } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { ConfirmButton } from "@/components/ui/confirm-button";
import { PricingTable } from "@/components/marketing/pricing-table";
import { billingMode, isStripeConfigured } from "@/lib/billing";
import { syncCheckoutSession } from "@/lib/billing/checkout";
import { getSubscription, scansThisMonth, storageUsed, vehicleCount } from "@/lib/limits";
import { PLANS, isPlanId, type BillingInterval } from "@/lib/plans";
import { cn, formatBytes, formatDate } from "@/lib/utils";
import { checkoutAction, mockCancelAction, portalAction } from "./billing-actions";

const NOTICES = ["success", "changed", "canceled", "error", "ended"] as const;
type Notice = (typeof NOTICES)[number];

export type BillingParams = {
  checkout?: string;
  session_id?: string;
  upgrade?: string;
  interval?: string;
};

function one(value: string | string[] | undefined): string | undefined {
  return Array.isArray(value) ? value[0] : value;
}

export function billingParams(sp: Record<string, string | string[] | undefined>): BillingParams {
  return { checkout: one(sp.checkout), session_id: one(sp.session_id), upgrade: one(sp.upgrade), interval: one(sp.interval) };
}

function UsageMeter({ label, used, limit, display }: { label: string; used: number; limit: number; display: string }) {
  const ratio = limit > 0 ? used / limit : 1;
  const over = used > limit;
  const full = ratio >= 1;
  return (
    <div>
      <div className="flex items-baseline justify-between gap-3 text-sm">
        <span className="text-ink-700">{label}</span>
        <span className={cn("tabular-nums", over ? "font-semibold text-amber-800" : "text-ink-600")}>{display}</span>
      </div>
      <div
        role="meter"
        aria-label={label}
        aria-valuemin={0}
        aria-valuemax={limit}
        aria-valuenow={Math.min(used, limit)}
        aria-valuetext={display}
        className="mt-1.5 h-2 overflow-hidden rounded-full bg-ink-100"
      >
        <div
          className={cn("h-full rounded-full", full ? "bg-amber-500" : "bg-brand-600")}
          style={{ width: `${Math.max(Math.min(ratio, 1) * 100, used > 0 ? 2 : 0)}%` }}
        />
      </div>
    </div>
  );
}

export async function BillingSection({ userId, locale, params }: { userId: string; locale: string; params: BillingParams }) {
  const t = await getTranslations("settings");
  const p = await getTranslations("pricing");

  const notice = NOTICES.find((n) => n === params.checkout) as Notice | undefined;
  if (notice === "success" && params.session_id) {
    try {
      await syncCheckoutSession(userId, params.session_id);
    } catch (err) {
      // The webhook delivers the same state a moment later.
      console.error("checkout session sync failed", err);
    }
  }

  const [sub, vehicles, storage, scans] = await Promise.all([
    getSubscription(userId),
    vehicleCount(userId),
    storageUsed(userId),
    scansThisMonth(userId),
  ]);
  const limits = PLANS[sub.plan].limits;
  const mode = billingMode();
  const beta = mode === "beta";
  const paid = !beta && sub.plan !== "free";
  const interval = sub.interval === "month" || sub.interval === "year" ? sub.interval : null;
  const ending = paid && (sub.cancelAtPeriodEnd || sub.status === "canceled");
  const overVehicles = vehicles > limits.vehicles;
  const overStorage = storage > limits.storageBytes;
  const requested: BillingInterval | null = params.interval === "month" || params.interval === "year" ? params.interval : null;
  const highlight = isPlanId(params.upgrade) && params.upgrade !== "free" ? params.upgrade : undefined;

  const noticeText: Record<Notice, { tone: "success" | "info" | "danger"; text: string }> = {
    success: { tone: "success", text: t("checkoutSuccess") },
    changed: { tone: "success", text: t("checkoutChanged", { plan: p(sub.plan) }) },
    canceled: { tone: "info", text: t("checkoutCanceled") },
    error: { tone: "danger", text: t("checkoutError") },
    ended: { tone: "info", text: t("checkoutEnded") },
  };

  return (
    <Card id="billing" className="scroll-mt-20">
      <CardHeader>
        <CardTitle>{t("billing")}</CardTitle>
        <CardDescription>{t("billingHint")}</CardDescription>
      </CardHeader>
      <CardContent className="space-y-6">
        {notice && (
          <Alert tone={noticeText[notice].tone} data-testid="billing-notice">
            {noticeText[notice].text}
          </Alert>
        )}

        <div className="grid gap-6 sm:grid-cols-2">
          <div data-testid="billing-current">
            <p className="text-sm text-ink-500">{t("planLabel")}</p>
            <p className="mt-1 text-2xl font-semibold text-ink-900">{p(sub.plan)}</p>
            {paid && (
              <p className="mt-1 text-sm text-ink-600">
                {interval && <>{interval === "year" ? p("yearly") : p("monthly")}</>}
                {sub.currentPeriodEnd && (
                  <>
                    {interval && " · "}
                    {ending
                      ? t("endsOn", { date: formatDate(sub.currentPeriodEnd, locale) })
                      : t("renewsOn", { date: formatDate(sub.currentPeriodEnd, locale) })}
                  </>
                )}
              </p>
            )}
            {beta && <p className="mt-1 text-sm text-ink-600">{t("betaPlan")}</p>}
            {ending && <p className="mt-2 text-sm text-ink-600">{t("endingHint", { plan: p("free") })}</p>}
            <div className="mt-4 flex flex-wrap gap-2">
              {mode === "stripe" && sub.stripeCustomerId && (
                <form action={portalAction}>
                  <input type="hidden" name="locale" value={locale} />
                  <Button type="submit" variant="outline">
                    {t("manageBilling")}
                  </Button>
                </form>
              )}
              {mode === "mock" && paid && !ending && (
                <form action={mockCancelAction}>
                  <input type="hidden" name="locale" value={locale} />
                  <ConfirmButton className={buttonClasses("outline", "md")} message={t("cancelMockConfirm")}>
                    {t("cancelMock")}
                  </ConfirmButton>
                </form>
              )}
            </div>
          </div>

          <div className="space-y-4" data-testid="billing-usage">
            <UsageMeter
              label={t("usageVehicles")}
              used={vehicles}
              limit={limits.vehicles}
              display={t("usageOf", { used: String(vehicles), limit: String(limits.vehicles) })}
            />
            <UsageMeter
              label={t("usageStorage")}
              used={storage}
              limit={limits.storageBytes}
              display={t("usageOf", { used: formatBytes(storage, locale), limit: formatBytes(limits.storageBytes, locale) })}
            />
            <UsageMeter
              label={t("usageScans")}
              used={scans}
              limit={limits.scansPerMonth}
              display={t("usageOf", { used: String(scans), limit: String(limits.scansPerMonth) })}
            />
          </div>
        </div>

        {sub.status === "past_due" && (
          <Alert tone="warning" className="flex gap-2" data-testid="billing-past-due">
            <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
            <span>{t("pastDue")}</span>
          </Alert>
        )}

        {(overVehicles || overStorage) && (
          <Alert tone="warning" className="flex gap-2" data-testid="billing-over-limit">
            <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
            <span>
              {overVehicles && t("overVehicles", { count: vehicles, limit: limits.vehicles })}{" "}
              {overStorage && t("overStorage")} {t("overLimitKeep")}
            </span>
          </Alert>
        )}

        {mode === "mock" && <Alert tone="info">{t("mockBilling")}</Alert>}
        {mode === "stripe" && !isStripeConfigured() && <Alert tone="danger">{t("billingUnavailable")}</Alert>}

        {!beta && (
          <div className="border-t border-ink-100 pt-6">
            <h3 className="text-sm font-semibold text-ink-900">{paid ? t("changePlan") : t("upgradeTitle")}</h3>
            <PricingTable
              compact
              currentPlan={sub.plan}
              currentInterval={interval}
              initialInterval={requested ?? interval ?? "year"}
              highlight={highlight}
              checkoutAction={checkoutAction}
            />
            {paid && mode === "stripe" && <p className="mt-3 text-center text-xs text-ink-500">{t("prorationHint")}</p>}
          </div>
        )}
      </CardContent>
    </Card>
  );
}
