import { eq } from "drizzle-orm";
import { db, schema } from "@/lib/db";
import { audit } from "@/lib/audit";

export type ConsentSource = "register" | "settings" | "prompt" | "unsubscribe";

/**
 * Sets the e-mail consent for partner offers (UWG Art. 3 Abs. 1 lit. o). The timestamp
 * of the consent is kept while it stays on; every change is written to the audit log.
 * Returns whether the value changed.
 */
export async function setOffersEmailConsent(userId: string, value: boolean, source: ConsentSource, ip?: string): Promise<boolean> {
  const [row] = await db
    .select({ offersEmail: schema.user.offersEmail, consentAt: schema.user.offersEmailConsentAt })
    .from(schema.user)
    .where(eq(schema.user.id, userId))
    .limit(1);
  if (!row) return false;
  const now = new Date();
  const changed = row.offersEmail !== value;
  await db
    .update(schema.user)
    .set({
      offersEmail: value,
      offersEmailConsentAt: value ? (changed ? now : (row.consentAt ?? now)) : null,
      offersEmailAskedAt: now,
      updatedAt: now,
    })
    .where(eq(schema.user.id, userId));
  if (changed || source === "prompt") await audit({ userId, action: "offers.consent", meta: { source, value }, ip });
  return changed;
}
