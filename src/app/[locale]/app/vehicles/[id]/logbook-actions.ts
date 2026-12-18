"use server";

import { revalidatePath } from "next/cache";
import { and, eq } from "drizzle-orm";
import { getTranslations } from "next-intl/server";
import { redirect } from "@/i18n/navigation";
import { db, schema } from "@/lib/db";
import { getSession } from "@/lib/session";
import { getCost, getFuel, readingsFor } from "@/lib/costs/service";
import { odometerConflict } from "@/lib/costs/summary";
import { parseCostForm, parseFuelForm, parseOdometerForm, type FieldErrors } from "@/lib/costs/validation";
import { getAccessibleVehicle } from "@/lib/vehicles/access";
import { DocumentError, storeDocument, type DocumentCategory } from "@/lib/documents";
import { confirmReceiptJob, getReceiptJob, type ReceiptJobResult } from "@/lib/receipts";
import { receiptCorrections, type ReceiptKind } from "@/lib/receipts/fields";
import { MAX_SCAN_UPLOAD_BYTES } from "@/lib/scan";

export type ReceiptSaveError = "quotaExceeded" | "invalidImage" | "tooLarge";

export type EntryFormState = {
  error?: "invalid" | "notFound" | "receipt";
  receiptError?: ReceiptSaveError;
  fieldErrors?: FieldErrors;
  values?: Record<string, string>;
};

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

/** A receipt scan the new entry comes from, and the photo if the user keeps it as a document. */
async function receiptFrom(formData: FormData, userId: string) {
  const jobId = String(formData.get("receiptJob") ?? "");
  if (!jobId) return null;
  const job = await getReceiptJob(userId, jobId);
  if (!job || job.status !== "done") return null;
  const file = formData.get("receipt");
  const keep = formData.get("keepReceipt") === "on" && file instanceof File && file.size > 0 ? file : null;
  return { job, values: (job.result as ReceiptJobResult | null)?.values ?? null, file: keep };
}

function documentCategory(kind: ReceiptKind, costCategory?: string): DocumentCategory {
  if (kind === "cost" && (costCategory === "service" || costCategory === "tires")) return "service";
  if (kind === "cost" && costCategory === "insurance") return "insurance";
  if (kind === "cost" && costCategory === "financing") return "leasing";
  return "invoice";
}

/** Stores the receipt photo in the vehicle's documents. */
async function keepReceipt(
  formData: FormData,
  userId: string,
  vehicleId: string,
  file: File,
  meta: { kind: ReceiptKind; date: string; note: string | null; category?: string },
): Promise<{ id: string } | { error: ReceiptSaveError }> {
  if (file.size > MAX_SCAN_UPLOAD_BYTES) return { error: "tooLarge" };
  const t = await getTranslations({ locale: String(formData.get("locale") ?? "de"), namespace: "receipts" });
  const base = t(meta.kind === "fuel" ? "documentFuel" : "documentCost");
  const label = meta.note?.split("\n")[0].trim().slice(0, 60);
  try {
    const doc = await storeDocument(userId, vehicleId, {
      buffer: Buffer.from(await file.arrayBuffer()),
      fileName: `beleg-${meta.date}.jpg`,
      category: documentCategory(meta.kind, meta.category),
      title: label ? `${base} · ${label}` : base,
      documentDate: meta.date,
    });
    return { id: doc.id };
  } catch (err) {
    if (err instanceof DocumentError) return { error: err.code === "quotaExceeded" ? "quotaExceeded" : err.code === "tooLarge" ? "tooLarge" : "invalidImage" };
    throw err;
  }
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
    const receipt = await receiptFrom(formData, ctx.userId);
    let documentId: string | null = null;
    if (receipt?.file) {
      const kept = await keepReceipt(formData, ctx.userId, ctx.vehicle.id, receipt.file, { kind: "cost", ...parsed.data });
      if ("error" in kept) return { error: "receipt", receiptError: kept.error, values };
      documentId = kept.id;
    }
    await db.insert(schema.costEntry).values({ ...parsed.data, documentId, userId: ctx.userId, vehicleId: ctx.vehicle.id });
    if (receipt) {
      const saved = { kind: "cost" as const, date: parsed.data.date, total: Number(parsed.data.amountChf), category: parsed.data.category };
      await confirmReceiptJob(receipt.job.id, ctx.vehicle.id, "cost", receipt.values ? receiptCorrections(receipt.values, saved) : []);
    }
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
    const receipt = await receiptFrom(formData, ctx.userId);
    let documentId: string | null = null;
    if (receipt?.file) {
      const kept = await keepReceipt(formData, ctx.userId, ctx.vehicle.id, receipt.file, { kind: "fuel", date: parsed.data.date, note: parsed.data.note });
      if ("error" in kept) return { error: "receipt", receiptError: kept.error, values };
      documentId = kept.id;
    }
    await db.insert(schema.fuelEntry).values({ ...parsed.data, documentId, userId: ctx.userId, vehicleId: ctx.vehicle.id });
    if (receipt) {
      const saved = { kind: "fuel" as const, date: parsed.data.date, total: Number(parsed.data.totalChf), quantity: Number(parsed.data.quantity), unit: parsed.data.unit };
      await confirmReceiptJob(receipt.job.id, ctx.vehicle.id, "fuel", receipt.values ? receiptCorrections(receipt.values, saved) : []);
    }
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
