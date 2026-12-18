/**
 * Felder eines Belegs (Tankquittung, Ladebeleg, Werkstattrechnung), wie sie der
 * Parser auf dem Gerät und die KI liefern. Reine Funktionen, laufen im Browser und
 * auf dem Server.
 */
import { COST_CATEGORIES, type CostCategory } from "@/lib/costs/summary";
import { FUEL_UNITS, type FuelUnit } from "@/lib/fuel/consumption";
import { parseDecimal } from "@/lib/numbers";

export const RECEIPT_KINDS = ["fuel", "cost"] as const;
export type ReceiptKind = (typeof RECEIPT_KINDS)[number];

export type ReceiptFields = {
  /** fuel: Tankfüllung oder Ladung (Tankbuch), cost: übrige Kosten */
  kind: ReceiptKind | null;
  /** YYYY-MM-DD */
  date: string | null;
  /** Endbetrag inkl. MWST */
  total: number | null;
  /** ISO-Code, z. B. CHF oder EUR */
  currency: string | null;
  quantity: number | null;
  unit: FuelUnit | null;
  pricePerUnit: number | null;
  /** Tankstelle oder Garage, wird zur Notiz */
  vendor: string | null;
  category: CostCategory | null;
  odometerKm: number | null;
};

export const RECEIPT_FIELDS = ["kind", "date", "total", "currency", "quantity", "unit", "pricePerUnit", "vendor", "category", "odometerKm"] as const;
export type ReceiptField = (typeof RECEIPT_FIELDS)[number];
export type ReceiptConfidence = Partial<Record<ReceiptField, number>>;

export const EMPTY_RECEIPT: ReceiptFields = {
  kind: null,
  date: null,
  total: null,
  currency: null,
  quantity: null,
  unit: null,
  pricePerUnit: null,
  vendor: null,
  category: null,
  odometerKm: null,
};

const MAX_TOTAL = 1_000_000;

function toNumber(v: unknown): number | null {
  if (typeof v === "number") return Number.isFinite(v) ? v : null;
  if (typeof v === "string") return parseDecimal(v);
  return null;
}

function inRange(n: number | null, min: number, max: number): number | null {
  return n !== null && n >= min && n <= max ? n : null;
}

/** A real calendar date between 2000 and today (plus one day for time zones). */
export function plausibleDate(iso: unknown, today: string): string | null {
  if (typeof iso !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(iso)) return null;
  const [y, m, d] = iso.split("-").map(Number);
  const date = new Date(Date.UTC(y, m - 1, d));
  if (date.getUTCFullYear() !== y || date.getUTCMonth() !== m - 1 || date.getUTCDate() !== d) return null;
  if (y < 2000) return null;
  const limit = new Date(`${today}T00:00:00Z`).getTime() + 86_400_000;
  return date.getTime() <= limit ? iso : null;
}

const round = (n: number, digits: number) => Math.round(n * 10 ** digits) / 10 ** digits;

/**
 * Brings values from any source (device, AI, browser payload) into a safe shape:
 * unknown values become null, numbers are range-checked and rounded.
 */
export function normalizeReceipt(input: Partial<Record<ReceiptField, unknown>>, today: string): ReceiptFields {
  const kind = RECEIPT_KINDS.find((k) => k === input.kind) ?? null;
  const unitText = typeof input.unit === "string" ? input.unit.trim().toLowerCase() : "";
  const unit = FUEL_UNITS.find((u) => u === unitText) ?? (unitText === "liter" || unitText === "litre" ? "l" : null);
  const category = COST_CATEGORIES.find((c) => c === input.category) ?? null;
  const currencyText = typeof input.currency === "string" ? input.currency.trim().toUpperCase() : "";
  const currency = currencyText === "€" ? "EUR" : currencyText === "FR." || currencyText === "SFR" ? "CHF" : /^[A-Z]{3}$/.test(currencyText) ? currencyText : null;
  const vendor = typeof input.vendor === "string" ? input.vendor.replace(/\s+/g, " ").trim().slice(0, 80) || null : null;
  const total = inRange(toNumber(input.total), 0.01, MAX_TOTAL);
  const quantity = inRange(toNumber(input.quantity), 0.01, 2000);
  const price = inRange(toNumber(input.pricePerUnit), 0.01, 20);
  const km = toNumber(input.odometerKm);
  return {
    kind,
    date: plausibleDate(input.date, today),
    total: total === null ? null : round(total, 2),
    currency,
    quantity: quantity === null ? null : round(quantity, 2),
    unit,
    pricePerUnit: price === null ? null : round(price, 3),
    vendor,
    category,
    odometerKm: km !== null && Number.isInteger(km) && km >= 0 && km <= 9_999_999 ? km : null,
  };
}

