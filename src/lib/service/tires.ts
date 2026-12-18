import type { TireSeason } from "./validation";

/** Legal minimum tread depth in Switzerland (VTS Art. 58 Abs. 4). */
export const LEGAL_MIN_TREAD_MM = 1.6;
/** Recommended minimum before replacement (TCS: summer 3 mm, winter 4 mm). */
export const RECOMMENDED_MIN_TREAD_MM: Record<TireSeason, number> = { summer: 3, winter: 4, allseason: 4 };
/** From this age a check is advised; from REPLACE_AGE_YEARS replacement, even with enough tread (rubber hardens). */
export const CHECK_AGE_YEARS = 6;
export const REPLACE_AGE_YEARS = 8;

/** Production date (Monday of the ISO week) from a DOT code "WWYY". */
export function dotDate(dot: string | null | undefined): string | null {
  if (!dot || !/^\d{4}$/.test(dot)) return null;
  const week = Number(dot.slice(0, 2));
  const year = 2000 + Number(dot.slice(2));
  if (week < 1 || week > 53) return null;
  // ISO week 1 contains 4 January
  const jan4 = new Date(Date.UTC(year, 0, 4));
  const monday = new Date(jan4);
  monday.setUTCDate(jan4.getUTCDate() - ((jan4.getUTCDay() + 6) % 7) + (week - 1) * 7);
  return monday.toISOString().slice(0, 10);
}

/** Whole years between production and today. */
export function tireAgeYears(dot: string | null | undefined, today: string): number | null {
  const made = dotDate(dot);
  if (!made || made > today) return null;
  let years = Number(today.slice(0, 4)) - Number(made.slice(0, 4));
  if (today.slice(5) < made.slice(5)) years--;
  return Math.max(0, years);
}

export type TireWarning =
  | { kind: "treadLegal"; tread: number }
  | { kind: "treadLow"; tread: number; recommended: number }
  | { kind: "ageReplace"; years: number }
  | { kind: "ageCheck"; years: number };

export function tireWarnings(set: { season: string; treadMm: string | number | null; dot: string | null }, today: string): TireWarning[] {
  const out: TireWarning[] = [];
  const tread = set.treadMm === null ? null : Number(set.treadMm);
  const season = (set.season in RECOMMENDED_MIN_TREAD_MM ? set.season : "summer") as TireSeason;
  if (tread !== null && !Number.isNaN(tread)) {
    if (tread < LEGAL_MIN_TREAD_MM) out.push({ kind: "treadLegal", tread });
    else if (tread < RECOMMENDED_MIN_TREAD_MM[season]) out.push({ kind: "treadLow", tread, recommended: RECOMMENDED_MIN_TREAD_MM[season] });
  }
  const age = tireAgeYears(set.dot, today);
  if (age !== null) {
    if (age >= REPLACE_AGE_YEARS) out.push({ kind: "ageReplace", years: age });
    else if (age >= CHECK_AGE_YEARS) out.push({ kind: "ageCheck", years: age });
  }
  return out;
}
