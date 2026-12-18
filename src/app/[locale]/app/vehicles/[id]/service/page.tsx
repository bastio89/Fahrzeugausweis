import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { AlertTriangle, Pencil, Plus, Trash2, Warehouse } from "lucide-react";
import { Link } from "@/i18n/navigation";
import { requireUser } from "@/lib/session";
import { latestOdometer } from "@/lib/vehicles/service";
import { listServiceEntries, listTireSets, type TireSet } from "@/lib/service/service";
import { tireAgeYears, tireWarnings, type TireWarning } from "@/lib/service/tires";
import { cn, formatChf, formatDate, formatNumber, todayIso } from "@/lib/utils";
import { deleteServiceAction, deleteTireAction, mountTireAction } from "../service-actions";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { buttonClasses } from "@/components/ui/button";
import { ConfirmButton } from "@/components/ui/confirm-button";
import { Input } from "@/components/ui/form";
import { StatTile } from "@/components/logbook/stat-tile";
import { ServiceForm, TireForm } from "@/components/service/service-forms";
import { cachedTypeData } from "@/lib/type-data/service";
import { approvedTireSizes } from "@/lib/type-data/astra";
import { canReadDocuments } from "@/lib/scan/read-document";
import { getAccessibleVehicle } from "@/lib/vehicles/access";

export async function generateMetadata({ params }: PageProps<"/[locale]/app/vehicles/[id]/service">): Promise<Metadata> {
  const { locale } = await params;
  const t = await getTranslations({ locale, namespace: "service" });
  return { title: t("title") };
}

function Hidden({ id, vehicleId, locale }: { id: string; vehicleId: string; locale: string }) {
  return (
    <>
      <input type="hidden" name="id" value={id} />
      <input type="hidden" name="vehicleId" value={vehicleId} />
      <input type="hidden" name="locale" value={locale} />
    </>
  );
}

