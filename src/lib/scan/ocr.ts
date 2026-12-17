/**
 * Auswertung einer Texterkennung (OCR), die im Browser des Nutzers läuft.
 *
 * Die OCR liefert Wörter mit Position. Daraus wird hier die Zuordnung zu den
 * amtlichen Feldnummern gebaut: Eine Feldnummer ist ein zweistelliges Wort,
 * dem auf derselben Zeile ein Bezeichnungswort folgt; der Wert steht darunter,
 * links von der nächsten Spalte. Nur Fahrzeugfelder (keine Halterdaten) werden
 * übernommen.
 *
 * Reine Funktionen, ohne Abhängigkeit vom OCR-Paket: läuft im Browser und auf
 * dem Server (der Server prüft die Entscheidung «OCR reicht» nochmals).
 */
import { SPECIAL_PLATE_PREFIXES, SWISS_CANTONS } from "@/lib/registration/fields";
import { cleanText, isValidStammnummer, isValidVin } from "@/lib/registration/normalize";
import {
  FIELD_KEYS,
  parseRawFields,
  validateRegistration,
  type Issue,
  type RawFieldTexts,
} from "@/lib/registration/validation";

export type OcrWord = {
  text: string;
  /** 0..100, wie von Tesseract geliefert */
  confidence: number;
  bbox: { x0: number; y0: number; x1: number; y1: number };
};

export type OcrFields = {
  /** Rohtext pro Feldnummer (nur Fahrzeugfelder) */
  raw: Record<string, string>;
  /** 0..1 pro Feldnummer */
  confidence: Record<string, number>;
};

/** Fahrzeugfelder, die übernommen werden dürfen. */
export const OCR_FIELDS = Object.keys(FIELD_KEYS);
const OCR_FIELD_SET = new Set(OCR_FIELDS);

/** Ohne diese Felder lohnt sich die OCR nicht; dann übernimmt die KI. */
export const OCR_KEY_FIELDS = ["15", "18", "21", "23", "36"] as const;
/** Mindestanzahl erkannter Felder, damit der Nutzer nicht zu viel abtippen muss. */
export const OCR_MIN_FIELDS = 10;
/** Mindest-Sicherheit der Schlüsselfelder (0..1). */
export const OCR_MIN_KEY_CONFIDENCE = 0.6;

type Box = { t: string; c: number; x0: number; x1: number; y0: number; y1: number };

