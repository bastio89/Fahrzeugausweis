/**
 * Data minimisation for the hand-off to a partner (docs/AFFILIATE.md 5.5).
 *
 * Only the fields in PREFILL_FIELDS can ever leave the app, and only with the user's
 * choice. Plate, Stammnummer, VIN, holder data, name, e-mail and the premium are not
 * in the list, so they cannot be mapped by a partner configuration either.
 */
export const PREFILL_FIELDS = [
  "makeModel",
  "firstRegistration",
  "typeApproval",
  "vehicleType",
  "fuelType",
  "powerKw",
  "displacementCcm",
  "insuranceCompany",
  "insuranceCoverage",
  "insuranceRenewalDate",
] as const;
export type PrefillField = (typeof PREFILL_FIELDS)[number];

/** Never handed over (documented for tests and reviews). */
export const NEVER_SHARED = [
  "plateCanton",
  "plateNumber",
  "stammnummer",
  "vin",
  "insurancePremiumChf",
  "nickname",
  "rawFields",
  "userId",
] as const;

export type PrefillSource = {
  makeModel: string | null;
  firstRegistration: string | null;
  typeApproval: string | null;
  vehicleType: string | null;
  fuelType: string | null;
  powerKw: string | number | null;
  displacementCcm: number | null;
  insuranceCompany: string | null;
  insuranceCoverage: string | null;
  insuranceRenewalDate: string | null;
};

/** The value we would hand over for a field, normalised; null when empty. */
export function prefillValue(v: PrefillSource, field: PrefillField): string | null {
  const raw = v[field];
  if (raw === null || raw === undefined || raw === "") return null;
  switch (field) {
    case "firstRegistration":
      return String(raw).slice(0, 7); // month is enough for a quote: YYYY-MM
    case "powerKw": {
      const n = Number(raw);
      return Number.isFinite(n) && n > 0 ? String(Math.round(n * 10) / 10) : null;
    }
    case "displacementCcm":
      return Number(raw) > 0 ? String(raw) : null;
    default:
      return String(raw).trim().slice(0, 100) || null;
  }
}

/**
 * Builds the partner parameters from the vehicle. Returns the parameters and the names
 * of the fields that were actually handed over (stored with the click, never the values).
 */
export function buildPrefill(v: PrefillSource, mapping: Partial<Record<PrefillField, string>>) {
  const params: Record<string, string> = {};
  const fields: PrefillField[] = [];
  for (const field of PREFILL_FIELDS) {
    const param = mapping[field];
    if (!param) continue;
    const value = prefillValue(v, field);
    if (value === null) continue;
    params[param] = value;
    fields.push(field);
  }
  return { params, fields };
}
