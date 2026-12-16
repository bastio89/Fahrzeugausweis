import Stripe from "stripe";

let client: Stripe | undefined;

export function stripe(): Stripe {
  if (!client) {
    const key = process.env.STRIPE_SECRET_KEY;
    if (!key) throw new Error("STRIPE_SECRET_KEY is not set");
    // Tests only: point the SDK to stripe-mock (e.g. http://localhost:12111).
    const base = process.env.STRIPE_API_BASE && !key.startsWith("sk_live_") ? new URL(process.env.STRIPE_API_BASE) : null;
    client = new Stripe(key, {
      maxNetworkRetries: 2,
      appInfo: { name: "fahrzeugausweis" },
      ...(base ? { host: base.hostname, port: Number(base.port), protocol: base.protocol.replace(":", "") as "http" | "https" } : {}),
    });
  }
  return client;
}
