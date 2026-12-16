import { sendNotification, setVapidDetails } from "web-push";
import { eq } from "drizzle-orm";
import { db, schema } from "@/lib/db";

export type PushPayload = { title: string; body: string; url: string; tag?: string };
export type PushTarget = { endpoint: string; p256dh: string; auth: string };

export function isPushConfigured() {
  return !!(process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY && process.env.VAPID_PRIVATE_KEY);
}

let configured = false;
function configure() {
  if (configured) return;
  setVapidDetails(
    process.env.VAPID_SUBJECT ?? "mailto:hallo@example.ch",
    process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY!,
    process.env.VAPID_PRIVATE_KEY!,
  );
  configured = true;
}

/**
 * Sends one encrypted push message. Returns "gone" when the browser subscription
 * no longer exists (HTTP 404/410), so the caller can delete it.
 */
export async function deliverPush(target: PushTarget, payload: PushPayload): Promise<"sent" | "gone" | "failed"> {
  configure();
  try {
    await sendNotification(
      { endpoint: target.endpoint, keys: { p256dh: target.p256dh, auth: target.auth } },
      JSON.stringify(payload),
      { TTL: 60 * 60 * 24, urgency: "normal" },
    );
    return "sent";
  } catch (err) {
    const status = (err as { statusCode?: number }).statusCode;
    return status === 404 || status === 410 ? "gone" : "failed";
  }
}

/** Sends a push message to all devices of a user and removes dead subscriptions. */
export async function sendPushToUser(userId: string, payload: PushPayload): Promise<number> {
  if (!isPushConfigured()) return 0;
  const subs = await db.select().from(schema.pushSubscription).where(eq(schema.pushSubscription.userId, userId));
  let sent = 0;
  for (const s of subs) {
    const result = await deliverPush(s, payload);
    if (result === "sent") sent++;
    if (result === "gone") await db.delete(schema.pushSubscription).where(eq(schema.pushSubscription.id, s.id));
  }
  return sent;
}
