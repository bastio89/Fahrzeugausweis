import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { CheckCircle2, CircleSlash } from "lucide-react";
import { requireUser, isAdmin } from "@/lib/session";
import { PageTitle } from "@/components/app/page-title";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { StatTile } from "@/components/logbook/stat-tile";
import { ColumnChart } from "@/components/charts/column-chart";
import { ChartTable } from "@/components/charts/chart-table";
import { BarList } from "@/components/charts/bar-list";
import { adminOverview, latestContactMessages, latestUsers, scanStats, systemStatus } from "@/lib/admin/stats";
import { offerStats } from "@/lib/offers/stats";
import { buttonClasses } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { REGISTRATION_FIELDS, type Localized } from "@/lib/registration/fields";
import { formatBytes, formatChf, formatDate, formatNumber, localeTag } from "@/lib/utils";

export const dynamic = "force-dynamic";

export async function generateMetadata({ params }: PageProps<"/[locale]/app/admin">): Promise<Metadata> {
  const { locale } = await params;
  const t = await getTranslations({ locale, namespace: "admin" });
  return { title: t("title") };
}

const SCAN_STATUSES = ["processing", "done", "confirmed", "discarded", "failed"] as const;

function pct(value: number | null, locale: string) {
  return value === null ? "–" : new Intl.NumberFormat(localeTag(locale), { style: "percent", maximumFractionDigits: 1 }).format(value);
}

function usd(value: number, locale: string, digits = 4) {
  return new Intl.NumberFormat(localeTag(locale), { style: "currency", currency: "USD", maximumFractionDigits: digits }).format(value);
}

function Flag({ ok, label, value }: { ok: boolean; label: string; value: string }) {
  return (
    <li className="flex items-start justify-between gap-3 border-b border-ink-100 py-2 text-sm last:border-0">
      <span className="text-ink-700">{label}</span>
      <span className={`flex items-center gap-1.5 text-right ${ok ? "text-emerald-800" : "text-ink-500"}`}>
        {ok ? <CheckCircle2 className="h-4 w-4 shrink-0" aria-hidden="true" /> : <CircleSlash className="h-4 w-4 shrink-0" aria-hidden="true" />}
        {value}
      </span>
    </li>
  );
}

