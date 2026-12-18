import { z } from "zod";
import { COST_CATEGORIES } from "@/lib/costs/summary";
import { normalizeConfidence, normalizeReceipt, RECEIPT_FIELDS, type ReceiptConfidence, type ReceiptFields } from "./fields";

/** What a provider returns for a receipt. */
export type ReceiptReading = { isReceipt: boolean; fields: ReceiptFields; confidence: ReceiptConfidence };

const bool = z.preprocess((v) => (v === "true" ? true : v === "false" ? false : v), z.boolean());
const loose = z.union([z.string(), z.number(), z.null()]).optional();

const receiptAnswerSchema = z.object({
  isReceipt: bool,
  kind: z.string().nullable().optional(),
  date: loose,
  total: loose,
  currency: loose,
  quantity: loose,
  unit: loose,
  pricePerUnit: loose,
  vendor: loose,
  category: loose,
  odometerKm: loose,
  confidence: z.record(z.string(), z.unknown()).nullable().optional(),
});

/** Validates a parsed model answer. Throws ZodError if the shape is wrong. */
export function toReceiptReading(json: unknown, today: string): ReceiptReading {
  const a = receiptAnswerSchema.parse(json);
  if (!a.isReceipt) return { isReceipt: false, fields: normalizeReceipt({}, today), confidence: {} };
  const kind = a.kind === "fuel" || a.kind === "charging" ? "fuel" : a.kind === "cost" || a.kind === "invoice" ? "cost" : null;
  const fields = normalizeReceipt({ ...a, kind, odometerKm: typeof a.odometerKm === "number" ? Math.round(a.odometerKm) : a.odometerKm }, today);
  if (fields.kind === "fuel") fields.category = "fuel";
  const confidence = normalizeConfidence((a.confidence ?? {}) as Record<string, unknown>, fields);
  if (fields.kind && confidence.kind === undefined) confidence.kind = 0.9;
  return { isReceipt: true, fields, confidence };
}

const nullable = (type: "string" | "number") => ({ type: [type, "null"] });

/** JSON schema for `response_format: json_schema` (strict mode compatible). */
export function receiptJsonSchema() {
  const confidenceKeys = ["kind", "date", "total", "quantity", "category"];
  const properties: Record<string, unknown> = {
    isReceipt: { type: "boolean" },
    kind: { type: "string", enum: ["fuel", "cost"] },
    date: nullable("string"),
    total: nullable("number"),
    currency: nullable("string"),
    quantity: nullable("number"),
    unit: { type: ["string", "null"], enum: ["l", "kwh", "kg", null] },
    pricePerUnit: nullable("number"),
    vendor: nullable("string"),
    category: { type: ["string", "null"], enum: [...COST_CATEGORIES, null] },
    odometerKm: nullable("number"),
    confidence: {
      type: "object",
      properties: Object.fromEntries(confidenceKeys.map((k) => [k, { type: "number" }])),
      required: confidenceKeys,
      additionalProperties: false,
    },
  };
  return { type: "object", properties, required: Object.keys(properties), additionalProperties: false };
}

/** What the browser may send: the values it read on the device. Anything else is dropped. */
const payloadSchema = z.object({
  fields: z.record(z.string(), z.union([z.string().max(200), z.number(), z.null()])),
  confidence: z.record(z.string(), z.number().min(0).max(1)).default({}),
  ms: z.number().int().min(0).max(600_000).optional(),
  lang: z.enum(["deu", "fra", "ita"]).optional(),
});

export type ReceiptOcrPayload = { fields: ReceiptFields; confidence: ReceiptConfidence; ms?: number; lang?: "deu" | "fra" | "ita" };

export function parseReceiptPayload(input: unknown, today: string): ReceiptOcrPayload | null {
  if (typeof input !== "string" || !input || input.length > 5000) return null;
  let json: unknown;
  try {
    json = JSON.parse(input);
  } catch {
    return null;
  }
  const parsed = payloadSchema.safeParse(json);
  if (!parsed.success) return null;
  const known = Object.fromEntries(Object.entries(parsed.data.fields).filter(([k]) => (RECEIPT_FIELDS as readonly string[]).includes(k)));
  const fields = normalizeReceipt(known, today);
  return { fields, confidence: normalizeConfidence(parsed.data.confidence, fields), ms: parsed.data.ms, lang: parsed.data.lang };
}
