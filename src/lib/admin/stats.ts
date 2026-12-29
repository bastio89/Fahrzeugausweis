import { sql } from "drizzle-orm";
import { db } from "@/lib/db";
import { PLANS, isPlanId, type BillingInterval, type PlanId } from "@/lib/plans";
import { brand } from "@/config/brand";
import { billingMode, isStripeConfigured } from "@/lib/billing";
import { withBetaPlan } from "@/lib/billing/mode";
import { isPushConfigured } from "@/lib/push";
import { aiMode } from "@/lib/scan/ai-mode";
import { offersEnabled } from "@/lib/offers/config";
import { activePartner } from "@/lib/offers/partners";

const ENTITLED = sql`(s.status in ('active', 'trialing', 'past_due') or (s.status = 'canceled' and s.current_period_end > now()))`;

export type AdminOverview = {
  users: { total: number; verified: number; new7: number; new30: number; twoFactor: number };
  plans: { plan: PlanId; interval: BillingInterval | null; count: number }[];
  paying: number;
  pastDue: number;
  canceling: number;
  /** Monthly recurring revenue in CHF, yearly plans spread over 12 months. Estimate from list prices. */
  mrrChf: number;
  vehicles: number;
  documents: { count: number; bytes: number };
  reminders: { open: number; overdue: number };
};

export async function adminOverview(): Promise<AdminOverview> {
  const [u] = await db.execute<{ total: number; verified: number; new7: number; new30: number; two_factor: number }>(sql`
    select count(*)::int as total,
      count(*) filter (where email_verified)::int as verified,
      count(*) filter (where created_at > now() - interval '7 days')::int as new7,
      count(*) filter (where created_at > now() - interval '30 days')::int as new30,
      count(*) filter (where two_factor_enabled)::int as two_factor
    from "user"`);
  const planRows = await db.execute<{ plan: PlanId; interval: BillingInterval | null; count: number }>(sql`
    select s.plan, s.interval, count(*)::int as count from subscription s
    where s.plan <> 'free' and ${ENTITLED}
    group by s.plan, s.interval order by s.plan, s.interval`);
  const [b] = await db.execute<{ past_due: number; canceling: number }>(sql`
    select count(*) filter (where s.status = 'past_due')::int as past_due,
      count(*) filter (where s.cancel_at_period_end and ${ENTITLED})::int as canceling
    from subscription s where s.plan <> 'free'`);
  const [v] = await db.execute<{ n: number }>(sql`select count(*)::int as n from vehicle`);
  const [d] = await db.execute<{ n: number; bytes: number }>(sql`
    select count(*)::int as n, coalesce(sum(size_bytes), 0)::bigint as bytes from document`);
  const [r] = await db.execute<{ open: number; overdue: number }>(sql`
    select count(*) filter (where status = 'open')::int as open,
      count(*) filter (where status = 'open' and due_date < current_date)::int as overdue
    from reminder`);

  const plans = planRows.map((p) => ({ plan: p.plan, interval: p.interval, count: Number(p.count) }));
  const mrrChf = plans.reduce((sum, p) => {
    const def = PLANS[p.plan];
    if (!def) return sum;
    return sum + p.count * (p.interval === "year" ? def.priceYearly / 12 : def.priceMonthly);
  }, 0);
  const paid = plans.reduce((sum, p) => sum + p.count, 0);

  return {
    users: { total: u.total, verified: u.verified, new7: u.new7, new30: u.new30, twoFactor: u.two_factor },
    plans,
    paying: paid,
    pastDue: b?.past_due ?? 0,
    canceling: b?.canceling ?? 0,
    mrrChf: Math.round(mrrChf * 100) / 100,
    vehicles: v.n,
    documents: { count: d.n, bytes: Number(d.bytes) },
    reminders: { open: r.open, overdue: r.overdue },
  };
}

