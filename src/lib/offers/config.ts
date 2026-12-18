/**
 * Feature flags of the partner offers (docs/AFFILIATE.md, section 5.6).
 *
 * OFFERS_ENABLED switches the consent checkbox, the settings card and the one-time
 * prompt on. Placements additionally need a partner: OFFERS_CAR_INSURANCE_PARTNER
 * (empty = none, "mock" = the built-in test partner for development and tests).
 */
export function offersEnabled(): boolean {
  return process.env.OFFERS_ENABLED === "true";
}

/** Days before the notice deadline from which an offer is shown. */
export function offerWindowDays(): number {
  const n = Number(process.env.OFFERS_WINDOW_DAYS);
  return Number.isInteger(n) && n > 0 && n <= 365 ? n : 60;
}

export const DATA_SHARING_MODES = ["ask", "always", "never"] as const;
export type DataSharingMode = (typeof DATA_SHARING_MODES)[number];

export function isDataSharingMode(v: unknown): v is DataSharingMode {
  return typeof v === "string" && (DATA_SHARING_MODES as readonly string[]).includes(v);
}
