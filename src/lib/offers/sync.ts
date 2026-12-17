import { parseConversion, upsertConversion } from "./conversions";
import { activePartner, type Partner } from "./partners";

/** Rows of a network report, with the same keys as a postback (subid, txid, status, …). */
export type ReportRow = Record<string, string | undefined>;

/** Accepts `[...]` or `{ conversions: [...] }`; values are turned into strings. */
export function parseReportBody(body: unknown): ReportRow[] {
  const list = Array.isArray(body) ? body : body && typeof body === "object" && Array.isArray((body as { conversions?: unknown }).conversions) ? (body as { conversions: unknown[] }).conversions : [];
  return list
    .filter((r): r is Record<string, unknown> => !!r && typeof r === "object" && !Array.isArray(r))
    .map((r) => Object.fromEntries(Object.entries(r).filter(([, v]) => typeof v === "string" || typeof v === "number").map(([k, v]) => [k, String(v)])));
}

/**
 * Generic report: GET OFFER_<ID>_REPORT_URL?since=… with OFFER_<ID>_REPORT_API_KEY as
 * bearer token, JSON rows as above. Network-specific adapters replace this in B6.
 */
async function fetchGenericReport(partner: Partner, since: Date, env: NodeJS.ProcessEnv): Promise<ReportRow[] | null> {
  const key = partner.id.toUpperCase().replace(/[^A-Z0-9]/g, "_");
  const url = env[`OFFER_${key}_REPORT_URL`]?.trim();
  const apiKey = env[`OFFER_${key}_REPORT_API_KEY`]?.trim();
  if (!url || !apiKey || !url.startsWith("https://")) return null;
  const u = new URL(url);
  u.searchParams.set("since", since.toISOString());
  const res = await fetch(u, { headers: { Authorization: `Bearer ${apiKey}`, Accept: "application/json" }, cache: "no-store", signal: AbortSignal.timeout(20_000) });
  if (!res.ok) throw new Error(`report ${res.status}`);
  return parseReportBody(await res.json());
}

export type SyncReport =
  | { partner: string | null; skipped: "no_partner" | "no_report_api" }
  | { partner: string; fetched: number; created: number; updated: number; invalid: number };

/** Daily reconciliation (cron /api/cron/offers-sync): statuses of the last 120 days. */
export async function syncConversions(now = new Date(), env: NodeJS.ProcessEnv = process.env, fetchReport = fetchGenericReport): Promise<SyncReport> {
  const partner = activePartner("car_insurance", env);
  if (!partner) return { partner: null, skipped: "no_partner" };
  const since = new Date(now.getTime() - 120 * 86_400_000);
  const rows = partner.network === "generic" ? await fetchReport(partner, since, env) : null;
  if (!rows) return { partner: partner.id, skipped: "no_report_api" };
  let created = 0;
  let updated = 0;
  let invalid = 0;
  for (const row of rows) {
    const parsed = parseConversion(row, now);
    if (!parsed.ok) {
      invalid++;
      continue;
    }
    const r = await upsertConversion(partner.id, parsed.value);
    if (r.created) created++;
    else updated++;
  }
  return { partner: partner.id, fetched: rows.length, created, updated, invalid };
}
