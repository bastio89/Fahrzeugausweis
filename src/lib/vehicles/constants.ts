export const VEHICLE_TYPES = ["pw", "motorrad", "wohnmobil", "lieferwagen", "anhaenger", "andere"] as const;
export type VehicleType = (typeof VEHICLE_TYPES)[number];

export const FUEL_TYPES = [
  "benzin",
  "diesel",
  "elektrisch",
  "hybrid_benzin",
  "hybrid_diesel",
  "plugin_hybrid",
  "gas",
  "wasserstoff",
  "andere",
] as const;
export type FuelType = (typeof FUEL_TYPES)[number];

export const INSURANCE_COVERAGES = ["liability", "partial", "full"] as const;
export type InsuranceCoverage = (typeof INSURANCE_COVERAGES)[number];

export const DOCUMENT_CATEGORIES = [
  "insurance",
  "inspection",
  "invoice",
  "purchase",
  "leasing",
  "service",
  "damage",
  "registration",
  "other",
] as const;
export type DocumentCategory = (typeof DOCUMENT_CATEGORIES)[number];

export const COST_CATEGORIES = [
  "fuel",
  "service",
  "insurance",
  "tax",
  "vignette",
  "tires",
  "parking",
  "cleaning",
  "financing",
  "other",
] as const;
export type CostCategory = (typeof COST_CATEGORIES)[number];