export type ScanStats = {
  days: number;
  total: number;
  byStatus: Record<string, number>;
  /** Share of finished scans (confirmed, discarded, done) among all that reached the model. */
  successRate: number | null;
  avgDurationMs: number | null;
  costUsd: number;
  avgCostUsd: number | null;
  tokens: { input: number; output: number };
  confirmed: number;
  avgCorrections: number | null;
  /** Share of confirmed scans in which the field was corrected. */
  fieldCorrections: { field: string; count: number; rate: number }[];
  perDay: { day: string; count: number }[];
  models: { provider: string; model: string | null; count: number }[];
  errors: { error: string; count: number }[];
  /** Finished scans read on the device only (OCR), without AI; rate among finished scans. */
  withoutAi: { count: number; rate: number | null };
};

export async function scanStats(days = 30, now = new Date(), kind: "registration" | "receipt" = "registration"): Promise<ScanStats> {
  const sinceDate = new Date(now.getTime() - days * 86_400_000);
  // postgres.js does not serialize Date objects in raw SQL fragments.
  const since = sinceDate.toISOString();
  const until = now.toISOString();
  const statusRows = await db.execute<{ status: string; n: number }>(sql`
    select status, count(*)::int as n from scan_job where created_at >= ${since}::timestamptz and kind = ${kind} group by status`);
  const byStatus = Object.fromEntries(statusRows.map((s) => [s.status, Number(s.n)]));
  const total = Object.values(byStatus).reduce((a, b) => a + b, 0);

  const [agg] = await db.execute<{ avg_ms: number | null; cost: string | null; costed: number; tin: number; tout: number }>(sql`
    select avg(duration_ms) filter (where status <> 'processing')::int as avg_ms,
      coalesce(sum(cost_usd), 0)::text as cost,
      count(cost_usd)::int as costed,
      coalesce(sum(input_tokens), 0)::bigint as tin,
      coalesce(sum(output_tokens), 0)::bigint as tout
    from scan_job where created_at >= ${since}::timestamptz and kind = ${kind}`);

  const [corr] = await db.execute<{ confirmed: number; avg: number | null }>(sql`
    select count(*)::int as confirmed, avg(coalesce(jsonb_array_length(corrections), 0))::float as avg
    from scan_job where created_at >= ${since}::timestamptz and kind = ${kind} and status = 'confirmed'`);
  const fieldRows = await db.execute<{ field: string; n: number }>(sql`
    select f as field, count(*)::int as n
    from scan_job, jsonb_array_elements_text(coalesce(corrections, '[]'::jsonb)) as f
    where created_at >= ${since}::timestamptz and kind = ${kind} and status = 'confirmed'
    group by f order by n desc, f limit 20`);

  const dayRows = await db.execute<{ day: string; n: number }>(sql`
    select to_char(d, 'YYYY-MM-DD') as day, coalesce(c.n, 0)::int as n
    from generate_series((${since}::timestamptz at time zone 'Europe/Zurich')::date + 1, (${until}::timestamptz at time zone 'Europe/Zurich')::date, interval '1 day') as d
    left join (
      select (created_at at time zone 'Europe/Zurich')::date as day, count(*) as n
      from scan_job where created_at >= ${since}::timestamptz and kind = ${kind} group by 1
    ) c on c.day = d::date
    order by d`);

  const modelRows = await db.execute<{ provider: string; model: string | null; n: number }>(sql`
    select provider, model, count(*)::int as n from scan_job where created_at >= ${since}::timestamptz and kind = ${kind}
    group by provider, model order by n desc limit 5`);
  const [ocr] = await db.execute<{ n: number }>(sql`
    select count(*)::int as n from scan_job
    where created_at >= ${since}::timestamptz and kind = ${kind} and provider = 'ocr' and status in ('done', 'confirmed', 'discarded')`);
  const errorRows = await db.execute<{ error: string; n: number }>(sql`
    select error, count(*)::int as n from scan_job
    where created_at >= ${since}::timestamptz and kind = ${kind} and status = 'failed' and error is not null
    group by error order by n desc limit 5`);

  const reached = total - (byStatus.processing ?? 0);
  const succeeded = (byStatus.confirmed ?? 0) + (byStatus.discarded ?? 0) + (byStatus.done ?? 0);
  const cost = Number(agg?.cost ?? 0);
  const confirmed = Number(corr?.confirmed ?? 0);

  return {
    days,
    total,
    byStatus,
    successRate: reached > 0 ? succeeded / reached : null,
    avgDurationMs: agg?.avg_ms ?? null,
    costUsd: cost,
    avgCostUsd: agg?.costed ? cost / agg.costed : null,
    tokens: { input: Number(agg?.tin ?? 0), output: Number(agg?.tout ?? 0) },
    confirmed,
    avgCorrections: confirmed > 0 ? Number(corr.avg ?? 0) : null,
    fieldCorrections: fieldRows.map((f) => ({ field: f.field, count: Number(f.n), rate: confirmed ? Number(f.n) / confirmed : 0 })),
    perDay: dayRows.map((d) => ({ day: d.day, count: Number(d.n) })),
    models: modelRows.map((m) => ({ provider: m.provider, model: m.model, count: Number(m.n) })),
    errors: errorRows.map((e) => ({ error: e.error, count: Number(e.n) })),
    withoutAi: { count: Number(ocr?.n ?? 0), rate: succeeded > 0 ? Number(ocr?.n ?? 0) / succeeded : null },
  };
}

