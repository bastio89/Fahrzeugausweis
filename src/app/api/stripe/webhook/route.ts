import { NextResponse } from "next/server";
import type Stripe from "stripe";
import { billingMode } from "@/lib/billing";
import { stripe } from "@/lib/billing/stripe";
import { applyStripeSubscription } from "@/lib/billing/sync";

export const dynamic = "force-dynamic";

const SUBSCRIPTION_EVENTS = new Set([
  "customer.subscription.created",
  "customer.subscription.updated",
  "customer.subscription.deleted",
  "customer.subscription.paused",
  "customer.subscription.resumed",
]);

/** Stripe webhooks. The signature is checked against the raw body. */
export async function POST(request: Request) {
  if (billingMode() !== "stripe") return NextResponse.json({ error: "billing disabled" }, { status: 404 });
  const secret = process.env.STRIPE_WEBHOOK_SECRET;
  if (!secret) return NextResponse.json({ error: "not configured" }, { status: 500 });

  const body = await request.text();
  let event: Stripe.Event;
  try {
    event = stripe().webhooks.constructEvent(body, request.headers.get("stripe-signature") ?? "", secret);
  } catch {
    return NextResponse.json({ error: "invalid signature" }, { status: 400 });
  }

  // Always work with the current state from the API, so retries and out-of-order events are harmless.
  if (event.type === "checkout.session.completed") {
    const session = event.data.object;
    if (session.mode === "subscription" && session.subscription) {
      const id = typeof session.subscription === "string" ? session.subscription : session.subscription.id;
      await applyStripeSubscription(await stripe().subscriptions.retrieve(id), session.client_reference_id);
    }
  } else if (SUBSCRIPTION_EVENTS.has(event.type)) {
    const sub = event.data.object as Stripe.Subscription;
    await applyStripeSubscription(await stripe().subscriptions.retrieve(sub.id));
  }
  return NextResponse.json({ received: true });
}
