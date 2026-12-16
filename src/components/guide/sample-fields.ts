import { REGISTRATION_FIELDS, localized } from "@/lib/registration/fields";
import type { SampleField } from "./sample-document";

const HOLDER_VALUES: Record<string, string> = {
  "01-06": "MUSTER ANNA\nMusterweg 1\n8000 Zürich",
  "07": "01.01.1980",
  "08": "CH",
  "09": "MUSTER-VERS.",
  "13": "—",
  "14": "—",
};

function holderSampleValue(nr: string) {
  return HOLDER_VALUES[nr] ?? "—";
}


export function sampleFields(locale: string): SampleField[] {
  return REGISTRATION_FIELDS.map((f) => ({
    nr: f.nr,
    side: f.side,
    label: localized(f.label, locale),
    short: localized(f.short, locale),
    value: f.side === "holder" ? holderSampleValue(f.nr) : (f.example ?? "—"),
    unit: f.unit,
  }));
}
