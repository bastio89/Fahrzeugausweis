/**
 * Data of the vehicle dossier (PDF) and of the public page behind the share link.
 * Pure: the caller loads the rows, this decides what is shown. Layout follows the
 * structure of a car listing (AutoScout24, mobile.de): title and price, key facts,
 * description, technical data, consumption, history, contact.
 */
import { combineCosts, kmTracked, perKm, readingSeries, totalsFor, type Reading } from "@/lib/costs/summary";
import { fuelStats, type FuelPoint, type FuelStats } from "@/lib/fuel/consumption";
import { calculateNextMfk } from "@/lib/mfk";
import { kwToPs } from "@/lib/registration/normalize";
import { addYears } from "@/lib/utils";
import type { Vehicle } from "@/lib/db/schema";

export type ListingSettings = {
  askingPriceChf: number | null;
  description: string | null;
  contactName: string | null;
  contactPhone: string | null;
  contactEmail: string | null;
  showPhoto: boolean;
  showPlate: boolean;
  showIdentifiers: boolean;
  showHistory: boolean;
  showOdometer: boolean;
  showConsumption: boolean;
  showCosts: boolean;
};

/** Defaults before the owner saved anything: no price, no contact, no identifiers, no costs. */
export const DEFAULT_LISTING: ListingSettings = {
  askingPriceChf: null,
  description: null,
  contactName: null,
  contactPhone: null,
  contactEmail: null,
  showPhoto: true,
  showPlate: false,
  showIdentifiers: false,
  showHistory: true,
  showOdometer: true,
  showConsumption: true,
  showCosts: false,
};

export const VISIBILITY_KEYS = [
  "showPhoto",
  "showPlate",
  "showIdentifiers",
  "showHistory",
  "showOdometer",
  "showConsumption",
  "showCosts",
] as const satisfies readonly (keyof ListingSettings)[];

/**
 * A technical value, still unformatted. `nr` is the field of the Fahrzeugausweis; its
 * label comes from REGISTRATION_FIELDS, so the dossier uses the same wording as the app.
 */
export type TechItem =
  | { nr: string; kind: "text"; value: string }
  | { nr: string; kind: "number"; value: number; unit?: "kg" | "ccm" | "kw" | "kwPerKg" }
  | { nr: string; kind: "date"; value: string }
  | { nr: string; kind: "seats"; total: number; front: number | null };

/** Documents that prove the history. Contracts, insurance and damage files stay private. */
export const HISTORY_DOCUMENT_CATEGORIES = ["inspection", "service", "invoice"] as const;

/** Cost categories counted as service history. */
const SERVICE_CATEGORIES = new Set(["service", "tires"]);

/** One line in the service history: from the service book, or a service or tyre cost without a service book entry. */
export type ServiceHistoryItem = {
  date: string;
  km: number | null;
  /** service: a service book entry (category is its kind); cost: a cost entry (category is the cost category) */
  source: "service" | "cost";
  category: string;
  note: string | null;
  workshop: string | null;
  amount: number | null;
};

/** A tyre set as a buyer sees it: no storage place, no notes. */
export type DossierTire = {
  season: string;
  label: string | null;
  size: string | null;
  dot: string | null;
  treadMm: number | null;
  treadMeasuredAt: string | null;
  mounted: boolean;
};

export type DossierInput = {
  vehicle: Vehicle;
  settings: ListingSettings;
  costs: { id?: string; category: string; amount: number; date: string; odometerKm: number | null; note: string | null }[];
  fuel: FuelPoint[];
  /** Service book entries; a linked cost entry supplies the amount and is not listed twice. */
  serviceEntries?: { kind: string; date: string; odometerKm: number | null; workshop: string | null; work: string | null; costEntryId: string | null }[];
  tires?: { season: string; label: string | null; size: string | null; dot: string | null; treadMm: string | number | null; treadMeasuredAt: string | null; mounted: boolean }[];
  readings: Reading[];
  documents: { category: string; title: string; documentDate: string | null; createdAt: Date }[];
  hasPhoto: boolean;
  today: string;
};

