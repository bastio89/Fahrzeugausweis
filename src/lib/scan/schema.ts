import { z } from "zod";
import { HOLDER_FIELDS, VEHICLE_FIELDS } from "@/lib/registration/fields";

/**
 * Response contract between the app and the extraction model.
 * Field numbers are mapped to JSON-safe keys ("18" -> "f18", "01-06" -> "f01_06").
 */
export const SCAN_VEHICLE_FIELDS = VEHICLE_FIELDS.map((f) => f.nr);
export const SCAN_HOLDER_FIELDS = HOLDER_FIELDS.map((f) => f.nr);

export const fieldKey = (nr: string) => `f${nr.replace("-", "_")}`;

export type FieldReading = { text: string | null; confidence: number };

export type ExtractionResult = {
  isRegistrationDocument: boolean;
  holderDataVisible: boolean;
  fields: Record<string, FieldReading>; // by field number
  holder?: Record<string, string | null>; // only when requested
};

const EMPTY_MARKERS = new Set(["", "-", "–", "—", "/", "n/a", "na", "null", "none", "leer", "vide", "vuoto"]);

const confidence = z.preprocess((v) => {
  const n = typeof v === "string" ? Number(v.replace("%", "").trim()) : v;
  if (typeof n !== "number" || !Number.isFinite(n)) return 0;
  const scaled = n > 1 && n <= 100 ? n / 100 : n;
  return Math.min(1, Math.max(0, scaled));
}, z.number());

const text = z.preprocess((v) => {
  if (v === undefined || v === null) return null;
  if (typeof v === "number") return String(v);
  if (typeof v !== "string") return v;
  const s = v.trim();
  return EMPTY_MARKERS.has(s.toLowerCase()) ? null : s;
}, z.string().max(500).nullable());

/** Tolerates models that answer a field with a bare string or leave it out. */
const reading = z.preprocess(
  (v) => {
    if (v === undefined || v === null) return { text: null, confidence: 0 };
    if (typeof v === "string" || typeof v === "number") return { text: v, confidence: 0.5 };
    return v;
  },
  z.object({ text, confidence: confidence.default(0) }),
);

const bool = z.preprocess((v) => (v === "true" ? true : v === "false" ? false : v), z.boolean());

export const extractionResponseSchema = z.object({
  isRegistrationDocument: bool,
  holderDataVisible: bool.default(false),
  fields: z.record(z.string(), reading).default({}),
  holder: z.record(z.string(), reading).optional(),
});

/** Validates a parsed model answer and converts it to field numbers. Throws ZodError. */
export function toExtractionResult(json: unknown, includeHolder: boolean): ExtractionResult {
  const parsed = extractionResponseSchema.parse(json);
  const fields: Record<string, FieldReading> = {};
  for (const nr of SCAN_VEHICLE_FIELDS) {
    const r = parsed.fields[fieldKey(nr)] ?? parsed.fields[nr];
    fields[nr] = r ? { text: r.text, confidence: r.text === null ? 0 : r.confidence } : { text: null, confidence: 0 };
  }
  const result: ExtractionResult = {
    isRegistrationDocument: parsed.isRegistrationDocument,
    holderDataVisible: parsed.holderDataVisible,
    fields,
  };
  if (includeHolder && parsed.holder) {
    result.holder = {};
    for (const nr of SCAN_HOLDER_FIELDS) {
      const r = parsed.holder[fieldKey(nr)] ?? parsed.holder[nr];
      result.holder[nr] = r?.text ?? null;
    }
  }
  return result;
}

/** JSON schema for `response_format: json_schema` (strict mode compatible). */
export function extractionJsonSchema(includeHolder: boolean) {
  const readingSchema = {
    type: "object",
    properties: {
      text: { type: ["string", "null"] },
      confidence: { type: "number" },
    },
    required: ["text", "confidence"],
    additionalProperties: false,
  };
  const group = (nrs: string[]) => ({
    type: "object",
    properties: Object.fromEntries(nrs.map((nr) => [fieldKey(nr), readingSchema])),
    required: nrs.map(fieldKey),
    additionalProperties: false,
  });
  const properties: Record<string, unknown> = {
    isRegistrationDocument: { type: "boolean" },
    holderDataVisible: { type: "boolean" },
    fields: group(SCAN_VEHICLE_FIELDS),
  };
  if (includeHolder) properties.holder = group(SCAN_HOLDER_FIELDS);
  return {
    type: "object",
    properties,
    required: Object.keys(properties),
    additionalProperties: false,
  };
}
