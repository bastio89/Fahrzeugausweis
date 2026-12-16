import { cleanText } from "@/lib/registration/normalize";
import { FIELD_KEYS, parseRawFields, toFieldTexts, validateRegistration, type Issue } from "@/lib/registration/validation";

/**
 * Values shown in the review form: the normalized form where a field could be
 * parsed (e.g. "123456789" -> "123.456.789"), otherwise the raw text so that
 * nothing the model read gets lost.
 */
export function reviewValues(raw: Record<string, string | null | undefined>): Record<string, string> {
  const { data } = parseRawFields(raw);
  const normalized = toFieldTexts(data);
  const out: Record<string, string> = {};
  for (const [nr, keys] of Object.entries(FIELD_KEYS)) {
    const parsed = keys.some((k) => data[k] !== null);
    out[nr] = parsed ? normalized[nr] : (cleanText(raw[nr]) ?? "");
  }
  return out;
}

export function reviewIssues(raw: Record<string, string | null | undefined>): Issue[] {
  const { data, issues } = parseRawFields(raw);
  return [...issues, ...validateRegistration(data)];
}

/** Field numbers the user changed in the review form (compared after normalization). */
export function correctedFields(scanned: Record<string, string>, submitted: Record<string, string>): string[] {
  const a = reviewValues(scanned);
  const b = reviewValues(submitted);
  return Object.keys(FIELD_KEYS).filter((nr) => (a[nr] ?? "") !== (b[nr] ?? ""));
}
