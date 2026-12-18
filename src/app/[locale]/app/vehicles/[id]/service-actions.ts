"use server";

import { revalidatePath } from "next/cache";
import { and, eq, ne } from "drizzle-orm";
import { redirect } from "@/i18n/navigation";
import { db, schema } from "@/lib/db";
import { getSession } from "@/lib/session";
import { readingsFor } from "@/lib/costs/service";
import { odometerConflict } from "@/lib/costs/summary";
import { parseKm } from "@/lib/numbers";
import { todayIso } from "@/lib/utils";
import { getServiceEntry, getTireSet } from "@/lib/service/service";
import { SERVICE_COST_CATEGORY, parseServiceForm, parseTireForm } from "@/lib/service/validation";
import { validDate } from "@/lib/costs/validation";
import type { EntryFormState } from "./logbook-actions";
import { getAccessibleVehicle } from "@/lib/vehicles/access";

const KEYS = ["id", "kind", "date", "odometerKm", "workshop", "work", "amount", "nextDate", "season", "label", "size", "dot", "treadMm", "treadMeasuredAt", "storage", "notes"];

function readValues(formData: FormData) {
  const v: Record<string, string> = {};
  for (const k of KEYS) v[k] = String(formData.get(k) ?? "").trim();
  return v;
}

async function context(formData: FormData) {
  const session = await getSession();
  if (!session) return null;
  // Owner or household member; entries belong to the owner's account
  const vehicle = await getAccessibleVehicle(session.user.id, String(formData.get("vehicleId") ?? ""));
  if (!vehicle) return null;
  return { userId: vehicle.userId, vehicle };
}

function done(formData: FormData, vehicleId: string) {
  const locale = String(formData.get("locale") ?? "de");
  revalidatePath(`/${locale}/app`, "layout");
  redirect({ href: `/app/vehicles/${vehicleId}/service`, locale });
}

/** Note on the linked cost entry, so the costs tab says what the amount was for. */
function costNote(workshop: string | null, work: string | null) {
  return [workshop, work].filter(Boolean).join(" · ").slice(0, 500) || null;
}

export async function saveService(_prev: EntryFormState, formData: FormData): Promise<EntryFormState> {
  const ctx = await context(formData);
  if (!ctx) return { error: "notFound" };
  const values = readValues(formData);
  const parsed = parseServiceForm(values);
  if (!parsed.ok) return { error: "invalid", fieldErrors: parsed.fieldErrors, values };
  const data = parsed.data;
  const id = values.id || null;
  const existing = id ? await getServiceEntry(ctx.userId, id) : null;
  if (id && (!existing || existing.vehicleId !== ctx.vehicle.id)) return { error: "notFound" };

  if (data.odometerKm !== null) {
    const conflict = odometerConflict(await readingsFor(ctx.vehicle.id, [existing?.id ?? null, existing?.costEntryId ?? null]), data.date, data.odometerKm);
    if (conflict) return { error: "invalid", fieldErrors: { odometerKm: conflict }, values };
  }

  const cost = {
    category: SERVICE_COST_CATEGORY[data.kind],
    date: data.date,
    odometerKm: data.odometerKm,
    note: costNote(data.workshop, data.work),
  };
  await db.transaction(async (tx) => {
    let costEntryId = existing?.costEntryId ?? null;
    if (data.amountChf === null) {
      if (costEntryId) await tx.delete(schema.costEntry).where(and(eq(schema.costEntry.id, costEntryId), eq(schema.costEntry.userId, ctx.userId)));
      costEntryId = null;
    } else if (costEntryId) {
      await tx
        .update(schema.costEntry)
        .set({ ...cost, amountChf: data.amountChf })
        .where(and(eq(schema.costEntry.id, costEntryId), eq(schema.costEntry.userId, ctx.userId)));
    } else {
      const [row] = await tx
        .insert(schema.costEntry)
        .values({ ...cost, amountChf: data.amountChf, userId: ctx.userId, vehicleId: ctx.vehicle.id })
        .returning({ id: schema.costEntry.id });
      costEntryId = row.id;
    }
    const entry = { kind: data.kind, date: data.date, odometerKm: data.odometerKm, workshop: data.workshop, work: data.work, costEntryId, updatedAt: new Date() };
    if (existing) {
      await tx.update(schema.serviceEntry).set(entry).where(eq(schema.serviceEntry.id, existing.id));
    } else {
      await tx.insert(schema.serviceEntry).values({ ...entry, userId: ctx.userId, vehicleId: ctx.vehicle.id });
    }
    if (data.nextDate) {
      await tx.insert(schema.reminder).values({ userId: ctx.userId, vehicleId: ctx.vehicle.id, type: "service", dueDate: data.nextDate });
    }
  });
  done(formData, ctx.vehicle.id);
  return {};
}

