import type { Metadata } from "next";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { ArrowRight, Plus, ScanLine } from "lucide-react";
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
import { VehicleVisual } from "@/components/vehicles/vehicle-visual";
import { EmptyState } from "@/components/app/empty-state";
import { OffersConsentPrompt } from "@/components/offers/consent-prompt";
import { offersEnabled } from "@/lib/offers/config";
import { loadOfferContext, windowOffers } from "@/lib/offers/service";
import { OfferBox } from "@/components/offers/offer-box";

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
      <div className="mt-2 h-1.5 overflow-hidden rounded-full bg-ink-100" aria-hidden="true">
        <div className={pct >= 90 ? "h-full rounded-full bg-amber-500" : "h-full rounded-full bg-[linear-gradient(90deg,#12b596,#0a7565)]"} style={{ width: `${Math.max(pct, 2)}%` }} />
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
  const offerCtx = await loadOfferContext(user);
  const reminderOffers = windowOffers(offerCtx, vehicles, "reminder", locale);
  // P3: at most one card, the vehicle with the nearest last day to give notice.
  const [dashboardOffer] = [...windowOffers(offerCtx, vehicles, "dashboard", locale)].sort(
    (a, b) => a[1].state.daysLeft - b[1].state.daysLeft,
  );
  const offerVehicle = dashboardOffer ? vehicles.find((x) => x.id === dashboardOffer[0]) : undefined;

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
      {offersEnabled() && !user.offersEmailAskedAt && <OffersConsentPrompt />}
      {vehicles.length === 0 ? (
        <EmptyState title={t("noVehicles")} text={t("noVehiclesText")} testId="dashboard-empty">
          {actions}
        </EmptyState>
      ) : (
        <div className="grid grid-cols-1 gap-6 xl:grid-cols-[minmax(0,1fr)_20rem]">
          <div className="min-w-0 space-y-6">
            <Card>
              <CardHeader className="flex-row items-center justify-between gap-3">
                <CardTitle className="text-xl tracking-[-0.02em]">{t("nextDue")}</CardTitle>
                <Link href="/app/reminders" className="inline-flex items-center gap-1 text-sm font-semibold text-brand-700 hover:underline">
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
                      <ReminderItem
                        key={x.id}
                        r={x}
                        locale={locale}
                        returnTo="/app"
                        offer={x.vehicle ? reminderOffers.get(x.vehicle.id)?.link : null}
                      />
                    ))}
                  </ul>
                )}
              </CardContent>
            </Card>
            <section>
              <div className="mb-3 flex items-center justify-between">
                <h2 className="text-xl font-semibold tracking-[-0.02em] text-ink-950">{t("yourVehicles")}</h2>
                <Link href="/app/vehicles" className="inline-flex items-center gap-1 text-sm font-semibold text-brand-700 hover:underline">
                  {v("listTitle")}
                  <ArrowRight className="h-4 w-4" aria-hidden="true" />
                </Link>
              </div>
              <ul className="no-scrollbar -mx-4 flex snap-x snap-mandatory gap-4 overflow-x-auto px-4 pb-2 sm:mx-0 sm:grid sm:grid-cols-2 sm:overflow-visible sm:px-0 sm:pb-0">
                {vehicles.map((x, i) => (
                  <li key={x.id} className="w-[82%] shrink-0 snap-center sm:w-auto">
                    <Link
                      href={`/app/vehicles/${x.id}`}
                      className="pressable flex h-full flex-col overflow-hidden rounded-[1.75rem] border border-ink-200/60 bg-white shadow-soft hover:shadow-lift"
                    >
                      <VehicleVisual photoKey={x.photoKey} type={x.vehicleType} priority={i === 0} className="aspect-[16/10]" />
                      <div className="flex flex-1 flex-col gap-3 p-5">
                        <div className="flex items-start justify-between gap-2">
                          <p className="min-w-0 truncate text-[1.0625rem] font-semibold tracking-[-0.015em] text-ink-950">{vehicleName(x, v("unnamed"))}</p>
                          <Plate text={plateText(x)} className="shrink-0 text-xs" />
                        </div>
                        <MfkBadge result={nextMfk(x)} locale={locale} />
                        {costs.has(x.id) && (
                          <p className="mt-auto text-xs text-ink-500">
                            {t("costsThisYear", { year })}: <span className="font-semibold text-ink-700">{formatChf(costs.get(x.id), locale)}</span>
                          </p>
                        )}
                      </div>
                    </Link>
                  </li>
                ))}
              </ul>
            </section>
          </div>
          <aside className="space-y-6">
            {dashboardOffer && offerVehicle && (
              <Card data-testid="dashboard-offer">
                <CardHeader>
                  <CardTitle className="text-base">
                    {t("offerFor", { vehicle: vehicleName(offerVehicle, v("unnamed")) })}
                  </CardTitle>
                </CardHeader>
                <CardContent>
                  <OfferBox
                    state={dashboardOffer[1].state}
                    link={dashboardOffer[1].link}
                    vehicleId={offerVehicle.id}
                    placement="dashboard"
                    locale={locale}
                    variant="plain"
                    showDate
                  />
                </CardContent>
              </Card>
            )}
            <div
              data-testid="dashboard-costs"
              className="relative overflow-hidden rounded-3xl bg-[linear-gradient(150deg,#173a40,#0a1d21)] p-6 text-white shadow-lift"
            >
              <span aria-hidden="true" className="absolute -top-16 -right-10 h-44 w-44 rounded-full bg-brand-500/25 blur-3xl" />
              <p className="relative text-sm text-white/65">{t("costsThisYear", { year })}</p>
              <p className="relative mt-1 font-display text-[2rem] leading-tight font-bold tracking-[-0.03em] tabular-nums">{formatChf(costsTotal, locale)}</p>
              <p className="relative mt-1 text-xs text-white/55">{t("costsHint")}</p>
            </div>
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
