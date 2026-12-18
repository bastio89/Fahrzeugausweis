import { sql } from "drizzle-orm";
import { db } from "@/lib/db";
import { purgeRateLimits } from "@/lib/rate-limit";
import { storage, UPLOADS_PREFIX } from "@/lib/storage";

const HOUR = 3_600_000;
const DAY = 24 * HOUR;

/** Retention periods. Keep in line with section 9 of the privacy policy. */
export const RETENTION = {
  /** Unconfirmed scans: image and holder data are removed after this. */
  scanImageMs: DAY,
  /** Temporary direct-upload objects that were never turned into a document. */
  uploadMs: DAY,
  /** IP addresses in the audit log. */
  auditIpMs: 30 * DAY,
  /** Audit events themselves (without IP). */
  auditMs: 365 * DAY,
  /** Contact form messages. */
  contactMs: 365 * DAY,
  /** Local email outbox (console driver only). */
  outboxMs: 30 * DAY,
  /** Clicks on partner offers: the link to the person (user, vehicle) is removed after 13 months. */
  offerClickPersonalMs: 395 * DAY,
  /** Commission data (clicks without personal reference, conversions): business records, Art. 958f OR. */
  offerRecordsMs: 3653 * DAY,
};

const MAX_UPLOAD_DELETES = 2000;

export type CleanupReport = {
  appRateLimits: true;
  authRateLimits: number;
  sessions: number;
  verifications: number;
  expiredScans: number;
  scanImages: number;
  staleUploads: number;
  auditIps: number;
  auditEvents: number;
  contactMessages: number;
  emailOutbox: number;
  offerClicksAnonymised: number;
  offerRecords: number;
};

function count(result: unknown): number {
  const r = result as { count?: number; length?: number };
  return Number(r.count ?? r.length ?? 0);
}

async function deleteObject(key: string): Promise<boolean> {
  try {
    await storage().delete(key);
    return true;
  } catch (err) {
    console.error(`cleanup: could not delete ${key}`, err);
    return false;
  }
}

/** Expired scans: images deleted, holder data dropped, stuck jobs marked as failed. */
async function expireScans(now: Date): Promise<{ jobs: number; images: number }> {
  const cutoff = new Date(now.getTime() - RETENTION.scanImageMs).toISOString();
  const rows = await db.execute<{ id: string; image_key: string | null }>(sql`
    select id, image_key from scan_job
    where created_at < ${cutoff}::timestamptz and (status in ('processing', 'done') or image_key is not null)
    limit 1000`);
  let images = 0;
  for (const row of rows) {
    if (row.image_key && (await deleteObject(row.image_key))) images++;
  }
  const ids = rows.map((r) => r.id);
  if (!ids.length) return { jobs: 0, images };
  const updated = await db.execute(sql`
    update scan_job set
      status = case status when 'processing' then 'failed' when 'done' then 'discarded' else status end,
      error = case status when 'processing' then coalesce(error, 'timeout') when 'done' then coalesce(error, 'expired') else error end,
      image_key = null,
      result = case when result is null then null
        else jsonb_strip_nulls(jsonb_build_object('raw', result->'raw', 'values', result->'values', 'attempts', result->'attempts',
          'engine', result->'engine', 'ocrReasons', result->'ocrReasons', 'fallback', result->'fallback')) end,
      updated_at = now()
    where id in (${sql.join(ids.map((id) => sql`${id}::uuid`), sql`, `)})`);
  return { jobs: count(updated), images };
}

/** Objects under uploads/ older than a day: the browser uploaded but never finished. */
async function deleteStaleUploads(now: Date): Promise<number> {
  const cutoff = now.getTime() - RETENTION.uploadMs;
  let deleted = 0;
  for await (const obj of storage().list(UPLOADS_PREFIX)) {
    if (deleted >= MAX_UPLOAD_DELETES) break;
    if (obj.lastModified.getTime() < cutoff && (await deleteObject(obj.key))) deleted++;
  }
  return deleted;
}

/** Daily maintenance (Vercel Cron → /api/cron/cleanup). Every step is idempotent. */
export async function runCleanup(now = new Date()): Promise<CleanupReport> {
  // ISO strings: postgres.js does not serialize Date objects in raw SQL fragments.
  const ago = (ms: number) => new Date(now.getTime() - ms).toISOString();

  await purgeRateLimits();
  const authRateLimits = await db.execute(sql`delete from rate_limit where last_request < ${now.getTime() - DAY}`);
  const sessions = await db.execute(sql`delete from session where expires_at < ${now.toISOString()}::timestamptz`);
  const verifications = await db.execute(sql`delete from verification where expires_at < ${ago(DAY)}::timestamptz`);
  const scans = await expireScans(now);
  const staleUploads = await deleteStaleUploads(now);
  const auditIps = await db.execute(sql`update audit_log set ip = null where ip is not null and created_at < ${ago(RETENTION.auditIpMs)}::timestamptz`);
  const auditEvents = await db.execute(sql`delete from audit_log where created_at < ${ago(RETENTION.auditMs)}::timestamptz`);
  const contactMessages = await db.execute(sql`delete from contact_message where created_at < ${ago(RETENTION.contactMs)}::timestamptz`);
  const emailOutbox = await db.execute(sql`delete from email_outbox where created_at < ${ago(RETENTION.outboxMs)}::timestamptz`);
  const offerClicksAnonymised = await db.execute(sql`
    update offer_click set user_id = null, vehicle_id = null
    where (user_id is not null or vehicle_id is not null) and created_at < ${ago(RETENTION.offerClickPersonalMs)}::timestamptz`);
  const offerConversions = await db.execute(sql`delete from offer_conversion where occurred_at < ${ago(RETENTION.offerRecordsMs)}::timestamptz`);
  const offerClicks = await db.execute(sql`delete from offer_click where created_at < ${ago(RETENTION.offerRecordsMs)}::timestamptz`);
  await db.execute(sql`delete from offer_impression_daily where day < ${ago(RETENTION.offerRecordsMs).slice(0, 10)}::date`);
  // «Nicht jetzt» and answered questions are only needed until their date.
  await db.execute(sql`delete from offer_dismissal where until < ${ago(30 * DAY).slice(0, 10)}::date`);

  return {
    appRateLimits: true,
    authRateLimits: count(authRateLimits),
    sessions: count(sessions),
    verifications: count(verifications),
    expiredScans: scans.jobs,
    scanImages: scans.images,
    staleUploads,
    auditIps: count(auditIps),
    auditEvents: count(auditEvents),
    contactMessages: count(contactMessages),
    emailOutbox: count(emailOutbox),
    offerClicksAnonymised: count(offerClicksAnonymised),
    offerRecords: count(offerConversions) + count(offerClicks),
  };
}
