import { calculateNextMfk, type MfkResult } from "@/lib/mfk";
import { toFieldTexts, type RegistrationData } from "@/lib/registration/validation";
import { hasOwnerChangeBan } from "@/lib/registration/codes";
import type { schema } from "@/lib/db";

type VehicleRow = typeof schema.vehicle.$inferSelect;
type ServiceRow = Pick<typeof schema.serviceEntry.$inferSelect, "date" | "kind" | "odometerKm" | "workshop" | "work">;
type TireRow = Pick<
  typeof schema.tireSet.$inferSelect,
  "season" | "label" | "size" | "dot" | "treadMm" | "treadMeasuredAt" | "mounted"
>;

/** Fields from the registration document that a buyer cares about, in display order. */
export const DOSSIER_FIELDS = ["21", "19", "25", "26", "27", "36", "37", "76", "30", "33", "31", "24", "72", "39"] as const;
/** Identify the vehicle exactly; shown only when the owner opts in. */
export const IDENTIFIER_FIELDS = ["18", "23"] as const;

/** Days a share link stays valid; creating it again or saving its options starts the period anew. */
export const SHARE_LINK_DAYS = 90;
export const MAX_NOTE_LENGTH = 500;

export type DossierOptions = { showIdentifiers: boolean };

export type Dossier = {
  makeModel: string | null;
  vehicleType: string;
  fuelType: string | null;
  /** Field number → text as on the registration document (dates as dd.mm.yyyy). */
  fields: { nr: string; value: string }[];
  powerKw: number | null;
  firstRegistration: string | null;
  lastInspection: { date: string | null; canton: string | null };
  nextMfk: MfkResult;
  odometer: { km: number; date: string } | null;
  services: ServiceRow[];
  tires: TireRow[];
  /** The registration carries code 178 (no change of owner without the lender's consent). */
  ownerChangeBan: boolean;
};

/**
 * What a sale dossier shows. Never the number plate, holder data, insurance, leasing,
 * amounts, notes or storage places: the link can end up anywhere once it is shared.
 */
export function buildDossier(
  v: VehicleRow,
  input: { odometer: { km: number; date: string } | null; services: ServiceRow[]; tires: TireRow[]; today: string },
  options: DossierOptions,
): Dossier {
  const registration: Partial<RegistrationData> = {
    makeModel: v.makeModel,
    vehicleCategory: v.vehicleCategory,
    bodyType: v.bodyType,
    color: v.color,
    seatsTotal: v.seatsTotal,
    seatsFront: v.seatsFront,
    firstRegistration: v.firstRegistration,
    displacementCcm: v.displacementCcm,
    powerKw: v.powerKw === null ? null : Number(v.powerKw),
    curbWeightKg: v.curbWeightKg,
    grossWeightKg: v.grossWeightKg,
    trailerLoadKg: v.trailerLoadKg,
    typeApproval: v.typeApproval,
    emissionCode: v.emissionCode,
    lastInspectionDate: v.lastInspectionDate,
    lastInspectionCanton: v.lastInspectionCanton,
    ...(options.showIdentifiers ? { stammnummer: v.stammnummer, vin: v.vin } : {}),
  };
  const texts = toFieldTexts(registration);
  const nrs: readonly string[] = options.showIdentifiers ? [...DOSSIER_FIELDS, ...IDENTIFIER_FIELDS] : DOSSIER_FIELDS;

  return {
    makeModel: v.makeModel,
    vehicleType: v.vehicleType,
    fuelType: v.fuelType,
    fields: nrs.map((nr) => ({ nr, value: texts[nr] ?? "" })).filter((f) => f.value !== ""),
    powerKw: registration.powerKw ?? null,
    firstRegistration: v.firstRegistration,
    lastInspection: { date: v.lastInspectionDate, canton: v.lastInspectionCanton },
    nextMfk: calculateNextMfk(
      {
        vehicleType: v.vehicleType,
        firstRegistration: v.firstRegistration,
        lastInspectionDate: v.lastInspectionDate,
        nextInspectionDate: v.nextInspectionDate,
      },
      input.today,
    ),
    odometer: input.odometer,
    services: input.services.map(({ date, kind, odometerKm, workshop, work }) => ({ date, kind, odometerKm, workshop, work })),
    tires: input.tires.map(({ season, label, size, dot, treadMm, treadMeasuredAt, mounted }) => ({
      season,
      label,
      size,
      dot,
      treadMm,
      treadMeasuredAt,
      mounted,
    })),
    ownerChangeBan: hasOwnerChangeBan(v.rawFields?.["14"]),
  };
}

/** Trims the owner's note and caps it; empty means no note. */
export function cleanNote(value: unknown): string | null {
  if (typeof value !== "string") return null;
  const text = value.replace(/\r\n/g, "\n").trim().slice(0, MAX_NOTE_LENGTH);
  return text === "" ? null : text;
}

export function isShareToken(value: string): boolean {
  return /^[A-Za-z0-9_-]{43}$/.test(value);
}

export function linkExpiry(now: Date): Date {
  return new Date(now.getTime() + SHARE_LINK_DAYS * 86_400_000);
}
