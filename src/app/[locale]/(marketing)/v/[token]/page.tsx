import type { Metadata } from "next";
import { cache, type ReactNode } from "react";
import { after } from "next/server";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { CalendarDays, CheckCircle2, Download, Fuel, Gauge, Mail, Pencil, Phone, ShieldCheck, Zap } from "lucide-react";
import { Link } from "@/i18n/navigation";
import { getSession } from "@/lib/session";
import { countShareView, loadDossier, settingsOf, sharedVehicle } from "@/lib/listing/service";
import { formatKm, formatPower, formatPrice, monthYear, serviceWork, techLabel, techValue, tireLines } from "@/lib/listing/format";
import type { ServiceHistoryItem } from "@/lib/listing/dossier";
import { cn, formatChf, formatDate, formatNumber } from "@/lib/utils";
import { brand } from "@/config/brand";
import { Container, PageHeader } from "@/components/site/section";
import { buttonClasses } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { LineChart } from "@/components/charts/line-chart";
import { ChartTable } from "@/components/charts/chart-table";

const load = cache((token: string) => sharedVehicle(token));

export async function generateMetadata({ params }: PageProps<"/[locale]/v/[token]">): Promise<Metadata> {
  const { locale, token } = await params;
  const t = await getTranslations({ locale, namespace: "share" });
  const row = await load(token);
  const title = row?.vehicle.makeModel || row?.vehicle.nickname;
  return {
    title: row ? t("metaTitle", { title: title || brand.name }) : t("unavailableTitle"),
    robots: { index: false, follow: false },
    referrer: "no-referrer",
  };
}

function Section({ title, children, testId }: { title: string; children: ReactNode; testId?: string }) {
  return (
    <Card className="p-5 sm:p-6" data-testid={testId}>
      <h2 className="mb-4 text-[1.0625rem] font-semibold tracking-[-0.012em] text-ink-950">{title}</h2>
      {children}
    </Card>
  );
}

function Row({ label, value }: { label: string; value: ReactNode }) {
  return (
    <div className="flex items-baseline justify-between gap-4 border-b border-ink-100 py-2.5 text-sm last:border-0">
      <dt className="text-ink-500">{label}</dt>
      <dd className="text-right font-medium text-ink-900">{value}</dd>
    </div>
  );
}

