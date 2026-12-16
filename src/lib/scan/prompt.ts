import { HOLDER_FIELDS, VEHICLE_FIELDS } from "@/lib/registration/fields";
import { extractionJsonSchema, fieldKey } from "./schema";

const FORMAT_HINTS: Record<string, string> = {
  "15": "canton abbreviation and number, e.g. 'ZH 123456' (may also be a special plate with letters)",
  "18": "9 digits in the form 123.456.789 (older vehicles: 8 digits 12.345.678)",
  "23": "vehicle identification number, usually 17 characters, no spaces",
  "24": "type approval number, e.g. '1VA123' or 'IVI'",
  "27": "seats, e.g. '5' or '5 / 2' (total / front)",
  "30": "kg", "31": "kg", "32": "kg", "33": "kg", "35": "kg", "55": "kg",
  "36": "date DD.MM.YYYY",
  "37": "cm3",
  "38": "canton and date, e.g. 'ZH 02.05.2023'",
  "39": "canton and date of the last periodic inspection, e.g. 'ZH 10.06.2024'",
  "76": "kW",
  "78": "kW/kg",
};

function fieldLines(fields: typeof VEHICLE_FIELDS) {
  return fields
    .map((f) => {
      const hint = FORMAT_HINTS[f.nr] ? ` – ${FORMAT_HINTS[f.nr]}` : "";
      return `- ${fieldKey(f.nr)}: field ${f.nr} "${f.label.de}" / "${f.label.fr}" / "${f.label.it}"${hint}`;
    })
    .join("\n");
}

/**
 * Instructions for the extraction model. Written in English (best supported by
 * most models); the document itself is German, French or Italian.
 */
export function buildSystemPrompt(opts: { includeHolder: boolean; jsonMode: "json_schema" | "json_object" }) {
  const parts = [
    "You read Swiss vehicle registration documents (German: Fahrzeugausweis, French: permis de circulation, Italian: licenza di circolazione).",
    "The document is a folded card. The right part contains the vehicle data, the left part the holder (owner) data. Every value is printed next to a small official field number (e.g. 18 = Stammnummer).",
    "",
    "Rules:",
    "1. Copy each value exactly as printed (same language, same spelling, keep dots in numbers like 123.456.789). Do not translate, explain, convert units or complete missing parts.",
    "2. If a field is empty, crossed out, covered or not visible, return text null and confidence 0. Never guess.",
    "3. confidence is your certainty from 0 to 1 that the text is exactly correct. Use values below 0.8 for anything blurry, reflected, partly hidden or ambiguous (e.g. 0/O, 1/I, 5/S, 8/B).",
    "4. isRegistrationDocument: true only if the image shows a Swiss vehicle registration document (photo or scan). For anything else return false and null for all fields.",
    "5. holderDataVisible: true if names, addresses or birth dates of a person or company (fields 01 to 07) are visible on the image.",
    opts.includeHolder
      ? "6. Also read the holder fields listed below into the object 'holder'."
      : "6. Do NOT read or output any names, addresses or birth dates. Only report whether they are visible.",
    "",
    "Vehicle fields (object 'fields'):",
    fieldLines(VEHICLE_FIELDS),
  ];
  if (opts.includeHolder) {
    parts.push("", "Holder fields (object 'holder'):", fieldLines(HOLDER_FIELDS));
  }
  if (opts.jsonMode === "json_object") {
    parts.push(
      "",
      "Answer with a single JSON object only, without markdown, matching this JSON schema:",
      JSON.stringify(extractionJsonSchema(opts.includeHolder)),
    );
  }
  return parts.join("\n");
}

export const USER_INSTRUCTION = "Read the fields of this Swiss vehicle registration document and answer in the required JSON format.";
