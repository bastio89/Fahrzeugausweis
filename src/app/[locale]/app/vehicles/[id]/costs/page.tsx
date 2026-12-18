import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { Paperclip, Pencil, Plus, ReceiptText, Trash2 } from "lucide-react";
import { Link } from "@/i18n/navigation";
import { requireUser } from "@/lib/session";
import { listCosts, listFuel, readingsFor } from "@/lib/costs/service";
import { combineCosts, inYear, kmInYear, kmTracked, monthKeys, monthlyTotals, perKm, totalsFor } from "@/lib/costs/summary";
import { cn, formatChf, formatDate, formatNumber, localeTag, todayIso } from "@/lib/utils";
import { deleteCostAction } from "../logbook-actions";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { buttonClasses } from "@/components/ui/button";
import { ConfirmButton } from "@/components/ui/confirm-button";
import { CostForm } from "@/components/logbook/entry-forms";
import { StatTile } from "@/components/logbook/stat-tile";
import { ColumnChart } from "@/components/charts/column-chart";
import { ChartTable } from "@/components/charts/chart-table";
import { BarList } from "@/components/charts/bar-list";
import { getAccessibleVehicle } from "@/lib/vehicles/access";

export async function generateMetadata({ params }: PageProps<"/[locale]/app/vehicles/[id]/costs">): Promise<Metadata> {
  const { locale } = await params;
  const t = await getTranslations({ locale, namespace: "costs" });
  return { title: t("title") };
}

