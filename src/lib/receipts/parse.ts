/**
 * Liest die Felder eines Belegs aus dem Text der Texterkennung (Tesseract auf dem
 * Gerät). Schweizer Tankquittungen, Ladebelege und Werkstattrechnungen in Deutsch,
 * Französisch und Italienisch. Lieber ein Feld leer lassen als raten: was fehlt,
 * liest die KI oder ergänzt der Nutzer in der Prüfung.
 */
import { parseDecimal, parseKm } from "@/lib/numbers";
import type { CostCategory } from "@/lib/costs/summary";
import type { FuelUnit } from "@/lib/fuel/consumption";
import { normalizeReceipt, type ReceiptConfidence, type ReceiptFields } from "./fields";

type Line = { text: string; index: number };

/** Amounts with exactly two decimals ("85.40", "1'085,40") or the Swiss "80.-". Not parts of dates or IDs. */
const AMOUNT = /(?<![\d.,'’])(\d{1,3}(?:['’ ]\d{3})+|\d{1,7})(?:[.,](\d{2})|\.-)(?![\d])(?![.,]\d)(?!\s*(?:l|lt|ltr|liter|litres?|litri|kwh|kg|%)\b)/gi;
const DATE_DMY = /(?<![\d.])(\d{1,2})[./-](\d{1,2})[./-](\d{4}|\d{2})(?![\d])/g;
const DATE_ISO = /(?<!\d)(\d{4})-(\d{2})-(\d{2})(?!\d)/g;

const TOTAL_WORDS =
  /\b(total|totale|totalbetrag|gesamt\w*|summe|endbetrag|rechnungsbetrag|rechnungstotal|zahlbetrag|zu\s+(?:be)?zahlen|betrag|montant|[àa]\s+payer|importo|da\s+pagare|saldo)\b/i;
const GROSS_WORDS = /\b(inkl|incl|inclus|compr|ttc|ivato)\b/i;
const NET_WORDS =
  /\b(exkl|excl|exclu|ohne\s+mwst|hors\s+taxe|ht|netto|net(?!\s*[àa]\s+payer)|zwischentotal|zwischensumme|sub-?total|sous-total|subtotale|imponibile|rabatt|remise|sconto)\b/i;
const TAX_WORDS = /\b(mwst|mws|mwst\.|ust|tva|iva)\b/i;
const PAID_WORDS = /\b(bezahlt|kartenzahlung|maestro|visa|mastercard|twint|postfinance|debit|bar|pay[ée]|pagato|carta|carte)\b/i;
const CHANGE_WORDS = /\b(r[üu]ckgeld|retour|rendu|resto)\b/i;
const DUE_WORDS = /\b(f[äa]llig|zahlbar|zahlungsfrist|valuta|[ée]ch[ée]ance|payable|scadenza|pagabile|g[üu]ltig|valable|valido|lieferung|livraison|consegna)\b/i;
const DATE_WORDS = /\b(datum|date|data|rechnungsdatum|belegdatum|verkaufsdatum)\b/i;

const FUEL_WORDS =
  /(bleifrei|benzin|diesel|super\s*plus|\bsuper\b|zapfs[äa]ule|\bs[äa]ule\b|tankstelle|sans\s*plomb|gazole|gasoil|essence|\bpompe\b|carburant|benzina|gasolio|senza\s*piombo|\bcolonna\b|erogatore|carburante|lade(?:vorgang|station|s[äa]ule|punkt)|recharge|ricarica|\bcng\b|\blpg\b|erdgas|biogas)/i;
const COST_WORDS =
  /(rechnung|facture|fattura|garage|werkstatt|atelier|officina|reparatur|r[ée]paration|riparazione|ersatzteil|pi[eè]ces|ricambi|arbeitszeit|main[- ]d.?oeuvre|manodopera|pneu|reifen|pneumatici|gomme|parking|parkhaus|parcheggio|waschanlage|autowasch|lavage|lavaggio|vignette|versicherung|assurance|assicurazione|wartung|entretien|manutenzione|tagliando|inspektion)/i;

