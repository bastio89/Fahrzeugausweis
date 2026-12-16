import {
  cleanText,
  isValidStammnummer,
  isValidTypeApproval,
  isValidVin,
  normalizeStammnummer,
  normalizeTypeApproval,
  normalizeVin,
  parseCantonDate,
  parseDecimal,
  parseInteger,
  parsePlate,
  parseSeats,
  parseSwissDate,
} from "./normalize";
import { SWISS_CANTONS } from "./fields";
import { todayIso } from "../utils";

export type RegistrationData = {
  plateCanton: string | null;
  plateNumber: string | null;
  specialUse: string | null;
  stammnummer: string | null;
  vehicleCategory: string | null;
  makeModel: string | null;
  vin: string | null;
  typeApproval: string | null;
  bodyType: string | null;
  color: string | null;
  seatsTotal: number | null;
  seatsFront: number | null;
  curbWeightKg: number | null;
  trailerLoadKg: number | null;
  payloadKg: number | null;
  grossWeightKg: number | null;
  trainWeightKg: number | null;
  firstRegistration: string | null;
  displacementCcm: number | null;
  issueCanton: string | null;
  issueDate: string | null;
  lastInspectionDate: string | null;
  lastInspectionCanton: string | null;
  roofLoadKg: number | null;
  emissionCode: string | null;
  powerKw: number | null;
  powerToWeight: number | null;
};

export type IssueLevel = "error" | "warning";
export type Issue = { field: string; level: IssueLevel; code: string };

export const EMPTY_REGISTRATION: RegistrationData = {
  plateCanton: null,
  plateNumber: null,
  specialUse: null,
  stammnummer: null,
  vehicleCategory: null,
  makeModel: null,
  vin: null,
  typeApproval: null,
  bodyType: null,
  color: null,
  seatsTotal: null,
  seatsFront: null,
  curbWeightKg: null,
  trailerLoadKg: null,
  payloadKg: null,
  grossWeightKg: null,
  trainWeightKg: null,
  firstRegistration: null,
  displacementCcm: null,
  issueCanton: null,
  issueDate: null,
  lastInspectionDate: null,
  lastInspectionCanton: null,
  roofLoadKg: null,
  emissionCode: null,
  powerKw: null,
  powerToWeight: null,
};

/** Raw text per official field number, as delivered by OCR or a form. */
export type RawFieldTexts = Partial<Record<string, string | null>>;

/**
 * Convert raw field texts (keyed by field number, e.g. "18") into typed,
 * normalized registration data. Returns issues for corrections made while parsing.
 */
export function parseRawFields(raw: RawFieldTexts): { data: RegistrationData; issues: Issue[] } {
  const issues: Issue[] = [];
  const data: RegistrationData = { ...EMPTY_REGISTRATION };

  const plate = parsePlate(raw["15"]);
  if (plate) {
    data.plateCanton = plate.canton;
    data.plateNumber = plate.number;
  } else if (cleanText(raw["15"])) {
    issues.push({ field: "15", level: "warning", code: "unparsed" });
  }

  data.specialUse = cleanText(raw["17"]);
  data.stammnummer = normalizeStammnummer(raw["18"]);
  data.vehicleCategory = cleanText(raw["19"]);
  data.makeModel = cleanText(raw["21"]);

  const vin = normalizeVin(raw["23"]);
  data.vin = vin.value;
  if (vin.corrected) issues.push({ field: "23", level: "warning", code: "vinCorrected" });

  data.typeApproval = normalizeTypeApproval(raw["24"]);
  data.bodyType = cleanText(raw["25"]);
  data.color = cleanText(raw["26"]);

  const seats = parseSeats(raw["27"]);
  data.seatsTotal = seats.total;
  data.seatsFront = seats.front;

  data.curbWeightKg = parseInteger(raw["30"]);
  data.trailerLoadKg = parseInteger(raw["31"]);
  data.payloadKg = parseInteger(raw["32"]);
  data.grossWeightKg = parseInteger(raw["33"]);
  data.trainWeightKg = parseInteger(raw["35"]);

  data.firstRegistration = parseSwissDate(raw["36"]);
  if (!data.firstRegistration && cleanText(raw["36"])) {
    issues.push({ field: "36", level: "warning", code: "unparsed" });
  }
  data.displacementCcm = parseInteger(raw["37"]);

  const issue = parseCantonDate(raw["38"]);
  data.issueCanton = issue.canton;
  data.issueDate = issue.date;

  const inspection = parseCantonDate(raw["39"]);
  data.lastInspectionCanton = inspection.canton;
  data.lastInspectionDate = inspection.date;

  data.roofLoadKg = parseInteger(raw["55"]);
  data.emissionCode = cleanText(raw["72"])?.toUpperCase() ?? null;
  data.powerKw = parseDecimal(raw["76"]);
  data.powerToWeight = parseDecimal(raw["78"]);

  // Any other non-empty field that could not be parsed into a value
  for (const [nr, keys] of Object.entries(FIELD_KEYS)) {
    if (!cleanText(raw[nr]) || issues.some((i) => i.field === nr)) continue;
    if (keys.every((k) => data[k] === null)) issues.push({ field: nr, level: "warning", code: "unparsed" });
  }

  return { data, issues };
}