export default async function AdminPage({ params }: PageProps<"/[locale]/app/admin">) {
  const { locale } = await params;
  setRequestLocale(locale);
  const user = await requireUser(locale);
  if (!isAdmin(user)) notFound();

  const t = await getTranslations("admin");
  const p = await getTranslations("pricing");
  const [overview, scans, receipts, users, messages, offers] = await Promise.all([
    adminOverview(),
    scanStats(30),
    scanStats(30, new Date(), "receipt"),
    latestUsers(20),
    latestContactMessages(10),
    offerStats(30),
  ]);
  const sys = systemStatus();
  const loc = locale as keyof Localized;
  const fieldLabel = (nr: string) => REGISTRATION_FIELDS.find((f) => f.nr === nr)?.label[loc] ?? "";
  const days = scans.perDay.map((d) => {
    const date = new Date(`${d.day}T12:00:00Z`);
    return {
      key: d.day,
      label: new Intl.DateTimeFormat(localeTag(locale), { day: "numeric", timeZone: "UTC" }).format(date),
      longLabel: formatDate(d.day, locale),
      value: d.count,
      valueText: formatNumber(d.count, locale),
    };
  });
  const tokens = scans.tokens.input + scans.tokens.output;

  return (
    <div className="space-y-6">
      <PageTitle title={t("title")} subtitle={t("subtitle")} />

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatTile
          testId="admin-users"
          label={t("users")}
          value={formatNumber(overview.users.total, locale)}
          hint={t("usersHint", { verified: overview.users.verified, new7: overview.users.new7 })}
        />
        <StatTile
          testId="admin-paying"
          label={t("paying")}
          value={formatNumber(overview.paying, locale)}
          hint={t("payingHint", { pastDue: overview.pastDue, canceling: overview.canceling })}
        />
        <StatTile testId="admin-mrr" label={t("mrr")} value={formatChf(overview.mrrChf, locale)} hint={t("mrrHint")} />
        <StatTile
          testId="admin-vehicles"
          label={t("vehicles")}
          value={formatNumber(overview.vehicles, locale)}
          hint={t("vehiclesHint", { documents: overview.documents.count, size: formatBytes(overview.documents.bytes, locale), overdue: overview.reminders.overdue })}
        />
      </div>

      <Card>
        <CardHeader>
          <CardTitle>{t("scansTitle", { days: scans.days })}</CardTitle>
          <CardDescription>{t("scansHint")}</CardDescription>
        </CardHeader>
        <CardContent className="space-y-6">
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-5">
            <StatTile testId="admin-scans" label={t("scans")} value={formatNumber(scans.total, locale)} hint={t("confirmedHint", { count: scans.confirmed })} />
            <StatTile label={t("scanSuccess")} value={pct(scans.successRate, locale)} hint={t("scanSuccessHint")} />
            <StatTile
              testId="admin-without-ai"
              label={t("withoutAi")}
              value={pct(scans.withoutAi.rate, locale)}
              hint={t("withoutAiHint", { count: scans.withoutAi.count })}
            />
            <StatTile
              testId="admin-corrections"
              label={t("avgCorrections")}
              value={scans.avgCorrections === null ? "–" : formatNumber(scans.avgCorrections, locale, 2)}
              hint={t("avgCorrectionsHint")}
            />
            <StatTile
              label={t("avgCost")}
              value={scans.avgCostUsd === null ? "–" : usd(scans.avgCostUsd, locale)}
              hint={
                sys.aiPriced
                  ? t("avgCostHint", { total: usd(scans.costUsd, locale, 2), tokens: formatNumber(tokens, locale) })
                  : t("costUnknown")
              }
            />
          </div>

          <div className="grid gap-8 lg:grid-cols-2">
            <div>
              <h3 className="text-sm font-semibold text-ink-900">{t("scansPerDay")}</h3>
              {scans.total > 0 ? (
                <>
                  <ColumnChart data={days} ariaLabel={t("scansPerDayAria", { days: scans.days })} height={180} />
                  <ChartTable caption={t("scansPerDay")} head={[t("day"), t("count")]} rows={days.map((d) => [d.longLabel, d.valueText])} />
                </>
              ) : (
                <p className="mt-2 text-sm text-ink-500">{t("noData")}</p>
              )}
            </div>
            <div data-testid="admin-field-corrections">
              <h3 className="text-sm font-semibold text-ink-900">{t("fieldCorrections")}</h3>
              <p className="mt-1 text-xs text-ink-500">{t("fieldCorrectionsHint")}</p>
              <div className="mt-3">
                {scans.fieldCorrections.length ? (
                  <BarList
                    ariaLabel={t("fieldCorrections")}
                    items={scans.fieldCorrections.map((f) => ({
                      key: f.field,
                      label: t("fieldLabel", { nr: f.field, label: fieldLabel(f.field) }),
                      value: f.rate,
                      valueText: `${pct(f.rate, locale)} · ${formatNumber(f.count, locale)}`,
                    }))}
                  />
                ) : (
                  <p className="text-sm text-ink-500">{t("noCorrections")}</p>
                )}
              </div>
            </div>
          </div>

          <div className="grid gap-8 md:grid-cols-3">
            <div>
              <h3 className="text-sm font-semibold text-ink-900">{t("byStatus")}</h3>
              <ul className="mt-2 text-sm">
                {SCAN_STATUSES.map((s) => (
                  <li key={s} className="flex justify-between border-b border-ink-100 py-1.5 last:border-0">
                    <span className="text-ink-700">{t(`status_${s}`)}</span>
                    <span className="tabular-nums">{formatNumber(scans.byStatus[s] ?? 0, locale)}</span>
                  </li>
                ))}
              </ul>
            </div>
            <div>
              <h3 className="text-sm font-semibold text-ink-900">{t("models")}</h3>
              <ul className="mt-2 text-sm">
                {scans.models.length ? (
                  scans.models.map((m) => (
                    <li key={`${m.provider}-${m.model}`} className="flex justify-between gap-3 border-b border-ink-100 py-1.5 last:border-0">
                      <span className="min-w-0 break-words text-ink-700">
                        {m.provider}
                        {m.model ? ` · ${m.model}` : ""}
                      </span>
                      <span className="tabular-nums">{formatNumber(m.count, locale)}</span>
                    </li>
                  ))
                ) : (
                  <li className="text-ink-500">{t("noData")}</li>
                )}
              </ul>
              <p className="mt-2 text-xs text-ink-500">{t("avgDuration", { seconds: formatNumber((scans.avgDurationMs ?? 0) / 1000, locale, 1) })}</p>
            </div>
            <div>
              <h3 className="text-sm font-semibold text-ink-900">{t("errors")}</h3>
              <ul className="mt-2 text-sm">
                {scans.errors.length ? (
                  scans.errors.map((e) => (
                    <li key={e.error} className="flex justify-between gap-3 border-b border-ink-100 py-1.5 last:border-0">
                      <code className="min-w-0 break-all text-xs text-ink-700">{e.error}</code>
                      <span className="tabular-nums">{formatNumber(e.count, locale)}</span>
                    </li>
                  ))
                ) : (
                  <li className="text-ink-500">{t("noErrors")}</li>
                )}
              </ul>
            </div>
          </div>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>{t("receiptsTitle", { days: receipts.days })}</CardTitle>
          <CardDescription>{t("receiptsHint")}</CardDescription>
        </CardHeader>
        <CardContent>
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-5">
            <StatTile testId="admin-receipts" label={t("scans")} value={formatNumber(receipts.total, locale)} hint={t("confirmedHint", { count: receipts.confirmed })} />
            <StatTile label={t("scanSuccess")} value={pct(receipts.successRate, locale)} hint={t("scanSuccessHint")} />
            <StatTile label={t("withoutAi")} value={pct(receipts.withoutAi.rate, locale)} hint={t("withoutAiHint", { count: receipts.withoutAi.count })} />
            <StatTile
              label={t("avgCorrections")}
              value={receipts.avgCorrections === null ? "–" : formatNumber(receipts.avgCorrections, locale, 2)}
              hint={
                receipts.fieldCorrections.length
                  ? receipts.fieldCorrections
                      .slice(0, 3)
                      .map((f) => `${t(`receiptField.${f.field}` as "receiptField.total")} ${pct(f.rate, locale)}`)
                      .join(" · ")
                  : t("avgCorrectionsHint")
              }
            />
            <StatTile label={t("avgCost")} value={receipts.avgCostUsd === null ? "–" : usd(receipts.avgCostUsd, locale)} hint={sys.aiPriced ? undefined : t("costUnknown")} />
          </div>
        </CardContent>
      </Card>

      <div className="grid items-start gap-6 lg:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle>{t("plans")}</CardTitle>
          </CardHeader>
          <CardContent>
            {overview.plans.length ? (
              <table className="w-full text-left text-sm" data-testid="admin-plans">
                <thead>
                  <tr className="border-b border-ink-200 text-xs text-ink-500">
                    <th className="py-1.5 font-medium">{t("plan")}</th>
                    <th className="py-1.5 font-medium">{t("interval")}</th>
                    <th className="py-1.5 text-right font-medium">{t("count")}</th>
                  </tr>
                </thead>
                <tbody>
                  {overview.plans.map((row) => (
                    <tr key={`${row.plan}-${row.interval}`} className="border-b border-ink-100">
                      <td className="py-1.5">{p(row.plan)}</td>
                      <td className="py-1.5">{row.interval === "year" ? p("yearly") : row.interval === "month" ? p("monthly") : "–"}</td>
                      <td className="py-1.5 text-right tabular-nums">{formatNumber(row.count, locale)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            ) : (
              <p className="text-sm text-ink-500">{t("noData")}</p>
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>{t("system")}</CardTitle>
            <CardDescription>{t("systemHint")}</CardDescription>
          </CardHeader>
          <CardContent>
            <ul data-testid="admin-system">
              <Flag
                ok={sys.ai !== "mock" && sys.aiNamed}
                label={t("sys_ai")}
                value={sys.ai === "mock" ? t("mock") : sys.ai === "none" ? t("aiNone") : sys.aiNamed ? sys.ai : `${sys.ai} · ${t("aiUnnamed")}`}
              />
              <Flag ok={sys.aiPriced} label={t("sys_aiPriced")} value={sys.aiPriced ? t("active") : t("notSet")} />
              <Flag ok={sys.storage === "s3"} label={t("sys_storage")} value={sys.storage === "s3" ? "S3" : t("local")} />
              <Flag ok={sys.email === "smtp"} label={t("sys_email")} value={sys.email === "smtp" ? "SMTP" : t("console")} />
              <Flag
                ok={sys.billing === "beta" || (sys.billing === "stripe" && sys.stripeReady)}
                label={t("sys_billing")}
                value={sys.billing === "mock" ? t("mock") : sys.billing === "beta" ? t("beta") : sys.stripeReady ? "Stripe" : t("incomplete")}
              />
              <Flag ok={sys.push} label={t("sys_push")} value={sys.push ? t("active") : t("notSet")} />
              <Flag ok={sys.cron} label={t("sys_cron")} value={sys.cron ? t("active") : t("notSet")} />
              <Flag ok={sys.errorWebhook} label={t("sys_errorWebhook")} value={sys.errorWebhook ? t("active") : t("notSet")} />
              <Flag ok={sys.encryptionKey} label={t("sys_encryption")} value={sys.encryptionKey ? t("active") : t("notSet")} />
              <Flag
                ok={sys.offers !== "off" && sys.offers !== "no_partner" && sys.offers !== "mock"}
                label={t("sys_offers")}
                value={sys.offers === "off" ? t("offersOff") : sys.offers === "no_partner" ? t("offersNoPartner") : sys.offers === "mock" ? t("mock") : sys.offers}
              />
            </ul>
          </CardContent>
        </Card>
      </div>

      <Card data-testid="admin-offers">
        <CardHeader className="flex-row flex-wrap items-start justify-between gap-3">
          <div className="space-y-1.5">
            <CardTitle>{t("offersTitle", { days: offers.days })}</CardTitle>
            <CardDescription>{t("offersHint")}</CardDescription>
          </div>
          <a href="/api/admin/offers" className={buttonClasses("outline", "sm")} download>
            {t("offersCsv")}
          </a>
        </CardHeader>
        <CardContent className="space-y-6">
          <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
            <StatTile
              label={t("offersClicks")}
              value={formatNumber(offers.totals.clicks, locale)}
              hint={t("offersClicksHint", {
                impressions: formatNumber(offers.totals.impressions, locale),
                ctr: pct(offers.totals.impressions ? offers.totals.clicks / offers.totals.impressions : null, locale),
              })}
            />
            <StatTile
              label={t("offersConversions")}
              value={formatNumber(offers.totals.sales + offers.totals.leads, locale)}
              hint={t("offersConversionsHint", { sales: offers.totals.sales, leads: offers.totals.leads })}
            />
            <StatTile
              testId="admin-offers-pending"
              label={t("offersPending")}
              value={formatChf(offers.commission.pending, locale)}
              hint={t("offersRejectedHint", { amount: formatChf(offers.commission.rejected, locale) })}
            />
            <StatTile
              label={t("offersApproved")}
              value={formatChf(offers.commission.approved + offers.commission.paid, locale)}
              hint={t("offersPaidHint", { amount: formatChf(offers.commission.paid, locale) })}
            />
          </div>
          {offers.rows.length ? (
            <div className="relative overflow-x-auto">
              <table className="w-full min-w-[40rem] text-left text-sm" data-testid="admin-offers-table">
                <thead>
                  <tr className="border-b border-ink-200 text-xs text-ink-500">
                    <th className="py-1.5 pr-3 font-medium">{t("offersPartner")}</th>
                    <th className="py-1.5 pr-3 font-medium">{t("offersPlacement")}</th>
                    <th className="py-1.5 pr-3 text-right font-medium">{t("offersImpressions")}</th>
                    <th className="py-1.5 pr-3 text-right font-medium">{t("offersClicks")}</th>
                    <th className="py-1.5 pr-3 text-right font-medium">{t("offersCtr")}</th>
                    <th className="py-1.5 pr-3 text-right font-medium">{t("offersLeads")}</th>
                    <th className="py-1.5 pr-3 text-right font-medium">{t("offersSales")}</th>
                    <th className="py-1.5 text-right font-medium">{t("offersConversionRate")}</th>
                  </tr>
                </thead>
                <tbody>
                  {offers.rows.map((r) => (
                    <tr key={`${r.partnerId}-${r.placement}`} className="border-b border-ink-100">
                      <td className="py-1.5 pr-3">{r.partnerId}</td>
                      <td className="py-1.5 pr-3">{t(`placement_${r.placement}` as never)}</td>
                      <td className="py-1.5 pr-3 text-right tabular-nums">{formatNumber(r.impressions, locale)}</td>
                      <td className="py-1.5 pr-3 text-right tabular-nums">{formatNumber(r.clicks, locale)}</td>
                      <td className="py-1.5 pr-3 text-right tabular-nums">{pct(r.ctr, locale)}</td>
                      <td className="py-1.5 pr-3 text-right tabular-nums">{formatNumber(r.leads, locale)}</td>
                      <td className="py-1.5 pr-3 text-right tabular-nums">{formatNumber(r.sales, locale)}</td>
                      <td className="py-1.5 text-right tabular-nums">{pct(r.conversionRate, locale)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          ) : (
            <p className="text-sm text-ink-500">{t("noData")}</p>
          )}
          <div>
            <h3 className="text-sm font-semibold text-ink-900">{t("offersLatest")}</h3>
            {offers.latest.length ? (
              <ul className="mt-2 text-sm" data-testid="admin-offers-latest">
                {offers.latest.map((c, i) => (
                  <li key={i} className="flex flex-wrap justify-between gap-x-4 gap-y-1 border-b border-ink-100 py-1.5 last:border-0">
                    <span className="text-ink-700">
                      {formatDate(c.occurredAt, locale)} · {c.partnerId} · {t(`placement_${c.placement}` as never)} · {t(`conversion_${c.type}`)}
                    </span>
                    <span className="tabular-nums">
                      {c.commissionChf !== null
                        ? formatChf(c.commissionChf, locale)
                        : c.amountOriginal !== null
                          ? `${c.currency} ${formatNumber(c.amountOriginal, locale, 2)}`
                          : "–"}{" "}
                      · {t(`conversionStatus_${c.status}`)}
                    </span>
                  </li>
                ))}
              </ul>
            ) : (
              <p className="mt-2 text-sm text-ink-500">{t("noData")}</p>
            )}
          </div>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>{t("latestUsers")}</CardTitle>
        </CardHeader>
        <CardContent>
          <div className="relative overflow-x-auto">
            <table className="w-full min-w-[36rem] text-left text-sm" data-testid="admin-latest-users">
              <thead>
                <tr className="border-b border-ink-200 text-xs text-ink-500">
                  <th className="py-1.5 pr-3 font-medium">{t("email")}</th>
                  <th className="py-1.5 pr-3 font-medium">{t("registered")}</th>
                  <th className="py-1.5 pr-3 font-medium">{t("plan")}</th>
                  <th className="py-1.5 pr-3 text-right font-medium">{t("vehicles")}</th>
                  <th className="py-1.5 text-right font-medium">{t("verified")}</th>
                </tr>
              </thead>
              <tbody>
                {users.map((u) => (
                  <tr key={u.id} className="border-b border-ink-100">
                    <td className="max-w-64 truncate py-1.5 pr-3" title={u.email}>
                      {u.email}
                    </td>
                    <td className="py-1.5 pr-3 whitespace-nowrap">{formatDate(u.createdAt, locale)}</td>
                    <td className="py-1.5 pr-3">{p(u.plan as "free" | "plus" | "pro")}</td>
                    <td className="py-1.5 pr-3 text-right tabular-nums">{formatNumber(u.vehicles, locale)}</td>
                    <td className="py-1.5 text-right">{u.emailVerified ? t("yes") : t("no")}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>{t("messages")}</CardTitle>
          <CardDescription>{t("messagesHint")}</CardDescription>
        </CardHeader>
        <CardContent>
          {messages.length ? (
            <ul className="space-y-4" data-testid="admin-messages">
              {messages.map((m) => (
                <li key={m.id} className="border-b border-ink-100 pb-4 last:border-0 last:pb-0" data-priority={m.priority ? "true" : undefined}>
                  <p className="flex flex-wrap items-center gap-2 text-sm font-medium text-ink-900">
                    {m.priority && <Badge tone="warning">{t("messagePriority")}</Badge>}
                    <span>
                      {m.name} · <a className="text-brand-700 hover:underline" href={`mailto:${m.email}`}>{m.email}</a>
                    </span>
                  </p>
                  <p className="text-xs text-ink-500">
                    {formatDate(m.createdAt, locale)}
                    {m.plan && ` · ${t("messagePlan", { plan: m.plan })}`}
                  </p>
                  <p className="mt-1 whitespace-pre-line break-words text-sm text-ink-700">{m.message}</p>
                </li>
              ))}
            </ul>
          ) : (
            <p className="text-sm text-ink-500">{t("noData")}</p>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
