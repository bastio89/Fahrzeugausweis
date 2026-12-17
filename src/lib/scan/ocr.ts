/**
 * Texterkennung (OCR) des Fahrzeugausweises ohne KI: gemeinsame Typen,
 * Bereinigung der Feldwerte und die Entscheidung, ob das Ergebnis reicht.
 *
 * Das Lesen selbst steckt in `./form` (Vorlage der Fahrzeugseite, Ausrichtung
 * am Foto, Feld für Feld lesen) und läuft im Browser des Nutzers. Diese Datei
 * hat keine Abhängigkeit vom OCR-Paket: Der Server prüft die Entscheidung
 * «OCR reicht» mit denselben Funktionen nochmals.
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
const LETTER_FIX: Record<string, string> = { "0": "O", "1": "I", "|": "I", l: "I", "2": "Z", "7": "Z", "5": "S", "6": "G", "8": "B" };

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

/**
 * 38 und 39: Kanton und Datum («ZH 10.06.2024», «10.06.2024 / ZH») oder Ort und
 * Datum («Musterwil, 02.05.2023»). Ziffern werden nur im Datum korrigiert,
 * damit der Ortsname heil bleibt.
 */
function fixPlaceDate(text: string): string {
  const lead = splitLeadingCanton(text);
  if (lead) return `${lead[0]} ${fixDigits(lead[1])}`.trim();
  const tokens = text.trim().split(/[\s/]+/);
  const last = tokens.length > 1 ? asCanton(tokens[tokens.length - 1]) : null;
  if (last) return `${fixDigits(tokens.slice(0, -1).join(" "))} ${last}`;
  return text.replace(/[0-9OoQDIl|!SB][0-9OoQDIl|!SB.,]{5,}/g, (t) => (/\d/.test(t) ? fixDigits(t) : t));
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
    else if (nr === "15") text = fixCantonPrefixed(text).replace(/(\d)\s+(?=\d)/g, "$1");
    else if (CANTON_FIELDS.has(nr)) text = fixPlaceDate(text);
    else if (nr === "23") text = text.toUpperCase().replace(/[\s\-.]/g, "");
    else if (nr === "24" || nr === "72") text = text.toUpperCase();
    if (DATE_FIELDS.has(nr)) text = fixDate(text);
    // 36 ist nur ein Datum; ein mitgelesenes Kantonskürzel («15.03.2019 ZH») fällt weg
    if (nr === "36") text = text.match(/\b\d{1,2}\.\d{1,2}\.\d{4}\b/)?.[0] ?? text;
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

/**
 * Ergänzt Stammnummer und Fahrgestellnummer aus dem Gesamttext, wenn sie in
 * ihrem Feld fehlen oder ungültig sind (z. B. weil die Zelle unleserlich war).
 */
export function completeFromText(fields: OcrFields, fullText: string): OcrFields {
  const raw = cleanOcrFields(fields.raw);
  const confidence = { ...fields.confidence };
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
