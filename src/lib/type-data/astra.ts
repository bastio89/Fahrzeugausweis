/**
 * Type data from the Swiss type approval system (TAS) of the Federal Roads Office (ASTRA).
 * ASTRA publishes one JSON file per type approval of the 3rd generation as open data:
 * https://opendata.astra.admin.ch/ivzod/4000-Typengenehmigungen_TAS/4100-json-Files/
 * Files are named by vehicle group: MV (motor vehicles), MB (motorcycles), TR (trailers).
 * Each file holds one entry in German and one in French. Field names differ between the groups.
 * Pure functions only: fetching and caching live in ./service.ts.
 */

export const TAS_BASE_URL = "https://opendata.astra.admin.ch/ivzod/4000-Typengenehmigungen_TAS/4100-json-Files/";

export type TasGroup = "MV" | "MB" | "TR";

/**
 * Number of a 3rd generation type approval as ASTRA files it ("1AH831", "AXK125"), or null.
 * The registration document prints it with spaces ("1AH8 31") and an "M" for vehicles modified
 * before their first registration. CoC vehicles ("IVI") and older generations have no file.
 */
export function tasNumber(typeApproval: string | null | undefined): string | null {
  if (!typeApproval) return null;
  let compact = typeApproval.toUpperCase().replace(/[\s.\-]/g, "");
  if (compact.length === 7 && compact.endsWith("M")) compact = compact.slice(0, 6);
  return /^(?:[0-9][A-Z]{2}|[A-Z]{3})[0-9]{3}$/.test(compact) ? compact : null;
}

/** Groups to try, in order. Trailers start with 9, motorcycles with 6 or 7 (some motor vehicles too). */
export function tasGroups(nr: string): TasGroup[] {
  if (nr.startsWith("9")) return ["TR"];
  if (nr.startsWith("6") || nr.startsWith("7")) return ["MB", "MV"];
  return ["MV"];
}

export function tasUrl(group: TasGroup, nr: string): string {
  return `${TAS_BASE_URL}${group}_${nr}.json`;
}

// Keys kept from each language entry. Everything else (brakes, remarks, approval numbers) is dropped.
const ENTRY_KEYS = [
  "chTypeApprovalNumber",
  "languageCode",
  "vehicleCategoryCode",
  "makeName",
  "commercialName",
  "type",
  "driveType",
  "dateOfApproval",
  "engineCapacity",
  "maximumNetPower",
  "engineSpeedMaximumNetPower",
  "maximumTorque",
  "engineSpeedMaximumTorque",
  "numberOfCylinders",
  "maximumSpeedMechanicGearboxFrom",
  "maximumSpeedMechanicGearboxTo",
  "maximumSpeedAutomaticGearboxFrom",
  "maximumSpeedAutomaticGearboxTo",
  "maximumSpeedFrom",
  "maximumSpeedTo",
  "maximumSpeed",
  "lengthMinimum",
  "lengthMaximum",
  "widthMinimum",
  "widthMaximum",
  "heightMinimum",
  "heightMaximum",
  "axleSpacingMinimum12",
  "axleSpacingMaximum12",
  "chNrOfSeatingPositionsMinimum",
  "chNrOfSeatingPositionsMaximum",
  "chNrOfDoors",
  "chMassOfTheVehicleInRunningOrderMinimum",
  "chMassOfTheVehicleInRunningOrderMaximum",
  "chEmptyWeightMinimum",
  "chEmptyWeightMaximum",
  "technicallyPermissibleMaximumLadenMassMinimum",
  "technicallyPermissibleMaximumLadenMassMaximum",
  "techPermMaxLadenMassMin",
  "techPermMaxLadenMassMax",
  "chTechnicallyPermMassRoof",
  "chTechPermTowMassBrakedTrailMech",
  "chTechPermTowMassBrakedTrailAutom",
  "chTechPermTowMassBrakedTrail",
  "chTechPermTowMassUnbrTrailerMech",
  "chTechPermTowMassUnbrTrailerAutom",
  "chTechPermTowMassUnbrTrailer",
  "chTechPermMaxStatVertMassCouplPtMech",
  "chTechPermMaxStatVertMassCouplPtAutom",
  "chTechPermMaxStatVertMassCouplPtMin",
  "chTechPermMaxStatVertMassCouplPtMax",
  "chTyreRims",
] as const;

const GEARBOX_KEYS = [
  "primaryFuelConsumptionWltp",
  "primaryEmissionCo2Wltp",
  "electricEnergyConsumptionWltp",
  "electricDriveModeRangeFromWltp",
  "electricDriveModeRangeToWltp",
  "primaryFuelConsumption",
  "primaryEmissionCo2",
  "electricEnergyConsumption",
  "electricDriveModeRangeFrom",
  "electricDriveModeRangeTo",
] as const;

const GEARBOXES = ["gearboxEmissions1", "gearboxEmissions2", "gearboxEmissions3", "gearboxEmissions4"] as const;

type Plain = Record<string, unknown>;

