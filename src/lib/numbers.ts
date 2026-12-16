/**
 * Parses amounts as people type them in Switzerland: "1'234.50", "1’234,5", "1 234.50",
 * "CHF 80.-", "1.234,50". Returns null for anything that is not a plain number.
 */
export function parseDecimal(input: string | null | undefined): number | null {
  if (input === null || input === undefined) return null;
  let s = String(input)
    .trim()
    .replace(/^(CHF|Fr\.?|SFr\.?)\s*/i, "")
    .replace(/[.,]-$/, "")
    .replace(/[\s'’\u00a0\u202f]/g, "");
  if (!s) return null;
  const lastComma = s.lastIndexOf(",");
  const lastDot = s.lastIndexOf(".");
  if (lastComma > -1 && lastDot > -1) {
    s = lastComma > lastDot ? s.replace(/\./g, "").replace(",", ".") : s.replace(/,/g, "");
  } else if (lastComma > -1) {
    s = (s.match(/,/g) ?? []).length > 1 ? s.replace(/,/g, "") : s.replace(",", ".");
  }
  if (!/^-?\d+(\.\d+)?$/.test(s)) return null;
  const n = Number(s);
  return Number.isFinite(n) ? n : null;
}

/** Parses a whole kilometre reading such as "123'456", "123 456 km" or "123.456". */
export function parseKm(input: string | null | undefined): number | null {
  if (input === null || input === undefined) return null;
  const s = String(input)
    .trim()
    .replace(/\s*km$/i, "")
    .replace(/[\s'’.,\u00a0\u202f]/g, "");
  if (!/^\d{1,7}$/.test(s)) return null;
  return Number(s);
}

/** Rounds to cents to avoid floating point noise in sums. */
export function roundChf(n: number) {
  return Math.round(n * 100) / 100;
}
