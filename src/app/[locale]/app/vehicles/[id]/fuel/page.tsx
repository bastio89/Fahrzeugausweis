import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { CircleCheck, Paperclip, Pencil, Plus, ReceiptText, Trash2 } from "lucide-react";
import { Link } from "@/i18n/navigation";
import { requireUser } from "@/lib/session";
import { latestOdometer } from "@/lib/vehicles/service";
import { listFuel, listOdometer, readingsFor } from "@/lib/costs/service";
import { readingSeries } from "@/lib/costs/summary";
import { consumptionSegments, defaultFuelUnit, fuelStats, type FuelUnit } from "@/lib/fuel/consumption";
import { formatChf, formatDate, formatNumber } from "@/lib/utils";
import { deleteFuelAction, deleteOdometerAction } from "../logbook-actions";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { buttonClasses } from "@/components/ui/button";
import { ConfirmButton } from "@/components/ui/confirm-button";
import { FuelForm, OdometerForm } from "@/components/logbook/entry-forms";
import { StatTile } from "@/components/logbook/stat-tile";
import { LineChart } from "@/components/charts/line-chart";
import { ChartTable } from "@/components/charts/chart-table";
import { getAccessibleVehicle } from "@/lib/vehicles/access";

export async function generateMetadata({ params }: PageProps<"/[locale]/app/vehicles/[id]/fuel">): Promise<Metadata> {
  const { locale } = await params;
  const t = await getTranslations({ locale, namespace: "fuel" });
  return { title: t("title") };
}