function isPlain(v: unknown): v is Plain {
  return typeof v === "object" && v !== null && !Array.isArray(v);
}

function pickKeys(source: Plain, keys: readonly string[]): Plain {
  const out: Plain = {};
  for (const k of keys) {
    const v = source[k];
    if (v !== null && v !== undefined && (typeof v === "string" || typeof v === "number" || typeof v === "boolean")) out[k] = v;
  }
  return out;
}

/** The parts of an ASTRA file this app uses, one entry per language. Null if the file has no usable entry. */
export function pickRaw(raw: unknown): Plain[] | null {
  const list = Array.isArray(raw) ? raw : isPlain(raw) ? [raw] : [];
  const entries: Plain[] = [];
  for (const item of list) {
    if (!isPlain(item) || typeof item.chTypeApprovalNumber !== "string") continue;
    const entry = pickKeys(item, ENTRY_KEYS);
    const gears = GEARBOXES.map((g) => (isPlain(item[g]) ? pickKeys(item[g] as Plain, GEARBOX_KEYS) : {})).filter(
      (g) => Object.keys(g).length > 0,
    );
    if (gears.length) entry.gearboxes = gears;
    entries.push(entry);
  }
  return entries.length ? entries : null;
}

export type Range = { min: number; max: number };

export type Consumption = {
  /** "wltp" since 2017/2018, "nedc" for older types. */
  cycle: "wltp" | "nedc";
  fuel: Range | null; // l/100 km
  co2: Range | null; // g/km
  electric: Range | null; // kWh/100 km
  range: Range | null; // km electric range
};

export type TireOption = { tire: string; rim: string | null };

export type TypeData = {
  number: string;
  category: string | null;
  make: string | null;
  commercialName: string | null;
  type: string | null;
  approvedOn: string | null; // YYYY-MM-DD
  drive: "front" | "rear" | "all" | null;
  engineCcm: number | null;
  powerKw: number | null;
  powerRpm: number | null;
  torqueNm: number | null;
  torqueRpm: number | null;
  cylinders: number | null;
  maxSpeed: Range | null;
  length: Range | null;
  width: Range | null;
  height: Range | null;
  wheelbase: Range | null;
  seats: Range | null;
  doors: string | null;
  /** Mass in running order (motor vehicles) or empty weight (motorcycles, trailers), kg. */
  mass: Range | null;
  massKind: "running" | "empty";
  maxLaden: Range | null;
  roofLoad: number | null;
  towBraked: number | null;
  towUnbraked: number | null;
  couplingLoad: number | null;
  consumption: Consumption | null;
  tires: TireOption[];
};

function num(v: unknown): number | null {
  if (typeof v === "number" && Number.isFinite(v) && v > 0) return v;
  if (typeof v === "string" && /^\d+(\.\d+)?$/.test(v.trim())) {
    const n = Number(v.trim());
    return n > 0 ? n : null;
  }
  return null;
}

function str(v: unknown): string | null {
  return typeof v === "string" && v.trim() ? v.trim() : null;
}

/** Range over all given values; null if none is set. */
export function rangeOf(...values: unknown[]): Range | null {
  const nums = values.map(num).filter((n): n is number => n !== null);
  if (!nums.length) return null;
  return { min: Math.min(...nums), max: Math.max(...nums) };
}

function maxOf(...values: unknown[]): number | null {
  return rangeOf(...values)?.max ?? null;
}

function scale(r: Range | null, factor: number): Range | null {
  if (!r) return null;
  const round = (n: number) => Math.round(n * factor * 10) / 10;
  return { min: round(r.min), max: round(r.max) };
}

function consumption(gears: Plain[]): Consumption | null {
  const col = (k: string) => rangeOf(...gears.map((g) => g[k]));
  const wltp: Consumption = {
    cycle: "wltp",
    fuel: col("primaryFuelConsumptionWltp"),
    co2: col("primaryEmissionCo2Wltp"),
    electric: scale(col("electricEnergyConsumptionWltp"), 0.1), // Wh/km -> kWh/100 km
    range: rangeOf(...gears.flatMap((g) => [g.electricDriveModeRangeFromWltp, g.electricDriveModeRangeToWltp])),
  };
  if (wltp.fuel || wltp.co2 || wltp.electric || wltp.range) return wltp;
  const nedc: Consumption = {
    cycle: "nedc",
    fuel: col("primaryFuelConsumption"),
    co2: col("primaryEmissionCo2"),
    electric: scale(col("electricEnergyConsumption"), 0.1),
    range: rangeOf(...gears.flatMap((g) => [g.electricDriveModeRangeFrom, g.electricDriveModeRangeTo])),
  };
  if (nedc.fuel || nedc.co2 || nedc.electric || nedc.range) return nedc;
  return null;
}

/**
 * Approved tyre and rim combinations. ASTRA writes one or more per line, separated by a slash with
 * wide spacing ("235/55R18 100Y;  8x18 ET39  /  235/50R19 103Y;  8.5x19 ET40").
 */