/** Plausibility and format checks on normalized data. */
export function validateRegistration(data: RegistrationData, today = todayIso()): Issue[] {
  const issues: Issue[] = [];
  const add = (field: string, level: IssueLevel, code: string) => issues.push({ field, level, code });

  if (data.plateCanton && !(SWISS_CANTONS as readonly string[]).includes(data.plateCanton)) {
    if (!["A", "M", "P"].includes(data.plateCanton)) add("15", "error", "invalidCanton");
  }
  if (data.plateNumber && !/^\d{1,6}$/.test(data.plateNumber)) add("15", "error", "invalidPlateNumber");

  if (data.stammnummer && !isValidStammnummer(data.stammnummer)) add("18", "error", "invalidStammnummer");

  if (data.vin) {
    if (data.vin.length !== 17) add("23", "warning", "vinLength");
    else if (!isValidVin(data.vin)) add("23", "error", "invalidVin");
  }

  if (data.typeApproval && !isValidTypeApproval(data.typeApproval)) add("24", "warning", "unusualTypeApproval");

  if (data.curbWeightKg !== null && (data.curbWeightKg < 30 || data.curbWeightKg > 40000))
    add("30", "warning", "implausible");
  if (data.grossWeightKg !== null && (data.grossWeightKg < 30 || data.grossWeightKg > 60000))
    add("33", "warning", "implausible");
  if (data.curbWeightKg !== null && data.grossWeightKg !== null && data.grossWeightKg < data.curbWeightKg)
    add("33", "error", "grossBelowCurb");
  if (
    data.curbWeightKg !== null &&
    data.grossWeightKg !== null &&
    data.payloadKg !== null &&
    Math.abs(data.grossWeightKg - data.curbWeightKg - data.payloadKg) > 25
  )
    add("32", "warning", "payloadMismatch");

  if (data.powerKw !== null && (data.powerKw <= 0 || data.powerKw > 1500)) add("76", "warning", "implausible");
  if (data.displacementCcm !== null && (data.displacementCcm < 0 || data.displacementCcm > 20000))
    add("37", "warning", "implausible");
  if (data.seatsTotal !== null && (data.seatsTotal < 1 || data.seatsTotal > 100)) add("27", "warning", "implausible");

  if (data.firstRegistration) {
    if (data.firstRegistration > today) add("36", "error", "dateInFuture");
    if (data.firstRegistration < "1886-01-01") add("36", "error", "implausible");
  }
  if (data.issueDate && data.issueDate > today) add("38", "error", "dateInFuture");
  if (data.lastInspectionDate && data.lastInspectionDate > today) add("39", "error", "dateInFuture");
  if (data.firstRegistration && data.issueDate && data.issueDate < data.firstRegistration)
    add("38", "warning", "issueBeforeFirstRegistration");

  return issues;
}

/** Which data keys belong to which field number (for highlighting). */
export const FIELD_KEYS: Record<string, (keyof RegistrationData)[]> = {
  "15": ["plateCanton", "plateNumber"],
  "17": ["specialUse"],
  "18": ["stammnummer"],
  "19": ["vehicleCategory"],
  "21": ["makeModel"],
  "23": ["vin"],
  "24": ["typeApproval"],
  "25": ["bodyType"],
  "26": ["color"],
  "27": ["seatsTotal", "seatsFront"],
  "30": ["curbWeightKg"],
  "31": ["trailerLoadKg"],
  "32": ["payloadKg"],
  "33": ["grossWeightKg"],
  "35": ["trainWeightKg"],
  "36": ["firstRegistration"],
  "37": ["displacementCcm"],
  "38": ["issueCanton", "issueDate"],
  "39": ["lastInspectionCanton", "lastInspectionDate"],
  "55": ["roofLoadKg"],
  "72": ["emissionCode"],
  "76": ["powerKw"],
  "78": ["powerToWeight"],
};

/** Format typed data back into the raw text form used in edit forms. */
export function toFieldTexts(data: Partial<RegistrationData>): Record<string, string> {
  const iso2ch = (iso: string | null | undefined) => (iso ? iso.split("-").reverse().join(".") : "");
  const v = (x: unknown) => (x === null || x === undefined ? "" : String(x));
  return {
    "15": data.plateCanton ? `${data.plateCanton} ${v(data.plateNumber)}`.trim() : "",
    "17": v(data.specialUse),
    "18": v(data.stammnummer),
    "19": v(data.vehicleCategory),
    "21": v(data.makeModel),
    "23": v(data.vin),
    "24": v(data.typeApproval),
    "25": v(data.bodyType),
    "26": v(data.color),
    "27": data.seatsTotal ? `${data.seatsTotal}${data.seatsFront ? ` / ${data.seatsFront}` : ""}` : "",
    "30": v(data.curbWeightKg),
    "31": v(data.trailerLoadKg),
    "32": v(data.payloadKg),
    "33": v(data.grossWeightKg),
    "35": v(data.trainWeightKg),
    "36": iso2ch(data.firstRegistration),
    "37": v(data.displacementCcm),
    "38": [data.issueCanton, iso2ch(data.issueDate)].filter(Boolean).join(" "),
    "39": [data.lastInspectionCanton, iso2ch(data.lastInspectionDate)].filter(Boolean).join(" "),
    "55": v(data.roofLoadKg),
    "72": v(data.emissionCode),
    "76": v(data.powerKw),
    "78": v(data.powerToWeight),
  };
}
