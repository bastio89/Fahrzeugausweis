import { z } from "zod";
import { FIELD_KEYS } from "@/lib/registration/validation";
import { FUEL_TYPES, VEHICLE_TYPES } from "./constants";

/** Reads the raw registration field texts (inputs named f_{nr}) from a form. */
export function readRawFields(formData: FormData): Record<string, string> {
  const out: Record<string, string> = {};
  for (const nr of Object.keys(FIELD_KEYS)) out[nr] = String(formData.get(`f_${nr}`) ?? "").slice(0, 200);
  return out;
}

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

/** Reads the vehicle fields that are not on the Ausweis (raw strings for re-display, parsed values). */
export function readExtras(formData: FormData) {
  const raw: Record<string, string> = {};
  const val: Record<string, string | null> = {};
  for (const k of EXTRA_KEYS) {
    const v = String(formData.get(k) ?? "").trim();
    raw[k] = v;
    val[k] = v === "" ? null : v;
  }
  return { raw, parsed: extrasSchema.safeParse(val) };
}