export function parseTires(text: unknown): TireOption[] {
  const s = str(text);
  if (!s) return [];
  const out: TireOption[] = [];
  for (const line of s.split(/\r?\n/)) {
    for (const part of line.split(/\s{2,}\/\s{2,}/)) {
      const [tire, ...rest] = part.split(";");
      const t = tire.replace(/\s+/g, " ").trim();
      if (!t) continue;
      const rim = rest.join(";").replace(/\s+/g, " ").trim();
      out.push({ tire: t, rim: rim || null });
    }
  }
  return out.slice(0, 24);
}

const DRIVE: Record<string, TypeData["drive"]> = { V: "front", H: "rear", A: "all" };

function date(v: unknown): string | null {
  const s = str(v);
  return s && /^\d{4}-\d{2}-\d{2}/.test(s) ? s.slice(0, 10) : null;
}

/** Readable type data from the picked entries, in the language closest to the user's. */
export function parseTypeData(entries: Plain[] | null, locale: string): TypeData | null {
  if (!entries?.length) return null;
  const de = entries.find((e) => e.languageCode === "de") ?? entries[0];
  const e = (locale === "fr" ? entries.find((x) => x.languageCode === "fr") : null) ?? de;
  const nr = str(e.chTypeApprovalNumber);
  if (!nr) return null;
  const gears = Array.isArray(e.gearboxes) ? (e.gearboxes as Plain[]).filter(isPlain) : [];
  const running = rangeOf(e.chMassOfTheVehicleInRunningOrderMinimum, e.chMassOfTheVehicleInRunningOrderMaximum);
  return {
    number: nr,
    category: str(e.vehicleCategoryCode),
    make: str(e.makeName),
    commercialName: str(e.commercialName),
    type: str(e.type),
    approvedOn: date(e.dateOfApproval),
    // The German entry carries the code (V/H/A); the French one spells it out.
    drive: DRIVE[str(de.driveType) ?? ""] ?? null,
    engineCcm: num(e.engineCapacity),
    powerKw: num(e.maximumNetPower),
    powerRpm: num(e.engineSpeedMaximumNetPower),
    torqueNm: num(e.maximumTorque),
    torqueRpm: num(e.engineSpeedMaximumTorque),
    cylinders: num(e.numberOfCylinders),
    maxSpeed: rangeOf(
      e.maximumSpeedMechanicGearboxFrom,
      e.maximumSpeedMechanicGearboxTo,
      e.maximumSpeedAutomaticGearboxFrom,
      e.maximumSpeedAutomaticGearboxTo,
      e.maximumSpeedFrom,
      e.maximumSpeedTo,
      e.maximumSpeed,
    ),
    length: rangeOf(e.lengthMinimum, e.lengthMaximum),
    width: rangeOf(e.widthMinimum, e.widthMaximum),
    height: rangeOf(e.heightMinimum, e.heightMaximum),
    wheelbase: rangeOf(e.axleSpacingMinimum12, e.axleSpacingMaximum12),
    seats: rangeOf(e.chNrOfSeatingPositionsMinimum, e.chNrOfSeatingPositionsMaximum),
    doors: str(e.chNrOfDoors),
    mass: running ?? rangeOf(e.chEmptyWeightMinimum, e.chEmptyWeightMaximum),
    massKind: running ? "running" : "empty",
    maxLaden:
      rangeOf(e.technicallyPermissibleMaximumLadenMassMinimum, e.technicallyPermissibleMaximumLadenMassMaximum) ??
      rangeOf(e.techPermMaxLadenMassMin, e.techPermMaxLadenMassMax),
    roofLoad: num(e.chTechnicallyPermMassRoof),
    towBraked: maxOf(e.chTechPermTowMassBrakedTrailMech, e.chTechPermTowMassBrakedTrailAutom, e.chTechPermTowMassBrakedTrail),
    towUnbraked: maxOf(e.chTechPermTowMassUnbrTrailerMech, e.chTechPermTowMassUnbrTrailerAutom, e.chTechPermTowMassUnbrTrailer),
    couplingLoad: maxOf(
      e.chTechPermMaxStatVertMassCouplPtMech,
      e.chTechPermMaxStatVertMassCouplPtAutom,
      e.chTechPermMaxStatVertMassCouplPtMin,
      e.chTechPermMaxStatVertMassCouplPtMax,
    ),
    consumption: consumption(gears),
    tires: parseTires(e.chTyreRims),
  };
}

/** Tyre sizes approved for the type, for suggestions in the tyre form ("235/55R18 100Y"). */
export function approvedTireSizes(data: TypeData | null): string[] {
  if (!data) return [];
  const sizes = data.tires
    .map((t) => t.tire.replace(/^[a-z]+=\s*/i, "").trim())
    .filter((s) => /^\d{2,3}(\/\d{2})?\s?Z?R\s?\d{2}/i.test(s));
  return [...new Set(sizes)].slice(0, 12);
}
