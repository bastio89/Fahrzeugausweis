import { sql } from "drizzle-orm";
import { db } from "@/lib/db";
import { addDays, todayIso } from "@/lib/utils";
import type { ConversionStatus, ConversionType } from "./conversions";

export type OfferStatsRow = {
  partnerId: string;
  placement: string;
  impressions: number;
  clicks: number;
  /** clicks / impressions; null without impressions */
  ctr: number | null;
  leads: number;
  sales: number;
  /** (leads + sales) / clicks; null without clicks */
  conversionRate: number | null;
};

export type OfferStats = {
  days: number;
  rows: OfferStatsRow[];
  totals: { impressions: number; clicks: number; leads: number; sales: number };
  /** Commission in CHF by status, conversions of the period. */
  commission: Record<ConversionStatus, number>;
  latest: {
    occurredAt: Date;
    partnerId: string;
    placement: string;
    type: ConversionType;
    status: ConversionStatus;
    commissionChf: number | null;
    currency: string | null;
    amountOriginal: number | null;
  }[];
};

const ratio = (a: number, b: number) => (b > 0 ? a / b : null);

/** Admin view of the partner offers (docs/AFFILIATE.md 5.7), without any personal data. */
export async function offerStats(days = 30, now = new Date()): Promise<OfferStats> {
  const since = new Date(now.getTime() - days * 86_400_000).toISOString();
  const sinceDay = addDays(todayIso(now), -days);
  const [impressions, clicks, conversions, commission, latest] = await Promise.all([
    db.execute<{ partner_id: string; placement: string; n: number }>(sql`
      select partner_id, placement, sum(count)::int as n from offer_impression_daily
      where day > ${sinceDay}::date group by 1, 2`),
    db.execute<{ partner_id: string; placement: string; n: number }>(sql`
      select partner_id, placement, count(*)::int as n from offer_click
      where created_at > ${since}::timestamptz group by 1, 2`),
    db.execute<{ partner_id: string; placement: string; leads: number; sales: number }>(sql`
      select c.partner_id, coalesce(k.placement, 'unknown') as placement,
        count(*) filter (where c.type = 'lead' and c.status <> 'rejected')::int as leads,
        count(*) filter (where c.type = 'sale' and c.status <> 'rejected')::int as sales
      from offer_conversion c left join offer_click k on k.id = c.click_id
      where c.occurred_at > ${since}::timestamptz group by 1, 2`),
    db.execute<{ status: ConversionStatus; chf: string | null }>(sql`
      select status, sum(commission_chf)::text as chf from offer_conversion
      where occurred_at > ${since}::timestamptz group by 1`),
    db.execute<{
      occurred_at: Date;
      partner_id: string;
      placement: string | null;
      type: ConversionType;
      status: ConversionStatus;
      commission_chf: string | null;
      currency: string | null;
      amount_original: string | null;
    }>(sql`
      select c.occurred_at, c.partner_id, k.placement, c.type, c.status, c.commission_chf, c.currency, c.amount_original
      from offer_conversion c left join offer_click k on k.id = c.click_id
      order by c.occurred_at desc limit 20`),
  ]);

  const byKey = new Map<string, OfferStatsRow>();
  const row = (partnerId: string, placement: string) => {
    const key = `${partnerId}|${placement}`;
    let r = byKey.get(key);
    if (!r) {
      r = { partnerId, placement, impressions: 0, clicks: 0, ctr: null, leads: 0, sales: 0, conversionRate: null };
      byKey.set(key, r);
    }
    return r;
  };
  for (const r of impressions) row(r.partner_id, r.placement).impressions = Number(r.n);
  for (const r of clicks) row(r.partner_id, r.placement).clicks = Number(r.n);
  for (const r of conversions) {
    const x = row(r.partner_id, r.placement);
    x.leads = Number(r.leads);
    x.sales = Number(r.sales);
  }
  const rows = [...byKey.values()]
    .map((r) => ({ ...r, ctr: ratio(r.clicks, r.impressions), conversionRate: ratio(r.leads + r.sales, r.clicks) }))
    .sort((a, b) => a.partnerId.localeCompare(b.partnerId) || b.clicks - a.clicks);
  const sum = (k: "impressions" | "clicks" | "leads" | "sales") => rows.reduce((n, r) => n + r[k], 0);
  const money: Record<ConversionStatus, number> = { pending: 0, approved: 0, rejected: 0, paid: 0 };
  for (const r of commission) if (r.status in money) money[r.status] = Number(r.chf ?? 0);

  return {
    days,
    rows,
    totals: { impressions: sum("impressions"), clicks: sum("clicks"), leads: sum("leads"), sales: sum("sales") },
    commission: money,
    latest: latest.map((r) => ({
      occurredAt: new Date(r.occurred_at),
      partnerId: r.partner_id,
      placement: r.placement ?? "unknown",
      type: r.type,
      status: r.status,
      commissionChf: r.commission_chf === null ? null : Number(r.commission_chf),
      currency: r.currency,
      amountOriginal: r.amount_original === null ? null : Number(r.amount_original),
    })),
  };
}

/** All conversions for the accounting (CSV), without personal data. */
export async function conversionsForExport() {
  return db.execute<{
    occurred_at: Date;
    partner_id: string;
    external_id: string;
    type: string;
    status: string;
    commission_chf: string | null;
    currency: string | null;
    amount_original: string | null;
    placement: string | null;
    click_date: Date | null;
    updated_at: Date;
  }>(sql`
    select c.occurred_at, c.partner_id, c.external_id, c.type, c.status, c.commission_chf, c.currency, c.amount_original,
      k.placement, k.created_at as click_date, c.updated_at
    from offer_conversion c left join offer_click k on k.id = c.click_id
    order by c.occurred_at`);
}
