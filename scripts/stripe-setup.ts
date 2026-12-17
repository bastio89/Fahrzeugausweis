/**
 * Legt in Stripe die Produkte, CHF-Preise, die Kundenportal-Konfiguration und optional den
 * Webhook an. Mehrfach ausführbar: Vorhandenes wird über lookup_key bzw. Metadaten erkannt.
 *
 *   STRIPE_SECRET_KEY=sk_test_... APP_URL=https://... npm run stripe:setup
 *   npm run stripe:setup -- --webhook-url=https://example.ch/api/stripe/webhook
 *   npm run stripe:setup -- --live        (nur mit sk_live_-Schlüssel, nach Prüfung)
 *
 * Am Ende werden die Zeilen für .env.local bzw. die Vercel-Umgebungsvariablen ausgegeben.
 * Zahlungsarten (TWINT, Karten, Apple Pay, Google Pay) werden im Stripe-Dashboard aktiviert;
 * Checkout zeigt automatisch alle aktiven, für CHF passenden Zahlungsarten an.
 */
import Stripe from "stripe";
import { PLANS, type BillingInterval } from "../src/lib/plans";
import { brand } from "../src/config/brand";

/** Internal ID in Stripe metadata and price lookup keys. Stays the same when the brand name changes. */
const APP = "fahrzeugausweis";
const args = process.argv.slice(2);
const flag = (name: string) => args.includes(`--${name}`);
const option = (name: string) => args.find((a) => a.startsWith(`--${name}=`))?.split("=").slice(1).join("=");

const key = process.env.STRIPE_SECRET_KEY;
if (!key) {
  console.error("STRIPE_SECRET_KEY fehlt.");
  process.exit(1);
}
if (key.startsWith("sk_live_") && !flag("live")) {
  console.error("Live-Schlüssel erkannt. Zum Anlegen im Live-Modus --live angeben.");
  process.exit(1);
}
const appUrl = (process.env.APP_URL || "http://localhost:3000").replace(/\/$/, "");
const base = process.env.STRIPE_API_BASE ? new URL(process.env.STRIPE_API_BASE) : null;
const stripe = new Stripe(key, {
  appInfo: { name: `${APP}-setup` },
  ...(base ? { host: base.hostname, port: Number(base.port), protocol: base.protocol.replace(":", "") as "http" | "https" } : {}),
});

const PAID = ["plus", "pro"] as const;
type Paid = (typeof PAID)[number];
const NAMES: Record<Paid, string> = { plus: `${brand.name} Plus`, pro: `${brand.name} Pro` };
const ENV: Record<Paid, Record<BillingInterval, string>> = {
  plus: { month: "STRIPE_PRICE_PLUS_MONTHLY", year: "STRIPE_PRICE_PLUS_YEARLY" },
  pro: { month: "STRIPE_PRICE_PRO_MONTHLY", year: "STRIPE_PRICE_PRO_YEARLY" },
};
const lookupKey = (plan: Paid, interval: BillingInterval) => `${APP}_${plan}_${interval === "month" ? "monthly" : "yearly"}`;
const amount = (plan: Paid, interval: BillingInterval) =>
  Math.round((interval === "month" ? PLANS[plan].priceMonthly : PLANS[plan].priceYearly) * 100);

async function findProduct(plan: Paid): Promise<Stripe.Product | null> {
  for await (const product of stripe.products.list({ active: true, limit: 100 })) {
    if (product.metadata?.app === APP && product.metadata?.plan === plan) return product;
  }
  return null;
}

async function ensureProduct(plan: Paid): Promise<Stripe.Product> {
  const existing = await findProduct(plan);
  // Customers see the product name in Checkout and on invoices: follow a brand rename.
  if (existing && existing.name !== NAMES[plan]) {
    console.log(`~ Produkt ${existing.name} → ${NAMES[plan]}`);
    return stripe.products.update(existing.id, { name: NAMES[plan] });
  }
  if (existing) return existing;
  console.log(`+ Produkt ${NAMES[plan]}`);
  return stripe.products.create({ name: NAMES[plan], metadata: { app: APP, plan } });
}

