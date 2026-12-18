import { z } from "zod";
import { FIELD_KEYS } from "@/lib/registration/validation";
import { parseDecimal } from "@/lib/numbers";
import { FUEL_TYPES, INSURANCE_COVERAGES, VEHICLE_TYPES } from "./constants";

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

/** A number in Swiss notation («15'000», «0.15») within bounds; null stays null. */
const swissNumber = (min: number, max: number, opts: { int?: boolean; decimals?: number } = {}) =>
  z
    .string()
    .nullable()
    .transform((v, ctx) => {
      if (v === null) return null;
      const n = parseDecimal(v);
      if (n === null || n < min || n > max || (opts.int && !Number.isInteger(n))) {
        ctx.addIssue({ code: "custom", message: "range" });
        return z.NEVER;
      }
      const f = 10 ** (opts.decimals ?? 0);
      return Math.round(n * f) / f;
    });

const extrasSchema = z
  .object({
    nickname: z.string().trim().max(80).nullable(),
    vehicleType: z.enum(VEHICLE_TYPES),
    fuelType: z.enum(FUEL_TYPES).nullable(),
    nextInspectionDate: isoDate,
    insuranceCompany: z.string().trim().max(120).nullable(),
    insuranceRenewalDate: isoDate,
    insuranceNoticeMonths: z.coerce.number().int().min(0).max(24).nullable(),
    insuranceCoverage: z.enum(INSURANCE_COVERAGES).nullable(),
    // Swiss formats («1'240.50», «CHF 980.-») are accepted; stored with two decimals.
    insurancePremiumChf: z
      .string()
      .nullable()
      .transform((v, ctx) => {
        if (v === null) return null;
        const n = parseDecimal(v);
        if (n === null || n < 0 || n > 100_000) {
          ctx.addIssue({ code: "custom", message: "premium" });
          return z.NEVER;
        }
        return Math.round(n * 100) / 100;
      }),
    leasingStartDate: isoDate,
    leasingEndDate: isoDate,
    leasingKmPerYear: swissNumber(1_000, 100_000, { int: true }),
    leasingStartKm: swissNumber(0, 2_000_000, { int: true }),
    leasingExcessChfPerKm: swissNumber(0, 5, { decimals: 3 }),
  })
  .superRefine((v, ctx) => {
    if (v.leasingStartDate && v.leasingEndDate && v.leasingStartDate >= v.leasingEndDate)
      ctx.addIssue({ code: "custom", path: ["leasingStartDate"], message: "order" });
    // A km budget needs both contract dates.
    if (v.leasingKmPerYear !== null && (!v.leasingStartDate || !v.leasingEndDate))
      ctx.addIssue({ code: "custom", path: [v.leasingStartDate ? "leasingEndDate" : "leasingStartDate"], message: "required" });
  });

const EXTRA_KEYS = [
  "nickname",
  "vehicleType",
  "fuelType",
  "nextInspectionDate",
  "insuranceCompany",
  "insuranceRenewalDate",
  "insuranceNoticeMonths",
  "insuranceCoverage",
  "insurancePremiumChf",
  "leasingStartDate",
  "leasingEndDate",
  "leasingKmPerYear",
  "leasingStartKm",
  "leasingExcessChfPerKm",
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