export default async function ServicePage({ params }: PageProps<"/[locale]/app/vehicles/[id]/service">) {
  const { locale, id } = await params;
  setRequestLocale(locale);
  const user = await requireUser(locale);
  const v = await getAccessibleVehicle(user.id, id);
  if (!v) notFound();
  const t = await getTranslations("service");
  const c = await getTranslations("common");

  // Tyre size suggestions come from the type data the overview already loaded (no request to ASTRA here).
  const [entries, tires, lastKm, typeData] = await Promise.all([
    listServiceEntries(v.userId, v.id),
    listTireSets(v.userId, v.id),
    latestOdometer(v.id),
    cachedTypeData(v.typeApproval, locale),
  ]);
  const tireSizes = approvedTireSizes(typeData);
  const today = todayIso();
  const lastService = entries.find((e) => e.kind === "service");
  const mounted = tires.find((x) => x.mounted);
  const tireName = (x: TireSet) => x.label || t(`seasons.${x.season}` as "seasons.summer");
  const warningText = (w: TireWarning) => {
    switch (w.kind) {
      case "treadLegal":
        return t("warnTreadLegal", { tread: formatNumber(w.tread, locale, 1) });
      case "treadLow":
        return t("warnTreadLow", { tread: formatNumber(w.tread, locale, 1), recommended: w.recommended });
      case "ageReplace":
        return t("warnAgeReplace", { years: w.years });
      case "ageCheck":
        return t("warnAgeCheck", { years: w.years });
    }
  };

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-3">
        <StatTile
          label={t("lastService")}
          value={lastService ? formatDate(lastService.date, locale) : "–"}
          hint={lastService?.odometerKm != null ? `${formatNumber(lastService.odometerKm, locale)} km` : undefined}
          testId="last-service"
        />
        <StatTile
          label={t("mounted")}
          value={mounted ? t(`seasons.${mounted.season}` as "seasons.summer") : "–"}
          hint={mounted?.label ?? undefined}
          testId="mounted-tires"
        />
        <StatTile label={t("entriesCount")} value={formatNumber(entries.length, locale)} />
      </div>

      <details key={entries.length} className="group rounded-3xl border border-ink-200/70 bg-white shadow-soft" data-testid="new-service" open={entries.length === 0}>
        <summary className="flex cursor-pointer list-none items-center gap-2 px-5 py-4 font-medium text-brand-800 [&::-webkit-details-marker]:hidden">
          <Plus className="h-4 w-4 transition-transform group-open:rotate-45" aria-hidden="true" />
          {t("add")}
        </summary>
        <div className="border-t border-ink-100 px-5 py-5">
          <ServiceForm vehicleId={v.id} lastKm={lastKm} photo={await canReadDocuments(v.userId)} />
        </div>
      </details>

      <Card>
        <CardHeader>
          <CardTitle>{t("bookTitle")}</CardTitle>
        </CardHeader>
        <CardContent>
          {entries.length === 0 ? (
            <p className="text-sm text-ink-500">{t("empty")}</p>
          ) : (
            <ol className="divide-y divide-ink-100" data-testid="service-list">
              {entries.map((e) => (
                <li key={e.id} className="grid grid-cols-[minmax(0,1fr)_auto] items-start gap-x-3 gap-y-0.5 py-3.5" data-testid="service-entry">
                  <p className="min-w-0 font-semibold break-words text-ink-950">
                    {t(`kinds.${e.kind}` as "kinds.service")}
                    {e.workshop && <span className="font-normal text-ink-600"> · {e.workshop}</span>}
                  </p>
                  <span className="shrink-0 text-right font-semibold tabular-nums text-ink-950">{e.amountChf !== null ? formatChf(e.amountChf, locale) : ""}</span>
                  <div className="min-w-0 text-sm text-ink-500">
                    <p>
                      {formatDate(e.date, locale)}
                      {e.odometerKm !== null && ` · ${formatNumber(e.odometerKm, locale)} km`}
                    </p>
                    {e.work && <p className="mt-0.5 break-words whitespace-pre-line text-ink-700">{e.work}</p>}
                  </div>
                  <div className="-mr-2 flex shrink-0 items-center justify-end">
                    <Link href={`/app/vehicles/${v.id}/service/${e.id}/edit`} className={buttonClasses("ghost", "icon")} aria-label={c("edit")}>
                      <Pencil className="h-4 w-4" aria-hidden="true" />
                    </Link>
                    <form action={deleteServiceAction}>
                      <Hidden id={e.id} vehicleId={v.id} locale={locale} />
                      <ConfirmButton message={e.amountChf !== null ? t("deleteWithCost") : c("confirmDelete")} className={buttonClasses("ghost", "icon")} aria-label={c("delete")}>
                        <Trash2 className="h-4 w-4" aria-hidden="true" />
                      </ConfirmButton>
                    </form>
                  </div>
                </li>
              ))}
            </ol>
          )}
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>{t("tiresTitle")}</CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          {tires.length === 0 && <p className="text-sm text-ink-500">{t("tiresEmpty")}</p>}
          <ul className="grid items-start gap-3 md:grid-cols-2" data-testid="tire-sets">
            {tires.map((x) => {
              const warnings = tireWarnings(x, today);
              const age = tireAgeYears(x.dot, today);
              return (
                <li key={x.id} className={cn("flex min-w-0 flex-col gap-3 rounded-2xl border p-4", x.mounted ? "border-brand-300 bg-brand-50/40" : "border-ink-200/80")} data-testid="tire-set">
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <p className="font-semibold break-words text-ink-950">{tireName(x)}</p>
                      <p className="text-sm text-ink-500">
                        {[x.label ? t(`seasons.${x.season}` as "seasons.summer") : null, x.size].filter(Boolean).join(" · ") || "\u00a0"}
                      </p>
                    </div>
                    {x.mounted ? <Badge tone="brand">{t("isMounted")}</Badge> : <Badge>{t("isStored")}</Badge>}
                  </div>
                  <dl className="grid grid-cols-2 gap-x-3 gap-y-1 text-sm">
                    <dt className="text-ink-500">{t("tread")}</dt>
                    <dd className="text-right tabular-nums text-ink-900">{x.treadMm !== null ? `${formatNumber(Number(x.treadMm), locale, 1)} mm` : "–"}</dd>
                    <dt className="text-ink-500">{t("age")}</dt>
                    <dd className="text-right text-ink-900">{age !== null ? t("ageValue", { years: age, dot: x.dot ?? "" }) : "–"}</dd>
                  </dl>
                  {!x.mounted && x.storage && (
                    <p className="flex items-start gap-1.5 text-sm text-ink-700">
                      <Warehouse className="mt-0.5 h-4 w-4 shrink-0 text-ink-400" aria-hidden="true" />
                      <span className="min-w-0 break-words">{x.storage}</span>
                    </p>
                  )}
                  {warnings.map((w) => (
                    <p
                      key={w.kind}
                      className={cn("flex items-start gap-1.5 text-sm", w.kind === "treadLegal" || w.kind === "ageReplace" ? "text-red-700" : "text-amber-800")}
                      data-testid="tire-warning"
                    >
                      <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
                      <span>{warningText(w)}</span>
                    </p>
                  ))}
                  <div className="mt-auto flex flex-wrap items-center gap-2 border-t border-ink-100 pt-3">
                    {!x.mounted && (
                      <details className="group w-full">
                        <summary className={cn(buttonClasses("outline", "sm"), "list-none [&::-webkit-details-marker]:hidden")}>{t("mount")}</summary>
                        <form action={mountTireAction} className="mt-3 grid gap-2 sm:grid-cols-[1fr_1fr_auto] sm:items-end">
                          <Hidden id={x.id} vehicleId={v.id} locale={locale} />
                          <input type="hidden" name="work" value={t("mountedWork", { tires: tireName(x) })} />
                          <label className="text-xs font-medium text-ink-600">
                            {c("date")}
                            <Input name="date" type="date" max={today} defaultValue={today} className="mt-1" />
                          </label>
                          <label className="text-xs font-medium text-ink-600">
                            {t("odometer")} ({c("optional")})
                            <Input name="odometerKm" inputMode="numeric" autoComplete="off" className="mt-1" />
                          </label>
                          <button type="submit" className={buttonClasses("primary", "sm")}>
                            {t("mountConfirm")}
                          </button>
                        </form>
                      </details>
                    )}
                    <Link href={`/app/vehicles/${v.id}/service/tires/${x.id}/edit`} className={buttonClasses("ghost", "icon")} aria-label={c("edit")}>
                      <Pencil className="h-4 w-4" aria-hidden="true" />
                    </Link>
                    <form action={deleteTireAction}>
                      <Hidden id={x.id} vehicleId={v.id} locale={locale} />
                      <ConfirmButton message={c("confirmDelete")} className={buttonClasses("ghost", "icon")} aria-label={c("delete")}>
                        <Trash2 className="h-4 w-4" aria-hidden="true" />
                      </ConfirmButton>
                    </form>
                  </div>
                </li>
              );
            })}
          </ul>
          <details key={tires.length} className="group rounded-2xl border border-dashed border-ink-200" data-testid="new-tire">
            <summary className="flex cursor-pointer list-none items-center gap-2 px-4 py-3 font-medium text-brand-800 [&::-webkit-details-marker]:hidden">
              <Plus className="h-4 w-4 transition-transform group-open:rotate-45" aria-hidden="true" />
              {t("addTire")}
            </summary>
            <div className="border-t border-ink-100 px-4 py-4">
              <TireForm vehicleId={v.id} sizes={tireSizes} />
            </div>
          </details>
          <p className="text-xs text-ink-500">{t("tiresNote")}</p>
        </CardContent>
      </Card>
    </div>
  );
}
