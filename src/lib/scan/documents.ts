import { z } from "zod";

/**
 * Reading other vehicle documents from a photo: receipts and invoices, the
 * insurance policy and the canton's MFK notice. The model only returns the
 * few values the forms need; the user checks them before saving.
 */
export const DOC_KINDS = ["receipt", "policy", "mfkNotice"] as const;
export type DocKind = (typeof DOC_KINDS)[number];
export const isDocKind = (v: unknown): v is DocKind => typeof v === "string" && (DOC_KINDS as readonly string[]).includes(v);

export const RECEIPT_TYPES = ["fuel", "service", "repair", "tires", "parking", "wash", "other"] as const;
export type ReceiptType = (typeof RECEIPT_TYPES)[number];

export type ReceiptReading = {
  type: ReceiptType | null;
  vendor: string | null;
  date: string | null;
  totalChf: number | null;
  quantity: number | null;
  unit: "l" | "kwh" | null;
  odometerKm: number | null;
  description: string | null;
};

export type PolicyReading = {
  insurer: string | null;
  coverage: "liability" | "partial" | "full" | null;
  premiumChf: number | null;
  renewalDate: string | null;
  noticeMonths: number | null;
};

export type MfkNoticeReading = {
  appointmentDate: string | null;
  deadlineDate: string | null;
  plate: string | null;
};

export type DocReading =
  | { kind: "receipt"; data: ReceiptReading }
  | { kind: "policy"; data: PolicyReading }
  | { kind: "mfkNotice"; data: MfkNoticeReading };

export type DocReadResult = { isDocument: boolean; reading: DocReading };

// --- Validation: anything implausible becomes null instead of failing the whole answer ---

const isoDate = z
  .string()
  .regex(/^\d{4}-\d{2}-\d{2}$/)
  .refine((s) => {
    const d = new Date(`${s}T00:00:00Z`);
    return !Number.isNaN(d.getTime()) && d.toISOString().slice(0, 10) === s && s >= "1950-01-01" && s <= "2100-12-31";
  });
const text = (max: number) =>
  z
    .string()
    .transform((s) => s.replace(/\s+/g, " ").trim().slice(0, max))
    .transform((s) => s || null);
const amount = (max: number) =>
  z
    .number()
    .finite()
    .min(0)
    .max(max)
    .transform((n) => Math.round(n * 100) / 100);
const opt = <T extends z.ZodTypeAny>(s: T) => s.nullable().optional().catch(null).transform((v) => (v === undefined ? null : v));

const receiptSchema = z.object({
  type: opt(z.enum(RECEIPT_TYPES)),
  vendor: opt(text(120)),
  date: opt(isoDate),
  totalChf: opt(amount(100_000)),
  quantity: opt(amount(500)),
  unit: opt(z.enum(["l", "kwh"])),
  odometerKm: opt(z.number().int().min(0).max(2_000_000)),
  description: opt(text(200)),
});

const policySchema = z.object({
  insurer: opt(text(120)),
  coverage: opt(z.enum(["liability", "partial", "full"])),
  premiumChf: opt(amount(50_000)),
  renewalDate: opt(isoDate),
  noticeMonths: opt(z.number().int().min(0).max(12)),
});

const mfkSchema = z.object({
  appointmentDate: opt(isoDate),
  deadlineDate: opt(isoDate),
  plate: opt(text(20)),
});

const SCHEMAS = { receipt: receiptSchema, policy: policySchema, mfkNotice: mfkSchema } as const;

/** Validates a model answer. Throws only when the answer is not an object with `isDocument`. */
export function toDocReadResult(kind: DocKind, answer: unknown): DocReadResult {
  const base = z.object({ isDocument: z.boolean(), data: z.record(z.string(), z.unknown()).nullable().optional() }).parse(answer);
  const data = SCHEMAS[kind].parse(base.data ?? {});
  return { isDocument: base.isDocument, reading: { kind, data } as DocReading };
}

/** True if the reading holds at least one value. */
export function hasValues(r: DocReading): boolean {
  return Object.values(r.data).some((v) => v !== null);
}

// --- JSON schema for structured output (strict: every property required, null allowed) ---