export default async function FuelPage({ params }: PageProps<"/[locale]/app/vehicles/[id]/fuel">) {
  const { locale, id } = await params;
  setRequestLocale(locale);
  const user = await requireUser(locale);
  const v = await getAccessibleVehicle(user.id, id);
  if (!v) notFound();
  const t = await getTranslations("fuel");
  const c = await getTranslations("common");
  const r = await getTranslations("receipts");

  const [entries, odometer, readings, lastKm] = await Promise.all([
    listFuel(v.userId, v.id),
    listOdometer(v.userId, v.id),
    readingsFor(v.id),
    latestOdometer(v.id),
  ]);
  const segments = consumptionSegments(entries);
  const stats = fuelStats(entries, segments);
  const main = [...stats].sort((a, b) => b.entries - a.entries)[0];
  const unitText = (u: FuelUnit) => t(`units.${u}`);
  const per100Text = (n: number, u: FuelUnit) => t("per100Value", { value: formatNumber(n, locale, 1), unit: unitText(u) });
  const segById = new Map(segments.map((s) => [s.id, s]));

  const series = main ? segments.filter((s) => s.unit === main.unit) : [];
  const points = series.map((s) => ({ x: s.date, y: Math.round(s.per100 * 10) / 10, xLabel: formatDate(s.date, locale), yText: per100Text(s.per100, s.unit) }));
  const kmSeries = readingSeries(readings);
  const kmPoints = kmSeries.map((r) => ({ x: r.date, y: r.km, xLabel: formatDate(r.date, locale), yText: `${formatNumber(r.km, locale)} km` }));

  return (
    <div className="space-y-6">
      {main ? (
        <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
          <StatTile label={t("avgConsumption")} value={main.avgPer100 !== null ? per100Text(main.avgPer100, main.unit) : "–"} hint={main.avgPer100 === null ? t("needTwoFull") : undefined} testId="fuel-avg" />
          <StatTile label={t("lastConsumption")} value={main.lastPer100 !== null ? per100Text(main.lastPer100, main.unit) : "–"} testId="fuel-last" />
          <StatTile
            label={t("pricePerUnit")}
            value={main.pricePerUnit !== null ? `${formatChf(main.pricePerUnit, locale)} / ${unitText(main.unit)}` : "–"}
          />
          <StatTile label={t("costPer100")} value={main.costPer100Km !== null ? formatChf(main.costPer100Km, locale) : "–"} />
        </div>
      ) : null}
      {stats.length > 1 && (
        <p className="text-sm text-ink-500">
          {stats
            .filter((s) => s !== main)
            .map((s) => `${unitText(s.unit)}: ${s.avgPer100 !== null ? per100Text(s.avgPer100, s.unit) : "–"}`)
            .join(" · ")}
        </p>
      )}

      {points.length >= 2 && main && (
        <Card>
          <CardHeader>
            <CardTitle>{t("consumptionChart", { unit: t("per100Unit", { unit: unitText(main.unit) }) })}</CardTitle>
            <CardDescription>{t("consumptionHint")}</CardDescription>
          </CardHeader>
          <CardContent>
            <LineChart
              points={points}
              decimals={1}
              ariaLabel={t("consumptionChart", { unit: t("per100Unit", { unit: unitText(main.unit) }) })}
              reference={main.avgPer100 !== null ? { y: main.avgPer100, label: `Ø ${per100Text(main.avgPer100, main.unit)}` } : undefined}
            />
            <ChartTable caption={t("avgConsumption")} head={[c("date"), t("consumption")]} rows={points.map((p) => [p.xLabel, p.yText])} />
          </CardContent>
        </Card>
      )}

      <div className="flex flex-wrap items-center justify-between gap-3 rounded-3xl border border-brand-100 bg-brand-50/60 px-5 py-4">
        <p className="flex min-w-0 flex-1 items-start gap-3 text-sm text-ink-700">
          <ReceiptText className="mt-0.5 h-5 w-5 shrink-0 text-brand-700" aria-hidden="true" />
          <span>{r("fuelHint")}</span>
        </p>
        <Link href={`/app/vehicles/${v.id}/receipt?from=fuel`} className={buttonClasses("primary", "sm")} data-testid="receipt-scan-link">
          {r("scanCta")}
        </Link>
      </div>

      <details className="group rounded-3xl border border-ink-200/70 bg-white shadow-soft" data-testid="new-fuel" open={entries.length === 0}>
        <summary className="flex cursor-pointer list-none items-center gap-2 px-5 py-4 font-medium text-brand-800 [&::-webkit-details-marker]:hidden">
          <Plus className="h-4 w-4 transition-transform group-open:rotate-45" aria-hidden="true" />
          {t("add")}
        </summary>
        <div className="border-t border-ink-100 px-5 py-5">
          <FuelForm vehicleId={v.id} defaultUnit={main?.unit ?? defaultFuelUnit(v.fuelType)} lastKm={lastKm} />
        </div>
      </details>

      <Card>
        <CardHeader>
          <CardTitle>{t("entries")}</CardTitle>
        </CardHeader>
        <CardContent className="px-0 sm:px-5">
          {entries.length === 0 ? (
            <p className="px-5 text-sm text-ink-500 sm:px-0">{t("empty")}</p>
          ) : (
            <div className="relative overflow-x-auto">
              <table className="w-full min-w-[40rem] text-left text-sm" data-testid="fuel-table">
                <thead>
                  <tr className="border-b border-ink-200 text-xs text-ink-500">
                    <th className="py-2 pl-5 font-medium sm:pl-0">{c("date")}</th>
                    <th className="py-2 text-right font-medium">{t("odometer")}</th>
                    <th className="py-2 text-right font-medium">{t("quantity")}</th>
                    <th className="py-2 text-right font-medium">{t("total")}</th>
                    <th className="py-2 text-right font-medium">{t("consumption")}</th>
                    <th className="py-2 text-center font-medium">{t("full")}</th>
                    <th className="py-2 pr-5 sm:pr-0">
                      <span className="sr-only">{c("actions")}</span>
                    </th>
                  </tr>
                </thead>
                <tbody>
                  {entries.map((e) => {
                    const seg = segById.get(e.id);
                    return (
                      <tr key={e.id} className="border-b border-ink-100" data-testid="fuel-entry">
                        <td className="py-2 pl-5 sm:pl-0">
                          {formatDate(e.date, locale)}
                          {e.note && <span className="block text-xs text-ink-500">{e.note}</span>}
                          {e.receiptKey && (
                            <a
                              href={`/api/files/${e.receiptKey}`}
                              target="_blank"
                              rel="noopener"
                              className="inline-flex items-center gap-1 text-xs font-medium text-brand-700 hover:underline"
                              data-testid="fuel-receipt"
                            >
                              <Paperclip className="h-3 w-3" aria-hidden="true" />
                              {r("receipt")}
                            </a>
                          )}
                        </td>
                        <td className="py-2 text-right tabular-nums">{formatNumber(e.odometerKm, locale)} km</td>
                        <td className="py-2 text-right tabular-nums">
                          {formatNumber(e.quantity, locale, 2)} {unitText(e.unit)}
                        </td>
                        <td className="py-2 text-right tabular-nums">{formatChf(e.totalChf, locale)}</td>
                        <td className="py-2 text-right tabular-nums" data-testid="fuel-consumption">
                          {seg ? per100Text(seg.per100, seg.unit) : "–"}
                        </td>
                        <td className="py-2 text-center">
                          {e.fullTank ? <CircleCheck className="mx-auto h-4 w-4 text-brand-700" aria-label={t("full")} /> : <span className="text-ink-400">–</span>}
                        </td>
                        <td className="py-2 pr-5 sm:pr-0">
                          <div className="flex justify-end">
                            <Link href={`/app/vehicles/${v.id}/fuel/${e.id}/edit`} className={buttonClasses("ghost", "icon")} aria-label={c("edit")}>
                              <Pencil className="h-4 w-4" aria-hidden="true" />
                            </Link>
                            <form action={deleteFuelAction}>
                              <input type="hidden" name="id" value={e.id} />
                              <input type="hidden" name="vehicleId" value={v.id} />
                              <input type="hidden" name="locale" value={locale} />
                              <ConfirmButton message={c("confirmDelete")} className={buttonClasses("ghost", "icon")} aria-label={c("delete")}>
                                <Trash2 className="h-4 w-4" aria-hidden="true" />
                              </ConfirmButton>
                            </form>
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </CardContent>
      </Card>

      <Card id="odometer">
        <CardHeader>
          <CardTitle>{t("odometerTitle")}</CardTitle>
          <CardDescription>{lastKm !== null ? t("currentKm", { km: formatNumber(lastKm, locale) }) : t("odometerEmpty")}</CardDescription>
        </CardHeader>
        <CardContent className="grid grid-cols-1 gap-6 lg:grid-cols-[minmax(0,1fr)_18rem]">
          <div className="min-w-0">
            {kmPoints.length >= 2 ? (
              <>
                <LineChart points={kmPoints} ariaLabel={t("odometerTitle")} />
                <ChartTable caption={t("odometerTitle")} head={[c("date"), t("km")]} rows={kmPoints.map((p) => [p.xLabel, p.yText])} />
              </>
            ) : (
              <p className="text-sm text-ink-500">{t("odometerChartHint")}</p>
            )}
          </div>
          <div className="space-y-4">
            <OdometerForm vehicleId={v.id} tab="fuel" />
            {odometer.length > 0 && (
              <ul className="divide-y divide-ink-100 text-sm" data-testid="odometer-list">
                {[...odometer].reverse().map((o) => (
                  <li key={o.id} className="flex items-center gap-2 py-1.5">
                    <span className="flex-1">{formatDate(o.date, locale)}</span>
                    <span className="tabular-nums">{formatNumber(o.km, locale)} km</span>
                    <form action={deleteOdometerAction}>
                      <input type="hidden" name="id" value={o.id} />
                      <input type="hidden" name="vehicleId" value={v.id} />
                      <input type="hidden" name="locale" value={locale} />
                      <input type="hidden" name="tab" value="fuel" />
                      <ConfirmButton message={c("confirmDelete")} className={buttonClasses("ghost", "sm", "h-7 px-2")} aria-label={c("delete")}>
                        <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                      </ConfirmButton>
                    </form>
                  </li>
                ))}
              </ul>
            )}
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