export type AdminUserRow = {
  id: string;
  email: string;
  createdAt: Date;
  emailVerified: boolean;
  plan: string;
  vehicles: number;
};

export async function latestUsers(limit = 20): Promise<AdminUserRow[]> {
  const rows = await db.execute<{ id: string; email: string; created_at: Date; email_verified: boolean; plan: string | null; vehicles: number }>(sql`
    select u.id, u.email, u.created_at, u.email_verified,
      case when s.plan <> 'free' and ${ENTITLED} then s.plan else 'free' end as plan,
      (select count(*)::int from vehicle v where v.user_id = u.id) as vehicles
    from "user" u left join subscription s on s.user_id = u.id
    order by u.created_at desc limit ${limit}`);
  return rows.map((r) => ({
    id: r.id,
    email: r.email,
    createdAt: new Date(r.created_at),
    emailVerified: r.email_verified,
    plan: withBetaPlan(isPlanId(r.plan) ? r.plan : "free"),
    vehicles: Number(r.vehicles),
  }));
}

export async function latestContactMessages(limit = 10) {
  const rows = await db.execute<{ id: string; name: string; email: string; message: string; plan: string | null; priority: boolean; created_at: Date }>(sql`
    select id, name, email, message, plan, priority, created_at from contact_message order by created_at desc limit ${limit}`);
  return rows.map((r) => ({ ...r, createdAt: new Date(r.created_at) }));
}

/** Which integrations are active. Names and modes only, never secrets. */
export function systemStatus() {
  const cron = process.env.CRON_SECRET;
  const partner = activePartner();
  const ai = aiMode();
  return {
    /** off | no_partner | mock | <partner id> */
    offers: !offersEnabled() ? "off" : !partner ? "no_partner" : partner.network === "mock" ? "mock" : partner.id,
    ai: ai === "openai" ? `openai-kompatibel · ${process.env.AI_MODEL || "?"}` : ai,
    /** The privacy policy names the AI provider (brand.processors.ai); not needed without AI. */
    aiNamed: ai !== "openai" || !!brand.processors.ai,
    aiPriced: !!(Number(process.env.AI_PRICE_INPUT_PER_1M) || Number(process.env.AI_PRICE_OUTPUT_PER_1M)),
    storage: process.env.STORAGE_DRIVER === "s3" ? "s3" : "local",
    email: process.env.EMAIL_DRIVER === "smtp" ? "smtp" : "console",
    billing: billingMode(),
    stripeReady: isStripeConfigured(),
    push: isPushConfigured(),
    cron: !!cron && cron !== "change-me",
    errorWebhook: !!process.env.ERROR_WEBHOOK_URL,
    encryptionKey: !!process.env.DATA_ENCRYPTION_KEY,
  };
}