/** Public listing page behind a share link: what the owner released, nothing else. */
export default async function SharedVehiclePage({ params }: PageProps<"/[locale]/v/[token]">) {
  const { locale, token } = await params;
  setRequestLocale(locale);
  const s = await getTranslations("share");
  const row = await load(token);

  if (!row) {
    return (
      <>
        <PageHeader title={s("unavailableTitle")} subtitle={s("unavailableText")} />
        <Container className="max-w-xl pb-20 text-center">
          <Link href="/" className={buttonClasses("outline", "md")}>
            {brand.name}
          </Link>
        </Container>
      </>
    );
  }

  const { vehicle, listing } = row;
  const session = await getSession();
  const isOwner = session?.user.id === vehicle.userId;
  if (!isOwner) after(() => countShareView(token));

  const d = await loadDossier(vehicle, settingsOf(listing));
  const [t, ft, vt, docs, costCats, kinds, seasons] = await Promise.all([
    getTranslations("dossier"),
    getTranslations("fuelTypes"),
    getTranslations("vehicleTypes"),
    getTranslations("documents.categories"),
    getTranslations("costs.categories"),
    getTranslations("service.kinds"),
    getTranslations("service.seasons"),
  ]);
  const workLabel = (x: ServiceHistoryItem) => {
    const tr = x.source === "service" ? kinds : costCats;
    return serviceWork(x, tr.has(x.category) ? tr(x.category) : x.category);
  };
  const fuelLabel = (f: string | null) => (f && ft.has(f) ? ft(f) : null);
  const subtitle = [d.bodyType, d.color, fuelLabel(d.fuelType)].filter(Boolean).join(" · ");
  const seats = (total: number, front: number) => t("seats", { total, front });
  const title = d.title || t("untitled");
  const pdfHref = `/api/share/${token}/dossier?locale=${locale}`;
  const tel = d.contact?.phone ? `tel:${d.contact.phone.replace(/[^\d+]/g, "")}` : null;
  const mail = d.contact?.email ? `mailto:${d.contact.email}?subject=${encodeURIComponent(title)}` : null;

  const facts = [
    {
      icon: Gauge,
      label: t("odometer"),
      value: d.keyFacts.odometerKm !== null ? formatKm(d.keyFacts.odometerKm, locale) : "–",
    },
    {
      icon: CalendarDays,
      label: t("firstRegistration"),
      value: d.keyFacts.firstRegistration ? monthYear(d.keyFacts.firstRegistration) : "–",
    },
    {
      icon: Zap,
      label: t("power"),
      value: d.keyFacts.powerKw ? formatPower(d.keyFacts.powerKw, locale) : "–",
    },
    {
      icon: Fuel,
      label: t("fuel"),
      value: fuelLabel(d.keyFacts.fuelType) ?? "–",
    },
    {
      icon: ShieldCheck,
      label: t("nextMfk"),
      value: d.keyFacts.nextMfk ? monthYear(d.keyFacts.nextMfk) : "–",
    },
  ];
  const kmPoints = (d.odometer ?? []).map((r) => ({
    x: r.date,
    y: r.km,
    xLabel: formatDate(r.date, locale),
    yText: formatKm(r.km, locale),
  }));
  const hasAmounts = d.history?.services.some((x) => x.amount !== null) ?? false;

  const priceCard = (
    <Card className="p-5 sm:p-6" data-testid="shared-price">
      <p className="text-xs font-semibold tracking-[0.12em] text-ink-500 uppercase">{t("price")}</p>
      <p className="mt-1 text-3xl font-semibold tracking-[-0.02em] text-ink-950 tabular-nums">
        {d.askingPriceChf !== null ? formatPrice(d.askingPriceChf, locale) : t("priceOnRequest")}
      </p>
      {d.contact && (
        <div className="mt-5 border-t border-ink-100 pt-4">
          <p className="text-xs font-semibold tracking-[0.12em] text-ink-500 uppercase">{t("contact")}</p>
          {d.contact.name && <p className="mt-1 font-semibold text-ink-950">{d.contact.name}</p>}
          <div className="mt-3 grid gap-2">
            {tel && (
              <a href={tel} className={buttonClasses("primary", "md", "w-full")}>
                <Phone className="h-4 w-4" aria-hidden="true" />
                {s("call")} <span className="font-normal opacity-90">{d.contact.phone}</span>
              </a>
            )}
            {mail && (
              <a href={mail} className={buttonClasses(tel ? "outline" : "primary", "md", "w-full")}>
                <Mail className="h-4 w-4" aria-hidden="true" />
                {s("write")}
              </a>
            )}
          </div>
        </div>
      )}
      <a href={pdfHref} className={buttonClasses("outline", "md", "mt-3 w-full")} data-testid="shared-pdf">
        <Download className="h-4 w-4" aria-hidden="true" />
        {s("downloadPdf")}
      </a>
    </Card>
  );
  const cta = (className: string) => (
    <Card className={cn("bg-ink-950 p-5 text-white sm:p-6", className)}>
      <p className="font-semibold">{s("ctaTitle")}</p>
      <p className="mt-1.5 text-sm leading-relaxed text-white/75">{s("ctaText", { brand: brand.name })}</p>
      <Link href="/register" className={buttonClasses("light", "sm", "mt-4")}>
        {s("ctaButton")}
      </Link>
    </Card>
  );

  return (
    <div className="bg-ink-50/60 pb-16" data-testid="shared-vehicle">
      {isOwner && (
        <div className="border-b border-brand-100 bg-brand-50">
          <Container className="flex flex-wrap items-center justify-between gap-3 py-3 text-sm text-brand-900">
            <span>{s("ownerNote")}</span>
            <Link href={`/app/vehicles/${vehicle.id}/dossier`} className="inline-flex items-center gap-1.5 font-semibold hover:underline">
              <Pencil className="h-4 w-4" aria-hidden="true" />
              {s("ownerEdit")}
            </Link>
          </Container>
        </div>
      )}

      <Container className="pt-8 sm:pt-10">
        <p className="text-xs font-semibold tracking-[0.12em] text-brand-700 uppercase">
          {vt.has(d.vehicleType) ? vt(d.vehicleType) : d.vehicleType}
        </p>
        <h1 className="mt-1.5 text-3xl font-semibold tracking-[-0.025em] text-balance text-ink-950 sm:text-4xl">{title}</h1>
        {subtitle && <p className="mt-2 text-ink-600">{subtitle}</p>}

        <div className="mt-6 grid gap-6 lg:grid-cols-[minmax(0,1fr)_22rem]">
          <Card className="min-w-0 self-start overflow-hidden lg:col-start-1 lg:row-start-1">
            {/* Only the owner's own photo: a stock render says nothing about this car. */}
            {d.photo && (
              // eslint-disable-next-line @next/next/no-img-element -- served by our share route, no optimizer
              <img src={`/api/share/${token}/photo`} alt={title} className="aspect-[3/2] w-full bg-ink-100 object-cover" />
            )}
            <dl className={cn("grid grid-cols-2 divide-ink-100 sm:grid-cols-5 sm:divide-x", d.photo && "border-t border-ink-100")}>
              {facts.map((f) => (
                <div key={f.label} className="flex items-start gap-2.5 p-4">
                  <f.icon className="mt-0.5 h-4 w-4 shrink-0 text-brand-700" aria-hidden="true" />
                  <div className="min-w-0">
                    <dt className="text-xs text-ink-500">{f.label}</dt>
                    <dd className="text-sm font-semibold text-ink-950">{f.value}</dd>
                  </div>
                </div>
              ))}
            </dl>
          </Card>

          <aside className="lg:col-start-2 lg:row-span-2 lg:row-start-1">
            <div className="space-y-4 lg:sticky lg:top-24">
              {priceCard}
              {!isOwner && cta("hidden lg:block")}
            </div>
          </aside>

          <div className="min-w-0 space-y-6 lg:col-start-1 lg:row-start-2">
            {d.description && (
              <Section title={t("description")}>
                <p className="text-[0.9375rem] leading-relaxed whitespace-pre-line text-ink-700">{d.description}</p>
              </Section>
            )}

            {d.technical.length > 0 && (
              <Section title={t("technical")} testId="shared-technical">
                <dl className="grid gap-x-8 sm:grid-cols-2">
                  {d.technical.map((item) => (
                    <Row key={item.nr} label={techLabel(item.nr, locale)} value={techValue(item, locale, seats)} />
                  ))}
                </dl>
              </Section>
            )}

            {d.consumption && d.consumption.length > 0 && (
              <Section title={t("consumption")}>
                <div className="grid gap-3 sm:grid-cols-2">
                  {d.consumption.map((c) =>
                    c.avgPer100 === null ? null : (
                      <div key={c.unit} className="rounded-2xl bg-brand-50/70 p-4">
                        <p className="text-xl font-semibold text-ink-950">
                          {t(`per100.${c.unit}`, {
                            value: formatNumber(c.avgPer100, locale, 1),
                          })}
                        </p>
                        <p className="mt-1 text-xs text-ink-600">{t("consumptionBasis", { count: c.entries })}</p>
                        {c.costPer100Km !== null && (
                          <p className="mt-1 text-xs text-ink-600">
                            {t("costPer100", {
                              value: formatChf(c.costPer100Km, locale),
                            })}
                          </p>
                        )}
                      </div>
                    ),
                  )}
                </div>
              </Section>
            )}

            {d.history && (
              <Section title={t("history")} testId="shared-history">
                <dl className="grid gap-x-8 sm:grid-cols-2">
                  {d.history.lastInspection && (
                    <Row
                      label={t("lastInspection")}
                      value={[formatDate(d.history.lastInspection.date, locale), d.history.lastInspection.canton].filter(Boolean).join(" · ")}
                    />
                  )}
                  {d.history.nextMfk && (
                    <Row
                      label={t("nextInspection")}
                      value={
                        <>
                          {formatDate(d.history.nextMfk.date, locale)}{" "}
                          <span className="font-normal text-ink-500">
                            {t(d.history.nextMfk.source === "aufgebot" ? "fromAufgebot" : "calculated")}
                          </span>
                        </>
                      }
                    />
                  )}
                </dl>
                <h3 className="mt-5 mb-2 text-sm font-semibold text-ink-900">{t("services")}</h3>
                {d.history.services.length > 0 ? (
                  <div className="-mx-1 overflow-x-auto">
                    <table className="w-full min-w-[28rem] text-left text-sm">
                      <thead className="text-xs text-ink-500">
                        <tr className="border-b border-ink-200">
                          <th className="px-1 py-2 font-medium">{t("date")}</th>
                          <th className="px-1 py-2 text-right font-medium">{t("km")}</th>
                          <th className="px-1 py-2 pl-4 font-medium">{t("work")}</th>
                          {hasAmounts && <th className="px-1 py-2 text-right font-medium">{t("amount")}</th>}
                        </tr>
                      </thead>
                      <tbody>
                        {d.history.services.map((x, i) => (
                          <tr key={i} className="border-b border-ink-100 last:border-0">
                            <td className="px-1 py-2 whitespace-nowrap text-ink-700">{formatDate(x.date, locale)}</td>
                            <td className="px-1 py-2 text-right whitespace-nowrap text-ink-700 tabular-nums">
                              {x.km !== null ? formatNumber(x.km, locale) : "–"}
                            </td>
                            <td className="px-1 py-2 pl-4 text-ink-900">{workLabel(x)}</td>
                            {hasAmounts && (
                              <td className="px-1 py-2 text-right whitespace-nowrap tabular-nums">
                                {x.amount !== null ? formatChf(x.amount, locale) : ""}
                              </td>
                            )}
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                ) : (
                  <p className="text-sm text-ink-500">{t("servicesEmpty")}</p>
                )}
                {d.history.tires.length > 0 && (
                  <>
                    <h3 className="mt-5 mb-2 text-sm font-semibold text-ink-900">{t("tires")}</h3>
                    <ul className="space-y-1.5 text-sm text-ink-700" data-testid="shared-tires">
                      {d.history.tires.map((x, i) => {
                        const line = tireLines(x, locale, t, seasons.has(x.season) ? seasons(x.season) : x.season);
                        return (
                          <li key={i} className="flex items-start gap-2">
                            <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-brand-600" aria-hidden="true" />
                            <span>
                              {line.title}
                              {line.details && <span className="text-ink-500"> · {line.details}</span>}
                            </span>
                          </li>
                        );
                      })}
                    </ul>
                  </>
                )}
                {d.history.documents.length > 0 && (
                  <>
                    <h3 className="mt-5 mb-2 text-sm font-semibold text-ink-900">{t("documents")}</h3>
                    <ul className="space-y-1.5 text-sm text-ink-700">
                      {d.history.documents.map((x, i) => (
                        <li key={i} className="flex items-start gap-2">
                          <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-brand-600" aria-hidden="true" />
                          <span>
                            {x.title} ·{" "}
                            <span className="text-ink-500">
                              {docs.has(x.category) ? docs(x.category) : x.category} · {formatDate(x.date, locale)}
                            </span>
                          </span>
                        </li>
                      ))}
                    </ul>
                  </>
                )}
              </Section>
            )}

            {kmPoints.length >= 2 && (
              <Section title={t("odometerHistory")}>
                <LineChart points={kmPoints} ariaLabel={t("odometerHistory")} height={200} />
                <ChartTable caption={t("odometerHistory")} head={[t("date"), t("km")]} rows={kmPoints.map((p) => [p.xLabel, p.yText])} />
              </Section>
            )}

            {d.costs && (
              <Section title={t("costs")}>
                <dl className="grid gap-x-8 sm:grid-cols-2">
                  <div>
                    {d.costs.byCategory.map((c) => (
                      <Row key={c.category} label={costCats.has(c.category) ? costCats(c.category) : c.category} value={formatChf(c.total, locale)} />
                    ))}
                  </div>
                  <div>
                    <Row label={t("costsTotal")} value={formatChf(d.costs.total, locale)} />
                    {d.costs.perKm !== null && <Row label={t("costsPerKm")} value={formatChf(d.costs.perKm, locale)} />}
                  </div>
                </dl>
              </Section>
            )}

            <p className="text-xs leading-relaxed text-ink-500">{t("disclaimer", { brand: brand.name, domain: brand.domain })}</p>
            {!isOwner && cta("lg:hidden")}
          </div>
        </div>
      </Container>
    </div>
  );
}
