import { randomBytes } from "node:crypto";
import { and, asc, eq, inArray, isNotNull, sql } from "drizzle-orm";
import { db, schema } from "@/lib/db";
import { listCosts, listFuel, readingsFor } from "@/lib/costs/service";
import { getLimits } from "@/lib/limits";
import { appUrl, todayIso } from "@/lib/utils";
import type { Vehicle } from "@/lib/db/schema";
import { buildDossier, DEFAULT_LISTING, HISTORY_DOCUMENT_CATEGORIES, type Dossier, type ListingSettings } from "./dossier";

export type ListingRow = typeof schema.vehicleListing.$inferSelect;

/** Days a share link stays valid; creating, replacing or extending it starts the period anew. */
export const SHARE_LINK_DAYS = 90;

export function shareExpiresAt(createdAt: Date | null): Date | null {
  return createdAt ? new Date(createdAt.getTime() + SHARE_LINK_DAYS * 86_400_000) : null;
}

export function isShareExpired(createdAt: Date | null, now = new Date()): boolean {
  const expires = shareExpiresAt(createdAt);
  return !expires || expires <= now;
}

/** 24 random bytes, URL-safe: the link itself is the permission to view. */
export function newShareToken(): string {
  return randomBytes(24).toString("base64url");
}

export function isShareToken(value: string): boolean {
  return /^[A-Za-z0-9_-]{32}$/.test(value);
}

/** Public URL without locale; the app redirects to the visitor's language. */
export function shareUrl(token: string): string {
  return appUrl(`/v/${token}`);
}

export async function getListing(vehicleId: string): Promise<ListingRow | null> {
  const [row] = await db.select().from(schema.vehicleListing).where(eq(schema.vehicleListing.vehicleId, vehicleId)).limit(1);
  return row ?? null;
}

export function settingsOf(row: ListingRow | null): ListingSettings {
  if (!row) return DEFAULT_LISTING;
  return {
    askingPriceChf: row.askingPriceChf,
    description: row.description,
    contactName: row.contactName,
    contactPhone: row.contactPhone,
    contactEmail: row.contactEmail,
    showPhoto: row.showPhoto,
    showPlate: row.showPlate,
    showIdentifiers: row.showIdentifiers,
    showHistory: row.showHistory,
    showOdometer: row.showOdometer,
    showConsumption: row.showConsumption,
    showCosts: row.showCosts,
  };
}

export async function saveListing(userId: string, vehicleId: string, settings: ListingSettings) {
  await db
    .insert(schema.vehicleListing)
    .values({ vehicleId, userId, ...settings })
    .onConflictDoUpdate({ target: schema.vehicleListing.vehicleId, set: { ...settings, updatedAt: new Date() } });
}

/** Creates or replaces the share token; the old link stops working at once. */
export async function setShareToken(userId: string, vehicleId: string, token: string | null) {
  const values = { shareToken: token, shareCreatedAt: token ? new Date() : null, shareViews: 0, updatedAt: new Date() };
  await db
    .insert(schema.vehicleListing)
    .values({ vehicleId, userId, ...DEFAULT_LISTING, ...values })
    .onConflictDoUpdate({ target: schema.vehicleListing.vehicleId, set: values });
}

/** Keeps the link and its views, and starts the validity period anew. */
export async function extendShareLink(vehicleId: string, now = new Date()) {
  await db
    .update(schema.vehicleListing)
    .set({ shareCreatedAt: now, updatedAt: now })
    .where(and(eq(schema.vehicleListing.vehicleId, vehicleId), isNotNull(schema.vehicleListing.shareToken)));
}

/**
 * Vehicle and listing behind a share token, or null when the link does not exist, has expired
 * or the owner's plan no longer includes share links (the token is kept for a later upgrade).
 */
export async function sharedVehicle(token: string): Promise<{ vehicle: Vehicle; listing: ListingRow } | null> {
  if (!isShareToken(token)) return null;
  const [row] = await db
    .select({ listing: schema.vehicleListing, vehicle: schema.vehicle })
    .from(schema.vehicleListing)
    .innerJoin(schema.vehicle, eq(schema.vehicle.id, schema.vehicleListing.vehicleId))
    .where(eq(schema.vehicleListing.shareToken, token))
    .limit(1);
  if (!row || isShareExpired(row.listing.shareCreatedAt)) return null;
  const { limits } = await getLimits(row.listing.userId);
  return limits.shareLinks ? row : null;
}

export async function countShareView(token: string) {
  await db
    .update(schema.vehicleListing)
    .set({ shareViews: sql`${schema.vehicleListing.shareViews} + 1` })
    .where(eq(schema.vehicleListing.shareToken, token));
}

/** Everything the dossier needs, loaded for one vehicle. */
export async function loadDossier(vehicle: Vehicle, settings: ListingSettings, today = todayIso()): Promise<Dossier> {
  const [costs, fuel, readings, documents, serviceEntries, tires] = await Promise.all([
    listCosts(vehicle.userId, vehicle.id),
    listFuel(vehicle.userId, vehicle.id),
    readingsFor(vehicle.id),
    db
      .select({
        category: schema.document.category,
        title: schema.document.title,
        documentDate: schema.document.documentDate,
        createdAt: schema.document.createdAt,
      })
      .from(schema.document)
      .where(and(eq(schema.document.vehicleId, vehicle.id), inArray(schema.document.category, [...HISTORY_DOCUMENT_CATEGORIES]))),
    db
      .select({
        kind: schema.serviceEntry.kind,
        date: schema.serviceEntry.date,
        odometerKm: schema.serviceEntry.odometerKm,
        workshop: schema.serviceEntry.workshop,
        work: schema.serviceEntry.work,
        costEntryId: schema.serviceEntry.costEntryId,
      })
      .from(schema.serviceEntry)
      .where(eq(schema.serviceEntry.vehicleId, vehicle.id)),
    db
      .select({
        season: schema.tireSet.season,
        label: schema.tireSet.label,
        size: schema.tireSet.size,
        dot: schema.tireSet.dot,
        treadMm: schema.tireSet.treadMm,
        treadMeasuredAt: schema.tireSet.treadMeasuredAt,
        mounted: schema.tireSet.mounted,
      })
      .from(schema.tireSet)
      .where(eq(schema.tireSet.vehicleId, vehicle.id))
      .orderBy(asc(schema.tireSet.createdAt)),
  ]);
  return buildDossier({ vehicle, settings, costs, fuel, readings, documents, serviceEntries, tires, hasPhoto: !!vehicle.photoKey, today });
}