async function ensurePrice(product: Stripe.Product, plan: Paid, interval: BillingInterval): Promise<Stripe.Price> {
  const lk = lookupKey(plan, interval);
  const unitAmount = amount(plan, interval);
  const { data } = await stripe.prices.list({ lookup_keys: [lk], active: true, limit: 1 });
  const existing = data[0];
  if (existing && existing.unit_amount === unitAmount && existing.currency === "chf" && existing.recurring?.interval === interval) {
    return existing;
  }
  // New amount: create a new price and move the lookup key over. Existing subscriptions keep their price.
  console.log(`+ Preis ${lk}: CHF ${(unitAmount / 100).toFixed(2)} pro ${interval === "month" ? "Monat" : "Jahr"}`);
  return stripe.prices.create({
    product: product.id,
    currency: "chf",
    unit_amount: unitAmount,
    recurring: { interval },
    lookup_key: lk,
    transfer_lookup_key: true,
    metadata: { app: APP, plan, interval },
  });
}

async function ensurePortal(products: { product: string; prices: string[] }[]): Promise<string> {
  for await (const config of stripe.billingPortal.configurations.list({ active: true, limit: 100 })) {
    if (config.metadata?.app === APP) {
      await stripe.billingPortal.configurations.update(config.id, {
        features: { subscription_update: { enabled: true, default_allowed_updates: ["price"], proration_behavior: "create_prorations", products } },
      });
      return config.id;
    }
  }
  console.log("+ Kundenportal-Konfiguration");
  const config = await stripe.billingPortal.configurations.create({
    business_profile: {
      privacy_policy_url: `${appUrl}/de/privacy`,
      terms_of_service_url: `${appUrl}/de/terms`,
    },
    default_return_url: `${appUrl}/de/app/settings#billing`,
    features: {
      customer_update: { enabled: true, allowed_updates: ["email", "address", "name"] },
      invoice_history: { enabled: true },
      payment_method_update: { enabled: true },
      subscription_cancel: { enabled: true, mode: "at_period_end" },
      subscription_update: { enabled: true, default_allowed_updates: ["price"], proration_behavior: "create_prorations", products },
    },
    metadata: { app: APP },
  });
  return config.id;
}

const WEBHOOK_EVENTS: Stripe.WebhookEndpointCreateParams.EnabledEvent[] = [
  "checkout.session.completed",
  "customer.subscription.created",
  "customer.subscription.updated",
  "customer.subscription.deleted",
  "customer.subscription.paused",
  "customer.subscription.resumed",
];

async function ensureWebhook(url: string): Promise<string | null> {
  for await (const endpoint of stripe.webhookEndpoints.list({ limit: 100 })) {
    if (endpoint.url === url) {
      await stripe.webhookEndpoints.update(endpoint.id, { enabled_events: WEBHOOK_EVENTS });
      console.log(`= Webhook ${url} besteht bereits; das Signing-Secret steht im Stripe-Dashboard.`);
      return null;
    }
  }
  console.log(`+ Webhook ${url}`);
  const endpoint = await stripe.webhookEndpoints.create({ url, enabled_events: WEBHOOK_EVENTS, metadata: { app: APP } });
  if (!endpoint.secret) console.log("  Signing-Secret im Stripe-Dashboard beim Webhook abrufen.");
  return endpoint.secret ?? null;
}

async function main() {
  console.log(`Stripe-Einrichtung (${key!.startsWith("sk_live_") ? "LIVE" : "Test"}) für ${appUrl}\n`);
  const env: string[] = [];
  const portalProducts: { product: string; prices: string[] }[] = [];
  for (const plan of PAID) {
    const product = await ensureProduct(plan);
    const prices: string[] = [];
    for (const interval of ["month", "year"] as const) {
      const price = await ensurePrice(product, plan, interval);
      prices.push(price.id);
      env.push(`${ENV[plan][interval]}=${price.id}`);
    }
    portalProducts.push({ product: product.id, prices });
  }
  env.push(`STRIPE_PORTAL_CONFIGURATION=${await ensurePortal(portalProducts)}`);

  const webhookUrl = option("webhook-url");
  if (webhookUrl) {
    if (!/^https:\/\//.test(webhookUrl)) throw new Error("--webhook-url muss mit https:// beginnen");
    const secret = await ensureWebhook(webhookUrl);
    if (secret) env.push(`STRIPE_WEBHOOK_SECRET=${secret}`);
  }

  console.log("\nIn .env.local bzw. bei Vercel eintragen:\n");
  console.log("BILLING_MODE=stripe");
  for (const line of env) console.log(line);
  if (!webhookUrl) {
    console.log("\nWebhook: mit --webhook-url=https://<domain>/api/stripe/webhook anlegen lassen");
    console.log("oder lokal: stripe listen --forward-to localhost:3000/api/stripe/webhook");
  }
}

main().catch((err) => {
  console.error(err instanceof Error ? err.message : err);
  process.exit(1);
});
