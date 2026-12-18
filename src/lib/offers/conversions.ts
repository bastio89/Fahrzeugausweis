import { timingSafeEqual } from "node:crypto";
import { and, eq, sql } from "drizzle-orm";
import { db, schema } from "@/lib/db";
import type { Partner } from "./partners";
import { sign } from "./signing";

export const CONVERSION_TYPES = ["lead", "sale"] as const;
export const CONVERSION_STATUSES = ["pending", "approved", "rejected", "paid"] as const;
export type ConversionType = (typeof CONVERSION_TYPES)[number];
export type ConversionStatus = (typeof CONVERSION_STATUSES)[number];

/** Common names networks use for the same status. */
const STATUS_ALIASES: Record<string, ConversionStatus> = {
  pending: "pending",
  open: "pending",
  new: "pending",
  approved: "approved",
  confirmed: "approved",
  accepted: "approved",
  rejected: "rejected",
  declined: "rejected",
  cancelled: "rejected",
  canceled: "rejected",
  paid: "paid",
};

/** The only parameters kept from a postback (no personal data). */
const RAW_KEYS = ["subid", "txid", "type", "status", "commission", "currency", "occurred_at"] as const;

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export type ConversionInput = {
  clickId: string | null;
  externalId: string;
  type: ConversionType;
  status: ConversionStatus;
  commissionChf: number | null;
  currency: string;
  amountOriginal: number | null;
  occurredAt: Date;
  raw: Record<string, string>;
};

export type ParseResult = { ok: true; value: ConversionInput } | { ok: false; error: string };

/**
 * Reads a postback or report row: subid (our click id), txid (the network's transaction
 * id), type, status, commission, currency, occurred_at. Amounts in another currency are
 * kept as such; only CHF goes into commission_chf.
 */
export function parseConversion(input: URLSearchParams | Record<string, string | undefined>, now = new Date()): ParseResult {
  const get = (k: string) => (input instanceof URLSearchParams ? input.get(k) : input[k])?.trim() ?? "";
  const externalId = get("txid");
  if (!/^[\w.:-]{1,100}$/.test(externalId)) return { ok: false, error: "txid" };

  const subid = get("subid");
  const typeRaw = get("type").toLowerCase() || "sale";
  if (!(CONVERSION_TYPES as readonly string[]).includes(typeRaw)) return { ok: false, error: "type" };
  const status = STATUS_ALIASES[get("status").toLowerCase() || "pending"];
  if (!status) return { ok: false, error: "status" };

  const currency = (get("currency") || "CHF").toUpperCase();
  if (!/^[A-Z]{3}$/.test(currency)) return { ok: false, error: "currency" };
  const commissionRaw = get("commission");
  let amount: number | null = null;
  if (commissionRaw) {
    amount = Number(commissionRaw.replace(",", "."));
    if (!Number.isFinite(amount) || amount < 0 || amount > 100_000) return { ok: false, error: "commission" };
    amount = Math.round(amount * 100) / 100;
  }

  let occurredAt = now;
  const occurred = get("occurred_at");
  if (occurred) {
    const d = new Date(occurred);
    if (Number.isNaN(d.getTime()) || d.getTime() > now.getTime() + 86_400_000 || d.getFullYear() < 2020) return { ok: false, error: "occurred_at" };
    occurredAt = d;
  }

  const raw: Record<string, string> = {};
  for (const k of RAW_KEYS) {
    const v = get(k);
    if (v) raw[k] = v.slice(0, 200);
  }
  return {
    ok: true,
    value: {
      clickId: UUID.test(subid) ? subid.toLowerCase() : null,
      externalId,
      type: typeRaw as ConversionType,
      status,
      commissionChf: currency === "CHF" ? amount : null,
      currency,
      amountOriginal: currency === "CHF" ? null : amount,
      occurredAt,
      raw,
    },
  };
}

/** The shared secret for postbacks of a partner. The mock partner has a derived one. */
export function postbackSecret(partner: Pick<Partner, "id" | "network">, env: NodeJS.ProcessEnv = process.env): string | null {
  const key = partner.id.toUpperCase().replace(/[^A-Z0-9]/g, "_");
  const configured = env[`OFFER_${key}_POSTBACK_SECRET`]?.trim();
  if (configured) return configured;
  return partner.network === "mock" ? sign("postback", partner.id) : null;
}

export function verifyPostbackSecret(partner: Pick<Partner, "id" | "network">, given: string | null | undefined): boolean {
  const expected = postbackSecret(partner);
  if (!expected || !given) return false;
  const a = Buffer.from(expected);
  const b = Buffer.from(given);
  return a.length === b.length && timingSafeEqual(a, b);
}

/**
 * Stores a conversion. The same transaction (partner + txid) updates instead of
 * duplicating; «paid» is final. A click id that does not belong to the partner is dropped,
 * the conversion is kept for the books.
 */
export async function upsertConversion(partnerId: string, c: ConversionInput): Promise<{ id: string; created: boolean }> {
  let clickId = c.clickId;
  if (clickId) {
    const [click] = await db
      .select({ id: schema.offerClick.id })
      .from(schema.offerClick)
      .where(and(eq(schema.offerClick.id, clickId), eq(schema.offerClick.partnerId, partnerId)))
      .limit(1);
    if (!click) clickId = null;
  }
  const t = schema.offerConversion;
  const [row] = await db
    .insert(t)
    .values({
      clickId,
      partnerId,
      externalId: c.externalId,
      type: c.type,
      status: c.status,
      commissionChf: c.commissionChf === null ? null : c.commissionChf.toFixed(2),
      currency: c.currency,
      amountOriginal: c.amountOriginal === null ? null : c.amountOriginal.toFixed(2),
      occurredAt: c.occurredAt,
      raw: c.raw,
    })
    .onConflictDoUpdate({
      target: [t.partnerId, t.externalId],
      set: {
        status: sql`case when ${t.status} = 'paid' then 'paid' else excluded.status end`,
        type: sql`excluded.type`,
        commissionChf: sql`coalesce(excluded.commission_chf, ${t.commissionChf})`,
        currency: sql`excluded.currency`,
        amountOriginal: sql`coalesce(excluded.amount_original, ${t.amountOriginal})`,
        clickId: sql`coalesce(${t.clickId}, excluded.click_id)`,
        raw: sql`excluded.raw`,
        updatedAt: new Date(),
      },
    })
    .returning({ id: t.id, created: sql<boolean>`(xmax = 0)` });
  return { id: row.id, created: Boolean(row.created) };
}