/** Specific before general: a tyre change at a garage is "tires", not "service". */
const CATEGORY_WORDS: [CostCategory, RegExp][] = [
  ["vignette", /(vignette|contrassegno)/i],
  ["parking", /(parking|parkhaus|parkgeb[üu]hr|parkplatz|parkuhr|parcheggio|stationnement|parcom[eè]tre)/i],
  ["cleaning", /(waschanlage|autowasch|car\s*wash|wagenw[äa]sche|reinigung|staubsauger|lavage|nettoyage|lavaggio|pulizia)/i],
  ["tires", /(reifen|pneu|pneus|pneumatic|gomme|r[äa]derwechsel|radwechsel|felge|jantes?|cerchi)/i],
  ["insurance", /(versicherung|assurance|assicurazione|police|polizza)/i],
  ["tax", /(verkehrssteuer|motorfahrzeugsteuer|fahrzeugsteuer|verkehrsabgabe|imp[ôo]t\s+sur\s+les\s+v[ée]hicules|taxe\s+de\s+circulation|imposta\s+di\s+circolazione)/i],
  ["financing", /(leasing|leasingrate|finanzierung|financement|finanziamento)/i],
  [
    "service",
    /(service|wartung|inspektion|reparatur|garage|werkstatt|[öo]lwechsel|ersatzteil|arbeitszeit|bremse|entretien|r[ée]paration|vidange|atelier|freins|manutenzione|riparazione|tagliando|officina|freni)/i,
  ],
];

/** Swiss fuel brands; the brand on the receipt is a better note than the first line. */
const BRANDS = [
  "Shell",
  "BP",
  "Migrol",
  "Avia",
  "Agrola",
  "Coop Pronto",
  "Socar",
  "Tamoil",
  "Eni",
  "Esso",
  "Ruedi Rüssel",
  "Miniprix",
  "Oel-Pool",
  "TotalEnergies",
  "Q8",
  "Piccadilly",
  "Landi",
  "Avanti",
  "Gulf",
  "Ionity",
  "Tesla Supercharger",
  "Swisscharge",
  "GOFAST",
  "evpass",
];

const NOT_A_VENDOR =
  /(quittung|beleg|rechnung|kassenbon|receipt|re[çc]u|ricevuta|scontrino|facture|fattura|willkommen|bienvenue|benvenut|merci|danke|grazie|datum|date|total|mwst|tva|iva|kasse|caisse|cassa|\bnr\b|str\.|strasse|rue\b|via\b|^\d{4}\s|tel|www\.|@)/i;

/** «CHF/1», «1.889/1»: Nach dem Preis pro Einheit kann nur ein l stehen. */
const LITRE_AFTER_PRICE = /((?<![a-z])(?:chf|sfr|fr\.?)\s*\/\s*|\d[.,]\d{3}\s*\/\s*)[1I|](?![\w.,])/gi;
/** «45.23 1 x 1.889»: Menge mal Preis, der Preis mit drei Stellen oder «CHF/l» dahinter. */
const LITRE_BEFORE_PRICE = /(\d[.,]\d{1,3})(?:\s+1|\s*[I|])(?=\s*[x×*]\s*\d{1,2}[.,](?:\d{3}(?!\d)|\d{2}\s*(?:chf|sfr|fr\.?)?\s*\/\s*l\b))/gi;

/**
 * In manchen Kassenschriften liest die Texterkennung das kleine l als 1, I oder |.
 * Ersetzt wird es nur dort, wo eine Einheit stehen muss: Eine einzelne 1 nach
 * einem Betrag ist sonst meist der MWST-Code («85.44 1») oder eine Stückzahl
 * («25.00 1 x 25.00»).
 */
