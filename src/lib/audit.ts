import { db, schema } from "@/lib/db";

/** Records security-relevant events. Never store content or personal data in meta. */
export async function audit(entry: { userId: string | null; action: string; meta?: Record<string, unknown>; ip?: string }) {
  try {
    await db.insert(schema.auditLog).values({ userId: entry.userId, action: entry.action, meta: entry.meta, ip: entry.ip });
  } catch (err) {
    console.error("audit log failed", err);
  }
}
