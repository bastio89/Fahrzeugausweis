import { COST_CATEGORIES, type CostCategory } from "@/lib/costs/summary";
import { parseCostForm, parseFuelForm, type CostInput, type FuelInput } from "@/lib/costs/validation";
import { todayIso } from "@/lib/utils";

/**
 * CSV import for the fuel log and costs: our own export, other apps' exports
 * and hand-made spreadsheets. Runs in the browser for the preview and again on
 * the server before anything is stored.
 */

export const MAX_IMPORT_ROWS = 5000;
export const MAX_IMPORT_BYTES = 2 * 1024 * 1024;

/** RFC 4180 parser; the delimiter (comma, semicolon or tab) is taken from the header line. */
export function parseCsv(input: string): string[][] {
  const text = input.replace(/^\uFEFF/, "");
  const firstLine = text.slice(0, text.search(/\r?\n|$/));
  const counts = [",", ";", "\t"].map((d) => [d, firstLine.split(d).length - 1] as const);
  const delimiter = counts.reduce((a, b) => (b[1] > a[1] ? b : a))[0];
  const rows: string[][] = [];
  let row: string[] = [];
  let cell = "";
  let quoted = false;
  for (let i = 0; i < text.length; i++) {
    const ch = text[i];
    if (quoted) {
      if (ch === '"') {
        if (text[i + 1] === '"') {
          cell += '"';
          i++;
        } else quoted = false;
      } else cell += ch;
    } else if (ch === '"' && cell === "") quoted = true;
    else if (ch === delimiter) {
      row.push(cell);
      cell = "";
    } else if (ch === "\n" || ch === "\r") {
      if (ch === "\r" && text[i + 1] === "\n") i++;
      row.push(cell);
      rows.push(row);
      row = [];
      cell = "";
    } else cell += ch;
  }
  if (cell !== "" || row.length) {
    row.push(cell);
    rows.push(row);
  }
  return rows.map((r) => r.map((c) => c.trim())).filter((r) => r.some((c) => c !== ""));
}

export const IMPORT_FIELDS = ["date", "type", "category", "amount", "quantity", "unit", "odometerKm", "fullTank", "note"] as const;
export type ImportField = (typeof IMPORT_FIELDS)[number];
export type ImportMapping = Record<ImportField, number | null>;

const norm = (s: string) =>
  s
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^a-z0-9]+/g, " ")
    .trim();

/** Header names per field, in our export, German, French, Italian and English (normalised). */
const SYNONYMS: Record<ImportField, string[]> = {
  date: ["date", "datum", "data", "day", "tag", "jour", "giorno"],
  type: ["type", "typ", "kind", "eintrag", "entry", "tipo"],
  category: ["category", "kategorie", "categorie", "categoria", "kostenart", "art"],
  amount: ["amount chf", "amount", "betrag", "kosten", "gesamtkosten", "total", "total chf", "preis", "price", "montant", "importo", "chf", "summe", "gesamtbetrag", "cost", "costs"],
  quantity: ["quantity", "menge", "liter", "litre", "litres", "liters", "quantite", "quantita", "kwh", "getankt", "volume"],
  unit: ["unit", "einheit", "unite", "unita"],
  odometerKm: ["odometer km", "odometer", "kilometerstand", "km stand", "kmstand", "km", "mileage", "kilometrage", "chilometraggio", "tachostand", "km total"],
  fullTank: ["full tank", "fulltank", "volltank", "voll", "vollgetankt", "plein", "pieno", "full"],
  note: ["note", "notiz", "notizen", "bemerkung", "bemerkungen", "notes", "remarque", "remarques", "nota", "note s", "beschreibung", "description", "kommentar", "comment"],
};

/** Best guess which column holds which field, by header name. */
export function guessMapping(headers: string[]): ImportMapping {
  const h = headers.map(norm);
  const used = new Set<number>();
  const mapping = Object.fromEntries(IMPORT_FIELDS.map((f) => [f, null])) as ImportMapping;
  // Exact names first, then names that start with a synonym ("Kilometerstand (km)").
  for (const pass of ["exact", "prefix"] as const) {
    for (const field of IMPORT_FIELDS) {
      if (mapping[field] !== null) continue;
      for (const syn of SYNONYMS[field]) {
        const idx = h.findIndex((name, i) => !used.has(i) && (pass === "exact" ? name === syn : name.startsWith(`${syn} `)));
        if (idx >= 0) {
          mapping[field] = idx;
          used.add(idx);
          break;
        }
      }
    }
  }
  return mapping;
}

/** Dates as YYYY-MM-DD, DD.MM.YYYY, DD.MM.YY or DD/MM/YYYY (time parts are ignored). */
export function parseDateLoose(input: string): string | null {
  const s = input.trim();
  let m = s.match(/^(\d{4})-(\d{1,2})-(\d{1,2})(?:[T\s].*)?$/);
  let y: number, mo: number, d: number;
  if (m) [y, mo, d] = [Number(m[1]), Number(m[2]), Number(m[3])];
  else {
    m = s.match(/^(\d{1,2})[./](\d{1,2})[./](\d{2}|\d{4})(?:\s.*)?$/);
    if (!m) return null;
    [d, mo, y] = [Number(m[1]), Number(m[2]), Number(m[3])];
    if (y < 100) y += y > 70 ? 1900 : 2000;
  }
  const iso = `${y}-${String(mo).padStart(2, "0")}-${String(d).padStart(2, "0")}`;
  const date = new Date(`${iso}T00:00:00Z`);
  return !Number.isNaN(date.getTime()) && date.toISOString().slice(0, 10) === iso ? iso : null;
}

