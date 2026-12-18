import { routing, type Locale } from "@/i18n/routing";
import { appUrl } from "@/lib/utils";
import type { PrefillField } from "./handoff";

export type OfferCategory = "car_insurance";
export type NetworkId = "mock" | "generic";

/**
 * A partner from the registry (docs/AFFILIATE.md 5.2). The target URL never comes
 * from the request, only from here, so /api/offers/go cannot be used as an open redirect.
 */
export type Partner = {
  id: string;
  name: string;
  category: OfferCategory;
  network: NetworkId;
  /** Tracking link per language, from the network. */
  urls: Record<Locale, string>;
  /** Query parameter that carries our click id (sub-id). */
  subIdParam: string;
  /** Our prefill fields mapped to the partner's parameter names. Empty: no prefill. */
  prefill: Partial<Record<PrefillField, string>>;
  /** For the admin view only. */
  compensation: string;
};

/** Built-in test partner. Only active with OFFERS_CAR_INSURANCE_PARTNER=mock. */
function mockPartner(): Partner {
  const url = (lang: string) => appUrl(`/api/offers/mock-partner?lang=${lang}`);
  return {
    id: "mock",
    name: "Muster-Vergleich",
    category: "car_insurance",
    network: "mock",
    urls: { de: url("de"), fr: url("fr"), it: url("it"), en: url("en") },
    subIdParam: "subid",
    prefill: {
      makeModel: "make_model",
      firstRegistration: "first_registration",
      typeApproval: "type_approval",
      vehicleType: "vehicle_type",
      fuelType: "fuel",
      powerKw: "power_kw",
      displacementCcm: "displacement",
      insuranceCompany: "current_insurer",
      insuranceCoverage: "coverage",
      insuranceRenewalDate: "policy_end",
    },
    compensation: "CHF 40 pro Abschluss (Test)",
  };
}

function isHttpUrl(value: string, allowHttp: boolean) {
  try {
    const u = new URL(value);
    return u.protocol === "https:" || (allowHttp && u.protocol === "http:");
  } catch {
    return false;
  }
}

/**
 * A live partner configured by environment variables (OFFER_<ID>_*). Prefill stays off
 * until the partner's documentation defines the parameters (B6).
 */
function partnerFromEnv(id: string, env: NodeJS.ProcessEnv): Partner | null {
  const key = id.toUpperCase().replace(/[^A-Z0-9]/g, "_");
  const de = env[`OFFER_${key}_URL_DE`]?.trim();
  if (!de || !isHttpUrl(de, false)) return null;
  const pick = (lang: string) => {
    const u = env[`OFFER_${key}_URL_${lang.toUpperCase()}`]?.trim();
    return u && isHttpUrl(u, false) ? u : de;
  };
  return {
    id,
    name: env[`OFFER_${key}_NAME`]?.trim() || id,
    category: "car_insurance",
    network: "generic",
    urls: Object.fromEntries(routing.locales.map((l) => [l, pick(l)])) as Record<Locale, string>,
    subIdParam: env[`OFFER_${key}_SUBID_PARAM`]?.trim() || "subid",
    prefill: {},
    compensation: env[`OFFER_${key}_COMPENSATION`]?.trim() || "",
  };
}

/** The active partner for a category, or null (no placements). */
export function activePartner(category: OfferCategory = "car_insurance", env: NodeJS.ProcessEnv = process.env): Partner | null {
  if (category !== "car_insurance") return null;
  const id = env.OFFERS_CAR_INSURANCE_PARTNER?.trim().toLowerCase();
  if (!id) return null;
  if (id === "mock") return mockPartner();
  return /^[a-z0-9_-]{2,40}$/.test(id) ? partnerFromEnv(id, env) : null;
}

/** Partner by id, also for postbacks of a partner that is no longer active. */
export function partnerById(id: string, env: NodeJS.ProcessEnv = process.env): Partner | null {
  if (id === "mock") return env.OFFERS_CAR_INSURANCE_PARTNER?.trim().toLowerCase() === "mock" ? mockPartner() : null;
  return /^[a-z0-9_-]{2,40}$/.test(id) ? partnerFromEnv(id, env) : null;
}

export function supportsPrefill(p: Partner) {
  return Object.keys(p.prefill).length > 0;
}
