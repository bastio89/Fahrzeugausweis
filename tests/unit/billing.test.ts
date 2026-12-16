import type Stripe from "stripe";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { isStripeConfigured, planForPrice, priceIdFor } from "@/lib/billing";
import { rowFromStripeSubscription } from "@/lib/billing/sync";
import { effectivePlan } from "@/lib/limits";

vi.mock("@/lib/db", () => ({ db: {}, schema: {} }));
vi.mock("@/lib/audit", () => ({ audit: vi.fn() }));

const PRICES = {
  STRIPE_PRICE_PLUS_MONTHLY: "price_plus_m",
  STRIPE_PRICE_PLUS_YEARLY: "price_plus_y",
  STRIPE_PRICE_PRO_MONTHLY: "price_pro_m",
  STRIPE_PRICE_PRO_YEARLY: "price_pro_y",
};

beforeEach(() => {
  for (const [k, v] of Object.entries(PRICES)) vi.stubEnv(k, v);
});
afterEach(() => vi.unstubAllEnvs());

function sub(overrides: Partial<Stripe.Subscription> & { price?: string; interval?: "month" | "year"; periodEnd?: number } = {}) {
  const { price = "price_plus_m", interval = "month", periodEnd = 1_800_000_000, ...rest } = overrides;
  return {
    id: "sub_1",
    object: "subscription",
    status: "active",
    customer: "cus_1",
    cancel_at_period_end: false,
    cancel_at: null,
    metadata: {},
    items: {
      object: "list",
      data: [{ id: "si_1", current_period_end: periodEnd, price: { id: price, recurring: { interval } } }],
    },
    ...rest,
  } as unknown as Stripe.Subscription;
}

describe("price mapping", () => {
  it("maps configured prices to plan and interval", () => {
    expect(planForPrice("price_plus_m")).toEqual({ plan: "plus", interval: "month" });
    expect(planForPrice("price_pro_y")).toEqual({ plan: "pro", interval: "year" });
    expect(planForPrice("price_unknown")).toBeNull();
    expect(priceIdFor("pro", "month")).toBe("price_pro_m");
  });

  it("needs stripe mode, key and all four prices", () => {
    expect(isStripeConfigured()).toBe(false);
    vi.stubEnv("BILLING_MODE", "stripe");
    expect(isStripeConfigured()).toBe(false);
    vi.stubEnv("STRIPE_SECRET_KEY", "sk_test_x");
    expect(isStripeConfigured()).toBe(true);
    vi.stubEnv("STRIPE_PRICE_PRO_YEARLY", "");
    expect(isStripeConfigured()).toBe(false);
  });
});

describe("rowFromStripeSubscription", () => {
  it("takes plan, interval and period end from the first item", () => {
    const row = rowFromStripeSubscription(sub({ price: "price_pro_y", interval: "year", periodEnd: 1_800_000_000 }));
    expect(row).toMatchObject({
      plan: "pro",
      interval: "year",
      status: "active",
      cancelAtPeriodEnd: false,
      stripeSubscriptionId: "sub_1",
      stripeCustomerId: "cus_1",
    });
    expect(row.currentPeriodEnd?.toISOString()).toBe(new Date(1_800_000_000 * 1000).toISOString());
  });

  it("marks scheduled cancellation (cancel_at_period_end or cancel_at)", () => {
    expect(rowFromStripeSubscription(sub({ cancel_at_period_end: true })).cancelAtPeriodEnd).toBe(true);
    expect(rowFromStripeSubscription(sub({ cancel_at: 1_800_000_000 })).cancelAtPeriodEnd).toBe(true);
  });

  it("falls back to free for ended subscriptions and unknown prices", () => {
    for (const status of ["canceled", "incomplete_expired", "unpaid"] as const) {
      expect(rowFromStripeSubscription(sub({ status })).plan).toBe("free");
    }
    const unknown = rowFromStripeSubscription(sub({ price: "price_other", interval: "year" }));
    expect(unknown.plan).toBe("free");
    expect(unknown.interval).toBe("year");
  });

  it("keeps the plan while a payment is overdue", () => {
    const row = rowFromStripeSubscription(sub({ status: "past_due" }));
    expect(row.plan).toBe("plus");
    expect(effectivePlan({ plan: row.plan, status: row.status, currentPeriodEnd: row.currentPeriodEnd })).toBe("plus");
  });

  it("accepts an expanded customer object", () => {
    const row = rowFromStripeSubscription(sub({ customer: { id: "cus_2" } as Stripe.Customer }));
    expect(row.stripeCustomerId).toBe("cus_2");
  });
});

describe("effectivePlan", () => {
  const now = new Date("2026-06-01T00:00:00Z");
  it("grants paid plans only while entitled", () => {
    expect(effectivePlan(undefined, now)).toBe("free");
    expect(effectivePlan({ plan: "plus", status: "active", currentPeriodEnd: null }, now)).toBe("plus");
    expect(effectivePlan({ plan: "pro", status: "trialing", currentPeriodEnd: null }, now)).toBe("pro");
    expect(effectivePlan({ plan: "pro", status: "incomplete", currentPeriodEnd: null }, now)).toBe("free");
    expect(effectivePlan({ plan: "pro", status: "paused", currentPeriodEnd: null }, now)).toBe("free");
    expect(effectivePlan({ plan: "bogus", status: "active", currentPeriodEnd: null }, now)).toBe("free");
  });

  it("keeps a canceled plan until the paid period ends", () => {
    expect(effectivePlan({ plan: "plus", status: "canceled", currentPeriodEnd: new Date("2026-06-15") }, now)).toBe("plus");
    expect(effectivePlan({ plan: "plus", status: "canceled", currentPeriodEnd: new Date("2026-05-15") }, now)).toBe("free");
  });
});
