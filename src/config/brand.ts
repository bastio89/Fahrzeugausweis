type AiProcessor = { name: string; country: Record<"de" | "fr" | "it" | "en", string>; noTraining: boolean };

/**
 * Zentrale Marken- und Firmenangaben. Name, Kontakt und Impressum werden hier
 * gepflegt und überall in der App verwendet. Vor dem Launch ausfüllen.
 */
export const brand = {
  /** Markenname. Der Untertitel steht pro Sprache in messages/*.json unter meta.tagline. */
  name: "Veholio",
  shortName: "Veholio",
  domain: "veholio.ch",
  supportEmail: "support@fascis.eu",
  themeColor: "#0a7565",
  company: {
    // Angaben wie im Impressum von fascis.eu (Stand 13.11.2026)
    name: "Sebastian Oczachowski",
    legalForm: { de: "Einzelfirma", fr: "entreprise individuelle", it: "ditta individuale", en: "sole proprietorship" },
    street: "Risistrasse 19",
    city: "5737 Menziken",
    country: { de: "Schweiz", fr: "Suisse", it: "Svizzera", en: "Switzerland" },
    email: "support@fascis.eu",
    /** Keine UID angegeben; bei einem Eintrag im UID-Register hier ergänzen (CHE-xxx.xxx.xxx). */
    uid: null as string | null,
    representative: "Sebastian Oczachowski",
    privacyContact: "Sebastian Oczachowski",
  },
  /**
   * Dienstleister, die von der Konfiguration abhängen und in der Datenschutzerklärung stehen
   * (src/content/legal.ts). Bei einem Wechsel hier anpassen.
   */
  processors: {
    /** Anbieter hinter SMTP_HOST */
    email: {
      name: "ALL-INKL.COM – Neue Medien Münnich",
      country: { de: "Deutschland", fr: "Allemagne", it: "Germania", en: "Germany" },
    },
    /**
     * Anbieter hinter AI_BASE_URL, nötig bei AI_PROVIDER=openai. `noTraining` erst auf true
     * setzen, wenn der Vertrag das Training mit unseren Daten ausschliesst.
     */
    ai: null as AiProcessor | null,
  },
} as const;
