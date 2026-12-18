import { and, desc, eq } from "drizzle-orm";
import { db, schema } from "@/lib/db";

export type ServiceEntry = typeof schema.serviceEntry.$inferSelect;
export type ServiceRow = ServiceEntry & { amountChf: number | null };
export type TireSet = typeof schema.tireSet.$inferSelect;

const isUuid = (id: string) => /^[0-9a-f-]{36}$/i.test(id);

/** Service book of a vehicle, newest first, with the amount from the linked cost entry. */
export async function listServiceEntries(userId: string, vehicleId: string): Promise<ServiceRow[]> {
  const rows = await db
    .select({ entry: schema.serviceEntry, amount: schema.costEntry.amountChf })
    .from(schema.serviceEntry)
    .leftJoin(schema.costEntry, eq(schema.costEntry.id, schema.serviceEntry.costEntryId))
    .where(and(eq(schema.serviceEntry.userId, userId), eq(schema.serviceEntry.vehicleId, vehicleId)))
    .orderBy(desc(schema.serviceEntry.date), desc(schema.serviceEntry.createdAt));
  return rows.map((r) => ({ ...r.entry, amountChf: r.amount === null ? null : Number(r.amount) }));
}

export async function getServiceEntry(userId: string, id: string): Promise<ServiceRow | null> {
  if (!isUuid(id)) return null;
  const [r] = await db
    .select({ entry: schema.serviceEntry, amount: schema.costEntry.amountChf })
    .from(schema.serviceEntry)
    .leftJoin(schema.costEntry, eq(schema.costEntry.id, schema.serviceEntry.costEntryId))
    .where(and(eq(schema.serviceEntry.id, id), eq(schema.serviceEntry.userId, userId)))
    .limit(1);
  return r ? { ...r.entry, amountChf: r.amount === null ? null : Number(r.amount) } : null;
}

export async function listTireSets(userId: string, vehicleId: string): Promise<TireSet[]> {
  return db
    .select()
    .from(schema.tireSet)
    .where(and(eq(schema.tireSet.userId, userId), eq(schema.tireSet.vehicleId, vehicleId)))
    .orderBy(desc(schema.tireSet.mounted), schema.tireSet.season, schema.tireSet.createdAt);
}

export async function getTireSet(userId: string, id: string): Promise<TireSet | null> {
  if (!isUuid(id)) return null;
  const [r] = await db
    .select()
    .from(schema.tireSet)
    .where(and(eq(schema.tireSet.id, id), eq(schema.tireSet.userId, userId)))
    .limit(1);
  return r ?? null;
}
