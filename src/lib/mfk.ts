import { addYears, todayIso } from "./utils";

/**
 * Periodische Prüfung (MFK) nach Art. 33 VTS.
 * Automatisch berechnet werden nur Personenwagen und Motorräder (Intervall 5-3-2-2,
 * gemäss kantonaler Übersicht und TCS). Für andere Fahrzeugarten tragen Nutzer das
 * Datum aus dem Aufgebot ein. Der Kanton kann Termine verschieben – das Ergebnis
 * ist immer «voraussichtlich».
 */
export const MFK_INTERVALS: Record<string, number[] | null> = {
  pw: [5, 3, 2],
  motorrad: [5, 3, 2],
  wohnmobil: null,
  lieferwagen: null,
  anhaenger: null,
  andere: null,
};

export type MfkInput = {
  vehicleType: string;
  firstRegistration: string | null;
  lastInspectionDate: string | null;
  nextInspectionDate?: string | null; // from the canton's Aufgebot
};

export type MfkResult =
  | { source: "aufgebot"; dueDate: string }
  | { source: "calculated"; dueDate: string; basis: "firstRegistration" | "lastInspection" | "projected" }
  | { source: "unknown"; reason: "unsupportedType" | "missingDates" };

/**
 * `today` matters only without a known periodic check: if the first check after the
 * first registration is already in the past, we assume all checks so far were done on
 * schedule and project forward (basis "projected") instead of reporting an overdue date
 * that is most likely wrong. A known last inspection is never projected.
 */
export function calculateNextMfk(input: MfkInput, today: string = todayIso()): MfkResult {
  if (input.nextInspectionDate) {
    return { source: "aufgebot", dueDate: input.nextInspectionDate };
  }
  const intervals = MFK_INTERVALS[input.vehicleType] ?? null;
  if (!intervals) return { source: "unknown", reason: "unsupportedType" };

  const [first, second, regular] = intervals;
  const fr = input.firstRegistration;
  const last = input.lastInspectionDate;

  if (!fr && !last) return { source: "unknown", reason: "missingDates" };

  // An inspection entry close to the first registration is the initial approval, not a periodic check.
  const lastIsPeriodic = !!last && (!fr || last > addYears(fr, 1));

  if (!lastIsPeriodic) {
    const firstReg = fr as string;
    const due = addYears(firstReg, first);
    if (due >= today) return { source: "calculated", dueDate: due, basis: "firstRegistration" };
    let years = first + second;
    while (addYears(firstReg, years) < today) years += regular;
    return { source: "calculated", dueDate: addYears(firstReg, years), basis: "projected" };
  }

  const lastDate = last as string;
  // Was the last periodic check the first one (around year `first`)?
  const wasFirst = fr ? lastDate < addYears(fr, first + Math.ceil(second / 2)) : false;
  const interval = wasFirst ? second : regular;
  return { source: "calculated", dueDate: addYears(lastDate, interval), basis: "lastInspection" };
}
