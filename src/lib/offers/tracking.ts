import { after } from "next/server";
import { and, desc, eq, gt, sql } from "drizzle-orm";
import { db, schema } from "@/lib/db";
import { todayIso } from "@/lib/utils";
import type { OfferPlacement } from "./eligibility";

/**
 * Counts an impression without any personal reference (one counter per day, partner
 * and placement). Runs after the response, so rendering never waits for it.
 */
export function countImpression(partnerId: string, placement: OfferPlacement) {
  const day = todayIso();
  after(() => addImpressions(partnerId, placement, 1, day));
}

/** Adds to the daily counter right away (e-mails are sent outside of a page render). */
export async function addImpressions(partnerId: string, placement: OfferPlacement, n = 1, day = todayIso()) {
  try {
    await db
      .insert(schema.offerImpressionDaily)
      .values({ day, partnerId, placement, count: n })
      .onConflictDoUpdate({
        target: [schema.offerImpressionDaily.day, schema.offerImpressionDaily.partnerId, schema.offerImpressionDaily.placement],
        set: { count: sql`${schema.offerImpressionDaily.count} + ${n}` },
      });
  } catch (err) {
    console.error("offer impression failed", err);
  }
}

/** Repeated clicks on the same vehicle and partner within this time are one click. */
export const CLICK_DEDUPE_MINUTES = 30;

/**
 * Stores a click and returns its id, the sub-id for the partner. A double click within
 * 30 minutes reuses the click (and records what was handed over the last time).
 */
export async function recordClick(c: {
  userId: string;
  vehicleId: string;
  partnerId: string;
  placement: OfferPlacement;
  locale: string;
  sharedFields: string[];
}): Promise<string> {
  const since = new Date(Date.now() - CLICK_DEDUPE_MINUTES * 60_000);
  const [recent] = await db
    .select({ id: schema.offerClick.id })
    .from(schema.offerClick)
    .where(
      and(
        eq(schema.offerClick.userId, c.userId),
        eq(schema.offerClick.vehicleId, c.vehicleId),
        eq(schema.offerClick.partnerId, c.partnerId),
        gt(schema.offerClick.createdAt, since),
      ),
    )
    .orderBy(desc(schema.offerClick.createdAt))
    .limit(1);
  const dataShared = c.sharedFields.length > 0;
  if (recent) {
    await db
      .update(schema.offerClick)
      .set({ dataShared, sharedFields: c.sharedFields })
      .where(eq(schema.offerClick.id, recent.id));
    return recent.id;
  }
  const [row] = await db
    .insert(schema.offerClick)
    .values({ ...c, dataShared })
    .returning({ id: schema.offerClick.id });
  return row.id;
}
