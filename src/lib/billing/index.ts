import { eq } from "drizzle-orm";
import { db, schema } from "@/lib/db";

export function billingMode(): "mock" | "stripe" {
  return process.env.BILLING_MODE === "stripe" ? "stripe" : "mock";
}

/** Ends any paid subscription immediately (used before account deletion). */
export async function cancelBillingForUser(userId: string): Promise<void> {
  const [row] = await db.select().from(schema.subscription).where(eq(schema.subscription.userId, userId)).limit(1);
  if (!row?.stripeSubscriptionId || billingMode() !== "stripe") return;
  const { stripe } = await import("./stripe");
  try {
    await stripe().subscriptions.cancel(row.stripeSubscriptionId);
  } catch (err) {
    console.error("stripe cancel failed", err);
  }
}
