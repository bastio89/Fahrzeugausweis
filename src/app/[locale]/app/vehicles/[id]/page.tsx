import { Suspense } from "react";
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { eq } from "drizzle-orm";
import { CircleHelp, Pencil, ScanLine, Trash2 } from "lucide-react";
import { Link } from "@/i18n/navigation";
import { requireUser } from "@/lib/session";
import { db, schema } from "@/lib/db";
import { latestOdometerReading, nextMfk, rowToRegistration, vehicleName } from "@/lib/vehicles/service";
import { getAccessibleVehicle, getVehicleAccess } from "@/lib/vehicles/access";
import { HouseholdCard } from "@/components/vehicles/household-card";
import { VEHICLE_FIELDS, localized } from "@/lib/registration/fields";
import { toFieldTexts, validateRegistration } from "@/lib/registration/validation";
import { kwToPs } from "@/lib/registration/normalize";
import { formatChf, formatDate, formatNumber, todayIso } from "@/lib/utils";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button, buttonClasses } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { MfkBadge } from "@/components/vehicles/mfk-badge";
import { OdometerForm } from "@/components/logbook/entry-forms";
import { InsuranceCard } from "@/components/vehicles/insurance-card";
import { LeasingCard } from "@/components/vehicles/leasing-card";
import { TaxCard } from "@/components/vehicles/tax-card";
import { TypeDataCard, TypeDataSkeleton } from "@/components/vehicles/type-data-card";
import { Alert } from "@/components/ui/alert";
import { hasOwnerChangeBan } from "@/lib/registration/codes";
import { OfferBox } from "@/components/offers/offer-box";
import { SwitchPrompt } from "@/components/offers/switch-prompt";
import { loadOfferContext, offerLink, switchPromptVisible, vehicleOffer } from "@/lib/offers/service";
import { costsByVehicleInYear } from "@/lib/costs/service";
import { deleteVehicleAction } from "../actions";
import { deleteHolderData } from "./holder-actions";

export async function generateMetadata({ params }: PageProps<"/[locale]/app/vehicles/[id]">): Promise<Metadata> {
  const { locale, id } = await params;
  const user = await requireUser(locale);
  const v = await getAccessibleVehicle(user.id, id);
  const t = await getTranslations({ locale, namespace: "vehicle" });
  return { title: v ? vehicleName(v, t("unnamed")) : t("listTitle") };
}

