import { SWISS_CANTONS } from "@/lib/registration/fields";

export type Canton = (typeof SWISS_CANTONS)[number];
type L = { de: string; fr: string; it: string; en: string };

export const CANTON_NAMES: Record<Canton, L> = {
  AG: { de: "Aargau", fr: "Argovie", it: "Argovia", en: "Aargau" },
  AI: { de: "Appenzell Innerrhoden", fr: "Appenzell Rhodes-Intérieures", it: "Appenzello Interno", en: "Appenzell Innerrhoden" },
  AR: { de: "Appenzell Ausserrhoden", fr: "Appenzell Rhodes-Extérieures", it: "Appenzello Esterno", en: "Appenzell Ausserrhoden" },
  BE: { de: "Bern", fr: "Berne", it: "Berna", en: "Bern" },
  BL: { de: "Basel-Landschaft", fr: "Bâle-Campagne", it: "Basilea Campagna", en: "Basel-Landschaft" },
  BS: { de: "Basel-Stadt", fr: "Bâle-Ville", it: "Basilea Città", en: "Basel-Stadt" },
  FR: { de: "Freiburg", fr: "Fribourg", it: "Friburgo", en: "Fribourg" },
  GE: { de: "Genf", fr: "Genève", it: "Ginevra", en: "Geneva" },
  GL: { de: "Glarus", fr: "Glaris", it: "Glarona", en: "Glarus" },
  GR: { de: "Graubünden", fr: "Grisons", it: "Grigioni", en: "Graubünden" },
  JU: { de: "Jura", fr: "Jura", it: "Giura", en: "Jura" },
  LU: { de: "Luzern", fr: "Lucerne", it: "Lucerna", en: "Lucerne" },
  NE: { de: "Neuenburg", fr: "Neuchâtel", it: "Neuchâtel", en: "Neuchâtel" },
  NW: { de: "Nidwalden", fr: "Nidwald", it: "Nidvaldo", en: "Nidwalden" },
  OW: { de: "Obwalden", fr: "Obwald", it: "Obvaldo", en: "Obwalden" },
  SG: { de: "St. Gallen", fr: "Saint-Gall", it: "San Gallo", en: "St. Gallen" },
  SH: { de: "Schaffhausen", fr: "Schaffhouse", it: "Sciaffusa", en: "Schaffhausen" },
  SO: { de: "Solothurn", fr: "Soleure", it: "Soletta", en: "Solothurn" },
  SZ: { de: "Schwyz", fr: "Schwytz", it: "Svitto", en: "Schwyz" },
  TG: { de: "Thurgau", fr: "Thurgovie", it: "Turgovia", en: "Thurgau" },
  TI: { de: "Tessin", fr: "Tessin", it: "Ticino", en: "Ticino" },
  UR: { de: "Uri", fr: "Uri", it: "Uri", en: "Uri" },
  VD: { de: "Waadt", fr: "Vaud", it: "Vaud", en: "Vaud" },
  VS: { de: "Wallis", fr: "Valais", it: "Vallese", en: "Valais" },
  ZG: { de: "Zug", fr: "Zoug", it: "Zugo", en: "Zug" },
  ZH: { de: "Zürich", fr: "Zurich", it: "Zurigo", en: "Zurich" },
};

/**
 * What each canton taxes passenger cars by (TCS, «Steuern und Subventionen für
 * Motorfahrzeuge in der Schweiz», Tabelle 1, Stand Februar 2026).
 */
export type TaxBasis =
  | "displacement"
  | "grossWeight"
  | "powerGrossWeight"
  | "displacementGrossWeight"
  | "power"
  | "co2"
  | "curbWeightCo2"
  | "curbWeightPower"
  | "powerGrossWeightCo2";

export const TAX_BASIS: Record<Canton, TaxBasis> = {
  GL: "displacement",
  GR: "displacement",
  NW: "displacement",
  OW: "displacement",
  SH: "displacement",
  SO: "displacement",
  TG: "displacement",
  VS: "displacement",
  ZG: "displacement",
  AI: "grossWeight",
  AR: "grossWeight",
  BE: "grossWeight",
  BL: "grossWeight",
  UR: "grossWeight",
  SZ: "powerGrossWeight",
  VD: "powerGrossWeight",
  LU: "powerGrossWeight",
  AG: "powerGrossWeight",
  SG: "powerGrossWeight",
  ZH: "displacementGrossWeight",
  FR: "power",
  NE: "co2",
  GE: "co2",
  BS: "curbWeightCo2",
  TI: "curbWeightPower",
  JU: "powerGrossWeightCo2",
};

