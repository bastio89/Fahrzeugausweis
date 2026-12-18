import { parseDecimal, parseKm, roundChf } from "@/lib/numbers";
import { FUEL_UNITS, type FuelUnit } from "@/lib/fuel/consumption";
import { addDays, todayIso } from "@/lib/utils";
import { COST_CATEGORIES, type CostCategory } from "./summary";

export type FieldErrors = Record<string, string>;
type Result<T> = { ok: true; data: T } | { ok: false; fieldErrors: FieldErrors };

const ISO = /^\d{4}-\d{2}-\d{2}$/;

export function validDate(value: string, maxIso: string): boolean {
  if (!ISO.test(value)) return false;
  const d = new Date(`${value}T00:00:00Z`);
  return !Number.isNaN(d.getTime()) && d.toISOString().slice(0, 10) === value && value >= "1950-01-01" && value <= maxIso;
}

function note(v: string | undefined) {
  const s = (v ?? "").trim().slice(0, 500);
  return s || null;
}

export type CostInput = { category: CostCategory; amountChf: string; date: string; odometerKm: number | null; note: string | null };

export function parseCostForm(v: Record<string, string>, today = todayIso()): Result<CostInput> {
  const fe: FieldErrors = {};
  const category = (COST_CATEGORIES as readonly string[]).includes(v.category) ? (v.category as CostCategory) : null;
  if (!category) fe.category = "required";
  const amount = parseDecimal(v.amount);
  if (amount === null) fe.amount = v.amount ? "invalid" : "required";
  else if (amount <= 0 || amount > 1_000_000) fe.amount = "range";
  // Prepaid items (insurance, tax) may lie up to a year ahead.
  if (!validDate(v.date, addDays(today, 366))) fe.date = v.date ? "invalid" : "required";
  let km: number | null = null;
  if (v.odometerKm) {
    km = parseKm(v.odometerKm);
    if (km === null) fe.odometerKm = "invalid";
  }
  if (Object.keys(fe).length) return { ok: false, fieldErrors: fe };
  return { ok: true, data: { category: category!, amountChf: roundChf(amount!).toFixed(2), date: v.date, odometerKm: km, note: note(v.note) } };
}

export type FuelInput = {
  date: string;
  quantity: string;
  unit: FuelUnit;
  totalChf: string;
  odometerKm: number;
  fullTank: boolean;
  note: string | null;
};

export function parseFuelForm(v: Record<string, string>, today = todayIso()): Result<FuelInput> {
  const fe: FieldErrors = {};
  if (!validDate(v.date, today)) fe.date = v.date ? "invalid" : "required";
  const quantity = parseDecimal(v.quantity);
  if (quantity === null) fe.quantity = v.quantity ? "invalid" : "required";
  else if (quantity <= 0 || quantity > 2000) fe.quantity = "range";
  const unit = (FUEL_UNITS as readonly string[]).includes(v.unit) ? (v.unit as FuelUnit) : null;
  if (!unit) fe.unit = "required";
  const total = parseDecimal(v.totalChf);
  if (total === null) fe.totalChf = v.totalChf ? "invalid" : "required";
  else if (total < 0 || total > 10_000) fe.totalChf = "range";
  const km = parseKm(v.odometerKm);
  if (km === null) fe.odometerKm = v.odometerKm ? "invalid" : "required";
  if (Object.keys(fe).length) return { ok: false, fieldErrors: fe };
  return {
    ok: true,
    data: {
      date: v.date,
      quantity: quantity!.toFixed(2),
      unit: unit!,
      totalChf: roundChf(total!).toFixed(2),
      odometerKm: km!,
      fullTank: v.fullTank === "on" || v.fullTank === "true",
      note: note(v.note),
    },
  };
}

export function parseOdometerForm(v: Record<string, string>, today = todayIso()): Result<{ date: string; km: number }> {
  const fe: FieldErrors = {};
  if (!validDate(v.date, today)) fe.date = v.date ? "invalid" : "required";
  const km = parseKm(v.km);
  if (km === null) fe.km = v.km ? "invalid" : "required";
  if (Object.keys(fe).length) return { ok: false, fieldErrors: fe };
  return { ok: true, data: { date: v.date, km: km! } };
}
