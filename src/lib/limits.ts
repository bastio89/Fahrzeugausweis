import { and, count, eq, gte, inArray, sum } from "drizzle-orm";
import { db, schema } from "@/lib/db";
import { withBetaPlan } from "@/lib/billing/mode";
import { PLANS, isPlanId, type PlanId, type PlanLimits } from "@/lib/plans";

export type SubscriptionInfo = {
  plan: PlanId;
  status: string;
  interval: string | null;
  currentPeriodEnd: Date | null;
  cancelAtPeriodEnd: boolean;
  stripeCustomerId: string | null;
  stripeSubscriptionId: string | null;
};

const ENTITLED = new Set(["active", "trialing", "past_due"]);

export function effectivePlan(row: { plan: string; status: string; currentPeriodEnd: Date | null } | undefined, now = new Date()): PlanId {
  if (!row || !isPlanId(row.plan) || row.plan === "free") return "free";
  if (ENTITLED.has(row.status)) return row.plan;
  // Canceled subscriptions keep their plan until the paid period ends.
  if (row.status === "canceled" && row.currentPeriodEnd && row.currentPeriodEnd > now) return row.plan;
  return "free";
}

export async function getSubscription(userId: string): Promise<SubscriptionInfo> {
  const [row] = await db.select().from(schema.subscription).where(eq(schema.subscription.userId, userId)).limit(1);
  return {
    plan: withBetaPlan(effectivePlan(row)),
    status: row?.status ?? "active",
    interval: row?.interval ?? null,
    currentPeriodEnd: row?.currentPeriodEnd ?? null,
    cancelAtPeriodEnd: row?.cancelAtPeriodEnd ?? false,
    stripeCustomerId: row?.stripeCustomerId ?? null,
    stripeSubscriptionId: row?.stripeSubscriptionId ?? null,
  };
}

export async function getLimits(userId: string): Promise<{ plan: PlanId; limits: PlanLimits }> {
  const sub = await getSubscription(userId);
  return { plan: sub.plan, limits: PLANS[sub.plan].limits };
}

export async function vehicleCount(userId: string): Promise<number> {
  const [r] = await db.select({ n: count() }).from(schema.vehicle).where(eq(schema.vehicle.userId, userId));
  return Number(r?.n ?? 0);
}

/** Bytes used by documents and vehicle photos. */
export async function storageUsed(userId: string): Promise<number> {
  const [docs] = await db
    .select({ n: sum(schema.document.sizeBytes) })
    .from(schema.document)
    .where(eq(schema.document.userId, userId));
  const [photos] = await db
    .select({ n: sum(schema.vehicle.photoSizeBytes) })
    .from(schema.vehicle)
    .where(eq(schema.vehicle.userId, userId));
  return Number(docs?.n ?? 0) + Number(photos?.n ?? 0);
}

export async function scansThisMonth(userId: string, now = new Date()): Promise<number> {
  const start = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), 1));
  const [r] = await db
    .select({ n: count() })
    .from(schema.scanJob)
    .where(
      and(
        eq(schema.scanJob.userId, userId),
        gte(schema.scanJob.createdAt, start),
        inArray(schema.scanJob.status, ["processing", "done", "confirmed", "discarded"]),
      ),
    );
  return Number(r?.n ?? 0);
}

export async function canAddVehicle(userId: string): Promise<boolean> {
  const [{ limits }, n] = await Promise.all([getLimits(userId), vehicleCount(userId)]);
  return n < limits.vehicles;
}

export async function hasStorageFor(userId: string, bytes: number): Promise<boolean> {
  const [{ limits }, used] = await Promise.all([getLimits(userId), storageUsed(userId)]);
  return used + bytes <= limits.storageBytes;
}

