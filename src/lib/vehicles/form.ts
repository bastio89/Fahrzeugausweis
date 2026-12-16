import { FIELD_KEYS } from "@/lib/registration/validation";

/** Reads the raw registration field texts (inputs named f_{nr}) from a form. */
export function readRawFields(formData: FormData): Record<string, string> {
  const out: Record<string, string> = {};
  for (const nr of Object.keys(FIELD_KEYS)) out[nr] = String(formData.get(`f_${nr}`) ?? "").slice(0, 200);
  return out;
}