/** Zeichen, die Tesseract aus Kastenrändern und Linien macht. */
const EDGE_JUNK = /^[|_\[\](){}—–=~"'´`‘’“”«»:;,]+|[|_\[\](){}—–=~"'´`‘’“”«»:;,]+$/g;
const LABEL_NR = /^\d{2}$/;
const LABEL_WORD = /^[A-Za-zÄÖÜäöüÀ-ÿ1.]/;

function toBoxes(words: OcrWord[]): Box[] {
  return words
    .map((w) => ({
      t: w.text.trim().replace(EDGE_JUNK, ""),
      c: Number.isFinite(w.confidence) ? w.confidence : 0,
      x0: w.bbox.x0,
      x1: w.bbox.x1,
      y0: w.bbox.y0,
      y1: w.bbox.y1,
    }))
    .filter((w) => w.t && w.x1 > w.x0 && w.y1 > w.y0);
}

const height = (b: Box) => b.y1 - b.y0;

/** Feldnummern: zweistellige Zahl, rechts daneben (gleiche Zeile, nah) ein Bezeichnungswort. */
function findLabels(boxes: Box[], h: number): Box[] {
  return boxes.filter(
    (w) =>
      LABEL_NR.test(w.t) &&
      boxes.some(
        (o) =>
          o !== w &&
          LABEL_WORD.test(o.t) &&
          Math.abs(o.y1 - w.y1) < h * 0.6 &&
          o.x0 > w.x1 &&
          o.x0 - w.x1 < h * 4,
      ),
  );
}

function median(values: number[]) {
  const sorted = [...values].sort((a, b) => a - b);
  return sorted[Math.floor(sorted.length / 2)] ?? 0;
}

/**
 * Ordnet erkannte Wörter den Feldnummern zu.
 * Ergebnis enthält nur Fahrzeugfelder; Halterfelder (01–14) werden verworfen.
 */
export function extractFieldsFromWords(words: OcrWord[]): OcrFields {
  const boxes = toBoxes(words);
  const raw: Record<string, string> = {};
  const confidence: Record<string, number> = {};

  // Typische Höhe einer Feldnummer: aus allen zweistelligen Zahlen, Ausreisser (Kastenränder) zählen kaum
  const numberHeights = boxes.filter((w) => LABEL_NR.test(w.t)).map(height);
  if (!numberHeights.length) return { raw, confidence };
  const h0 = median(numberHeights);
  const labels = findLabels(boxes, h0);
  if (!labels.length) return { raw, confidence };
  const h = median(labels.map(height));

  // Linke Kante einer Feldnummer; ein mitgelesener Kastenrand macht die Box links zu breit
  const left = (l: Box) => Math.max(l.x0, l.x1 - h * 2);
  // Spaltenanfänge = linke Kanten der Feldnummern auf der ganzen Seite
  const cols = [...new Set(labels.map(left))]
    .sort((a, b) => a - b)
    .filter((x, i, a) => i === 0 || x - a[i - 1] > h * 3);
  const rightOf = (l: Box) => {
    const next = cols.find((x) => x > left(l) + h * 3);
    return next !== undefined ? next - h * 0.5 : Infinity;
  };
  const sameRow = (a: Box, b: Box) => Math.abs(a.y1 - b.y1) < h * 0.6;

  // Bezeichnungstexte (gleiche Zeile wie eine Feldnummer, bis zur nächsten Spalte) sind keine Werte
  const labelText = new Set<Box>(labels);
  for (const l of labels) {
    const right = rightOf(l);
    for (const w of boxes) if (sameRow(w, l) && w.x0 > l.x1 && w.x1 <= right) labelText.add(w);
  }

  for (const l of labels) {
    if (!OCR_FIELD_SET.has(l.t) || raw[l.t] !== undefined) continue;
    const right = rightOf(l);
    // Nächste Feldnummer darunter in derselben Spalte begrenzt den Wert nach unten
    const nextBelow = labels
      .filter((o) => o !== l && o.y1 > l.y1 + h && Math.abs(left(o) - left(l)) < h * 3)
      .reduce((min, o) => Math.min(min, o.y1 - h), Infinity);
    const bottom = Math.min(l.y1 + h * 4, nextBelow - h * 0.3);
    const below = boxes.filter(
      (w) => !labelText.has(w) && w.y0 > l.y1 - h * 0.2 && w.y0 < bottom && w.x0 >= left(l) - h && w.x1 <= right,
    );
    if (!below.length) continue;
    const top = Math.min(...below.map((w) => w.y0));
    const firstLine = below.filter((w) => w.y0 < top + h * 1.2).sort((a, b) => a.x0 - b.x0);
    const text = cleanText(firstLine.map((w) => w.t).join(" "));
    if (!text) continue;
    raw[l.t] = text;
    confidence[l.t] = round2(firstLine.reduce((s, w) => s + w.c, 0) / firstLine.length / 100);
  }
  return { raw, confidence };
}

const round2 = (n: number) => Math.round(Math.max(0, Math.min(1, n)) * 100) / 100;

// --- Bereinigung typischer OCR-Verwechslungen ---------------------------------

const DIGIT_FIX: Record<string, string> = {
  O: "0", o: "0", Q: "0", D: "0",
  I: "1", l: "1", "|": "1", "!": "1", i: "1",
  S: "5", s: "5",
  B: "8",
  Z: "2",
  G: "6",
};

/** In rein numerischen Werten Buchstaben ersetzen, die wie Ziffern aussehen. */
export function fixDigits(text: string): string {
  return text.replace(/[OoQDIl|!iSsBZG]/g, (ch) => DIGIT_FIX[ch] ?? ch).replace(/,(?=\d{3}\b)/g, ".");
}

const CANTONS = new Set<string>([...SWISS_CANTONS, ...SPECIAL_PLATE_PREFIXES]);
const TWO_LETTER_CANTONS = new Set<string>(SWISS_CANTONS);
const LETTER_FIX: Record<string, string> = { "0": "O", "1": "I", "|": "I", l: "I", "2": "Z", "5": "S", "6": "G", "8": "B" };

/** Kantonskürzel, auch wenn die OCR einen Buchstaben als Ziffer gelesen hat ("T1" -> "TI"). */
function asCanton(token: string): string | null {
  const up = token.toUpperCase();
  if (CANTONS.has(up)) return up;
  if (!/[A-Za-z]/.test(token)) return null;
  const fixed = [...token].map((ch) => LETTER_FIX[ch] ?? ch).join("").toUpperCase();
  return TWO_LETTER_CANTONS.has(fixed) ? fixed : null;
}

/** Kantonskürzel am Anfang: "ZH 123", "ZH123", "T198765" (= TI 98765). */
function splitLeadingCanton(text: string): [string, string] | null {
  const t = text.trim();
  const spaced = t.match(/^(\S{1,2})\s+(.*)$/);
  if (spaced) {
    const c = asCanton(spaced[1]);
    if (c) return [c, spaced[2]];
  }
  if (!/^[A-Za-z]/.test(t)) return null;
  const digitAfter = (rest: string) => /^[0-9OoIl|SB]/.test(rest);
  if (TWO_LETTER_CANTONS.has(t.slice(0, 2).toUpperCase()) && digitAfter(t.slice(2))) return [t.slice(0, 2).toUpperCase(), t.slice(2)];
  if (CANTONS.has(t[0].toUpperCase()) && /^[0-9]/.test(t.slice(1))) return [t[0].toUpperCase(), t.slice(1)];
  const fixed = asCanton(t.slice(0, 2));
  if (fixed && digitAfter(t.slice(2))) return [fixed, t.slice(2)];
  return null;
}

/**
 * "zh I23 4S6" -> "ZH 123 456", "02.O5.2023 ZH" -> "02.05.2023 ZH":
 * Kantonskürzel am Anfang oder Ende bleibt, der Rest wird als Ziffern gelesen.
 */
function fixCantonPrefixed(text: string): string {
  const lead = splitLeadingCanton(text);
  if (lead) return `${lead[0]} ${fixDigits(lead[1])}`.trim();
  const tokens = text.trim().split(/\s+/);
  const last = tokens.length > 1 ? asCanton(tokens[tokens.length - 1]) : null;
  if (last) return `${fixDigits(tokens.slice(0, -1).join(" "))} ${last}`;
  return fixDigits(text);
}

const DATE_FIELDS = new Set(["36", "38", "39"]);

/** "20.112022" oder "20112022" -> "20.11.2022" (fehlende Punkte). */
function fixDate(text: string): string {
  return text.replace(/\b(\d{1,2})[.,]?(\d{2})[.,]?(\d{4})\b/, "$1.$2.$3");
}

/** "373" -> "3 / 3": der Schrägstrich wird gern als 7 oder 1 gelesen. */
function fixSeats(text: string): string {
  const m = text.match(/^(\d)[71](\d)$/);
  if (m && Number(m[2]) <= Number(m[1])) return `${m[1]} / ${m[2]}`;
  return text;
}

const NUMERIC_FIELDS = new Set(["18", "27", "30", "31", "32", "33", "35", "36", "37", "55", "76", "78"]);
const CANTON_FIELDS = new Set(["15", "38", "39"]);

/** Wendet die feldtypischen Korrekturen an. Unbekannte Felder werden verworfen. */
export function cleanOcrFields(raw: RawFieldTexts): Record<string, string> {
  const out: Record<string, string> = {};
  for (const [nr, value] of Object.entries(raw)) {
    if (!OCR_FIELD_SET.has(nr)) continue;
    let text = cleanText(value);
    if (!text) continue;
    if (NUMERIC_FIELDS.has(nr)) text = fixDigits(text).replace(/\s*([./])\s*/g, nr === "27" ? " $1 " : "$1");
    if (nr === "27") text = fixSeats(text);
    else if (CANTON_FIELDS.has(nr)) {
      text = fixCantonPrefixed(text);
      if (nr === "15") text = text.replace(/(\d)\s+(?=\d)/g, "$1");
    }
    else if (nr === "23") text = text.toUpperCase().replace(/[\s\-.]/g, "");
    else if (nr === "24" || nr === "72") text = text.toUpperCase();
    if (DATE_FIELDS.has(nr)) text = fixDate(text);
    out[nr] = text.replace(/\s+/g, " ").trim();
  }
  return out;
}

// --- Rückfall über den Gesamttext -------------------------------------------

const STAMMNUMMER_RE = /\b\d{3}[.,]\d{3}[.,]\d{3}\b/g;

/**
 * Sucht Stammnummer und Fahrgestellnummer im Gesamttext, falls die
 * Zuordnung über die Feldnummern sie nicht gefunden hat. Nur eindeutige Treffer.
 */
export function fallbackFromText(fullText: string): Record<string, string> {
  const out: Record<string, string> = {};
  const stamm = [...new Set((fullText.match(STAMMNUMMER_RE) ?? []).map((s) => s.replace(/,/g, ".")))];
  if (stamm.length === 1) out["18"] = stamm[0];

  const vins = new Set<string>();
  for (const token of fullText.toUpperCase().split(/[^A-Z0-9]+/)) {
    if (token.length !== 17 || !/\d/.test(token) || !/[A-Z]/.test(token)) continue;
    const fixed = token.replace(/[OQ]/g, "0").replace(/I/g, "1");
    if (isValidVin(fixed)) vins.add(fixed);
  }
  if (vins.size === 1) out["23"] = [...vins][0];
  return out;
}

/** Ganze Auswertung: Wörter + Gesamttext -> bereinigte Feldwerte mit Sicherheit. */
export function readRegistrationFromOcr(words: OcrWord[], fullText: string): OcrFields {
  const extracted = extractFieldsFromWords(words);
  const raw = cleanOcrFields(extracted.raw);
  const confidence = { ...extracted.confidence };
  for (const [nr, value] of Object.entries(fallbackFromText(fullText))) {
    const current = raw[nr];
    const currentValid = nr === "18" ? isValidStammnummer(current ?? null) : isValidVin(current ?? null);
    if (!currentValid) {
      raw[nr] = value;
      // Aus dem Fliesstext gefunden: Muster passt, Zuordnung ist aber geraten
      confidence[nr] = Math.min(confidence[nr] ?? 0.7, 0.7);
    }
  }
  for (const nr of Object.keys(confidence)) if (!(nr in raw)) delete confidence[nr];
  return { raw, confidence };
}

// --- Entscheidung: reicht die OCR? ------------------------------------------

export type OcrVerdict = {
  sufficient: boolean;
  /** Gründe, warum nicht (für Statistik und Tests) */
  reasons: string[];
  issues: Issue[];
  fieldCount: number;
};

/**
 * Reicht das OCR-Ergebnis, um ohne KI weiterzumachen?
 * Verlangt: alle Schlüsselfelder lesbar und gültig, genug Felder insgesamt,
 * keine Fehler der Plausibilitätsprüfung. Unsichere Schlüsselfelder führen zur KI.
 */
export function judgeOcr(fields: OcrFields, today?: string): OcrVerdict {
  const reasons: string[] = [];
  const raw = cleanOcrFields(fields.raw);
  const { data, issues: parseIssues } = parseRawFields(raw);
  const issues = [...parseIssues, ...validateRegistration(data, today)];
  const fieldCount = Object.keys(raw).length;

  const keyOk: Record<(typeof OCR_KEY_FIELDS)[number], boolean> = {
    "15": data.plateCanton !== null && data.plateNumber !== null,
    "18": isValidStammnummer(data.stammnummer),
    "21": data.makeModel !== null && data.makeModel.length >= 2,
    "23": isValidVin(data.vin),
    "36": data.firstRegistration !== null,
  };
  for (const [nr, ok] of Object.entries(keyOk)) {
    if (!ok) reasons.push(`missing:${nr}`);
    else if ((fields.confidence[nr] ?? 1) < OCR_MIN_KEY_CONFIDENCE) reasons.push(`unsure:${nr}`);
  }
  if (fieldCount < OCR_MIN_FIELDS) reasons.push("tooFewFields");
  for (const i of issues) if (i.level === "error") reasons.push(`error:${i.field}`);
  for (const i of issues)
    if (i.code === "unparsed" && (OCR_KEY_FIELDS as readonly string[]).includes(i.field)) reasons.push(`unparsed:${i.field}`);

  return { sufficient: reasons.length === 0, reasons: [...new Set(reasons)], issues, fieldCount };
}

// --- Anbindung Tesseract ------------------------------------------------------

type TesseractWord = { text: string; confidence: number; bbox: OcrWord["bbox"] };
type TesseractBlock = { paragraphs?: { lines?: { words?: TesseractWord[] }[] }[] };

/** Wörter aus dem Block-Ergebnis von tesseract.js (`recognize(…, {}, { blocks: true })`). */
export function wordsFromBlocks(blocks: TesseractBlock[] | null | undefined): OcrWord[] {
  return (blocks ?? []).flatMap((b) =>
    (b.paragraphs ?? []).flatMap((p) =>
      (p.lines ?? []).flatMap((l) =>
        (l.words ?? []).map((w) => ({ text: w.text, confidence: w.confidence, bbox: w.bbox })),
      ),
    ),
  );
}

/** Sprachdaten pro Oberflächensprache. Werte sind sprachunabhängig, die Bezeichnungen nicht. */
export function ocrLanguageFor(locale: string): "deu" | "fra" | "ita" {
  return locale === "fr" ? "fra" : locale === "it" ? "ita" : "deu";
}
