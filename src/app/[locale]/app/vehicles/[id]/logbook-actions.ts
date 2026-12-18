"use server";

import { revalidatePath } from "next/cache";
import { and, eq } from "drizzle-orm";
import { redirect } from "@/i18n/navigation";
import { db, schema } from "@/lib/db";
import { getSession } from "@/lib/session";
import { getCost, getFuel, readingsFor } from "@/lib/costs/service";
import { odometerConflict } from "@/lib/costs/summary";
import { parseCostForm, parseFuelForm, parseOdometerForm, type FieldErrors } from "@/lib/costs/validation";
import { getAccessibleVehicle } from "@/lib/vehicles/access";

export type EntryFormState = { error?: "invalid" | "notFound"; fieldErrors?: FieldErrors; values?: Record<string, string> };

const KEYS = ["vehicleId", "id", "category", "amount", "date", "odometerKm", "note", "quantity", "unit", "totalChf", "fullTank", "km"];

function readValues(formData: FormData) {
  const v: Record<string, string> = {};
  for (const k of KEYS) v[k] = String(formData.get(k) ?? "").trim();
  return v;
}

function done(formData: FormData, vehicleId: string, tab: "costs" | "fuel" | "") {
  const locale = String(formData.get("locale") ?? "de");
  revalidatePath(`/${locale}/app`, "layout");
  redirect({ href: `/app/vehicles/${vehicleId}${tab ? `/${tab}` : ""}`, locale });
}

async function context(formData: FormData) {
  const session = await getSession();
  if (!session) return null;
  // Owner or household member; entries belong to the owner's account
  const vehicle = await getAccessibleVehicle(session.user.id, String(formData.get("vehicleId") ?? ""));
  if (!vehicle) return null;
  return { userId: vehicle.userId, vehicle };
}

async function checkReading(vehicleId: string, date: string, km: number | null, excludeId?: string): Promise<string | null> {
  if (km === null) return null;
  return odometerConflict(await readingsFor(vehicleId, excludeId), date, km);
}

export async function saveCost(_prev: EntryFormState, formData: FormData): Promise<EntryFormState> {
  const ctx = await context(formData);
  if (!ctx) return { error: "notFound" };
  const values = readValues(formData);
  const parsed = parseCostForm(values);
  if (!parsed.ok) return { error: "invalid", fieldErrors: parsed.fieldErrors, values };
  const id = values.id || null;
  if (id) {
    const existing = await getCost(ctx.userId, id);
    if (!existing || existing.vehicleId !== ctx.vehicle.id) return { error: "notFound" };
  }
  const conflict = await checkReading(ctx.vehicle.id, parsed.data.date, parsed.data.odometerKm, id ?? undefined);
  if (conflict) return { error: "invalid", fieldErrors: { odometerKm: conflict }, values };

  if (id) {
    await db.update(schema.costEntry).set(parsed.data).where(and(eq(schema.costEntry.id, id), eq(schema.costEntry.userId, ctx.userId)));
  } else {
    await db.insert(schema.costEntry).values({ ...parsed.data, userId: ctx.userId, vehicleId: ctx.vehicle.id });
  }
  done(formData, ctx.vehicle.id, "costs");
  return {};
}

export async function deleteCostAction(formData: FormData) {
  const ctx = await context(formData);
  if (!ctx) return;
  await db
    .delete(schema.costEntry)
    .where(and(eq(schema.costEntry.id, String(formData.get("id"))), eq(schema.costEntry.userId, ctx.userId)));
  done(formData, ctx.vehicle.id, "costs");
}

export async function saveFuel(_prev: EntryFormState, formData: FormData): Promise<EntryFormState> {
  const ctx = await context(formData);
  if (!ctx) return { error: "notFound" };
  const values = readValues(formData);
  const parsed = parseFuelForm(values);
  if (!parsed.ok) return { error: "invalid", fieldErrors: parsed.fieldErrors, values };
  const id = values.id || null;
  if (id) {
    const existing = await getFuel(ctx.userId, id);
    if (!existing || existing.vehicleId !== ctx.vehicle.id) return { error: "notFound" };
  }
  const conflict = await checkReading(ctx.vehicle.id, parsed.data.date, parsed.data.odometerKm, id ?? undefined);
  if (conflict) return { error: "invalid", fieldErrors: { odometerKm: conflict }, values };

  if (id) {
    await db.update(schema.fuelEntry).set(parsed.data).where(and(eq(schema.fuelEntry.id, id), eq(schema.fuelEntry.userId, ctx.userId)));
  } else {
    await db.insert(schema.fuelEntry).values({ ...parsed.data, userId: ctx.userId, vehicleId: ctx.vehicle.id });
  }
  done(formData, ctx.vehicle.id, "fuel");
  return {};
}

export async function deleteFuelAction(formData: FormData) {
  const ctx = await context(formData);
  if (!ctx) return;
  await db
    .delete(schema.fuelEntry)
    .where(and(eq(schema.fuelEntry.id, String(formData.get("id"))), eq(schema.fuelEntry.userId, ctx.userId)));
  done(formData, ctx.vehicle.id, "fuel");
}

export async function saveOdometer(_prev: EntryFormState, formData: FormData): Promise<EntryFormState> {
  const ctx = await context(formData);
  if (!ctx) return { error: "notFound" };
  const values = readValues(formData);
  const parsed = parseOdometerForm(values);
  if (!parsed.ok) return { error: "invalid", fieldErrors: parsed.fieldErrors, values };
  const conflict = await checkReading(ctx.vehicle.id, parsed.data.date, parsed.data.km);
  if (conflict) return { error: "invalid", fieldErrors: { km: conflict }, values };
  await db.insert(schema.odometerEntry).values({ ...parsed.data, userId: ctx.userId, vehicleId: ctx.vehicle.id });
  done(formData, ctx.vehicle.id, String(formData.get("tab")) === "fuel" ? "fuel" : "");
  return {};
}

export async function deleteOdometerAction(formData: FormData) {
  const ctx = await context(formData);
  if (!ctx) return;
  await db
    .delete(schema.odometerEntry)
    .where(and(eq(schema.odometerEntry.id, String(formData.get("id"))), eq(schema.odometerEntry.userId, ctx.userId)));
  done(formData, ctx.vehicle.id, String(formData.get("tab")) === "fuel" ? "fuel" : "");
}