function repairLitres(line: string): string {
  return line.replace(LITRE_AFTER_PRICE, "$1l").replace(LITRE_BEFORE_PRICE, "$1 l");
}

function lines(text: string): Line[] {
  return text
    .split(/\r?\n/)
    .map((l) => repairLitres(l.replace(/[\u00a0\u202f\t]/g, " ").replace(/\s{2,}/g, " ").trim()))
    .map((t, index) => ({ text: t, index }))
    .filter((l) => l.text.length > 0);
}

function amountsIn(text: string): number[] {
  const out: number[] = [];
  for (const m of text.matchAll(AMOUNT)) {
    const n = parseDecimal(`${m[1]}.${m[2] ?? "00"}`);
    if (n !== null && n > 0) out.push(n);
  }
  return out;
}

function pad(n: number) {
  return String(n).padStart(2, "0");
}

function datesIn(text: string): string[] {
  const out: string[] = [];
  for (const m of text.matchAll(DATE_ISO)) out.push(`${m[1]}-${m[2]}-${m[3]}`);
  for (const m of text.matchAll(DATE_DMY)) {
    const year = m[3].length === 2 ? 2000 + Number(m[3]) : Number(m[3]);
    out.push(`${year}-${pad(Number(m[2]))}-${pad(Number(m[1]))}`);
  }
  return out;
}

function findDate(ls: Line[], today: string): { value: string; confidence: number } | null {
  let fallback: string | null = null;
  for (const l of ls) {
    if (DUE_WORDS.test(l.text)) continue;
    const valid = datesIn(l.text)
      .map((d) => normalizeReceipt({ date: d }, today).date)
      .find(Boolean);
    if (!valid) continue;
    if (DATE_WORDS.test(l.text)) return { value: valid, confidence: 0.92 };
    fallback ??= valid;
  }
  return fallback ? { value: fallback, confidence: 0.8 } : null;
}

type Candidate = { amount: number; score: number };

function findTotal(ls: Line[]): { value: number; confidence: number } | null {
  const candidates: Candidate[] = [];
  ls.forEach((l, i) => {
    const t = l.text;
    if (CHANGE_WORDS.test(t)) return;
    const isTotal = TOTAL_WORDS.test(t);
    const gross = GROSS_WORDS.test(t);
    const net = NET_WORDS.test(t);
    const tax = TAX_WORDS.test(t) && !gross;
    let score = 0;
    if (isTotal && !net && !tax) score = gross ? 4 : 3;
    else if (PAID_WORDS.test(t) && !net && !tax) score = 2;
    if (!score) return;
    let amounts = amountsIn(t);
    // "Total CHF" with the amount on the next line
    if (!amounts.length && ls[i + 1] && !TOTAL_WORDS.test(ls[i + 1].text)) amounts = amountsIn(ls[i + 1].text);
    if (amounts.length) candidates.push({ amount: amounts[amounts.length - 1], score });
  });
  if (!candidates.length) {
    // No keyword at all: the largest amount next to the currency
    const withCurrency = ls.filter((l) => /\b(chf|fr\.|sfr)\b/i.test(l.text) && !TAX_WORDS.test(l.text)).flatMap((l) => amountsIn(l.text));
    if (!withCurrency.length) return null;
    return { value: Math.max(...withCurrency), confidence: 0.5 };
  }
  const best = Math.max(...candidates.map((c) => c.score));
  const value = Math.max(...candidates.filter((c) => c.score === best).map((c) => c.amount));
  // Total and paid amount agree: more certain
  const agree = candidates.some((c) => c.score !== best && Math.abs(c.amount - value) < 0.005);
  const confidence = best === 4 ? 0.92 : best === 3 ? 0.86 : 0.75;
  return { value, confidence: agree ? Math.min(0.95, confidence + 0.06) : confidence };
}

