import type { Canton } from "./cantons";

/**
 * Yearly motor vehicle tax for passenger cars, for the cantons whose tariff we
 * could check against the official source and the TCS comparison (Stand
 * Februar 2026). Amounts are estimates; the canton's bill is binding.
 */
export const DRIVES = ["combustion", "hybrid", "plugin", "electric"] as const;
export type Drive = (typeof DRIVES)[number];
export const EFFICIENCY_CLASSES = ["A", "B", "C", "D", "E", "F", "G"] as const;
export type Efficiency = (typeof EFFICIENCY_CLASSES)[number];

export type TaxInput = {
  canton: Canton;
  drive: Drive;
  displacementCcm?: number | null; // field 37
  grossWeightKg?: number | null; // field 33
  curbWeightKg?: number | null; // field 30
  powerKw?: number | null; // field 76
  efficiency?: Efficiency | null; // energy label at first registration
  co2?: number | null; // g/km (WLTP), from the certificate of conformity or energy label
  firstRegistration?: string | null; // field 36, ISO date
  year: number; // tax year
};

export type TaxInputKey = "displacementCcm" | "grossWeightKg" | "curbWeightKg" | "powerKw" | "co2";
export type TaxPart = { key: "displacement" | "weight" | "power" | "base" | "co2" | "curbWeight"; amount: number };
export type TaxAdjustment = { key: "electric" | "plugin" | "bonus" | "malus" | "co2"; percent: number; scope: "total" | "weight" | "power" };
export type TaxNote =
  | "evExempt"
  | "needEfficiency"
  | "needCo2"
  | "needFirstRegistration"
  | "vdCo2"
  | "geCap"
  | "luEuro3"
  | "sgNoLabel";

export type TaxResult =
  | { status: "ok"; amount: number; exact: number; parts: TaxPart[]; adjustments: TaxAdjustment[]; notes: TaxNote[] }
  | { status: "missing"; missing: TaxInputKey[] }
  | { status: "unsupported" };

export const CALCULATED_CANTONS = ["ZH", "BE", "LU", "SG", "AG", "VD", "GE"] as const satisfies readonly Canton[];
export const isCalculated = (c: Canton) => (CALCULATED_CANTONS as readonly Canton[]).includes(c);

const r2 = (n: number) => Math.round(n * 100) / 100;
const positive = (n: number | null | undefined): n is number => typeof n === "number" && Number.isFinite(n) && n > 0;
const factor = (percent: number) => (100 + percent) / 100;

/** Amount of the first bracket the value fits in; above the table, a surcharge per started step. */
function bracket(value: number, table: readonly (readonly [number, number])[], above?: { step: number; amount: number }) {
  for (const [max, amount] of table) if (value <= max) return amount;
  const [lastMax, lastAmount] = table[table.length - 1];
  return above ? lastAmount + Math.ceil((value - lastMax) / above.step) * above.amount : lastAmount;
}

/** True if the tax year is the year of first registration or one of the `years` that follow; null if unknown. */
function recent(i: TaxInput, years: number): boolean | null {
  if (!i.firstRegistration) return null;
  const first = Number(i.firstRegistration.slice(0, 4));
  return i.year >= first && i.year - first <= years;
}

class Calc {
  parts: TaxPart[] = [];
  adjustments: TaxAdjustment[] = [];
  notes: TaxNote[] = [];
  private total = 0;
  add(key: TaxPart["key"], amount: number) {
    this.parts.push({ key, amount: r2(amount) });
    this.total += amount;
  }
  adjust(key: TaxAdjustment["key"], percent: number) {
    this.adjustments.push({ key, percent, scope: "total" });
    this.total *= factor(percent);
  }
  note(n: TaxNote) {
    if (!this.notes.includes(n)) this.notes.push(n);
  }
  result(): TaxResult {
    const exact = r2(this.total);
    return { status: "ok", amount: Math.round(exact), exact, parts: this.parts, adjustments: this.adjustments, notes: this.notes };
  }
}

function missing(i: TaxInput, keys: TaxInputKey[]): TaxResult | null {
  const absent = keys.filter((k) => !(k === "co2" ? typeof i.co2 === "number" && i.co2 >= 0 : positive(i[k])));
  return absent.length ? { status: "missing", missing: absent } : null;
}

// --- Zürich: displacement + gross weight brackets (Verkehrsabgabenverordnung) ---
const ZH_CCM = [
  [1200, 69], [1400, 88], [1600, 108], [1800, 128], [2000, 148], [2500, 208], [3000, 358], [3500, 508], [4000, 658],
  [4500, 808], [5000, 958], [5500, 1108], [6000, 1258], [7000, 1558], [8000, 1858], [9000, 2158], [10_000, 2458], [11_000, 2758],
] as const;
const ZH_KG = [
  [1200, 50], [1400, 70], [1600, 100], [1800, 130], [2000, 160], [2200, 190], [2400, 310], [2600, 430], [2800, 550],
  [3000, 670], [3200, 790], [3500, 930],
] as const;