export type Dossier = {
  title: string;
  vehicleType: string;
  fuelType: string | null;
  bodyType: string | null;
  color: string | null;
  askingPriceChf: number | null;
  description: string | null;
  contact: { name: string | null; phone: string | null; email: string | null } | null;
  photo: boolean;
  plate: { canton: string | null; number: string | null } | null;
  keyFacts: {
    odometerKm: number | null;
    firstRegistration: string | null;
    powerKw: number | null;
    powerPs: number | null;
    fuelType: string | null;
    nextMfk: string | null;
  };
  technical: TechItem[];
  consumption: FuelStats[] | null;
  history: {
    lastInspection: { date: string; canton: string | null } | null;
    nextMfk: { date: string; source: "aufgebot" | "calculated" } | null;
    services: ServiceHistoryItem[];
    tires: DossierTire[];
    documents: { category: string; title: string; date: string }[];
  } | null;
  odometer: Reading[] | null;
  costs: { since: string; total: number; byCategory: { category: string; total: number }[]; perKm: number | null } | null;
};

const num = (v: string | number | null): number | null => (v === null || v === "" ? null : Number(v));

function technicalItems(v: Vehicle, s: ListingSettings): TechItem[] {
  const items: TechItem[] = [];
  const text = (nr: string, value: string | null) => value && items.push({ nr, kind: "text", value });
  const number = (nr: string, value: number | null, unit?: "kg" | "ccm" | "kw" | "kwPerKg") =>
    value !== null && value > 0 && items.push({ nr, kind: "number", value, unit });

  if (s.showPlate && (v.plateCanton || v.plateNumber)) text("15", [v.plateCanton, v.plateNumber].filter(Boolean).join(" "));
  if (s.showIdentifiers) text("18", v.stammnummer);
  text("19", v.vehicleCategory);
  text("21", v.makeModel);
  if (s.showIdentifiers) text("23", v.vin);
  text("24", v.typeApproval);
  text("25", v.bodyType);
  text("26", v.color);
  if (v.seatsTotal) items.push({ nr: "27", kind: "seats", total: v.seatsTotal, front: v.seatsFront });
  number("30", v.curbWeightKg, "kg");
  number("31", v.trailerLoadKg, "kg");
  number("32", v.payloadKg, "kg");
  number("33", v.grossWeightKg, "kg");
  number("35", v.trainWeightKg, "kg");
  if (v.firstRegistration) items.push({ nr: "36", kind: "date", value: v.firstRegistration });
  number("37", v.displacementCcm, "ccm");
  number("55", v.roofLoadKg, "kg");
  text("72", v.emissionCode);
  number("76", num(v.powerKw), "kw");
  number("78", num(v.powerToWeight), "kwPerKg");
  return items;
}

/**
 * Service book entries first-class; service and tyre costs only when no service book entry
 * points to them, so a service recorded with its invoice appears once.
 */
function serviceHistory(input: DossierInput, showAmounts: boolean): ServiceHistoryItem[] {
  const entries = input.serviceEntries ?? [];
  const costById = new Map(input.costs.filter((c) => c.id).map((c) => [c.id!, c]));
  const linked = new Set(entries.map((e) => e.costEntryId).filter((id): id is string => !!id));
  const fromBook: ServiceHistoryItem[] = entries.map((e) => {
    const cost = e.costEntryId ? costById.get(e.costEntryId) : undefined;
    return {
      date: e.date,
      km: e.odometerKm ?? cost?.odometerKm ?? null,
      source: "service",
      category: e.kind,
      note: e.work?.trim() || null,
      workshop: e.workshop?.trim() || null,
      amount: showAmounts && cost ? cost.amount : null,
    };
  });
  const fromCosts: ServiceHistoryItem[] = input.costs
    .filter((c) => SERVICE_CATEGORIES.has(c.category) && !(c.id && linked.has(c.id)))
    .map((c) => ({ date: c.date, km: c.odometerKm, source: "cost", category: c.category, note: c.note, workshop: null, amount: showAmounts ? c.amount : null }));
  return [...fromBook, ...fromCosts].sort((a, b) => b.date.localeCompare(a.date));
}

