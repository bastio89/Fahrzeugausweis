import type Stripe from "stripe";
import { eq } from "drizzle-orm";
import { db, schema } from "@/lib/db";
import { audit } from "@/lib/audit";
import { getSubscriptionRow, planForPrice, upsertSubscription, type SubscriptionRow } from "./index";

const ENDED = new Set(["canceled", "incomplete_expired", "unpaid"]);

/** Our subscription row from a Stripe subscription (plan from the configured price IDs). */
export function rowFromStripeSubscription(sub: Stripe.Subscription) {
  const item = sub.items?.data?.[0];
  const priceId = item?.price?.id;
  const mapped = priceId ? planForPrice(priceId) : null;
  const interval = mapped?.interval ?? (item?.price?.recurring?.interval === "year" ? "year" : item?.price?.recurring ? "month" : null);
  return {
    plan: !mapped || ENDED.has(sub.status) ? "free" : mapped.plan,
    status: sub.status,
    interval,
    currentPeriodEnd: item?.current_period_end ? new Date(item.current_period_end * 1000) : null,
    cancelAtPeriodEnd: !!sub.cancel_at_period_end || !!sub.cancel_at,
    stripeSubscriptionId: sub.id,
    stripeCustomerId: typeof sub.customer === "string" ? sub.customer : sub.customer.id,
  } satisfies Partial<SubscriptionRow>;
}

async function userIdFor(sub: Stripe.Subscription, hint?: string | null): Promise<string | null> {
  const candidates = [sub.metadata?.userId, hint].filter((x): x is string => !!x);
  for (const id of candidates) {
    const [u] = await db.select({ id: schema.user.id }).from(schema.user).where(eq(schema.user.id, id)).limit(1);
    if (u) return u.id;
  }
  const customer = typeof sub.customer === "string" ? sub.customer : sub.customer.id;
  const [row] = await db
    .select({ userId: schema.subscription.userId })
    .from(schema.subscription)
    .where(eq(schema.subscription.stripeCustomerId, customer))
    .limit(1);
  return row?.userId ?? null;
}

/**
 * Stores the current state of a Stripe subscription. Always called with a freshly
 * retrieved subscription, so the order of webhook events does not matter.
 */
export async function applyStripeSubscription(sub: Stripe.Subscription, userHint?: string | null): Promise<string | null> {
  const userId = await userIdFor(sub, userHint);
  if (!userId) {
    console.warn(`stripe: no user for subscription ${sub.id}`);
    return null;
  }
  const next = rowFromStripeSubscription(sub);
  const current = await getSubscriptionRow(userId);
  // An old, ended subscription must not overwrite a newer one.
  if (current?.stripeSubscriptionId && current.stripeSubscriptionId !== sub.id && ENDED.has(sub.status)) return userId;
  await upsertSubscription(userId, next);
  if (current?.plan !== next.plan || current?.status !== next.status) {
    await audit({ userId, action: "billing.subscription", meta: { plan: next.plan, status: next.status, subscription: sub.id } });
  }
  return userId;
}
