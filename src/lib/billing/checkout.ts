import type { BillingInterval } from "@/lib/plans";
import { appUrl } from "@/lib/utils";
import { audit } from "@/lib/audit";
import { billingMode, getSubscriptionRow, isStripeConfigured, priceIdFor, upsertSubscription, type PaidPlan } from "./index";
import { applyStripeSubscription } from "./sync";
import { stripe } from "./stripe";

type BillingUser = { id: string; email: string; name: string };
const ACTIVE = new Set(["active", "trialing", "past_due"]);

const settingsPath = (locale: string, query: string) => `/${locale}/app/settings?${query}#billing`;

function addInterval(date: Date, interval: BillingInterval) {
  const d = new Date(date);
  if (interval === "year") d.setUTCFullYear(d.getUTCFullYear() + 1);
  else d.setUTCMonth(d.getUTCMonth() + 1);
  return d;
}

export class BillingError extends Error {}

/**
 * Starts a subscription or changes the plan. Returns the URL to continue at: Stripe
 * Checkout for a new subscription, otherwise the billing section in the settings.
 */
export async function startCheckout(user: BillingUser, plan: PaidPlan, interval: BillingInterval, locale: string): Promise<string> {
  if (billingMode() === "mock") {
    await upsertSubscription(user.id, {
      plan,
      status: "active",
      interval,
      currentPeriodEnd: addInterval(new Date(), interval),
      cancelAtPeriodEnd: false,
    });
    await audit({ userId: user.id, action: "billing.subscription", meta: { plan, status: "active", interval, mode: "mock" } });
    return settingsPath(locale, "checkout=success");
  }
  if (billingMode() === "beta") throw new BillingError("No plans for sale during the beta");
  if (!isStripeConfigured()) throw new BillingError("Stripe is not configured");
  const price = priceIdFor(plan, interval)!;
  const s = stripe();
  const row = await getSubscriptionRow(user.id);

  // Running subscription: change the price in place (prorated) instead of a second subscription.
  if (row?.stripeSubscriptionId && ACTIVE.has(row.status)) {
    const sub = await s.subscriptions.retrieve(row.stripeSubscriptionId);
    if (ACTIVE.has(sub.status) && sub.items.data[0]) {
      const updated = await s.subscriptions.update(sub.id, {
        items: [{ id: sub.items.data[0].id, price }],
        proration_behavior: "create_prorations",
        cancel_at_period_end: false,
        metadata: { userId: user.id },
      });
      await applyStripeSubscription(updated, user.id);
      return settingsPath(locale, "checkout=changed");
    }
  }

  let customer = row?.stripeCustomerId ?? null;
  if (!customer) {
    const created = await s.customers.create({
      email: user.email,
      name: user.name,
      preferred_locales: [locale],
      metadata: { userId: user.id },
    });
    customer = created.id;
    await upsertSubscription(user.id, { stripeCustomerId: customer });
  }
  const session = await s.checkout.sessions.create({
    mode: "subscription",
    customer,
    client_reference_id: user.id,
    line_items: [{ price, quantity: 1 }],
    subscription_data: { metadata: { userId: user.id } },
    allow_promotion_codes: true,
    locale: (["de", "fr", "it", "en"].includes(locale) ? locale : "auto") as "de" | "fr" | "it" | "en" | "auto",
    success_url: appUrl(`${settingsPath(locale, "checkout=success&session_id={CHECKOUT_SESSION_ID}")}`),
    cancel_url: appUrl(settingsPath(locale, "checkout=canceled")),
  });
  if (!session.url) throw new BillingError("Checkout session without URL");
  return session.url;
}

/**
 * After returning from Checkout: stores the subscription right away instead of waiting
 * for the webhook. Only for sessions of the user's own Stripe customer.
 */
export async function syncCheckoutSession(userId: string, sessionId: string): Promise<void> {
  if (billingMode() !== "stripe" || !/^cs_[A-Za-z0-9_]+$/.test(sessionId)) return;
  const row = await getSubscriptionRow(userId);
  if (!row?.stripeCustomerId) return;
  const s = stripe();
  const session = await s.checkout.sessions.retrieve(sessionId);
  const customer = typeof session.customer === "string" ? session.customer : session.customer?.id;
  if (customer !== row.stripeCustomerId || !session.subscription) return;
  const subId = typeof session.subscription === "string" ? session.subscription : session.subscription.id;
  await applyStripeSubscription(await s.subscriptions.retrieve(subId), userId);
}

/** Stripe customer portal (cancel, payment method, invoices). Null if there is no customer yet. */
export async function portalUrl(userId: string, locale: string): Promise<string | null> {
  if (billingMode() !== "stripe") return null;
  const row = await getSubscriptionRow(userId);
  if (!row?.stripeCustomerId) return null;
  const session = await stripe().billingPortal.sessions.create({
    customer: row.stripeCustomerId,
    return_url: appUrl(settingsPath(locale, "portal=1")),
    locale: (["de", "fr", "it", "en"].includes(locale) ? locale : "auto") as "de" | "fr" | "it" | "en" | "auto",
    ...(process.env.STRIPE_PORTAL_CONFIGURATION ? { configuration: process.env.STRIPE_PORTAL_CONFIGURATION } : {}),
  });
  return session.url;
}

/** Test mode only: ends the subscription immediately. */
export async function mockCancel(userId: string) {
  if (billingMode() !== "mock") return;
  await upsertSubscription(userId, { plan: "free", status: "canceled", cancelAtPeriodEnd: false, currentPeriodEnd: null, interval: null });
  await audit({ userId, action: "billing.subscription", meta: { plan: "free", status: "canceled", mode: "mock" } });
}
