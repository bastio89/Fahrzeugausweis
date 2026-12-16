import { eq } from "drizzle-orm";
import { db, schema } from "@/lib/db";
import type { BillingInterval, PlanId } from "@/lib/plans";

export type PaidPlan = Exclude<PlanId, "free">;
export const PAID_PLANS: PaidPlan[] = ["plus", "pro"];
export type SubscriptionRow = typeof schema.subscription.$inferSelect;

export function billingMode(): "mock" | "stripe" {
  return process.env.BILLING_MODE === "stripe" ? "stripe" : "mock";
}

const PRICE_ENV: Record<PaidPlan, Record<BillingInterval, string>> = {
  plus: { month: "STRIPE_PRICE_PLUS_MONTHLY", year: "STRIPE_PRICE_PLUS_YEARLY" },
  pro: { month: "STRIPE_PRICE_PRO_MONTHLY", year: "STRIPE_PRICE_PRO_YEARLY" },
};

export function priceIdFor(plan: PaidPlan, interval: BillingInterval): string | null {
  return process.env[PRICE_ENV[plan][interval]] || null;
}

/** Maps a Stripe price back to plan and interval via the configured price IDs. */
export function planForPrice(priceId: string): { plan: PaidPlan; interval: BillingInterval } | null {
  for (const plan of PAID_PLANS) {
    for (const interval of ["month", "year"] as const) {
      if (priceIdFor(plan, interval) === priceId) return { plan, interval };
    }
  }
  return null;
}

export function isStripeConfigured(): boolean {
  return (
    billingMode() === "stripe" &&
    !!process.env.STRIPE_SECRET_KEY &&
    PAID_PLANS.every((p) => priceIdFor(p, "month") && priceIdFor(p, "year"))
  );
}

export async function getSubscriptionRow(userId: string): Promise<SubscriptionRow | null> {
  const [row] = await db.select().from(schema.subscription).where(eq(schema.subscription.userId, userId)).limit(1);
  return row ?? null;
}

export async function upsertSubscription(userId: string, values: Partial<Omit<SubscriptionRow, "id" | "userId" | "createdAt">>) {
  await db
    .insert(schema.subscription)
    .values({ userId, ...values })
    .onConflictDoUpdate({ target: schema.subscription.userId, set: { ...values, updatedAt: new Date() } });
}

/**
 * Before an account is deleted: removes the Stripe customer, which also ends running
 * subscriptions immediately (revDSG: no customer data left at Stripe beyond legal records).
 */
export async function cancelBillingForUser(userId: string): Promise<void> {
  const row = await getSubscriptionRow(userId);
  if (!row?.stripeCustomerId || billingMode() !== "stripe") return;
  const { stripe } = await import("./stripe");
  try {
    await stripe().customers.del(row.stripeCustomerId);
  } catch (err) {
    console.error("stripe customer deletion failed", err);
  }
}
