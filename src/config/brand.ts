/**
 * Zentrale Marken- und Firmenangaben. Name, Kontakt und Impressum werden hier
 * gepflegt und überall in der App verwendet. Vor dem Launch ausfüllen.
 */
export const brand = {
  name: "Fahrzeugausweis",
  shortName: "Fahrzeugausweis",
  domain: "fahrzeugausweis.example",
  supportEmail: "hallo@example.ch",
  themeColor: "#0a7565",
  company: {
    // TODO vor Launch: echte Angaben für das Impressum eintragen
    name: "[Firmenname]",
    street: "[Strasse Nr.]",
    city: "[PLZ Ort]",
    country: "Schweiz",
    email: "hallo@example.ch",
    uid: "[CHE-xxx.xxx.xxx]",
    representative: "[Vertretungsberechtigte Person]",
  },
} as const;