const CATEGORY_WORDS: [CostCategory, string[]][] = [
  ["fuel", ["fuel", "tanken", "tankstelle", "benzin", "diesel", "treibstoff", "laden", "strom", "carburant", "essence", "carburante", "benzina", "charging"]],
  ["insurance", ["insurance", "versicherung", "assurance", "assicurazione", "pramie", "praemie"]],
  ["tax", ["tax", "steuer", "verkehrsabgabe", "impot", "imposta", "taxe"]],
  ["vignette", ["vignette", "vignetta"]],
  ["tires", ["tires", "tyres", "reifen", "pneu", "pneus", "pneumatici", "gomme"]],
  ["parking", ["parking", "park", "parcheggio", "stationnement"]],
  ["cleaning", ["cleaning", "waschen", "wasch", "reinigung", "lavage", "lavaggio", "wash"]],
  ["financing", ["financing", "leasing", "finanzierung", "kredit", "financement", "finanziamento"]],
  ["service", ["service", "reparatur", "werkstatt", "garage", "unterhalt", "wartung", "mfk", "entretien", "reparation", "riparazione", "manutenzione", "repair"]],
];

/** Maps a free-text category ("Versicherung", "Parking", our own keys) to a cost category. */
export function categoryFrom(input: string): CostCategory {
  const s = norm(input);
  if ((COST_CATEGORIES as readonly string[]).includes(s)) return s as CostCategory;
  for (const [cat, words] of CATEGORY_WORDS) if (words.some((w) => s === w || s.split(" ").includes(w) || s.startsWith(w))) return cat;
  return "other";
}

const FUEL_TYPES = ["fuel", "tanken", "betankung", "tankfullung", "carburant", "plein", "rifornimento", "refuel", "laden", "charging"];

/** Odometer values with a decimal fraction ("84500.0") would otherwise read as thousands separators. */
function km(input: string): string {
  const m = input.trim().match(/^(\d+)[.,]\d{1,2}$/);
  return m ? m[1] : input;
}

function unitFrom(input: string, quantityHeader: string): "l" | "kwh" {
  const s = norm(`${input} ${quantityHeader}`);
  return /\bkwh\b/.test(s) ? "kwh" : "l";
}

const falsy = (s: string) => ["0", "false", "nein", "no", "non", "teil", "partial", "teilweise"].includes(norm(s));

export type ImportKind = "auto" | "fuel" | "cost";

export type ImportRow =
  | { line: number; kind: "fuel"; ok: true; data: FuelInput }
  | { line: number; kind: "cost"; ok: true; data: CostInput }
  | { line: number; kind: "fuel" | "cost"; ok: false; errors: string[] };

/**
 * Turns the table into entries. With `kind` auto, a row is a fuel log entry if
 * its type says so or it has a quantity; fuel rows without an odometer reading
 * become fuel costs, as the fuel log needs the reading.
 */
export function buildRows(table: string[][], mapping: ImportMapping, kind: ImportKind, today = todayIso()): ImportRow[] {
  const [header = [], ...body] = table;
  const quantityHeader = mapping.quantity === null ? "" : (header[mapping.quantity] ?? "");
  return body.slice(0, MAX_IMPORT_ROWS).map((cells, i) => {
    const get = (f: ImportField) => (mapping[f] === null ? "" : (cells[mapping[f]!] ?? "").trim());
    const line = i + 2;
    const date = parseDateLoose(get("date")) ?? get("date");
    const type = norm(get("type"));
    const hasQuantity = get("quantity") !== "";
    const hasKm = get("odometerKm") !== "";
    const isFuel =
      kind === "fuel" ||
      (kind === "auto" && (FUEL_TYPES.includes(type) || (!type && hasQuantity && (!get("category") || categoryFrom(get("category")) === "fuel"))));
    if (isFuel && hasKm) {
      const full = get("fullTank");
      const parsed = parseFuelForm(
        {
          date,
          quantity: get("quantity"),
          unit: get("unit") ? (norm(get("unit")).includes("kwh") ? "kwh" : "l") : unitFrom("", quantityHeader),
          totalChf: get("amount"),
          odometerKm: km(get("odometerKm")),
          fullTank: full && falsy(full) ? "" : "true",
          note: get("note"),
        },
        today,
      );
      return parsed.ok ? { line, kind: "fuel", ok: true, data: parsed.data } : { line, kind: "fuel", ok: false, errors: Object.keys(parsed.fieldErrors) };
    }
    const parsed = parseCostForm(
      {
        category: isFuel ? "fuel" : get("category") ? categoryFrom(get("category")) : "other",
        amount: get("amount"),
        date,
        odometerKm: hasKm ? km(get("odometerKm")) : "",
        note: get("note"),
      },
      today,
    );
    return parsed.ok ? { line, kind: "cost", ok: true, data: parsed.data } : { line, kind: "cost", ok: false, errors: Object.keys(parsed.fieldErrors) };
  });
}

/** Key for spotting entries that are already stored (re-importing the same file). */
export function entryKey(e: { kind: "fuel" | "cost"; date: string; amount: string; km: number | null }): string {
  return `${e.kind}|${e.date}|${Number(e.amount).toFixed(2)}|${e.km ?? ""}`;
}
