"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { redirect } from "@/i18n/navigation";
import { getSession } from "@/lib/session";
import { canAddVehicle, hasStorageFor } from "@/lib/limits";
import { parseRawFields, validateRegistration, type Issue } from "@/lib/registration/validation";
import { readRawFields } from "@/lib/vehicles/form";
import { createVehicle, deleteVehicle, getVehicle, updateVehicle, type VehicleExtras } from "@/lib/vehicles/service";
import { FUEL_TYPES, VEHICLE_TYPES } from "@/lib/vehicles/constants";
import { storage, userPrefix } from "@/lib/storage";
import { normalizeImage } from "@/lib/images";
import { db, schema } from "@/lib/db";
import { and, eq } from "drizzle-orm";
import { randomUUID } from "node:crypto";

export type VehicleFormState = {
  error?: "invalid" | "limit" | "notFound";
  issues?: Issue[];
  values?: Record<string, string>;
  extras?: Record<string, string>;
};

const isoDate = z
  .string()
  .regex(/^\d{4}-\d{2}-\d{2}$/)
  .nullable();

const extrasSchema = z.object({
  nickname: z.string().trim().max(80).nullable(),
  vehicleType: z.enum(VEHICLE_TYPES),
  fuelType: z.enum(FUEL_TYPES).nullable(),
  nextInspectionDate: isoDate,
  insuranceCompany: z.string().trim().max(120).nullable(),
  insuranceRenewalDate: isoDate,
  insuranceNoticeMonths: z.coerce.number().int().min(0).max(24).nullable(),
  leasingEndDate: isoDate,
});

const EXTRA_KEYS = [
  "nickname",
  "vehicleType",
  "fuelType",
  "nextInspectionDate",
  "insuranceCompany",
  "insuranceRenewalDate",
  "insuranceNoticeMonths",
  "leasingEndDate",
] as const;

function readExtras(formData: FormData) {
  const raw: Record<string, string> = {};
  const val: Record<string, string | null> = {};
  for (const k of EXTRA_KEYS) {
    const v = String(formData.get(k) ?? "").trim();
    raw[k] = v;
    val[k] = v === "" ? null : v;
  }
  return { raw, parsed: extrasSchema.safeParse(val) };
}

export async function saveVehicle(_prev: VehicleFormState, formData: FormData): Promise<VehicleFormState> {
  const session = await getSession();
  if (!session) return { error: "notFound" };
  const userId = session.user.id;
  const locale = String(formData.get("locale") ?? "de");
  const id = String(formData.get("id") ?? "") || null;

  const values = readRawFields(formData);
  const { raw: extrasRaw, parsed } = readExtras(formData);
  const { data, issues: parseIssues } = parseRawFields(values);
  const issues = [...parseIssues, ...validateRegistration(data)];
  if (!parsed.success || issues.some((i) => i.level === "error")) {
    return { error: "invalid", issues, values, extras: extrasRaw };
  }
  const extras = parsed.data as VehicleExtras;

  let vehicleId: string;
  if (id) {
    const existing = await getVehicle(userId, id);
    if (!existing) return { error: "notFound" };
    await updateVehicle(userId, id, { ...extras, registration: data });
    vehicleId = id;
  } else {
    if (!(await canAddVehicle(userId))) return { error: "limit", issues, values, extras: extrasRaw };
    const v = await createVehicle(userId, extras, data);
    vehicleId = v.id;
  }
  revalidatePath(`/${locale}/app`, "layout");
  redirect({ href: `/app/vehicles/${vehicleId}`, locale });
  return {};
}

export async function deleteVehicleAction(formData: FormData) {
  const session = await getSession();
  if (!session) return;
  const locale = String(formData.get("locale") ?? "de");
  await deleteVehicle(session.user.id, String(formData.get("id")));
  revalidatePath(`/${locale}/app`, "layout");
  redirect({ href: "/app/vehicles", locale });
}

export type PhotoState = { error?: "tooLarge" | "wrongType" | "quota" | "failed"; ok?: boolean };

const MAX_PHOTO_BYTES = 10 * 1024 * 1024;

export async function uploadVehiclePhoto(_prev: PhotoState, formData: FormData): Promise<PhotoState> {
  const session = await getSession();
  if (!session) return { error: "failed" };
  const userId = session.user.id;
  const v = await getVehicle(userId, String(formData.get("id")));
  const file = formData.get("photo");
  if (!v || !(file instanceof File) || file.size === 0) return { error: "failed" };
  if (file.size > MAX_PHOTO_BYTES) return { error: "tooLarge" };
  if (!file.type.startsWith("image/")) return { error: "wrongType" };
  let img: { body: Buffer; contentType: string };
  try {
    img = await normalizeImage(Buffer.from(await file.arrayBuffer()), { maxEdge: 1600 });
  } catch {
    return { error: "wrongType" };
  }
  if (!(await hasStorageFor(userId, img.body.length - v.photoSizeBytes))) return { error: "quota" };
  const key = `${userPrefix(userId)}vehicles/${v.id}/photo-${randomUUID()}.webp`;
  await storage().put(key, img.body, img.contentType);
  if (v.photoKey) await storage().delete(v.photoKey).catch(() => undefined);
  await db
    .update(schema.vehicle)
    .set({ photoKey: key, photoSizeBytes: img.body.length, updatedAt: new Date() })
    .where(and(eq(schema.vehicle.id, v.id), eq(schema.vehicle.userId, userId)));
  revalidatePath(`/${String(formData.get("locale") ?? "de")}/app`, "layout");
  return { ok: true };
}

export async function removeVehiclePhoto(formData: FormData) {
  const session = await getSession();
  if (!session) return;
  const v = await getVehicle(session.user.id, String(formData.get("id")));
  if (!v?.photoKey) return;
  await storage().delete(v.photoKey).catch(() => undefined);
  await db
    .update(schema.vehicle)
    .set({ photoKey: null, photoSizeBytes: 0, updatedAt: new Date() })
    .where(eq(schema.vehicle.id, v.id));
  revalidatePath(`/${String(formData.get("locale") ?? "de")}/app`, "layout");
}
