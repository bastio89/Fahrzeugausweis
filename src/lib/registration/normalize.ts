import { SPECIAL_PLATE_PREFIXES, SWISS_CANTONS } from "./fields";

/** Collapse whitespace and trim; empty -> null. */
export function cleanText(raw: unknown): string | null {
  if (raw === null || raw === undefined) return null;
  const s = String(raw).replace(/\s+/g, " ").trim();
  if (!s || s === "-" || s === "–" || s === "—") return null;
  return s;
}

/** Parse integers like "1'350", "1 350 kg", "1.350". */
export function parseInteger(raw: unknown): number | null {
  const s = cleanText(raw);
  if (!s) return null;
  const digits = s.replace(/[’'`\s.]/g, "").replace(/[a-zA-Z³²/]+$/g, "").trim();
  const m = digits.match(/^-?\d+/);
  if (!m) return null;
  const n = Number.parseInt(m[0], 10);
  return Number.isFinite(n) ? n : null;
}

/** Parse decimals like "110,0", "110.0 kW", "0.165". */
export function parseDecimal(raw: unknown): number | null {
  const s = cleanText(raw);
  if (!s) return null;
  const cleaned = s.replace(/[’'`\s]/g, "").replace(",", ".");
  const m = cleaned.match(/-?\d+(\.\d+)?/);
  if (!m) return null;
  const n = Number.parseFloat(m[0]);
  return Number.isFinite(n) ? n : null;
}

function pad(n: number) {
  return String(n).padStart(2, "0");
}

function validDate(y: number, m: number, d: number) {
  if (m < 1 || m > 12 || d < 1 || d > 31) return false;
  const dt = new Date(Date.UTC(y, m - 1, d));
  return dt.getUTCFullYear() === y && dt.getUTCMonth() === m - 1 && dt.getUTCDate() === d;
}

/** Parse Swiss dates "15.03.2019", "15.3.19", "15/03/2019", "2019-03-15" -> ISO. */
export function parseSwissDate(raw: unknown, now = new Date()): string | null {
  const s = cleanText(raw);
  if (!s) return null;
  let m = s.match(/(\d{4})-(\d{1,2})-(\d{1,2})/);
  if (m) {
    const [y, mo, d] = [Number(m[1]), Number(m[2]), Number(m[3])];
    return validDate(y, mo, d) ? `${y}-${pad(mo)}-${pad(d)}` : null;
  }
  m = s.match(/(\d{1,2})[./\- ](\d{1,2})[./\- ](\d{2,4})/);
  if (m) {
    const d = Number(m[1]);
    const mo = Number(m[2]);
    let y = Number(m[3]);
    if (m[3].length === 2) {
      const century = y + 2000 > now.getUTCFullYear() + 1 ? 1900 : 2000;
      y += century;
    }
    return validDate(y, mo, d) ? `${y}-${pad(mo)}-${pad(d)}` : null;
  }
  return null;
}

const CANTON_SET = new Set<string>([...SWISS_CANTONS, ...SPECIAL_PLATE_PREFIXES]);

/** "ZH 123456", "ZH123456", "zh 12 34 56" -> { canton: "ZH", number: "123456" } */
export function parsePlate(raw: unknown): { canton: string; number: string } | null {
  const s = cleanText(raw);
  if (!s) return null;
  const upper = s.toUpperCase().replace(/[·•.]/g, " ");
  const m = upper.match(/\b([A-Z]{1,2})\s*([0-9][0-9 ]{0,8})/);
  if (!m) return null;
  const canton = m[1];
  const number = m[2].replace(/\s/g, "");
  if (!CANTON_SET.has(canton) || number.length < 1 || number.length > 6) return null;
  return { canton, number };
}

/** "ZH 10.06.2024" or "10.06.2024 ZH" -> { canton, date } */
export function parseCantonDate(raw: unknown): { canton: string | null; date: string | null } {
  const s = cleanText(raw);
  if (!s) return { canton: null, date: null };
  const cantonMatch = s.toUpperCase().match(/\b([A-Z]{2})\b/);
  const canton = cantonMatch && CANTON_SET.has(cantonMatch[1]) ? cantonMatch[1] : null;
  return { canton, date: parseSwissDate(s) };
}

/** "5 / 2", "5/2", "5" -> { total, front } */
export function parseSeats(raw: unknown): { total: number | null; front: number | null } {
  const s = cleanText(raw);
  if (!s) return { total: null, front: null };
  const nums = s.match(/\d+/g)?.map(Number) ?? [];
  return { total: nums[0] ?? null, front: nums[1] ?? null };
}

/** Stammnummer: 9 digits -> "123.456.789", 8 -> "12.345.678", 12 -> "123.456.789.012". */
export function normalizeStammnummer(raw: unknown): string | null {
  const s = cleanText(raw);
  if (!s) return null;
  const digits = s.replace(/\D/g, "");
  if (digits.length === 9) return `${digits.slice(0, 3)}.${digits.slice(3, 6)}.${digits.slice(6)}`;
  if (digits.length === 8) return `${digits.slice(0, 2)}.${digits.slice(2, 5)}.${digits.slice(5)}`;
  if (digits.length === 12)
    return `${digits.slice(0, 3)}.${digits.slice(3, 6)}.${digits.slice(6, 9)}.${digits.slice(9)}`;
  return s;
}

export function isValidStammnummer(value: string | null): boolean {
  if (!value) return false;
  return /^(\d{3}\.\d{3}\.\d{3}|\d{2}\.\d{3}\.\d{3}|\d{3}\.\d{3}\.\d{3}\.\d{3})$/.test(value);
}

/**
 * VIN: uppercase, no spaces. I, O, Q are not allowed in 17-char VINs and are
 * usually OCR confusions with 1 and 0 – they are corrected and reported.
 */
export function normalizeVin(raw: unknown): { value: string | null; corrected: boolean } {
  const s = cleanText(raw);
  if (!s) return { value: null, corrected: false };
  const compact = s.toUpperCase().replace(/[\s\-.]/g, "");
  if (compact.length !== 17) return { value: compact, corrected: false };
  const fixed = compact.replace(/[OQ]/g, "0").replace(/I/g, "1");
  return { value: fixed, corrected: fixed !== compact };
}

export function isValidVin(value: string | null): boolean {
  if (!value) return false;
  return /^[A-HJ-NPR-Z0-9]{17}$/.test(value);
}

export function normalizeTypeApproval(raw: unknown): string | null {
  const s = cleanText(raw);
  if (!s) return null;
  return s.toUpperCase().replace(/\s+/g, " ");
}

/** Swiss type approval numbers (e.g. "3AA2 32", "1VB4 12 M", "AXK1 25") or IVI/IVIX. */
export function isValidTypeApproval(value: string | null): boolean {
  if (!value) return false;
  if (/^IVIX?$/.test(value)) return true;
  // Newer approvals start with three letters.
  if (/^[A-Z]{3}[0-9]{3}M?$/.test(value.replace(/\s/g, ""))) return true;
  return /^[0-9][A-Z0-9]{2,4}(\s?[A-Z0-9]{1,4}){0,2}(\s?M)?$/.test(value);
}

export function kwToPs(kw: number): number {
  return Math.round(kw * 1.35962);
}

export function psToKw(ps: number): number {
  return Math.round((ps / 1.35962) * 10) / 10;
}