function zh(i: TaxInput): TaxResult {
  const c = new Calc();
  if (i.drive === "electric") {
    c.note("evExempt");
    return c.result();
  }
  const m = missing(i, ["displacementCcm", "grossWeightKg"]);
  if (m) return m;
  c.add("displacement", bracket(i.displacementCcm!, ZH_CCM, { step: 1000, amount: 300 }));
  c.add("weight", bracket(i.grossWeightKg!, ZH_KG, { step: 500, amount: 260 }));
  // Rebate in the year of first registration and the three following: A 80 %, B 50 %, both only up to 130 g CO2/km.
  const isRecent = recent(i, 3);
  if (i.efficiency === "A" || i.efficiency === "B") {
    if (isRecent === null) c.note("needFirstRegistration");
    else if (isRecent) {
      if (i.co2 == null) c.note("needCo2");
      else if (i.co2 <= 130) c.adjust("bonus", i.efficiency === "A" ? -80 : -50);
    }
  } else if (!i.efficiency && isRecent !== false) c.note("needEfficiency");
  return c.result();
}

// --- Bern: degressive by gross weight (BSFG) ---
function be(i: TaxInput): TaxResult {
  const m = missing(i, ["grossWeightKg"]);
  if (m) return m;
  const c = new Calc();
  // 0.24 CHF/kg for the first tonne (0.12 for battery cars), every further tonne at 86 % of the previous rate.
  let rest = i.grossWeightKg!;
  let rate = i.drive === "electric" ? 0.12 : 0.24;
  let sum = 0;
  while (rest > 0) {
    const t = Math.min(1000, rest);
    sum += t * rate;
    rest -= t;
    rate *= 0.86;
  }
  c.add("weight", sum);
  const isRecent = recent(i, 3);
  const percent = i.drive === "electric" ? -60 : i.efficiency === "A" ? -40 : i.efficiency === "B" ? -20 : 0;
  if (percent) {
    if (isRecent === null) c.note("needFirstRegistration");
    else if (isRecent) c.adjust("bonus", percent);
  } else if (!i.efficiency && isRecent !== false) c.note("needEfficiency");
  return c.result();
}

// --- Luzern: gross weight + stepped power (SRL 776, § 13), since 2025 ---
function lu(i: TaxInput): TaxResult {
  const m = missing(i, ["grossWeightKg", "powerKw"]);
  if (m) return m;
  const c = new Calc();
  const kw = i.powerKw!;
  c.add("weight", i.grossWeightKg! * 0.139);
  c.add("power", Math.min(kw, 75) * 0.81 + Math.min(Math.max(kw - 75, 0), 75) * 1.215 + Math.max(kw - 150, 0) * 1.62);
  const electric = i.drive === "electric";
  if (electric) c.adjust("electric", -20);
  // Bonus 80 % for five years: label A or B and less than half the federal CO2 target.
  const co2 = electric ? 0 : i.co2;
  const isRecent = recent(i, 4);
  if (i.efficiency === "A" || i.efficiency === "B") {
    if (isRecent === null) c.note("needFirstRegistration");
    else if (isRecent) {
      const limit = i.firstRegistration! >= "2025-01-01" ? 46.8 : 59;
      if (co2 == null) c.note("needCo2");
      else if (co2 < limit) c.adjust("bonus", -80);
    }
  } else if (!i.efficiency && isRecent !== false) c.note("needEfficiency");
  // Malus 15 % from twice the federal CO2 target (187.2 g/km) – or Euro 3 and worse.
  if (co2 != null && co2 >= 187.2) c.adjust("malus", 15);
  if (i.firstRegistration && i.firstRegistration < "2006-01-01") c.note("luEuro3");
  return c.result();
}

// --- St. Gallen: gross weight + power (sGS 711.70, Art. 11), since 2026 ---
function sg(i: TaxInput): TaxResult {
  const m = missing(i, ["grossWeightKg", "powerKw"]);
  if (m) return m;
  const c = new Calc();
  c.add("weight", (i.grossWeightKg! / 1000) * 182);
  c.add("power", i.powerKw! * 1.27);
  const isRecent = recent(i, 3);
  if (i.efficiency === "A" || i.efficiency === "B") {
    if (isRecent === null) c.note("needFirstRegistration");
    else if (isRecent) c.adjust("bonus", i.efficiency === "A" ? -50 : -25);
  } else if (i.efficiency === "F") c.adjust("malus", 12.5);
  else if (i.efficiency === "G") c.adjust("malus", 25);
  else if (!i.efficiency) c.note("sgNoLabel");
  return c.result();
}