export default async function VehicleOverviewPage({ params }: PageProps<"/[locale]/app/vehicles/[id]">) {
  const { locale, id } = await params;
  setRequestLocale(locale);
  const user = await requireUser(locale);
  const access = await getVehicleAccess(user.id, id);
  if (!access) notFound();
  // Household members see the vehicle and keep its logbook; data, offers and deletion stay with the owner.
  const { vehicle: v, role } = access;
  const owner = role === "owner";
  const t = await getTranslations("vehicle");
  const c = await getTranslations("common");
  const it = await getTranslations("issues");
  const ft = await getTranslations("fuelTypes");
  const s = await getTranslations("scan");

  const registration = rowToRegistration(v);
  const texts = toFieldTexts(registration);
  const warnings = validateRegistration(registration);
  const mfk = nextMfk(v);
  const [holder] = owner
    ? await db.select({ id: schema.holderData.id }).from(schema.holderData).where(eq(schema.holderData.vehicleId, v.id)).limit(1)
    : [];
  const year = Number(todayIso().slice(0, 4));
  const [reading, costsYear] = await Promise.all([latestOdometerReading(v.id), costsByVehicleInYear(v.userId, year)]);
  const odometer = reading?.km ?? null;
  const ct = await getTranslations("costs");
  const offerCtx = owner ? await loadOfferContext(user) : null;
  const offer = vehicleOffer(offerCtx, v);
  const askSwitch = offerCtx?.offersInApp ? await switchPromptVisible(user.id, v.id) : false;

  const display = (nr: string) => {
    if (nr === "36") return formatDate(registration.firstRegistration, locale);
    if (nr === "38") return [registration.issueCanton, registration.issueDate && formatDate(registration.issueDate, locale)].filter(Boolean).join(" ");
    if (nr === "39")
      return [registration.lastInspectionCanton, registration.lastInspectionDate && formatDate(registration.lastInspectionDate, locale)].filter(Boolean).join(" ");
    if (nr === "76" && registration.powerKw)
      return t("powerValue", { kw: formatNumber(registration.powerKw, locale, 0), ps: formatNumber(kwToPs(registration.powerKw), locale, 0) });
    return texts[nr];
  };

  const facts = [
    { label: t("firstRegistration"), value: formatDate(v.firstRegistration, locale) },
    {
      label: t("power"),
      value: registration.powerKw
        ? t("powerValue", { kw: formatNumber(registration.powerKw, locale, 0), ps: formatNumber(kwToPs(registration.powerKw), locale, 0) })
        : "–",
    },
    { label: t("fuelType"), value: v.fuelType ? ft(v.fuelType) : "–" },
    { label: t("lastOdometer"), value: odometer ? `${formatNumber(odometer, locale)} km` : "–" },
  ];

  return (
    <div className="grid grid-cols-1 gap-6 xl:grid-cols-[minmax(0,1fr)_20rem]">
      <div className="space-y-6">
        {askSwitch && <SwitchPrompt vehicleId={v.id} locale={locale} />}
        <Card>
          <CardContent className="space-y-4">
            <MfkBadge result={mfk} locale={locale} />
            {mfk.source === "calculated" && mfk.basis === "projected" && (
              <p className="text-xs text-ink-500">{t("mfkProjectedHint")}</p>
            )}
            <dl className="grid grid-cols-2 gap-4 sm:grid-cols-4">
              {facts.map((f) => (
                <div key={f.label}>
                  <dt className="text-xs text-ink-500">{f.label}</dt>
                  <dd className="mt-0.5 text-[1.0625rem] font-semibold tracking-[-0.015em] text-ink-950">{f.value}</dd>
                </div>
              ))}
            </dl>
          </CardContent>
        </Card>

        {hasOwnerChangeBan(v.rawFields?.["14"]) && (
          <Alert tone="warning" data-testid="code-178">
            <p className="font-medium">{t("code178Title")}</p>
            <p className="mt-1">
              {t("code178Text")}{" "}
              <Link href="/guide/field/14" className="font-medium underline">
                {t("code178More")}
              </Link>
            </p>
          </Alert>
        )}

        <Card>
          <CardHeader className="flex-row flex-wrap items-center justify-between gap-3">
            <CardTitle>{t("registrationData")}</CardTitle>
            {owner && (
              <div className="flex flex-wrap gap-2">
                <Link href={`/app/scan?vehicle=${v.id}`} className={buttonClasses("ghost", "sm")}>
                  <ScanLine className="h-4 w-4" aria-hidden="true" />
                  {s("rescan")}
                </Link>
                <Link href={`/app/vehicles/${v.id}/edit`} className={buttonClasses("outline", "sm")}>
                  <Pencil className="h-4 w-4" aria-hidden="true" />
                  {c("edit")}
                </Link>
              </div>
            )}
          </CardHeader>
          <CardContent>
            <p className="mb-3 text-xs text-ink-500">
              {t("source")}:{" "}
              {v.registrationSource === "scan" && v.registrationVerifiedAt
                ? t("sourceScan", { date: formatDate(v.registrationVerifiedAt, locale) })
                : t("sourceManual")}
            </p>
            <ul className="divide-y divide-ink-100" data-testid="registration-list">
              {VEHICLE_FIELDS.map((f) => {
                const value = display(f.nr);
                const warn = warnings.find((w) => w.field === f.nr);
                return (
                  <li key={f.nr}>
                    <details className="group py-3">
                      <summary className="flex cursor-pointer list-none items-center gap-3 [&::-webkit-details-marker]:hidden">
                        <span className="inline-flex h-6 w-8 shrink-0 items-center justify-center self-start rounded-lg bg-brand-50 font-mono text-[11px] font-semibold text-brand-800 ring-1 ring-brand-700/10 ring-inset">
                          {f.nr}
                        </span>
                        <span className="min-w-0 flex-1 sm:flex sm:items-baseline sm:gap-3">
                          <span className="block text-sm text-ink-600 sm:w-44 sm:shrink-0">{localized(f.label, locale)}</span>
                          <span className="block min-w-0 break-words font-medium text-ink-900 sm:flex-1">
                            {value || <span className="font-normal text-ink-400">–</span>}
                            {value && f.unit && !["76"].includes(f.nr) ? ` ${f.unit}` : ""}
                          </span>
                        </span>
                        {warn && <Badge tone="warning">{it(warn.code)}</Badge>}
                        <span className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-full text-ink-400 transition-colors group-open:bg-brand-50 group-open:text-brand-700 group-hover:text-ink-700">
                          <CircleHelp className="h-[1.125rem] w-[1.125rem]" aria-label={t("explain")} />
                        </span>
                      </summary>
                      <p className="mt-2.5 ml-11 rounded-2xl bg-ink-50 px-3.5 py-2.5 text-sm leading-relaxed text-ink-600">{localized(f.explanation, locale)}</p>
                    </details>
                  </li>
                );
              })}
            </ul>
          </CardContent>
        </Card>

        {/* The first visit asks ASTRA (up to a few seconds); the rest of the page does not wait for it. */}
        <Suspense fallback={<TypeDataSkeleton />}>
          <TypeDataCard typeApproval={v.typeApproval} locale={locale} />
        </Suspense>
      </div>

      <div className="space-y-6">
        <Card>
          <CardHeader>
            <CardTitle>{t("logbookTitle")}</CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            <dl className="grid grid-cols-2 gap-4 text-sm">
              <div>
                <dt className="text-xs text-ink-500">{t("lastOdometer")}</dt>
                <dd className="mt-0.5 font-medium tabular-nums" data-testid="overview-km">
                  {odometer ? `${formatNumber(odometer, locale)} km` : "–"}
                </dd>
              </div>
              <div>
                <dt className="text-xs text-ink-500">{ct("totalYear", { year })}</dt>
                <dd className="mt-0.5 font-medium tabular-nums" data-testid="overview-costs">
                  <Link href={`/app/vehicles/${v.id}/costs`} className="hover:underline">
                    {formatChf(costsYear.get(v.id) ?? 0, locale)}
                  </Link>
                </dd>
              </div>
            </dl>
            <OdometerForm vehicleId={v.id} />
          </CardContent>
        </Card>
        <InsuranceCard v={v} locale={locale} editable={owner}>
          {offerCtx && (offer.kind === "window" || offer.kind === "link") && (
            <OfferBox
              state={offer}
              link={offerLink(offerCtx, v.id, "vehicle_card", locale)}
              vehicleId={v.id}
              placement="vehicle_card"
              locale={locale}
            />
          )}
        </InsuranceCard>
        <LeasingCard v={v} reading={reading} locale={locale} editable={owner} />
        <Suspense fallback={null}>
          <TaxCard v={v} locale={locale} />
        </Suspense>
        <Card>
          <CardHeader>
            <CardTitle>{t("datesTitle")}</CardTitle>
          </CardHeader>
          <CardContent>
            <dl className="space-y-3 text-sm">
              {[
                [t("nextInspectionDate"), formatDate(v.nextInspectionDate, locale)],
                // With a km budget the leasing card shows the end date.
                ...(v.leasingKmPerYear && v.leasingStartDate ? [] : [[t("leasingEndDate"), formatDate(v.leasingEndDate, locale)]]),
              ].map(([k, val]) => (
                <div key={String(k)} className="flex justify-between gap-4">
                  <dt className="text-ink-500">{k}</dt>
                  <dd className="text-right font-medium">{val}</dd>
                </div>
              ))}
            </dl>
          </CardContent>
        </Card>
        {holder && (
          <Card>
            <CardContent className="space-y-3">
              <p className="text-sm text-ink-700">{t("holderStored")}</p>
              <form action={deleteHolderData}>
                <input type="hidden" name="id" value={v.id} />
                <input type="hidden" name="locale" value={locale} />
                <Button type="submit" variant="outline" size="sm">
                  {t("holderDelete")}
                </Button>
              </form>
            </CardContent>
          </Card>
        )}
        <HouseholdCard access={access} locale={locale} />
        {owner && (
          <form action={deleteVehicleAction}>
            <input type="hidden" name="id" value={v.id} />
            <input type="hidden" name="locale" value={locale} />
            <details className="rounded-xl border border-red-200 bg-white p-4">
              <summary className="cursor-pointer text-sm font-medium text-red-700">{t("deleteVehicle")}</summary>
              <p className="mt-2 text-sm text-ink-600">{t("deleteConfirm")}</p>
              <Button type="submit" variant="danger" size="sm" className="mt-3">
                <Trash2 className="h-4 w-4" aria-hidden="true" />
                {c("delete")}
              </Button>
            </details>
          </form>
        )}
      </div>
    </div>
  );
}
