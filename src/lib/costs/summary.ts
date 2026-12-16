import { roundChf } from "@/lib/numbers";

export const COST_CATEGORIES = [
  "fuel",
  "service",
  "insurance",
  "tax",
  "vignette",
  "tires",
  "parking",
  "cleaning",
  "financing",
  "other",
] as const;
export type CostCategory = (typeof COST_CATEGORIES)[number];

export type CostItem = { date: string; category: string; amount: number };
export type Reading = { date: string; km: number };

/** Cost entries plus fuel log entries (as category "fuel"). */
export function combineCosts(costs: CostItem[], fuel: { date: string; totalChf: number }[]): CostItem[] {
  return [...costs, ...fuel.map((f) => ({ date: f.date, category: "fuel", amount: f.totalChf }))];
}

export function totalsFor(items: CostItem[], filter: (i: CostItem) => boolean = () => true) {
  const byCategory: Partial<Record<string, number>> = {};
  let total = 0;
  for (const i of items) {
    if (!filter(i)) continue;
    byCategory[i.category] = (byCategory[i.category] ?? 0) + i.amount;
    total += i.amount;
  }
  for (const k of Object.keys(byCategory)) byCategory[k] = roundChf(byCategory[k]!);
  return { total: roundChf(total), byCategory };
}

export const inYear = (year: number) => (i: { date: string }) => i.date.startsWith(`${year}-`);

/** Month keys (YYYY-MM) ending with endMonth, oldest first. */
export function monthKeys(endMonth: string, count: number): string[] {
  const [y, m] = endMonth.split("-").map(Number);
  const keys: string[] = [];
  for (let i = count - 1; i >= 0; i--) {
    const d = new Date(Date.UTC(y, m - 1 - i, 1));
    keys.push(`${d.getUTCFullYear()}-${String(d.getUTCMonth() + 1).padStart(2, "0")}`);
  }
  return keys;
}

export function monthlyTotals(items: CostItem[], keys: string[]): { month: string; total: number }[] {
  const sums = new Map(keys.map((k) => [k, 0]));
  for (const i of items) {
    const k = i.date.slice(0, 7);
    if (sums.has(k)) sums.set(k, sums.get(k)! + i.amount);
  }
  return keys.map((k) => ({ month: k, total: roundChf(sums.get(k)!) }));
}

function sortReadings(readings: Reading[]) {
  return [...readings].sort((a, b) => a.date.localeCompare(b.date) || a.km - b.km);
}

/**
 * Kilometres driven in a calendar year: last reading of the year minus the last
 * reading before it (or the first reading of the year). Null without two readings.
 */
export function kmInYear(readings: Reading[], year: number): number | null {
  const sorted = sortReadings(readings);
  const before = sorted.filter((r) => r.date < `${year}-01-01`);
  const during = sorted.filter((r) => r.date.startsWith(`${year}-`));
  if (!during.length) return null;
  const start = before.length ? Math.max(...before.map((r) => r.km)) : Math.min(...during.map((r) => r.km));
  const end = Math.max(...during.map((r) => r.km));
  const km = end - start;
  return km > 0 ? km : null;
}

/** Kilometres between the lowest and the highest reading. */
export function kmTracked(readings: Reading[]): number | null {
  if (readings.length < 2) return null;
  const kms = readings.map((r) => r.km);
  const km = Math.max(...kms) - Math.min(...kms);
  return km > 0 ? km : null;
}

export function perKm(total: number, km: number | null): number | null {
  return km && km > 0 && total > 0 ? total / km : null;
}

/** One reading per date (the highest), for charts. */
export function readingSeries(readings: Reading[]): Reading[] {
  const byDate = new Map<string, number>();
  for (const r of readings) byDate.set(r.date, Math.max(byDate.get(r.date) ?? 0, r.km));
  return [...byDate.entries()].map(([date, km]) => ({ date, km })).sort((a, b) => a.date.localeCompare(b.date));
}

/**
 * Checks a new reading against the others: it may not be lower than an earlier
 * reading or higher than a later one. Same-day readings are not compared.
 */
export function odometerConflict(readings: Reading[], date: string, km: number): "lower" | "higher" | null {
  if (readings.some((r) => r.date < date && r.km > km)) return "lower";
  if (readings.some((r) => r.date > date && r.km < km)) return "higher";
  return null;
}
