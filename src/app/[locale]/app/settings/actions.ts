"use server";

import { headers } from "next/headers";
import { refresh } from "next/cache";
import { eq } from "drizzle-orm";
import { z } from "zod";
import { redirect } from "@/i18n/navigation";
import { routing } from "@/i18n/routing";
import { auth } from "@/lib/auth";
import { db, schema } from "@/lib/db";
import { getSession } from "@/lib/session";
import { storage, UPLOADS_PREFIX, userPrefix } from "@/lib/storage";
import { sendEmail } from "@/lib/email";
import { accountDeletedEmail } from "@/lib/email/templates";
import { cancelBillingForUser } from "@/lib/billing";
import { audit } from "@/lib/audit";
import { clientIp } from "@/lib/request";
import { isDataSharingMode } from "@/lib/offers/config";
import { setOffersEmailConsent } from "@/lib/offers/consent";

export type ActionState = { ok?: boolean; error?: string };

async function userIdOrThrow() {
  const session = await getSession();
  if (!session) throw new Error("Unauthorized");
  return session.user.id;
}

const profileSchema = z.object({
  name: z.string().trim().min(1).max(100),
  locale: z.enum(routing.locales),
});

export async function updateProfile(_prev: ActionState, formData: FormData): Promise<ActionState> {
  const userId = await userIdOrThrow();
  const parsed = profileSchema.safeParse({ name: formData.get("name"), locale: formData.get("locale") });
  if (!parsed.success) return { error: "invalid" };
  await db
    .update(schema.user)
    .set({ name: parsed.data.name, locale: parsed.data.locale, updatedAt: new Date() })
    .where(eq(schema.user.id, userId));
  const current = formData.get("currentLocale");
  if (current !== parsed.data.locale) redirect({ href: "/app/settings", locale: parsed.data.locale });
  return { ok: true };
}

export async function updatePreferences(_prev: ActionState, formData: FormData): Promise<ActionState> {
  const userId = await userIdOrThrow();
  const on = (k: string) => formData.get(k) === "on";
  await db
    .update(schema.user)
    .set({
      emailReminders: on("emailReminders"),
      pushReminders: on("pushReminders"),
      storeHolderData: on("storeHolderData"),
      keepScanImages: on("keepScanImages"),
      updatedAt: new Date(),
    })
    .where(eq(schema.user.id, userId));
  return { ok: true };
}

/** Partner offers card (docs/AFFILIATE.md 4.7). E-mail consent is logged with a timestamp. */
export async function updateOfferPreferences(_prev: ActionState, formData: FormData): Promise<ActionState> {
  const userId = await userIdOrThrow();
  const sharing = formData.get("offersDataSharing");
  if (!isDataSharingMode(sharing)) return { error: "invalid" };
  await db
    .update(schema.user)
    .set({ offersInApp: formData.get("offersInApp") === "on", offersDataSharing: sharing, updatedAt: new Date() })
    .where(eq(schema.user.id, userId));
  await setOffersEmailConsent(userId, formData.get("offersEmail") === "on", "settings", await clientIp());
  return { ok: true };
}

/** Answer to the one-time prompt on the dashboard for accounts created before the checkbox existed. */
export async function answerOffersPrompt(formData: FormData): Promise<void> {
  const userId = await userIdOrThrow();
  await setOffersEmailConsent(userId, formData.get("answer") === "yes", "prompt", await clientIp());
  refresh();
}

export async function deleteAccount(_prev: ActionState, formData: FormData): Promise<ActionState> {
  const session = await getSession();
  if (!session) return { error: "unauthorized" };
  const locale = String(formData.get("locale") ?? "de");
  const expected = String(formData.get("expected") ?? "");
  if (!expected || String(formData.get("confirm") ?? "").trim() !== expected) return { error: "confirm" };

  const userId = session.user.id;
  const [row] = await db.select().from(schema.user).where(eq(schema.user.id, userId)).limit(1);
  if (!row) return { error: "unauthorized" };

  await cancelBillingForUser(userId);
  await storage().deletePrefix(userPrefix(userId));
  await storage().deletePrefix(`${UPLOADS_PREFIX}${userId}/`);
  await auth.api.signOut({ headers: await headers() }).catch(() => undefined);
  await db.delete(schema.user).where(eq(schema.user.id, userId)); // cascades to all user data
  await audit({ userId: null, action: "account.deleted", meta: { userId } });
  try {
    const mail = await accountDeletedEmail({ name: row.name, locale: row.locale });
    await sendEmail({ to: row.email, ...mail });
  } catch (err) {
    console.error("deletion email failed", err);
  }
  redirect({ href: "/?deleted=1", locale });
  return { ok: true };
}
