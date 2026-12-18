import { parseDecimal, parseKm, roundChf } from "@/lib/numbers";
import { validDate, type FieldErrors } from "@/lib/costs/validation";
import type { CostCategory } from "@/lib/costs/summary";
import { addDays, todayIso } from "@/lib/utils";

type Result<T> = { ok: true; data: T } | { ok: false; fieldErrors: FieldErrors };

export const SERVICE_KINDS = ["service", "repair", "tires", "inspection", "bodywork", "other"] as const;
export type ServiceKind = (typeof SERVICE_KINDS)[number];

/** Cost category an amount from the service book is booked under. */
export const SERVICE_COST_CATEGORY: Record<ServiceKind, CostCategory> = {
  service: "service",
  repair: "service",
  bodywork: "service",
  tires: "tires",
  inspection: "other",
  other: "other",
};

export const TIRE_SEASONS = ["summer", "winter", "allseason"] as const;
export type TireSeason = (typeof TIRE_SEASONS)[number];

const text = (v: string | undefined, max: number) => {
  const s = (v ?? "").trim().slice(0, max);
  return s || null;
};

export type ServiceInput = {
  kind: ServiceKind;
  date: string;
  odometerKm: number | null;
  workshop: string | null;
  work: string | null;
  /** CHF with two decimals, or null without an amount */
  amountChf: string | null;
  /** Optional date for a «next service» reminder */
  nextDate: string | null;
};

export function parseServiceForm(v: Record<string, string>, today = todayIso()): Result<ServiceInput> {
  const fe: FieldErrors = {};
  const kind = (SERVICE_KINDS as readonly string[]).includes(v.kind) ? (v.kind as ServiceKind) : null;
  if (!kind) fe.kind = "required";
  if (!validDate(v.date, today)) fe.date = v.date ? "invalid" : "required";
  let km: number | null = null;
  if (v.odometerKm) {
    km = parseKm(v.odometerKm);
    if (km === null) fe.odometerKm = "invalid";
  }
  let amount: number | null = null;
  if (v.amount) {
    amount = parseDecimal(v.amount);
    if (amount === null) fe.amount = "invalid";
    else if (amount <= 0 || amount > 1_000_000) fe.amount = "range";
  }
  let nextDate: string | null = null;
  if (v.nextDate) {
    if (!validDate(v.nextDate, addDays(today, 365 * 5)) || v.nextDate <= today) fe.nextDate = "invalid";
    else nextDate = v.nextDate;
  }
  const work = text(v.work, 1000);
  const workshop = text(v.workshop, 120);
  if (Object.keys(fe).length) return { ok: false, fieldErrors: fe };
  return {
    ok: true,
    data: { kind: kind!, date: v.date, odometerKm: km, workshop, work, amountChf: amount === null ? null : roundChf(amount).toFixed(2), nextDate },
  };
}

export type TireInput = {
  season: TireSeason;
  label: string | null;
  size: string | null;
  dot: string | null;
  treadMm: string | null;
  treadMeasuredAt: string | null;
  storage: string | null;
  notes: string | null;
};

/** DOT date code: week and year, e.g. "2321" for week 23 of 2021. */
export function parseDot(value: string): string | null {
  const s = value.replace(/\s/g, "");
  if (!/^\d{4}$/.test(s)) return null;
  const week = Number(s.slice(0, 2));
  return week >= 1 && week <= 53 ? s : null;
}

export function parseTireForm(v: Record<string, string>, today = todayIso()): Result<TireInput> {
  const fe: FieldErrors = {};
  const season = (TIRE_SEASONS as readonly string[]).includes(v.season) ? (v.season as TireSeason) : null;
  if (!season) fe.season = "required";
  let dot: string | null = null;
  if (v.dot) {
    dot = parseDot(v.dot);
    if (!dot) fe.dot = "invalid";
  }
  let tread: number | null = null;
  if (v.treadMm) {
    tread = parseDecimal(v.treadMm);
    if (tread === null) fe.treadMm = "invalid";
    else if (tread < 0 || tread > 20) fe.treadMm = "range";
  }
  let measured: string | null = null;
  if (tread !== null) {
    measured = v.treadMeasuredAt || today;
    if (!validDate(measured, today)) fe.treadMeasuredAt = "invalid";
  }
  if (Object.keys(fe).length) return { ok: false, fieldErrors: fe };
  return {
    ok: true,
    data: {
      season: season!,
      label: text(v.label, 80),
      size: text(v.size, 40)?.toUpperCase() ?? null,
      dot,
      treadMm: tread === null ? null : (Math.round(tread * 10) / 10).toFixed(1),
      treadMeasuredAt: measured,
      storage: text(v.storage, 120),
      notes: text(v.notes, 500),
    },
  };
}
