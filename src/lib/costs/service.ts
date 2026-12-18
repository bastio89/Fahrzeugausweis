import { and, asc, desc, eq, gt, gte, lt, lte, sql } from "drizzle-orm";
import { addYears } from "@/lib/utils";
import { db, schema } from "@/lib/db";
import type { FuelPoint, FuelUnit } from "@/lib/fuel/consumption";
import type { Reading } from "./summary";

export type CostRow = {
  id: string;
  category: string;
  amount: number;
  date: string;
  odometerKm: number | null;
  note: string | null;
  /** File of the scanned receipt, if it was kept as a document */
  receiptKey?: string | null;
};

export type FuelRow = FuelPoint & { note: string | null; receiptKey?: string | null };
export type OdometerRow = { id: string; date: string; km: number };

export async function listCosts(userId: string, vehicleId: string): Promise<CostRow[]> {
  const rows = await db
    .select({ entry: schema.costEntry, receiptKey: schema.document.fileKey })
    .from(schema.costEntry)
    .leftJoin(schema.document, eq(schema.document.id, schema.costEntry.documentId))
    .where(and(eq(schema.costEntry.userId, userId), eq(schema.costEntry.vehicleId, vehicleId)))
    .orderBy(desc(schema.costEntry.date), desc(schema.costEntry.createdAt));
  return rows.map(({ entry: r, receiptKey }) => ({
    id: r.id,
    category: r.category,
    amount: Number(r.amountChf),
    date: r.date,
    odometerKm: r.odometerKm,
    note: r.note,
    receiptKey,
  }));
}

export async function getCost(userId: string, id: string) {
  const [r] = await db
    .select()
    .from(schema.costEntry)
    .where(and(eq(schema.costEntry.id, id), eq(schema.costEntry.userId, userId)))
    .limit(1);
  return r ?? null;
}

export async function listFuel(userId: string, vehicleId: string): Promise<FuelRow[]> {
  const rows = await db
    .select({ entry: schema.fuelEntry, receiptKey: schema.document.fileKey })
    .from(schema.fuelEntry)
    .leftJoin(schema.document, eq(schema.document.id, schema.fuelEntry.documentId))
    .where(and(eq(schema.fuelEntry.userId, userId), eq(schema.fuelEntry.vehicleId, vehicleId)))
    .orderBy(desc(schema.fuelEntry.date), desc(schema.fuelEntry.odometerKm));
  return rows.map(({ entry: r, receiptKey }) => ({
    id: r.id,
    date: r.date,
    odometerKm: r.odometerKm,
    quantity: Number(r.quantity),
    unit: r.unit as FuelUnit,
    totalChf: Number(r.totalChf),
    fullTank: r.fullTank,
    note: r.note,
    receiptKey,
  }));
}

export async function getFuel(userId: string, id: string) {
  const [r] = await db
    .select()
    .from(schema.fuelEntry)
    .where(and(eq(schema.fuelEntry.id, id), eq(schema.fuelEntry.userId, userId)))
    .limit(1);
  return r ?? null;
}

export async function listOdometer(userId: string, vehicleId: string): Promise<OdometerRow[]> {
  return db
    .select({ id: schema.odometerEntry.id, date: schema.odometerEntry.date, km: schema.odometerEntry.km })
    .from(schema.odometerEntry)
    .where(and(eq(schema.odometerEntry.userId, userId), eq(schema.odometerEntry.vehicleId, vehicleId)))
    .orderBy(asc(schema.odometerEntry.date), asc(schema.odometerEntry.km));
}

/** All odometer readings of a vehicle (odometer, fuel and cost entries), optionally without one entry. */
export async function readingsFor(vehicleId: string, exclude?: string | (string | null)[]): Promise<Reading[]> {
  const rows = await db.execute<{ id: string; date: string; km: number }>(sql`
    select id, to_char(date, 'YYYY-MM-DD') as date, km from odometer_entry where vehicle_id = ${vehicleId}
    union all select id, to_char(date, 'YYYY-MM-DD'), odometer_km from fuel_entry where vehicle_id = ${vehicleId}
    union all select id, to_char(date, 'YYYY-MM-DD'), odometer_km from cost_entry where vehicle_id = ${vehicleId} and odometer_km is not null
    union all select id, to_char(date, 'YYYY-MM-DD'), odometer_km from service_entry where vehicle_id = ${vehicleId} and odometer_km is not null`);
  const skip = new Set((Array.isArray(exclude) ? exclude : [exclude]).filter(Boolean));
  return rows.filter((r) => !skip.has(r.id)).map((r) => ({ date: r.date, km: Number(r.km) }));
}

/** Costs (cost entries and fuel log) of all vehicles of a user in a calendar year, per vehicle. */
export async function costsByVehicleInYear(userId: string, year: number): Promise<Map<string, number>> {
  const from = `${year}-01-01`;
  const to = `${year + 1}-01-01`;
  const [costs, fuel] = await Promise.all([
    db
      .select({ vehicleId: schema.costEntry.vehicleId, n: sql<string>`sum(${schema.costEntry.amountChf})` })
      .from(schema.costEntry)
      .where(and(eq(schema.costEntry.userId, userId), gte(schema.costEntry.date, from), lt(schema.costEntry.date, to)))
      .groupBy(schema.costEntry.vehicleId),
    db
      .select({ vehicleId: schema.fuelEntry.vehicleId, n: sql<string>`sum(${schema.fuelEntry.totalChf})` })
      .from(schema.fuelEntry)
      .where(and(eq(schema.fuelEntry.userId, userId), gte(schema.fuelEntry.date, from), lt(schema.fuelEntry.date, to)))
      .groupBy(schema.fuelEntry.vehicleId),
  ]);
  const out = new Map<string, number>();
  for (const r of [...costs, ...fuel]) out.set(r.vehicleId, Math.round(((out.get(r.vehicleId) ?? 0) + Number(r.n ?? 0)) * 100) / 100);
  return out;
}

/** Sum of the «Versicherung» cost entries of the last 12 months, or null if there are none. */
export async function insuranceCostsLastYear(userId: string, vehicleId: string, today: string): Promise<number | null> {
  const from = addYears(today, -1);
  const [r] = await db
    .select({ total: sql<string | null>`sum(${schema.costEntry.amountChf})` })
    .from(schema.costEntry)
    .where(
      and(
        eq(schema.costEntry.userId, userId),
        eq(schema.costEntry.vehicleId, vehicleId),
        eq(schema.costEntry.category, "insurance"),
        gt(schema.costEntry.date, from),
        lte(schema.costEntry.date, today),
      ),
    );
  return r?.total === null || r?.total === undefined ? null : Number(r.total);
}
