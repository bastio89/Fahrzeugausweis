import { and, asc, eq, sql } from "drizzle-orm";
import { db, schema } from "@/lib/db";
import { storage } from "@/lib/storage";
import { calculateNextMfk } from "@/lib/mfk";
import { createVignetteReminder, syncAutoReminders } from "@/lib/reminders/sync";
import type { RegistrationData } from "@/lib/registration/validation";

export type Vehicle = typeof schema.vehicle.$inferSelect;
export type VehicleExtras = {
  nickname: string | null;
  vehicleType: string;
  fuelType: string | null;
  nextInspectionDate: string | null;
  insuranceCompany: string | null;
  insuranceRenewalDate: string | null;
  insuranceNoticeMonths: number | null;
  insuranceCoverage: string | null;
  insurancePremiumChf: number | null;
  leasingEndDate: string | null;
};

/** Numeric columns are written as strings. */
function extrasToColumns<T extends Partial<VehicleExtras>>(e: T) {
  const { insurancePremiumChf, ...rest } = e;
  return insurancePremiumChf === undefined ? rest : { ...rest, insurancePremiumChf: insurancePremiumChf === null ? null : insurancePremiumChf.toFixed(2) };
}

/** Converts a vehicle row into RegistrationData (numerics come back as strings). */
export function rowToRegistration(v: Vehicle): RegistrationData {
  const num = (x: string | null) => (x === null ? null : Number(x));
  return {
    plateCanton: v.plateCanton,
    plateNumber: v.plateNumber,
    specialUse: v.specialUse,
    stammnummer: v.stammnummer,
    vehicleCategory: v.vehicleCategory,
    makeModel: v.makeModel,
    vin: v.vin,
    typeApproval: v.typeApproval,
    bodyType: v.bodyType,
    color: v.color,
    seatsTotal: v.seatsTotal,
    seatsFront: v.seatsFront,
    curbWeightKg: v.curbWeightKg,
    trailerLoadKg: v.trailerLoadKg,
    payloadKg: v.payloadKg,
    grossWeightKg: v.grossWeightKg,
    trainWeightKg: v.trainWeightKg,
    firstRegistration: v.firstRegistration,
    displacementCcm: v.displacementCcm,
    issueCanton: v.issueCanton,
    issueDate: v.issueDate,
    lastInspectionDate: v.lastInspectionDate,
    lastInspectionCanton: v.lastInspectionCanton,
    roofLoadKg: v.roofLoadKg,
    emissionCode: v.emissionCode,
    powerKw: num(v.powerKw),
    powerToWeight: num(v.powerToWeight),
  };
}

function registrationToColumns(r: RegistrationData) {
  return {
    ...r,
    powerKw: r.powerKw === null ? null : String(r.powerKw),
    powerToWeight: r.powerToWeight === null ? null : String(r.powerToWeight),
  };
}

export function vehicleName(v: Pick<Vehicle, "nickname" | "makeModel" | "plateCanton" | "plateNumber">, fallback: string) {
  return v.nickname || v.makeModel || (v.plateCanton ? `${v.plateCanton} ${v.plateNumber ?? ""}`.trim() : fallback);
}

export function plateText(v: Pick<Vehicle, "plateCanton" | "plateNumber">) {
  if (!v.plateCanton && !v.plateNumber) return null;
  const n = (v.plateNumber ?? "").replace(/(\d)(?=(\d{3})+$)/g, "$1 ");
  return `${v.plateCanton ?? ""} ${n}`.trim();
}

export function nextMfk(v: Vehicle) {
  return calculateNextMfk({
    vehicleType: v.vehicleType,
    firstRegistration: v.firstRegistration,
    lastInspectionDate: v.lastInspectionDate,
    nextInspectionDate: v.nextInspectionDate,
  });
}

export async function listVehicles(userId: string) {
  return db.select().from(schema.vehicle).where(eq(schema.vehicle.userId, userId)).orderBy(asc(schema.vehicle.createdAt));
}

export async function getVehicle(userId: string, id: string): Promise<Vehicle | null> {
  if (!/^[0-9a-f-]{36}$/i.test(id)) return null;
  const [v] = await db
    .select()
    .from(schema.vehicle)
    .where(and(eq(schema.vehicle.id, id), eq(schema.vehicle.userId, userId)))
    .limit(1);
  return v ?? null;
}

export async function createVehicle(
  userId: string,
  extras: VehicleExtras,
  registration: RegistrationData,
  source: { kind: "manual" | "scan"; rawFields?: Record<string, string> } = { kind: "manual" },
): Promise<Vehicle> {
  const [v] = await db
    .insert(schema.vehicle)
    .values({
      userId,
      ...extrasToColumns(extras),
      ...registrationToColumns(registration),
      registrationSource: source.kind,
      registrationVerifiedAt: source.kind === "scan" ? new Date() : null,
      rawFields: source.rawFields,
    })
    .returning();
  if (v.vehicleType !== "anhaenger") await createVignetteReminder(userId, v.id);
  await syncAutoReminders(v.id);
  return v;
}

export async function updateVehicle(
  userId: string,
  id: string,
  patch: Partial<VehicleExtras> & { registration?: RegistrationData; source?: "scan"; rawFields?: Record<string, string> },
) {
  const { registration, source, rawFields, ...extras } = patch;
  await db
    .update(schema.vehicle)
    .set({
      ...extrasToColumns(extras),
      ...(registration ? registrationToColumns(registration) : {}),
      ...(source === "scan" ? { registrationSource: "scan", registrationVerifiedAt: new Date(), rawFields } : {}),
      updatedAt: new Date(),
    })
    .where(and(eq(schema.vehicle.id, id), eq(schema.vehicle.userId, userId)));
  await syncAutoReminders(id);
}

/** Deletes a vehicle with its files; DB rows cascade. */
export async function deleteVehicle(userId: string, id: string) {
  const v = await getVehicle(userId, id);
  if (!v) return;
  const docs = await db
    .select({ key: schema.document.fileKey })
    .from(schema.document)
    .where(eq(schema.document.vehicleId, id));
  const keys = [...docs.map((d) => d.key), ...(v.photoKey ? [v.photoKey] : [])];
  await Promise.all(keys.map((k) => storage().delete(k).catch(() => undefined)));
  await db.delete(schema.vehicle).where(and(eq(schema.vehicle.id, id), eq(schema.vehicle.userId, userId)));
}

/** Highest known odometer reading from odometer, fuel and cost entries. */
export async function latestOdometer(vehicleId: string): Promise<number | null> {
  const rows = await db.execute<{ km: number | null }>(sql`
    select max(km) as km from (
      select km from odometer_entry where vehicle_id = ${vehicleId}
      union all select odometer_km as km from fuel_entry where vehicle_id = ${vehicleId}
      union all select odometer_km as km from cost_entry where vehicle_id = ${vehicleId} and odometer_km is not null
    ) t`);
  const km = rows[0]?.km;
  return km === null || km === undefined ? null : Number(km);
}
