import Stripe from "stripe";
import { expect, test } from "@playwright/test";
import { registerAndVerify, sql } from "./helpers";

/**
 * Stripe flow against stripe-mock (https://github.com/stripe/stripe-mock). Needs a second app
 * server with BILLING_MODE=stripe, STRIPE_API_BASE=http://localhost:12111, STRIPE_SECRET_KEY=sk_test_123,
 * STRIPE_WEBHOOK_SECRET=$STRIPE_E2E_WEBHOOK_SECRET and STRIPE_PRICE_PLUS_MONTHLY set to the
 * price of stripe-mock's subscription fixture "sub_123" (see .github/workflows/ci.yml); skipped otherwise.
 * STRIPE_E2E_URL=http://localhost:3001 npx playwright test billing-stripe
 */
const app = process.env.STRIPE_E2E_URL;
const stripeMock = process.env.STRIPE_E2E_API ?? "http://localhost:12111";
const webhookSecret = process.env.STRIPE_E2E_WEBHOOK_SECRET ?? "whsec_e2e";
test.skip(!app, "STRIPE_E2E_URL not set");
test.use({ baseURL: app });

const FIXTURE_SUBSCRIPTION = "sub_123";
let FIXTURE_CUSTOMER = "";

test.beforeAll(async () => {
  // Read the fixture instead of hard-coding it: its IDs differ between stripe-mock versions.
  const res = await fetch(`${stripeMock}/v1/subscriptions/${FIXTURE_SUBSCRIPTION}`, { headers: { authorization: "Bearer sk_test_123" } });
  const sub = (await res.json()) as { customer: string };
  FIXTURE_CUSTOMER = sub.customer;
});

function signed(payload: string) {
  return Stripe.webhooks.generateTestHeaderString({ payload, secret: webhookSecret });
}

test("Checkout, Webhook und Kundenportal mit Stripe", async ({ page, request }) => {
  const { email } = await registerAndVerify(page);
  const [{ id: uid }] = await sql<{ id: string }[]>`select id from "user" where email = ${email}`;

  // Stripe-hosted pages are not reachable here: answer them locally and record the URL.
  await page.route(/^https:\/\/[^/]*stripe\.(com|me)\//, (route) =>
    route.fulfill({ status: 200, contentType: "text/html", body: "<h1>Stripe</h1>" }),
  );

  await page.goto("/de/app/settings#billing");
  await expect(page.getByText("Testmodus")).toHaveCount(0);
  await page.getByRole("radio", { name: "Monatlich" }).click();
  await page.getByTestId("plan-plus").getByRole("button", { name: "Plus wählen" }).click();
  await page.waitForURL(/checkout\.stripe\.com/);

  const [row] = await sql<{ stripe_customer_id: string | null; plan: string }[]>`
    select stripe_customer_id, plan from subscription where user_id = ${uid}`;
  expect(row.stripe_customer_id).toMatch(/^cus_/);
  expect(row.plan).toBe("free"); // nothing is granted before Stripe confirms

  // Webhook: wrong signature is rejected
  const bad = await request.post("/api/stripe/webhook", {
    data: JSON.stringify({ id: "evt_1", type: "customer.subscription.updated" }),
    headers: { "stripe-signature": "t=1,v1=deadbeef", "content-type": "application/json" },
  });
  expect(bad.status()).toBe(400);

  // Signed event → the app fetches the subscription and stores plan and period
  await sql`update subscription set stripe_customer_id = null, stripe_subscription_id = null
    where (stripe_customer_id = ${FIXTURE_CUSTOMER} or stripe_subscription_id = ${FIXTURE_SUBSCRIPTION}) and user_id <> ${uid}`;
  await sql`update subscription set stripe_customer_id = ${FIXTURE_CUSTOMER} where user_id = ${uid}`;
  const payload = JSON.stringify({
    id: "evt_e2e",
    object: "event",
    type: "customer.subscription.updated",
    data: { object: { id: FIXTURE_SUBSCRIPTION, object: "subscription" } },
  });
  const ok = await request.post("/api/stripe/webhook", {
    data: payload,
    headers: { "stripe-signature": signed(payload), "content-type": "application/json" },
  });
  expect(ok.status()).toBe(200);
  const [after] = await sql<{ plan: string; interval: string; status: string; stripe_subscription_id: string; cancel_at_period_end: boolean }[]>`
    select plan, interval, status, stripe_subscription_id, cancel_at_period_end from subscription where user_id = ${uid}`;
  expect(after).toEqual({ plan: "plus", interval: "month", status: "active", stripe_subscription_id: FIXTURE_SUBSCRIPTION, cancel_at_period_end: true });

  // Return from Checkout: the session sync must not fail for a foreign session
  await page.goto("/de/app/settings?checkout=success&session_id=cs_test_123#billing");
  await expect(page.getByTestId("billing-notice")).toHaveText("Danke! Dein Abo ist aktiv.");
  await expect(page.getByTestId("billing-current")).toContainText("Plus");
  await expect(page.getByTestId("billing-current")).toContainText("Endet am");
  await expect(page.getByText("Beim Wechsel wird die Restlaufzeit anteilig verrechnet.")).toBeVisible();

  // Plan change on a running subscription happens in place (no second Checkout)
  await page.getByTestId("plan-pro").getByRole("button", { name: "Pro wählen" }).click();
  await expect(page).toHaveURL(/checkout=changed/);

  // Customer portal
  await page.getByRole("button", { name: "Abo und Zahlungen verwalten" }).click();
  await page.waitForURL((url) => url.protocol === "https:" && /stripe\.(com|me)$/.test(url.hostname));
});