export function buildDossier(input: DossierInput): Dossier {
  const { vehicle: v, settings: s, today } = input;
  const powerKw = num(v.powerKw);
  const series = readingSeries(input.readings);
  const odometerKm = series.length ? Math.max(...series.map((r) => r.km)) : null;

  const mfk = calculateNextMfk(
    {
      vehicleType: v.vehicleType,
      firstRegistration: v.firstRegistration,
      lastInspectionDate: v.lastInspectionDate,
      nextInspectionDate: v.nextInspectionDate,
    },
    today,
  );
  const nextMfk = mfk.source === "unknown" ? null : { date: mfk.dueDate, source: mfk.source };

  const contact =
    s.contactName || s.contactPhone || s.contactEmail ? { name: s.contactName, phone: s.contactPhone, email: s.contactEmail } : null;

  const consumption = s.showConsumption ? fuelStats(input.fuel).filter((f) => f.avgPer100 !== null) : [];

  const history = s.showHistory
    ? {
        lastInspection: v.lastInspectionDate ? { date: v.lastInspectionDate, canton: v.lastInspectionCanton } : null,
        nextMfk,
        services: serviceHistory(input, s.showCosts),
        tires: (input.tires ?? [])
          .map((x) => ({
            season: x.season,
            label: x.label,
            size: x.size,
            dot: x.dot,
            treadMm: num(x.treadMm),
            treadMeasuredAt: x.treadMeasuredAt,
            mounted: x.mounted,
          }))
          .sort((a, b) => Number(b.mounted) - Number(a.mounted)),
        documents: input.documents
          .filter((d) => (HISTORY_DOCUMENT_CATEGORIES as readonly string[]).includes(d.category))
          .map((d) => ({ category: d.category, title: d.title, date: d.documentDate ?? d.createdAt.toISOString().slice(0, 10) }))
          .sort((a, b) => b.date.localeCompare(a.date)),
      }
    : null;

  let costs: Dossier["costs"] = null;
  if (s.showCosts) {
    const since = addYears(today, -1);
    const all = combineCosts(
      input.costs.map((c) => ({ date: c.date, category: c.category, amount: c.amount })),
      input.fuel.map((f) => ({ date: f.date, totalChf: f.totalChf })),
    );
    const totals = totalsFor(all, (i) => i.date > since && i.date <= today);
    const byCategory = Object.entries(totals.byCategory)
      .filter((e): e is [string, number] => (e[1] ?? 0) > 0)
      .map(([category, total]) => ({ category, total }))
      .sort((a, b) => b.total - a.total);
    if (totals.total > 0) {
      costs = { since, total: totals.total, byCategory, perKm: perKm(totalsFor(all).total, kmTracked(input.readings)) };
    }
  }

  return {
    title: v.makeModel || v.nickname || "",
    vehicleType: v.vehicleType,
    fuelType: v.fuelType,
    bodyType: v.bodyType,
    color: v.color,
    askingPriceChf: s.askingPriceChf,
    description: s.description?.trim() || null,
    contact,
    photo: s.showPhoto && input.hasPhoto,
    plate: s.showPlate && (v.plateCanton || v.plateNumber) ? { canton: v.plateCanton, number: v.plateNumber } : null,
    keyFacts: {
      odometerKm: s.showOdometer ? odometerKm : null,
      firstRegistration: v.firstRegistration,
      powerKw,
      powerPs: powerKw ? kwToPs(powerKw) : null,
      fuelType: v.fuelType,
      nextMfk: nextMfk?.date ?? null,
    },
    technical: technicalItems(v, s),
    consumption: consumption.length ? consumption : null,
    history,
    odometer: s.showOdometer && series.length ? series : null,
    costs,
  };
}
