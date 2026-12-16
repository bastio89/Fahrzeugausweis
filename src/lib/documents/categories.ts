/** Shared with client components (no server imports here). */
export const DOCUMENT_CATEGORIES = [
  "registration",
  "insurance",
  "inspection",
  "invoice",
  "purchase",
  "leasing",
  "service",
  "damage",
  "other",
] as const;
export type DocumentCategory = (typeof DOCUMENT_CATEGORIES)[number];