export async function deleteServiceAction(formData: FormData) {
  const ctx = await context(formData);
  if (!ctx) return;
  const entry = await getServiceEntry(ctx.userId, String(formData.get("id") ?? ""));
  if (!entry || entry.vehicleId !== ctx.vehicle.id) return;
  await db.transaction(async (tx) => {
    await tx.delete(schema.serviceEntry).where(eq(schema.serviceEntry.id, entry.id));
    if (entry.costEntryId) await tx.delete(schema.costEntry).where(and(eq(schema.costEntry.id, entry.costEntryId), eq(schema.costEntry.userId, ctx.userId)));
  });
  done(formData, ctx.vehicle.id);
}

export async function saveTire(_prev: EntryFormState, formData: FormData): Promise<EntryFormState> {
  const ctx = await context(formData);
  if (!ctx) return { error: "notFound" };
  const values = readValues(formData);
  const parsed = parseTireForm(values);
  if (!parsed.ok) return { error: "invalid", fieldErrors: parsed.fieldErrors, values };
  const id = values.id || null;
  if (id) {
    const existing = await getTireSet(ctx.userId, id);
    if (!existing || existing.vehicleId !== ctx.vehicle.id) return { error: "notFound" };
    await db.update(schema.tireSet).set({ ...parsed.data, updatedAt: new Date() }).where(eq(schema.tireSet.id, id));
  } else {
    await db.insert(schema.tireSet).values({ ...parsed.data, userId: ctx.userId, vehicleId: ctx.vehicle.id });
  }
  done(formData, ctx.vehicle.id);
  return {};
}

export async function deleteTireAction(formData: FormData) {
  const ctx = await context(formData);
  if (!ctx) return;
  await db
    .delete(schema.tireSet)
    .where(and(eq(schema.tireSet.id, String(formData.get("id") ?? "")), eq(schema.tireSet.userId, ctx.userId), eq(schema.tireSet.vehicleId, ctx.vehicle.id)));
  done(formData, ctx.vehicle.id);
}

/**
 * Records a tyre change: this set is now on the vehicle, the others are stored.
 * Also writes an entry in the service book (without amount; that can be added there).
 */
export async function mountTireAction(formData: FormData) {
  const ctx = await context(formData);
  if (!ctx) return;
  const set = await getTireSet(ctx.userId, String(formData.get("id") ?? ""));
  if (!set || set.vehicleId !== ctx.vehicle.id) return;
  const rawDate = String(formData.get("date") ?? "");
  const date = validDate(rawDate, todayIso()) ? rawDate : todayIso();
  let km = parseKm(String(formData.get("odometerKm") ?? ""));
  if (km !== null && odometerConflict(await readingsFor(ctx.vehicle.id), date, km)) km = null;
  const work = String(formData.get("work") ?? "").trim().slice(0, 1000) || null;

  await db.transaction(async (tx) => {
    await tx
      .update(schema.tireSet)
      .set({ mounted: false, updatedAt: new Date() })
      .where(and(eq(schema.tireSet.vehicleId, ctx.vehicle.id), ne(schema.tireSet.id, set.id)));
    await tx.update(schema.tireSet).set({ mounted: true, updatedAt: new Date() }).where(eq(schema.tireSet.id, set.id));
    await tx.insert(schema.serviceEntry).values({
      userId: ctx.userId,
      vehicleId: ctx.vehicle.id,
      kind: "tires",
      date,
      odometerKm: km,
      work,
      tireSetId: set.id,
    });
  });
  done(formData, ctx.vehicle.id);
}