const nullable = (type: "string" | "number" | "integer", extra: Record<string, unknown> = {}) => ({ type: [type, "null"], ...extra });

const DATA_SCHEMAS: Record<DocKind, Record<string, unknown>> = {
  receipt: {
    type: nullable("string", { enum: [...RECEIPT_TYPES, null] }),
    vendor: nullable("string"),
    date: nullable("string"),
    totalChf: nullable("number"),
    quantity: nullable("number"),
    unit: nullable("string", { enum: ["l", "kwh", null] }),
    odometerKm: nullable("integer"),
    description: nullable("string"),
  },
  policy: {
    insurer: nullable("string"),
    coverage: nullable("string", { enum: ["liability", "partial", "full", null] }),
    premiumChf: nullable("number"),
    renewalDate: nullable("string"),
    noticeMonths: nullable("integer"),
  },
  mfkNotice: {
    appointmentDate: nullable("string"),
    deadlineDate: nullable("string"),
    plate: nullable("string"),
  },
};

export function docJsonSchema(kind: DocKind) {
  const props = DATA_SCHEMAS[kind];
  return {
    type: "object",
    additionalProperties: false,
    required: ["isDocument", "data"],
    properties: {
      isDocument: { type: "boolean" },
      data: { type: "object", additionalProperties: false, required: Object.keys(props), properties: props },
    },
  };
}

// --- Prompts ---

const COMMON = `Rules:
- Answer with one JSON object: {"isDocument": boolean, "data": {...}} and nothing else.
- Dates as YYYY-MM-DD. Swiss documents write dates as DD.MM.YYYY.
- Amounts as numbers in Swiss francs with up to two decimals, e.g. 1180.40 (Swiss documents may write 1'180.40 or 1180.40 or Fr. 1180.–).
- Never guess. Use null for anything that is not clearly printed.
- If the photo does not show this kind of document, set isDocument to false and every value to null.`;

const PROMPTS: Record<DocKind, string> = {
  receipt: `You read Swiss receipts and invoices for a private car: fuel or charging receipts, garage and service invoices, tyre service, parking, car wash.
Fields in "data":
- type: one of fuel (fuel or charging), service (scheduled service), repair, tires, parking, wash, other.
- vendor: the company name, e.g. the filling station or garage.
- date: the receipt or invoice date.
- totalChf: the total paid including VAT (Total, Gesamtbetrag, Montant total, Totale). null if the currency is not CHF.
- quantity and unit: litres ("l") or kilowatt hours ("kwh") of fuel or electricity, only for fuel receipts.
- odometerKm: the odometer reading in km if printed (Kilometerstand, km-Stand, Kilométrage, Chilometraggio).
- description: a short summary of the work or goods, at most 80 characters, in the document's language.
${COMMON}`,
  policy: `You read Swiss motor vehicle insurance policies (Police, Versicherungspolice, police d'assurance, polizza) and premium invoices.
Fields in "data":
- insurer: the insurance company.
- coverage: liability (only third-party liability / Haftpflicht / RC), partial (Teilkasko / casco partielle / casco parziale), full (Vollkasko / casco complète / casco totale).
- premiumChf: the total yearly premium including stamp duty.
- renewalDate: the date the contract ends or renews (Vertragsablauf, Ablauf, Hauptverfall, échéance, scadenza).
- noticeMonths: the notice period in months (Kündigungsfrist, délai de résiliation, termine di disdetta).
${COMMON}`,
  mfkNotice: `You read Swiss notices for the periodic vehicle inspection (Aufgebot zur periodischen Fahrzeugprüfung, MFK, convocation à l'expertise, convocazione al collaudo).
Fields in "data":
- appointmentDate: the date of the booked inspection appointment, if one is given.
- deadlineDate: the date by which the vehicle must be inspected or the appointment booked. If only a month is given, use its last day.
- plate: the number plate as printed, e.g. "ZH 123456".
${COMMON}`,
};

export function docSystemPrompt(kind: DocKind): string {
  return PROMPTS[kind];
}

export const DOC_USER_INSTRUCTION = "Read the document in this photo.";