export default async function CostsPage({ params, searchParams }: PageProps<"/[locale]/app/vehicles/[id]/costs">) {
  const { locale, id } = await params;
  const sp = await searchParams;
  setRequestLocale(locale);
  const user = await requireUser(locale);
  const v = await getAccessibleVehicle(user.id, id);
  if (!v) notFound();
  const t = await getTranslations("costs");
  const c = await getTranslations("common");
  const r = await getTranslations("receipts");

  const [costs, fuel, readings] = await Promise.all([listCosts(v.userId, v.id), listFuel(v.userId, v.id), readingsFor(v.id)]);
  const today = todayIso();
  const currentYear = Number(today.slice(0, 4));
  const years = [...new Set([currentYear, ...costs.map((x) => Number(x.date.slice(0, 4))), ...fuel.map((x) => Number(x.date.slice(0, 4)))])]
    .filter((y) => y <= currentYear + 1)
    .sort((a, b) => b - a);
  const requested = Number(sp.year);
  const year = years.includes(requested) ? requested : currentYear;

  const items = combineCosts(costs, fuel);
  const yearTotals = totalsFor(items, inYear(year));
  const allTime = totalsFor(items);
  const km = kmInYear(readings, year);
  const costPerKm = perKm(yearTotals.total, km);
  const allPerKm = perKm(allTime.total, kmTracked(readings));

  const keys = year === currentYear ? monthKeys(today.slice(0, 7), 12) : monthKeys(`${year}-12`, 12);
  const monthly = monthlyTotals(items, keys);
  const monthFmt = new Intl.DateTimeFormat(localeTag(locale), { month: "short", timeZone: "UTC" });
  const longFmt = new Intl.DateTimeFormat(localeTag(locale), { month: "long", year: "numeric", timeZone: "UTC" });
  const columns = monthly.map((m) => {
    const d = new Date(`${m.month}-01T00:00:00Z`);
    return { key: m.month, label: monthFmt.format(d), longLabel: longFmt.format(d), value: m.total, valueText: formatChf(m.total, locale) };
  });
  const categories = Object.entries(yearTotals.byCategory)
    .filter(([, n]) => (n ?? 0) > 0)
    .sort((a, b) => (b[1] ?? 0) - (a[1] ?? 0))
    .map(([k, n]) => ({ key: k, label: t(`categories.${k}` as "categories.other"), value: n ?? 0, valueText: formatChf(n ?? 0, locale) }));
  const yearCosts = costs.filter(inYear(year));
  const fuelInYear = fuel.filter(inYear(year));

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <nav aria-label={t("yearFilter")} className="flex flex-wrap gap-1.5">
          {years.map((y) => (
            <Link
              key={y}
              href={`/app/vehicles/${v.id}/costs?year=${y}`}
              aria-current={y === year ? "page" : undefined}
              className={cn(
                "rounded-full border px-3 py-1 text-sm",
                y === year ? "border-brand-700 bg-brand-50 font-medium text-brand-800" : "border-ink-200 bg-white text-ink-600 hover:border-ink-300",
              )}
            >
              {y}
            </Link>
          ))}
        </nav>
        <div className="flex flex-wrap gap-2">
          <Link href={`/app/vehicles/${v.id}/receipt?from=costs`} className={buttonClasses("primary", "sm")} data-testid="receipt-scan-link">
            <ReceiptText className="h-4 w-4" aria-hidden="true" />
            {r("scanCta")}
          </Link>
          <Link href={`/app/vehicles/${v.id}/import`} className={buttonClasses("ghost", "sm")}>
            {t("importCsv")}
          </Link>
          <a href={`/api/export?format=csv&vehicle=${v.id}`} className={buttonClasses("outline", "sm")}>
            {t("exportCsv")}
          </a>
        </div>
      </div>

      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <StatTile label={t("totalYear", { year })} value={formatChf(yearTotals.total, locale)} testId="cost-total" />
        <StatTile
          label={t("perKm")}
          value={costPerKm !== null ? formatChf(costPerKm, locale) : "–"}
          hint={costPerKm !== null ? t("perKmBasis", { km: formatNumber(km, locale) }) : t("perKmMissing")}
          testId="cost-per-km"
        />
        <StatTile label={t("kmYear", { year })} value={km !== null ? `${formatNumber(km, locale)} km` : "–"} />
        <StatTile
          label={t("allTime")}
          value={formatChf(allTime.total, locale)}
          hint={allPerKm !== null ? t("allTimePerKm", { value: formatChf(allPerKm, locale) }) : undefined}
        />
      </div>

      <div className="grid grid-cols-1 gap-6 xl:grid-cols-[minmax(0,1fr)_minmax(0,22rem)]">
        <Card className="min-w-0">
          <CardHeader>
            <CardTitle>{t("byMonth")}</CardTitle>
          </CardHeader>
          <CardContent>
            {yearTotals.total > 0 || monthly.some((m) => m.total > 0) ? (
              <>
                <ColumnChart data={columns} ariaLabel={t("byMonthAria")} />
                <ChartTable caption={t("byMonth")} head={[t("month"), c("amount")]} rows={columns.map((col) => [col.longLabel, col.valueText])} />
              </>
            ) : (
              <p className="text-sm text-ink-500">{t("empty")}</p>
            )}
          </CardContent>
        </Card>
        <Card className="min-w-0">
          <CardHeader>
            <CardTitle>{t("byCategory")}</CardTitle>
          </CardHeader>
          <CardContent>
            {categories.length ? <BarList items={categories} ariaLabel={t("byCategory")} /> : <p className="text-sm text-ink-500">{t("empty")}</p>}
          </CardContent>
        </Card>
      </div>

      <details className="group rounded-3xl border border-ink-200/70 bg-white shadow-soft" data-testid="new-cost" open={costs.length === 0 && fuel.length === 0}>
        <summary className="flex cursor-pointer list-none items-center gap-2 px-5 py-4 font-medium text-brand-800 [&::-webkit-details-marker]:hidden">
          <Plus className="h-4 w-4 transition-transform group-open:rotate-45" aria-hidden="true" />
          {t("add")}
        </summary>
        <div className="border-t border-ink-100 px-5 py-5">
          <CostForm vehicleId={v.id} />
        </div>
      </details>

      <Card>
        <CardHeader>
          <CardTitle>{t("entries", { year })}</CardTitle>
        </CardHeader>
        <CardContent>
          {yearCosts.length === 0 ? (
            <p className="text-sm text-ink-500">{t("emptyYear")}</p>
          ) : (
            <ul className="divide-y divide-ink-100" data-testid="cost-list">
              {yearCosts.map((e) => (
                <li key={e.id} className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-x-3 gap-y-0.5 py-3.5" data-testid="cost-entry">
                  <p className="min-w-0 font-semibold break-words text-ink-950">{t(`categories.${e.category}` as "categories.other")}</p>
                  <span className="shrink-0 text-right font-semibold tabular-nums text-ink-950">{formatChf(e.amount, locale)}</span>
                  <p className="min-w-0 text-sm text-ink-500">
                    {formatDate(e.date, locale)}
                    {e.odometerKm !== null && ` · ${formatNumber(e.odometerKm, locale)} km`}
                    {e.note && ` · ${e.note}`}
                    {e.receiptKey && (
                      <>
                        {" · "}
                        <a
                          href={`/api/files/${e.receiptKey}`}
                          target="_blank"
                          rel="noopener"
                          className="inline-flex items-center gap-1 font-medium text-brand-700 hover:underline"
                          data-testid="cost-receipt"
                        >
                          <Paperclip className="h-3.5 w-3.5" aria-hidden="true" />
                          {r("receipt")}
                        </a>
                      </>
                    )}
                  </p>
                  <div className="-mr-2 flex shrink-0 items-center justify-end">
                    <Link href={`/app/vehicles/${v.id}/costs/${e.id}/edit`} className={buttonClasses("ghost", "icon")} aria-label={c("edit")}>
                      <Pencil className="h-4 w-4" aria-hidden="true" />
                    </Link>
                    <form action={deleteCostAction}>
                      <input type="hidden" name="id" value={e.id} />
                      <input type="hidden" name="vehicleId" value={v.id} />
                      <input type="hidden" name="locale" value={locale} />
                      <ConfirmButton message={c("confirmDelete")} className={buttonClasses("ghost", "icon")} aria-label={c("delete")}>
                        <Trash2 className="h-4 w-4" aria-hidden="true" />
                      </ConfirmButton>
                    </form>
                  </div>
                </li>
              ))}
            </ul>
          )}
          {fuelInYear.length > 0 && (
            <p className="mt-3 text-sm text-ink-500">
              {t("fuelIncluded", { count: fuelInYear.length, total: formatChf(fuelInYear.reduce((n, f) => n + f.totalChf, 0), locale) })}{" "}
              <Link href={`/app/vehicles/${v.id}/fuel`} className="font-medium text-brand-700 hover:underline">
                {t("toFuel")}
              </Link>
            </p>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
