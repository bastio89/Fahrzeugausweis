"use server";

import { eq } from "drizzle-orm";
import { db, schema } from "@/lib/db";
import { getSession } from "@/lib/session";
import { isLocale } from "./routing";

/**
 * Stores a language choice in the account when someone is signed in, so the app, emails and
 * reminders follow it. The locale cookie is set by the navigation that follows on the client.
 */
export async function savePreferredLocale(locale: string): Promise<void> {
  if (!isLocale(locale)) return;
  const session = await getSession();
  if (!session) return;
  await db.update(schema.user).set({ locale, updatedAt: new Date() }).where(eq(schema.user.id, session.user.id));
}
