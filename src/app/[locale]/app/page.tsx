import type { Metadata } from "next";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { ArrowRight, Car, Plus, ScanLine } from "lucide-react";
import { Link } from "@/i18n/navigation";
import { requireUser } from "@/lib/session";
import { getLimits, scansThisMonth, storageUsed } from "@/lib/limits";
import { listReminders } from "@/lib/reminders/service";
import { listVehicles, nextMfk, plateText, vehicleName } from "@/lib/vehicles/service";
import { formatBytes, formatChf, todayIso } from "@/lib/utils";
import { costsByVehicleInYear } from "@/lib/costs/service";
import { PageTitle } from "@/components/app/page-title";
import { buttonClasses } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Plate } from "@/components/vehicles/plate";
import { MfkBadge } from "@/components/vehicles/mfk-badge";
import { ReminderItem } from "@/components/reminders/reminder-item";

export async function generateMetadata({ params }: PageProps<"/[locale]/app">): Promise<Metadata> {
  const { locale } = await params;
  const t = await getTranslations({ locale, namespace: "nav" });
  return { title: t("dashboard") };
}

function Meter({ label, value, max }: { label: string; value: number; max: number }) {
  const pct = Math.min(100, Math.round((value / Math.max(max, 1)) * 100));
  return (
    <div>
      <p className="text-sm text-ink-700">{label}</p>
      <div className="mt-1.5 h-2 overflow-hidden rounded-full bg-ink-100" aria-hidden="true">
        <div className={pct >= 90 ? "h-full bg-amber-500" : "h-full bg-brand-600"} style={{ width: `${pct}%` }} />
      </div>
    </div>
  );
}

export default async function DashboardPage({ params }: PageProps<"/[locale]/app">) {
  const { locale } = await params;
  setRequestLocale(locale);
  const user = await requireUser(locale);
  const t = await getTranslations("app");
  const v = await getTranslations("vehicle");
  const p = await getTranslations("pricing");
  const r = await getTranslations("reminder");
  const s = await getTranslations("scan");
  const c = await getTranslations("common");
  const year = Number(todayIso().slice(0, 4));
  const [vehicles, reminders, { plan, limits }, storage, scans, costs] = await Promise.all([
    listVehicles(user.id),
    listReminders(user.id, { status: "open", limit: 5 }),
    getLimits(user.id),
    storageUsed(user.id),
    scansThisMonth(user.id),
    costsByVehicleInYear(user.id, year),
  ]);
  const costsTotal = [...costs.values()].reduce((n, x) => n + x, 0);

  const actions = (
    <>
      <Link href="/app/scan" className={buttonClasses("primary", "md")}>
        <ScanLine className="h-4 w-4" aria-hidden="true" />
        {t("scanDocument")}
      </Link>
      <Link href="/app/vehicles/new" className={buttonClasses("outline", "md")}>
        <Plus className="h-4 w-4" aria-hidden="true" />
        {t("addVehicle")}
      </Link>
    </>
  );

  return (
    <div className="max-w-6xl">
      <PageTitle title={t("welcome", { name: user.name })} subtitle={t("dashboardSubtitle")} actions={vehicles.length ? actions : undefined} />
      {vehicles.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-ink-300 bg-white p-10 text-center" data-testid="dashboard-empty">
          <Car className="mx-auto h-10 w-10 text-ink-300" aria-hidden="true" />
          <p className="mt-3 font-medium">{t("noVehicles")}</p>
          <p className="mt-1 text-sm text-ink-600">{t("noVehiclesText")}</p>
          <div className="mt-5 flex flex-wrap justify-center gap-3">{actions}</div>
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-6 xl:grid-cols-[minmax(0,1fr)_20rem]">
          <div className="min-w-0 space-y-6">
            <Card>
              <CardHeader className="flex-row items-center justify-between gap-3">
                <CardTitle>{t("nextDue")}</CardTitle>
                <Link href="/app/reminders" className="inline-flex items-center gap-1 text-sm font-medium text-brand-700 hover:underline">
                  {r("title")}
                  <ArrowRight className="h-4 w-4" aria-hidden="true" />
                </Link>
              </CardHeader>
              <CardContent>
                {reminders.length === 0 ? (
                  <p className="text-sm text-ink-500">{t("noReminders")}</p>
                ) : (
                  <ul className="-my-4 divide-y divide-ink-100" data-testid="dashboard-reminders">
                    {reminders.map((x) => (
                      <ReminderItem key={x.id} r={x} locale={locale} returnTo="/app" />
                    ))}
                  </ul>
                )}
              </CardContent>
            </Card>
            <section>
              <h2 className="mb-3 text-lg font-semibold text-ink-900">{t("yourVehicles")}</h2>
              <ul className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                {vehicles.map((x) => (
                  <li key={x.id}>
                    <Link
                      href={`/app/vehicles/${x.id}`}
                      className="flex h-full flex-col gap-2 rounded-2xl border border-ink-200 bg-white p-4 shadow-sm transition hover:border-brand-500"
                    >
                      <div className="flex items-start justify-between gap-2">
                        <p className="min-w-0 truncate font-semibold text-ink-900">{vehicleName(x, v("unnamed"))}</p>
                        <Plate text={plateText(x)} className="shrink-0 text-xs" />
                      </div>
                      <MfkBadge result={nextMfk(x)} locale={locale} />
                      {costs.has(x.id) && (
                        <p className="mt-auto text-xs text-ink-500">
                          {t("costsThisYear", { year })}: <span className="font-medium text-ink-700">{formatChf(costs.get(x.id), locale)}</span>
                        </p>
                      )}
                    </Link>
                  </li>
                ))}
              </ul>
            </section>
          </div>
          <aside className="space-y-6">
            <Card data-testid="dashboard-costs">
              <CardContent>
                <p className="text-sm text-ink-500">{t("costsThisYear", { year })}</p>
                <p className="mt-1 text-2xl font-semibold tracking-tight tabular-nums">{formatChf(costsTotal, locale)}</p>
                <p className="mt-1 text-xs text-ink-500">{t("costsHint")}</p>
              </CardContent>
            </Card>
            <Card>
              <CardHeader>
                <CardTitle className="text-base">{t("planLabel", { plan: p(plan) })}</CardTitle>
              </CardHeader>
              <CardContent className="space-y-4">
                <Meter label={t("vehiclesUsed", { used: vehicles.length, max: limits.vehicles })} value={vehicles.length} max={limits.vehicles} />
                <Meter
                  label={t("storageUsed", { used: formatBytes(storage, locale), max: formatBytes(limits.storageBytes, locale) })}
                  value={storage}
                  max={limits.storageBytes}
                />
                <Meter label={s("remaining", { used: scans, limit: limits.scansPerMonth })} value={scans} max={limits.scansPerMonth} />
                {plan !== "pro" && (
                  <Link href="/app/settings#billing" className={buttonClasses("outline", "sm", "w-full")}>
                    {c("upgrade")}
                  </Link>
                )}
              </CardContent>
            </Card>
          </aside>
        </div>
      )}
    </div>
  );
}