const QTY_UNIT = /(?<![\d.,])(\d{1,4}(?:[.,]\d{1,3})?)\s*(l|lt|ltr|liter|litres?|litri|litro|kwh|kg)\b(?!\s*\/)/gi;
const QTY_WORD = /\b(liter|litres?|litri|menge|quantit[éeà]|volume|volumen|abgabe|energie|[ée]nergie|energia)\b\s*(?:\(?(l|kwh|kg)\)?)?\s*[:=]?\s*(\d{1,4}[.,]\d{1,3})/i;
const PRICE_PATTERNS = [
  /(\d{1,2}[.,]\d{2,3})\s*(?:chf|fr\.?)?\s*\/\s*(l|lt|ltr|liter|litre|litro|kwh|kg)\b/i,
  /(?:chf|fr\.?)\s*\/\s*(l|lt|ltr|liter|litre|litro|kwh|kg)\s*:?\s*(\d{1,2}[.,]\d{2,3})/i,
  /(?:preis|prix|prezzo)\s*(?:\/|pro|par|per|al)?\s*(l|lt|liter|litre|litro|kwh|kg)\s*:?\s*(?:chf|fr\.?)?\s*(\d{1,2}[.,]\d{2,3})/i,
];

function unitOf(raw: string): FuelUnit {
  const u = raw.toLowerCase();
  return u === "kwh" ? "kwh" : u === "kg" ? "kg" : "l";
}

function findQuantity(ls: Line[]): { value: number; unit: FuelUnit; confidence: number; line: number } | null {
  const found: { value: number; unit: FuelUnit; fuelLine: boolean; line: number }[] = [];
  for (const l of ls) {
    for (const m of l.text.matchAll(QTY_UNIT)) {
      const value = parseDecimal(m[1]);
      if (value !== null) found.push({ value, unit: unitOf(m[2]), fuelLine: FUEL_WORDS.test(l.text), line: l.index });
    }
    const w = l.text.match(QTY_WORD);
    if (w) {
      const value = parseDecimal(w[3]);
      const unit: FuelUnit = w[2] ? unitOf(w[2]) : /energ/i.test(w[1]) ? "kwh" : "l";
      if (value !== null) found.push({ value, unit, fuelLine: true, line: l.index });
    }
  }
  const plausible = found.filter((f) => (f.unit === "kwh" ? f.value >= 0.5 && f.value <= 300 : f.value >= 0.5 && f.value <= 500));
  if (!plausible.length) return null;
  const pick = plausible.find((f) => f.fuelLine) ?? plausible[0];
  return { value: pick.value, unit: pick.unit, confidence: pick.fuelLine ? 0.88 : 0.8, line: pick.line };
}

function findPrice(ls: Line[], quantityLine: number | null): number | null {
  for (const l of ls) {
    for (const p of PRICE_PATTERNS) {
      const m = l.text.match(p);
      if (!m) continue;
      const value = parseDecimal(/\d/.test(m[1]) ? m[1] : m[2]);
      if (value !== null && value >= 0.1 && value <= 5) return value;
    }
  }
  // "45.23 l x 1.889" on the quantity line
  const line = ls.find((l) => l.index === quantityLine);
  const m = line?.text.match(/[x×*]\s*(\d{1,2}[.,]\d{2,3})(?!\d)/i);
  const value = m ? parseDecimal(m[1]) : null;
  return value !== null && value >= 0.1 && value <= 5 ? value : null;
}