export function normalizeConfidence(input: Record<string, unknown> | null | undefined, fields: ReceiptFields): ReceiptConfidence {
  const out: ReceiptConfidence = {};
  for (const k of RECEIPT_FIELDS) {
    const raw = input?.[k];
    const n = typeof raw === "number" && Number.isFinite(raw) ? Math.min(1, Math.max(0, raw > 1 && raw <= 100 ? raw / 100 : raw)) : null;
    if (fields[k] !== null && n !== null) out[k] = round(n, 2);
  }
  return out;
}

/** Below this the review asks to check the value. */
export const UNSURE_BELOW = 0.8;

export type ReceiptVerdict = {
  /** Everything needed for an entry was read with enough certainty: no AI needed. */
  sufficient: boolean;
  /** Number of fields found */
  fieldCount: number;
  /** Required fields that are missing or uncertain */
  missing: ReceiptField[];
};

/** Is the result good enough to skip the AI? Same rule on the device and on the server. */
export function judgeReceipt(fields: ReceiptFields, confidence: ReceiptConfidence = {}): ReceiptVerdict {
  const required: ReceiptField[] = ["kind", "date", "total"];
  if (fields.kind === "fuel") required.push("quantity");
  const missing = required.filter((k) => fields[k] === null || (confidence[k] ?? 1) < 0.6);
  const fieldCount = RECEIPT_FIELDS.filter((k) => fields[k] !== null && k !== "currency" && k !== "unit").length;
  return { sufficient: missing.length === 0 && fields.currency !== "EUR", fieldCount, missing };
}

/** Fields the user should look at: missing or uncertain. */
export function fieldsToCheck(fields: ReceiptFields, confidence: ReceiptConfidence, kind: ReceiptKind): ReceiptField[] {
  const relevant: ReceiptField[] = kind === "fuel" ? ["date", "quantity", "total"] : ["date", "total", "category"];
  return relevant.filter((k) => fields[k] === null || (confidence[k] ?? 1) < UNSURE_BELOW);
}

/** Fills gaps of the first result with values of the second (e.g. AI result + device result). */
export function mergeReceipts(
  primary: { fields: ReceiptFields; confidence: ReceiptConfidence },
  secondary: { fields: ReceiptFields; confidence: ReceiptConfidence } | null,
): { fields: ReceiptFields; confidence: ReceiptConfidence } {
  if (!secondary) return primary;
  const fields = { ...primary.fields };
  const confidence = { ...primary.confidence };
  for (const k of RECEIPT_FIELDS) {
    if (fields[k] === null && secondary.fields[k] !== null) {
      (fields as Record<ReceiptField, unknown>)[k] = secondary.fields[k];
      if (secondary.confidence[k] !== undefined) confidence[k] = secondary.confidence[k];
    }
  }
  return { fields, confidence };
}

const money = (n: number | null) => (n === null ? "" : n.toFixed(2));

/** Initial values for the cost and the fuel form. */
export function receiptFormValues(fields: ReceiptFields) {
  const note = fields.vendor ?? "";
  return {
    cost: {
      category: fields.category ?? (fields.kind === "fuel" ? "fuel" : "other"),
      amount: money(fields.total),
      date: fields.date ?? "",
      odometerKm: fields.odometerKm ?? "",
      note,
    },
    fuel: {
      date: fields.date ?? "",
      quantity: fields.quantity === null ? "" : String(fields.quantity),
      unit: fields.unit ?? "",
      totalChf: money(fields.total),
      odometerKm: fields.odometerKm ?? "",
      fullTank: true,
      note,
    },
  };
}

/** Which recognised values the user changed before saving (for the quality statistics). */
export function receiptCorrections(
  read: ReceiptFields,
  saved: { kind: ReceiptKind; date: string; total: number; quantity?: number; unit?: string; category?: string },
): string[] {
  const out: string[] = [];
  if (read.kind !== saved.kind) out.push("kind");
  if (read.date !== saved.date) out.push("date");
  if (read.total === null || Math.abs(read.total - saved.total) > 0.005) out.push("total");
  if (saved.kind === "fuel") {
    if (read.quantity === null || saved.quantity === undefined || Math.abs(read.quantity - saved.quantity) > 0.005) out.push("quantity");
    if ((read.unit ?? "l") !== saved.unit) out.push("unit");
  } else if (read.category !== saved.category) {
    out.push("category");
  }
  return out;
}
