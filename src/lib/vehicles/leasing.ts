import { daysBetween } from "@/lib/utils";

/**
 * Leasing km budget: contracts fix a yearly mileage (e.g. 15'000 km) for the
 * term; every km above it is billed at the return (price per excess km in the
 * contract). We compare the odometer with the pro-rata plan and extrapolate the
 * current pace to the end of the contract.
 */
export type LeasingContract = {
  startDate: string;
  endDate: string;
  kmPerYear: number;
  startKm: number;
  excessChfPerKm: number | null;
};

export type OdometerReading = { km: number; date: string };

export type LeasingStatus = "ok" | "tight" | "over" | "noData";

export type LeasingBudget = {
  months: number;
  contractKm: number;
  /** Planned km up to today (pro rata, capped at the contract). */
  plannedKmToday: number;
  ended: boolean;
  drivenKm: number | null;
  /** Driven minus planned at the reading date; positive means ahead of plan. */
  deltaToPlanKm: number | null;
  /** Expected km at the end of the contract at the current pace; null in the first month. */
  projectedKm: number | null;
  /** Projected minus contract km (negative = reserve). */
  projectedOverKm: number | null;
  projectedExcessChf: number | null;
  /** Km per month still possible without exceeding the contract. */
  maxKmPerMonth: number | null;
  status: LeasingStatus;
};

const DAYS_PER_MONTH = 365.25 / 12;
/** Extrapolating from a few days is noise; wait for a month of driving. */
export const MIN_DAYS_FOR_PROJECTION = 30;
/** Above this share of the contract the projection counts as tight. */
const TIGHT_SHARE = 0.95;

const clamp = (n: number, min: number, max: number) => Math.min(max, Math.max(min, n));

export function leasingBudget(c: LeasingContract, reading: OdometerReading | null, today: string): LeasingBudget {
  const totalDays = Math.max(1, daysBetween(c.startDate, c.endDate));
  // Contracts run in whole months (36, 48 …); a start on the 15th ending on the 14th is still 48 months.
  const months = Math.max(1, Math.round(totalDays / DAYS_PER_MONTH));
  const contractKm = Math.round((months * c.kmPerYear) / 12);
  const plannedKmToday = Math.round((contractKm * clamp(daysBetween(c.startDate, today), 0, totalDays)) / totalDays);
  const ended = today > c.endDate;
  const base = { months, contractKm, plannedKmToday, ended };

  if (!reading || reading.date < c.startDate || reading.km < c.startKm) {
    return {
      ...base,
      drivenKm: null,
      deltaToPlanKm: null,
      projectedKm: null,
      projectedOverKm: null,
      projectedExcessChf: null,
      maxKmPerMonth: null,
      status: "noData",
    };
  }

  const drivenKm = reading.km - c.startKm;
  const elapsed = clamp(daysBetween(c.startDate, reading.date), 0, totalDays);
  const deltaToPlanKm = Math.round(drivenKm - (contractKm * elapsed) / totalDays);
  const projectedKm =
    elapsed >= totalDays ? drivenKm : elapsed >= MIN_DAYS_FOR_PROJECTION ? Math.round((drivenKm * totalDays) / elapsed) : null;
  const projectedOverKm = projectedKm === null ? null : projectedKm - contractKm;
  const projectedExcessChf =
    projectedOverKm !== null && projectedOverKm > 0 && c.excessChfPerKm ? Math.round(projectedOverKm * c.excessChfPerKm) : null;

  const from = reading.date > today ? reading.date : today;
  const remainingDays = daysBetween(from, c.endDate);
  const maxKmPerMonth = ended || remainingDays <= 0 ? null : Math.max(0, Math.floor((contractKm - drivenKm) / (remainingDays / DAYS_PER_MONTH)));

  const measure = projectedKm ?? drivenKm;
  const status: LeasingStatus = drivenKm > contractKm || measure > contractKm ? "over" : measure > contractKm * TIGHT_SHARE ? "tight" : "ok";

  return { ...base, drivenKm, deltaToPlanKm, projectedKm, projectedOverKm, projectedExcessChf, maxKmPerMonth, status };
}
