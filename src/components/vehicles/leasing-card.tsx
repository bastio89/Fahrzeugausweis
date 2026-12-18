import { getTranslations } from "next-intl/server";
import { Gauge, Pencil } from "lucide-react";
import { Link } from "@/i18n/navigation";
import type { Vehicle } from "@/lib/vehicles/service";
import { leasingBudget, type OdometerReading } from "@/lib/vehicles/leasing";
import { cn, formatChf, formatDate, formatNumber, todayIso } from "@/lib/utils";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { buttonClasses } from "@/components/ui/button";

/** Km budget of a leased vehicle on the overview; renders nothing without contract data. */
export async function LeasingCard({ v, reading, locale, editable = true }: { v: Vehicle; reading: OdometerReading | null; locale: string; editable?: boolean }) {
  if (!v.leasingStartDate || !v.leasingEndDate || !v.leasingKmPerYear) return null;
  const t = await getTranslations("leasing");
  const today = todayIso();
  const b = leasingBudget(
    {
      startDate: v.leasingStartDate,
      endDate: v.leasingEndDate,
      kmPerYear: v.leasingKmPerYear,
      startKm: v.leasingStartKm ?? 0,
      excessChfPerKm: v.leasingExcessChfPerKm === null ? null : Number(v.leasingExcessChfPerKm),
    },
    reading,
    today,
  );
  const km = (n: number) => formatNumber(n, locale);
  const tone = b.status === "over" ? "danger" : b.status === "tight" ? "warning" : "success";
  const bar = b.status === "over" ? "bg-red-500" : b.status === "tight" ? "bg-amber-500" : "bg-brand-600";
  const pct = (n: number) => `${Math.min(100, Math.max(0, (n / b.contractKm) * 100)).toFixed(1)}%`;

  return (
    <Card data-testid="leasing-budget" data-status={b.status}>
      <CardHeader className="flex-row items-center justify-between gap-3">
        <CardTitle className="flex items-center gap-2">
          <Gauge className="h-5 w-5 text-brand-700" aria-hidden="true" />
          {t("title")}
        </CardTitle>
        {editable && (
          <Link href={`/app/vehicles/${v.id}/edit#leasing`} className={buttonClasses("ghost", "sm")} aria-label={t("edit")}>
            <Pencil className="h-4 w-4" aria-hidden="true" />
          </Link>
        )}
      </CardHeader>
      <CardContent className="space-y-4 text-sm">
        {b.drivenKm === null ? (
          <p className="text-ink-600">{t("noReading")}</p>
        ) : (
          <>
            <div>
              <div className="flex flex-wrap items-center justify-between gap-x-3 gap-y-1">
                <p className="font-semibold text-ink-950 tabular-nums" data-testid="leasing-driven">
                  {t("driven", { driven: km(b.drivenKm), contract: km(b.contractKm) })}
                </p>
                <Badge tone={tone}>{t(`status.${b.status}`)}</Badge>
              </div>
              <div
                className="relative mt-3 h-2.5 rounded-full bg-ink-100"
                role="img"
                aria-label={t("barLabel", { driven: km(b.drivenKm), planned: km(b.plannedKmToday) })}
              >
                <div className={cn("h-full rounded-full", bar)} style={{ width: pct(b.drivenKm) }} />
                {!b.ended && (
                  <span className="absolute -top-1 h-[1.125rem] w-0.5 rounded-full bg-ink-900/70" style={{ left: pct(b.plannedKmToday) }} aria-hidden="true" />
                )}
              </div>
              {!b.ended && b.deltaToPlanKm !== null && (
                <p className="mt-1.5 text-xs text-ink-500 tabular-nums">
                  {t("planToday", { planned: km(b.plannedKmToday) })} ·{" "}
                  {b.deltaToPlanKm >= 0 ? t("ahead", { km: km(b.deltaToPlanKm) }) : t("behind", { km: km(-b.deltaToPlanKm) })}
                </p>
              )}
            </div>
            {b.ended ? (
              <p className="text-ink-700">{t("ended", { date: formatDate(v.leasingEndDate, locale) })}</p>
            ) : b.projectedKm === null ? (
              <p className="text-ink-600">{t("tooEarly")}</p>
            ) : (
              <p className="text-ink-700 tabular-nums" data-testid="leasing-projection">
                {t("projection", { date: formatDate(v.leasingEndDate, locale), km: km(b.projectedKm) })}
              </p>
            )}
            {b.projectedOverKm !== null && b.projectedOverKm > 0 && (
              <p className={cn("rounded-2xl px-3.5 py-2.5", b.status === "over" ? "bg-red-50 text-red-900" : "bg-amber-50 text-amber-950")} data-testid="leasing-warning">
                {b.projectedExcessChf !== null
                  ? t("overChf", { km: km(b.projectedOverKm), chf: formatChf(b.projectedExcessChf, locale, { whole: true }) })
                  : t("over", { km: km(b.projectedOverKm) })}
              </p>
            )}
            {b.maxKmPerMonth !== null && (
              <p className="text-ink-700 tabular-nums" data-testid="leasing-per-month">
                {t("maxPerMonth", { km: km(b.maxKmPerMonth) })}
              </p>
            )}
          </>
        )}
        <p className="text-xs text-ink-500">
          {t("basis", { kmPerYear: km(v.leasingKmPerYear), months: b.months, startKm: km(v.leasingStartKm ?? 0) })}
        </p>
      </CardContent>
    </Card>
  );
}
