import { randomBytes } from "node:crypto";
import { and, desc, eq, sql } from "drizzle-orm";
import { db, schema } from "@/lib/db";
import { getLimits } from "@/lib/limits";
import { latestOdometerReading, type Vehicle } from "@/lib/vehicles/service";
import { listTireSets } from "@/lib/service/service";
import { appUrl, todayIso } from "@/lib/utils";
import { buildDossier, isShareToken, linkExpiry, type Dossier, type DossierOptions } from "./build";

export type ShareLink = typeof schema.shareLink.$inferSelect;
export type ShareOptions = DossierOptions & { showPhoto: boolean; note: string | null };

/** Public address of a dossier; the locale is the owner's, the page offers the others. */
export function shareUrl(token: string, locale: string): string {
  return appUrl(`/${locale}/share/${token}`);
}

export async function getShareLink(userId: string, vehicleId: string): Promise<ShareLink | null> {
  const [row] = await db
    .select()
    .from(schema.shareLink)
    .where(and(eq(schema.shareLink.userId, userId), eq(schema.shareLink.vehicleId, vehicleId)))
    .limit(1);
  return row ?? null;
}

/** Creates the link or replaces its token, so an old link (or printed QR code) stops working. */
export async function createOrResetShareLink(userId: string, vehicleId: string, options: ShareOptions, now = new Date()) {
  const token = randomBytes(32).toString("base64url");
  const values = { ...options, token, expiresAt: linkExpiry(now), viewCount: 0, lastViewedAt: null, createdAt: now };
  await db
    .insert(schema.shareLink)
    .values({ userId, vehicleId, ...values })
    .onConflictDoUpdate({ target: schema.shareLink.vehicleId, set: values });
  return token;
}

/** Changes what the link shows and extends it; the address stays the same. */
export async function updateShareLink(userId: string, vehicleId: string, options: ShareOptions, now = new Date()) {
  await db
    .update(schema.shareLink)
    .set({ ...options, expiresAt: linkExpiry(now) })
    .where(and(eq(schema.shareLink.userId, userId), eq(schema.shareLink.vehicleId, vehicleId)));
}

export async function deleteShareLink(userId: string, vehicleId: string) {
  await db.delete(schema.shareLink).where(and(eq(schema.shareLink.userId, userId), eq(schema.shareLink.vehicleId, vehicleId)));
}

/** Everything the dossier shows, from the vehicle's own data. */
export async function loadDossier(v: Vehicle, options: DossierOptions): Promise<Dossier> {
  const [odometer, services, tires] = await Promise.all([
    latestOdometerReading(v.id),
    db
      .select({
        date: schema.serviceEntry.date,
        kind: schema.serviceEntry.kind,
        odometerKm: schema.serviceEntry.odometerKm,
        workshop: schema.serviceEntry.workshop,
        work: schema.serviceEntry.work,
      })
      .from(schema.serviceEntry)
      .where(eq(schema.serviceEntry.vehicleId, v.id))
      .orderBy(desc(schema.serviceEntry.date), desc(schema.serviceEntry.createdAt)),
    listTireSets(v.userId, v.id),
  ]);
  return buildDossier(v, { odometer, services, tires, today: todayIso() }, options);
}

export type PublicDossier =
  | { status: "inactive" }
  | { status: "ok"; dossier: Dossier; note: string | null; photoKey: string | null; expiresAt: Date };

/**
 * The dossier behind a token, or "inactive" when the link does not exist (any more), has
 * expired, or the owner's plan no longer includes share links. Counts the view.
 */
export async function dossierForToken(token: string, now = new Date(), count = true): Promise<PublicDossier> {
  if (!isShareToken(token)) return { status: "inactive" };
  const [row] = await db
    .select({ link: schema.shareLink, vehicle: schema.vehicle })
    .from(schema.shareLink)
    .innerJoin(schema.vehicle, eq(schema.vehicle.id, schema.shareLink.vehicleId))
    .where(eq(schema.shareLink.token, token))
    .limit(1);
  if (!row || row.link.expiresAt <= now) return { status: "inactive" };
  const { limits } = await getLimits(row.link.userId);
  if (!limits.shareLinks) return { status: "inactive" };

  if (count) {
    await db
      .update(schema.shareLink)
      .set({ viewCount: sql`${schema.shareLink.viewCount} + 1`, lastViewedAt: now })
      .where(eq(schema.shareLink.id, row.link.id));
  }
  const dossier = await loadDossier(row.vehicle, { showIdentifiers: row.link.showIdentifiers });
  return {
    status: "ok",
    dossier,
    note: row.link.note,
    photoKey: row.link.showPhoto ? row.vehicle.photoKey : null,
    expiresAt: row.link.expiresAt,
  };
}

/** Storage key of the photo a valid link shares, for the photo route. */
export async function sharedPhotoKey(token: string, now = new Date()): Promise<string | null> {
  if (!isShareToken(token)) return null;
  const [row] = await db
    .select({ userId: schema.shareLink.userId, showPhoto: schema.shareLink.showPhoto, expiresAt: schema.shareLink.expiresAt, photoKey: schema.vehicle.photoKey })
    .from(schema.shareLink)
    .innerJoin(schema.vehicle, eq(schema.vehicle.id, schema.shareLink.vehicleId))
    .where(eq(schema.shareLink.token, token))
    .limit(1);
  if (!row?.showPhoto || !row.photoKey || row.expiresAt <= now) return null;
  const { limits } = await getLimits(row.userId);
  return limits.shareLinks ? row.photoKey : null;
}
