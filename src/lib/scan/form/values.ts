/**
 * Bereinigt den gelesenen Text einer Zelle je nach Feldart.
 *
 * Im Ausweis steht «**» für «kein Eintrag»; vor Gewichten stehen ebenfalls
 * Sterne («**1845»). Typische Verwechslungen (O/0, I/1, S/5 …) werden nur dort
 * korrigiert, wo das Feld eindeutig Ziffern oder Buchstaben verlangt.
 */
import { SPECIAL_PLATE_PREFIXES, SWISS_CANTONS } from "@/lib/registration/fields";
import { isValidStammnummer, isValidTypeApproval, isValidVin, normalizeStammnummer, parseSwissDate } from "@/lib/registration/normalize";
import type { CellKind } from "./template";

export type CellValue = { text: string; plausible: boolean };

const TO_DIGIT: Record<string, string> = { O: "0", Q: "0", D: "0", U: "0", I: "1", L: "1", T: "1", Z: "2", S: "5", B: "8", G: "6" };
const TO_LETTER: Record<string, string> = { "0": "O", "1": "I", "2": "Z", "7": "Z", "5": "S", "6": "G", "8": "B" };
const CANTONS = new Set<string>([...SWISS_CANTONS, ...SPECIAL_PLATE_PREFIXES]);
const TWO_LETTER = new Set<string>(SWISS_CANTONS);

const digitsOnly = (s: string) => [...s.toUpperCase()].map((c) => TO_DIGIT[c] ?? c).join("").replace(/\D/g, "");

/** «ZH», auch wenn die OCR «2H» oder «Z H» gelesen hat. */
function canton(token: string): string | null {
  const t = token.toUpperCase().replace(/[^A-Z0-9]/g, "");
  if (CANTONS.has(t)) return t;
  const fixed = [...t].map((c) => TO_LETTER[c] ?? c).join("");
  return TWO_LETTER.has(fixed) ? fixed : null;
}

/** Erstes Datum im Text, auch mit fehlenden oder falsch gelesenen Punkten. */
function findDate(text: string): string | null {
  const t = text.replace(/[,:;]/g, ".");
  const m = t.match(/(\d{1,2})\s?\.?\s?(\d{1,2})\s?\.?\s?(\d{4})/) ?? t.match(/\b(\d{2})(\d{2})(\d{4})\b/);
  if (!m) return null;
  const iso = parseSwissDate(`${m[1]}.${m[2]}.${m[3]}`);
  return iso ? iso.split("-").reverse().join(".") : null;
}

export function cellValue(kind: CellKind, input: string): CellValue | null {
  // Sterne und Zeilenumbrüche weg, Leerraum vereinheitlichen
  const text = input.replace(/\*/g, " ").replace(/\s+/g, " ").trim();
  if (!text || /^[.\-–—,'·]+$/.test(text)) return null;

  switch (kind) {
    case "plate": {
      const compact = text.toUpperCase().replace(/[^A-Z0-9 ]/g, "");
      const m = compact.match(/^([A-Z0-9]{1,2})\s*(.+)$/);
      if (!m) return { text: compact, plausible: false };
      // Kanton am Anfang (zwei Buchstaben), Rest Ziffern
      for (const len of [2, 1]) {
        const head = compact.replace(/\s/g, "").slice(0, len);
        const c = canton(head);
        if (!c) continue;
        const number = digitsOnly(compact.replace(/\s/g, "").slice(len));
        if (number.length >= 1 && number.length <= 6) return { text: `${c} ${number}`, plausible: true };
      }
      return { text: compact, plausible: false };
    }
    case "vin": {
      const vin = text.toUpperCase().replace(/[^A-Z0-9]/g, "").replace(/[OQ]/g, "0").replace(/I/g, "1");
      return { text: vin, plausible: isValidVin(vin) };
    }
    case "stammnummer": {
      const digits = digitsOnly(text);
      const value = normalizeStammnummer(digits) ?? digits;
      return { text: value, plausible: isValidStammnummer(value) };
    }
    case "typeApproval": {
      const value = text.toUpperCase().replace(/[^A-Z0-9 ]/g, "").replace(/\s+/g, " ").trim();
      return value ? { text: value, plausible: isValidTypeApproval(value) } : null;
    }
    case "seats": {
      const nums = text.match(/\d+/g) ?? [];
      const first = nums[0];
      if (!first) return null;
      // «5 2» oder zusammengelesen «52»: Gesamtzahl, dann davon vorne (eine Ziffer)
      const joined = nums.length === 1 && first.length > 1;
      const total = Number(joined ? first.slice(0, -1) : first);
      const last = joined ? first.slice(-1) : nums.length > 1 ? nums[nums.length - 1] : null;
      const front = last ? Number(last.slice(-1)) : null;
      const ok = total >= 1 && total <= 99 && (front === null || front <= total);
      return { text: front !== null && ok ? `${total} / ${front}` : String(total), plausible: ok };
    }
    case "int": {
      const digits = digitsOnly(text.replace(/['’`]/g, ""));
      if (!digits) return null;
      return { text: String(Number(digits)), plausible: digits.length <= 6 };
    }
    case "decimal": {
      const cleaned = text.replace(/['’`\s]/g, "").replace(",", ".");
      const m = cleaned.match(/\d+(\.\d+)?/);
      if (!m) return null;
      return { text: m[0], plausible: Number(m[0]) > 0 };
    }
    case "date": {
      const date = findDate(text);
      return date ? { text: date, plausible: true } : { text, plausible: false };
    }
    case "placeDate": {
      const date = findDate(text);
      return { text, plausible: !!date };
    }
    case "inspection": {
      const date = findDate(text);
      const tokens = text.split(/[\s/]+/).filter((t) => /^[A-Za-z0-9]{2}$/.test(t) && /[A-Za-z]/.test(t));
      const c = tokens.map(canton).find(Boolean) ?? null;
      if (!date) return { text, plausible: false };
      return { text: c ? `${c} ${date}` : date, plausible: true };
    }
    case "emission": {
      // «BO1» -> «B01»: O neben einer Ziffer ist eine Null
      const value = text
        .replace(/[^A-Za-z0-9. -]/g, "")
        .trim()
        .replace(/(?<=\d)O|O(?=\d)/g, "0");
      return value ? { text: value, plausible: /[A-Za-z0-9]/.test(value) } : null;
    }
    case "text":
    default: {
      // Einzelne Zeichen am Rand sind fast immer Linienreste
      const value = text.replace(/^[|!:;,.'’"`-]+\s*|\s*[|!:;,'’"`]+$/g, "").trim();
      return value.length >= 2 ? { text: value, plausible: /[A-Za-zÀ-ÿ]{2}/.test(value) } : null;
    }
  }
}