function findOdometer(ls: Line[]): number | null {
  const re = /(km-?stand|kilometerstand|kilom[eé]trage|chilometraggio|tachostand|odometer|km-?z[äa]hler)\s*[:.]?\s*(\d{1,3}(?:['’. ]\d{3})+|\d{1,7})/i;
  for (const l of ls) {
    const m = l.text.match(re);
    if (m) return parseKm(m[2]);
  }
  return null;
}

const BRAND_PATTERNS = BRANDS.map((brand) => ({
  brand,
  re: new RegExp(`(^|[^\\p{L}])${brand.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}([^\\p{L}]|$)`, "iu"),
}));

function findVendor(ls: Line[], text: string): { value: string; confidence: number } | null {
  const brand = BRAND_PATTERNS.find((b) => b.re.test(text));
  if (brand) return { value: brand.brand, confidence: 0.9 };
  for (const l of ls.slice(0, 3)) {
    const letters = (l.text.match(/\p{L}/gu) ?? []).length;
    if (letters >= 3 && letters >= l.text.length * 0.5 && l.text.length <= 40 && !NOT_A_VENDOR.test(l.text)) {
      return { value: l.text, confidence: 0.5 };
    }
  }
  return null;
}

function findCurrency(text: string): string | null {
  const chf = /\b(chf|sfr)\b|\bfr\.\s?\d/i.test(text);
  const eur = /\beur\b|€/i.test(text);
  return eur && !chf ? "EUR" : chf ? "CHF" : null;
}

/** Reads a receipt from OCR text. `today` (YYYY-MM-DD) bounds the date. */
export function parseReceiptText(text: string, today: string): { fields: ReceiptFields; confidence: ReceiptConfidence } {
  const ls = lines(text.slice(0, 20_000));
  const all = ls.map((l) => l.text).join("\n");
  const confidence: ReceiptConfidence = {};

  const date = findDate(ls, today);
  let total = findTotal(ls);
  const qty = findQuantity(ls);
  let quantity = qty ? { value: qty.value, confidence: qty.confidence } : null;
  const price = findPrice(ls, qty?.line ?? null);
  const unit: FuelUnit | null = qty?.unit ?? null;

  // Quantity × price must match the total; then both are more certain. Missing one can be computed.
  if (quantity && price && total) {
    const expected = quantity.value * price;
    if (Math.abs(expected - total.value) <= Math.max(0.06, total.value * 0.015)) {
      total = { value: total.value, confidence: Math.max(total.confidence, 0.95) };
      quantity = { value: quantity.value, confidence: 0.95 };
    }
  } else if (quantity && price && !total) {
    total = { value: Math.round(quantity.value * price * 100) / 100, confidence: 0.6 };
  } else if (!quantity && price && total) {
    quantity = { value: Math.round((total.value / price) * 100) / 100, confidence: 0.6 };
  }

  const fuelWords = FUEL_WORDS.test(all);
  const costWords = COST_WORDS.test(all);
  let kind: ReceiptFields["kind"] = null;
  if (qty && (fuelWords || !costWords)) kind = "fuel";
  else if (costWords) kind = "cost";
  else if (fuelWords) kind = "fuel";
  confidence.kind = kind === "fuel" && qty && fuelWords ? 0.92 : kind ? 0.75 : 0;

  let category: CostCategory | null = null;
  if (kind === "fuel") category = "fuel";
  else if (kind === "cost") category = CATEGORY_WORDS.find(([, re]) => re.test(all))?.[0] ?? null;

  const vendor = findVendor(ls, all);
  const fields = normalizeReceipt(
    {
      kind,
      date: date?.value,
      total: total?.value,
      currency: findCurrency(all),
      quantity: kind === "fuel" ? quantity?.value : null,
      unit: kind === "fuel" ? (unit ?? (quantity ? "l" : null)) : null,
      pricePerUnit: kind === "fuel" ? price : null,
      vendor: vendor?.value,
      category,
      odometerKm: findOdometer(ls),
    },
    today,
  );
  if (date) confidence.date = date.confidence;
  if (total) confidence.total = total.confidence;
  if (quantity && fields.quantity !== null) confidence.quantity = quantity.confidence;
  if (vendor) confidence.vendor = vendor.confidence;
  if (category) confidence.category = kind === "fuel" ? 0.9 : 0.7;
  for (const k of Object.keys(confidence) as (keyof ReceiptConfidence)[]) {
    if (fields[k] === null) delete confidence[k];
  }
  return { fields, confidence };
}
