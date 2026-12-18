import { randomBytes } from "node:crypto";
import { eq, sql } from "drizzle-orm";
import { getTranslations } from "next-intl/server";
import { brand } from "@/config/brand";
import { db, schema } from "@/lib/db";
import { routing } from "@/i18n/routing";
import { listReminders } from "@/lib/reminders/service";
import { VIGNETTE_SHOP_URL } from "@/lib/reminders/schedule";
import { reminderTitle } from "@/lib/reminders/titles";
import { vehicleName } from "@/lib/vehicles/service";
import { appUrl } from "@/lib/utils";
import { buildCalendar, type CalendarEvent } from "./ics";

/** 32 random bytes, URL-safe: the secret part of the calendar link. */
function newToken() {
  return randomBytes(32).toString("base64url");
}

export function isFeedToken(value: string): boolean {
  return /^[A-Za-z0-9_-]{43}$/.test(value);
}

/** Public address of a feed; calendar apps subscribe to it. */
export function feedUrl(token: string): string {
  return appUrl(`/api/calendar/${token}.ics`);
}

export async function getFeedToken(userId: string): Promise<string | null> {
  const [row] = await db.select({ token: schema.calendarFeed.token }).from(schema.calendarFeed).where(eq(schema.calendarFeed.userId, userId)).limit(1);
  return row?.token ?? null;
}

/** Creates the link, or replaces it so the old one stops working. */
export async function createOrResetFeed(userId: string): Promise<string> {
  const token = newToken();
  await db
    .insert(schema.calendarFeed)
    .values({ userId, token })
    .onConflictDoUpdate({ target: schema.calendarFeed.userId, set: { token, createdAt: new Date(), lastFetchedAt: null } });
  return token;
}

export async function deleteFeed(userId: string) {
  await db.delete(schema.calendarFeed).where(eq(schema.calendarFeed.userId, userId));
}

/**
 * The ICS text for a token, or null if the link does not exist (any more).
 * Only open reminders; no number plate and no notes, because calendar providers
 * (Google, Apple, Microsoft) fetch and keep the feed on their servers.
 */
export async function calendarForToken(token: string, now = new Date()): Promise<string | null> {
  if (!isFeedToken(token)) return null;
  const [feed] = await db
    .select({ userId: schema.calendarFeed.userId, lastFetchedAt: schema.calendarFeed.lastFetchedAt, locale: schema.user.locale })
    .from(schema.calendarFeed)
    .innerJoin(schema.user, eq(schema.user.id, schema.calendarFeed.userId))
    .where(eq(schema.calendarFeed.token, token))
    .limit(1);
  if (!feed) return null;

  // Calendar apps poll often; one write per hour is enough to show "last used".
  if (!feed.lastFetchedAt || now.getTime() - feed.lastFetchedAt.getTime() > 3_600_000) {
    await db.update(schema.calendarFeed).set({ lastFetchedAt: sql`now()` }).where(eq(schema.calendarFeed.userId, feed.userId));
  }

  const locale = (routing.locales as readonly string[]).includes(feed.locale) ? feed.locale : routing.defaultLocale;
  const [t, c, v] = await Promise.all([
    getTranslations({ locale, namespace: "reminder" }),
    getTranslations({ locale, namespace: "calendar" }),
    getTranslations({ locale, namespace: "vehicle" }),
  ]);
  const reminders = await listReminders(feed.userId, { status: "open" });
  const link = appUrl(`/${locale}/app/reminders`);
  const events: CalendarEvent[] = reminders.map((r) => {
    const title = reminderTitle({ ...r, vehicleNextInspectionDate: r.vehicle?.nextInspectionDate }, t);
    const vehicle = r.vehicle ? vehicleName({ ...r.vehicle, plateCanton: null, plateNumber: null }, v("unnamed")) : null;
    return {
      uid: `reminder-${r.id}@${brand.domain}`,
      date: r.dueDate,
      summary: vehicle ? `${title} · ${vehicle}` : title,
      description:
        r.type === "vignette"
          ? `${c("eventDescription", { brand: brand.name, url: link })}\n${t("vignetteBuy")}: ${VIGNETTE_SHOP_URL}`
          : c("eventDescription", { brand: brand.name, url: link }),
      url: link,
      alertDaysBefore: r.leadDays,
      updatedAt: r.updatedAt,
    };
  });
  return buildCalendar(
    { name: c("calendarName", { brand: brand.name }), language: locale, productId: `-//${brand.name}//Reminders//${locale.toUpperCase()}` },
    events,
    now,
  );
}