// --- Aargau: gross weight + rated power (VStG § 4), since 2026 ---
function ag(i: TaxInput): TaxResult {
  const m = missing(i, ["grossWeightKg", "powerKw"]);
  if (m) return m;
  const c = new Calc();
  const [wf, pf] = i.drive === "electric" ? [-20, -30] : i.drive === "plugin" ? [-10, -15] : [0, 0];
  const key = i.drive === "electric" ? "electric" : "plugin";
  if (wf) c.adjustments.push({ key, percent: wf, scope: "weight" }, { key, percent: pf, scope: "power" });
  const kg = i.grossWeightKg! * factor(wf);
  const kw = i.powerKw! * factor(pf);
  c.add("weight", 90 + Math.max(kg - 1400, 0) * 0.085);
  c.add("power", 90 + Math.max(kw - 60, 0) * 1);
  return c.result();
}

// --- Waadt: gross weight + power, CO2 bonus/malus for cars registered from 2021 ---
function vd(i: TaxInput): TaxResult {
  const m = missing(i, ["grossWeightKg", "powerKw"]);
  if (m) return m;
  const c = new Calc();
  const electric = i.drive === "electric";
  if (electric) c.adjustments.push({ key: "electric", percent: -25, scope: "weight" });
  const kg = i.grossWeightKg! * (electric ? 0.75 : 1);
  const kw = i.powerKw!;
  c.add("weight", Math.min(kg, 2500) * 0.15 + Math.max(kg - 2500, 0) * 0.3);
  c.add("power", Math.min(kw, 100) * 1.6 + Math.max(kw - 100, 0) * 4);
  if (!i.firstRegistration) c.note("needFirstRegistration");
  else if (i.firstRegistration >= "2021-01-01") {
    const co2 = electric ? 0 : i.co2;
    if (co2 == null) c.note("vdCo2");
    else {
      const p = co2 < 118 ? -90 : co2 <= 124 ? -75 : co2 <= 148 ? -60 : co2 < 187 ? 0 : co2 <= 222 ? 15 : co2 <= 247 ? 25 : 50;
      if (p) c.adjust("co2", p);
    }
  }
  return c.result();
}

// --- Genf: base 120 + CO2 surcharge (combustion/hybrid) or curb weight surcharge (electric), since 2025 ---
const GE_CO2 = [
  [120, 0.25], [135, 0.75], [155, 1.25], [175, 2.25], [200, 3.5], [250, 4.5], [300, 8],
] as const;
const GE_EV_KG = [
  [1400, 0], [1650, 50], [1750, 100], [1900, 200], [2100, 400], [2300, 600], [2400, 800], [2500, 1100], [2600, 1200],
] as const;

function ge(i: TaxInput): TaxResult {
  const electric = i.drive === "electric";
  const m = missing(i, [electric ? "curbWeightKg" : "co2"]);
  if (m) return m;
  const c = new Calc();
  c.add("base", 120);
  if (electric) c.add("curbWeight", i.curbWeightKg! > 2600 ? 1400 : bracket(i.curbWeightKg!, GE_EV_KG));
  else c.add("co2", i.co2! * (i.co2! > 300 ? 12 : bracket(i.co2!, GE_CO2)));
  // Cars registered before 2025 pay at most twice their 2024 tax until 2027.
  if (i.firstRegistration && i.firstRegistration < "2025-01-01" && i.year <= 2027) c.note("geCap");
  return c.result();
}

const CALCULATORS: Partial<Record<Canton, (i: TaxInput) => TaxResult>> = { ZH: zh, BE: be, LU: lu, SG: sg, AG: ag, VD: vd, GE: ge };

export function computeVehicleTax(i: TaxInput): TaxResult {
  const calc = CALCULATORS[i.canton];
  return calc ? calc(i) : { status: "unsupported" };
}

/** Inputs a canton's calculation uses, for showing only the relevant fields. */
export function taxInputsFor(canton: Canton, drive: Drive): TaxInputKey[] {
  switch (canton) {
    case "ZH":
      return drive === "electric" ? [] : ["displacementCcm", "grossWeightKg", "co2"];
    case "BE":
      return ["grossWeightKg"];
    case "LU":
      return drive === "electric" ? ["grossWeightKg", "powerKw"] : ["grossWeightKg", "powerKw", "co2"];
    case "SG":
    case "AG":
      return ["grossWeightKg", "powerKw"];
    case "VD":
      return drive === "electric" ? ["grossWeightKg", "powerKw"] : ["grossWeightKg", "powerKw", "co2"];
    case "GE":
      return drive === "electric" ? ["curbWeightKg"] : ["co2"];
    default:
      return [];
  }
}

/** Uses the label: whether the energy label matters for the canton. */
export function usesEfficiency(canton: Canton, drive: Drive): boolean {
  if (canton === "ZH") return drive !== "electric";
  return canton === "BE" ? drive !== "electric" : canton === "LU" || canton === "SG";
}

/** Maps the app's fuel types to the drive used by the tariffs. */
export function driveFromFuel(fuel: string | null | undefined): Drive {
  if (fuel === "elektrisch" || fuel === "wasserstoff") return "electric";
  if (fuel === "plugin_hybrid") return "plugin";
  if (fuel === "hybrid_benzin" || fuel === "hybrid_diesel") return "hybrid";
  return "combustion";
}