/** Registration fields each canton's tax basis reads, for the cantons we only describe. */
export const BASIS_FIELDS: Record<TaxBasis, string[]> = {
  displacement: ["37"],
  grossWeight: ["33"],
  powerGrossWeight: ["33", "76"],
  displacementGrossWeight: ["37", "33"],
  power: ["76"],
  co2: [],
  curbWeightCo2: ["30"],
  curbWeightPower: ["30", "76"],
  powerGrossWeightCo2: ["33", "76"],
};

export const TCS_OVERVIEW_URL = "https://www.tcs.ch/de/testberichte-ratgeber/ratgeber/umwelt-mobilitaet/motorfahrzeugsteuer.php";
export const TCS_BOOKLET_URL = "https://www.tcs.ch/mam/Digital-Media/PDF/Booklets/steuern-und-subventionen-fuer-motorfahrzeuge-in-der-schweiz-2026.pdf";

/** Official tariff source for the cantons we calculate. */
export const TAX_SOURCES: Partial<Record<Canton, { label: L; url: string }>> = {
  ZH: {
    label: {
      de: "zh.ch – Verkehrsabgabe Auto und Kleinbus",
      fr: "zh.ch – taxe sur les voitures (en allemand)",
      it: "zh.ch – tassa sulle automobili (in tedesco)",
      en: "zh.ch – vehicle tax for cars (in German)",
    },
    url: "https://www.zh.ch/de/mobilitaet/verkehrsabgaben/verkehrsabgabe-auto-kleinbus.html",
  },
  BE: {
    label: {
      de: "BSFG (BSG 761.611); TCS, Stand Februar 2026",
      fr: "BSG 761.611 ; TCS, état février 2026",
      it: "BSG 761.611; TCS, stato febbraio 2026",
      en: "BSG 761.611; TCS, as of February 2026",
    },
    url: TCS_BOOKLET_URL,
  },
  LU: {
    label: {
      de: "Gesetz über die Verkehrsabgaben (SRL 776), § 13",
      fr: "Loi lucernoise sur les taxes de circulation (SRL 776), § 13",
      it: "Legge lucernese sulle tasse di circolazione (SRL 776), § 13",
      en: "Lucerne traffic levies act (SRL 776), § 13",
    },
    url: "https://srl.lu.ch/app/de/texts_of_law/776",
  },
  SG: {
    label: {
      de: "sg.ch – Neue Motorfahrzeugabgabe ab 2026 (sGS 711.70)",
      fr: "sg.ch – nouvelle taxe dès 2026 (sGS 711.70, en allemand)",
      it: "sg.ch – nuova tassa dal 2026 (sGS 711.70, in tedesco)",
      en: "sg.ch – new vehicle tax from 2026 (sGS 711.70, in German)",
    },
    url: "https://www.sg.ch/verkehr/strassenverkehr/rechnung_gebuehren/neue-motorfahrzeugabgabe-ab-2026.html",
  },
  AG: {
    label: {
      de: "Verkehrssteuergesetz (SAR 755.100), § 4",
      fr: "Loi argovienne sur l'impôt de circulation (SAR 755.100), § 4",
      it: "Legge argoviese sull'imposta di circolazione (SAR 755.100), § 4",
      en: "Aargau vehicle tax act (SAR 755.100), § 4",
    },
    url: "https://www.ag.ch/de/themen/mobilitaet-verkehr/strassenverkehr/steuern-gebuehren/steuern/neue-verkehrssteuer-ab-2026",
  },
  VD: {
    label: {
      de: "TCS, Stand Februar 2026",
      fr: "TCS, état février 2026",
      it: "TCS, stato febbraio 2026",
      en: "TCS, as of February 2026",
    },
    url: TCS_BOOKLET_URL,
  },
  GE: {
    label: {
      de: "ge.ch – Fahrzeugsteuer ab 2025 (französisch)",
      fr: "ge.ch – Impôt sur les véhicules dès 2025",
      it: "ge.ch – imposta sui veicoli dal 2025 (in francese)",
      en: "ge.ch – vehicle tax from 2025 (in French)",
    },
    url: "https://www.ge.ch/impot-vehicules/nouvel-impot-2025",
  },
};

const pick = (l: L, locale: string) => l[(locale in l ? locale : "de") as keyof L];

/** The canton's tariff source with its label in the given language. */
export function taxSource(c: Canton, locale: string): { label: string; url: string } | null {
  const s = TAX_SOURCES[c];
  return s ? { label: pick(s.label, locale), url: s.url } : null;
}

export function cantonName(c: Canton, locale: string): string {
  return pick(CANTON_NAMES[c], locale);
}

export function isCanton(v: string | null | undefined): v is Canton {
  return !!v && (SWISS_CANTONS as readonly string[]).includes(v);
}
