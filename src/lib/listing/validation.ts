import { z } from "zod";
import { parseDecimal } from "@/lib/numbers";
import { DEFAULT_LISTING, VISIBILITY_KEYS, type ListingSettings } from "./dossier";

export const MAX_DESCRIPTION = 2000;
export const MAX_PRICE_CHF = 10_000_000;

export type ListingFieldErrors = Partial<Record<"price" | "email" | "description", true>>;
export type ListingFormResult = { ok: true; settings: ListingSettings } | { ok: false; errors: ListingFieldErrors };

const text = (formData: FormData, key: string, max: number): string | null => {
  const v = String(formData.get(key) ?? "")
    .replace(/\r\n/g, "\n")
    .trim();
  return v ? v.slice(0, max) : null;
};

/** Asking price in whole francs, as typed in Switzerland: «18'900», «18’900.–», «CHF 18 900». */
export function parsePrice(input: string): number | null | "invalid" {
  const s = input.trim().replace(/[.,][-–]$/, "");
  if (!s) return null;
  const n = parseDecimal(s);
  if (n === null || n < 0 || n > MAX_PRICE_CHF || !Number.isInteger(n)) return "invalid";
  return n;
}

export function parseListingForm(formData: FormData): ListingFormResult {
  const errors: ListingFieldErrors = {};
  const price = parsePrice(String(formData.get("askingPrice") ?? ""));
  if (price === "invalid") errors.price = true;

  const rawDescription = String(formData.get("description") ?? "").trim();
  if (rawDescription.length > MAX_DESCRIPTION) errors.description = true;

  const email = text(formData, "contactEmail", 200);
  if (email && !z.email().safeParse(email).success) errors.email = true;

  if (Object.keys(errors).length) return { ok: false, errors };
  const visibility = Object.fromEntries(VISIBILITY_KEYS.map((k) => [k, formData.get(k) === "on"])) as Pick<
    ListingSettings,
    (typeof VISIBILITY_KEYS)[number]
  >;
  return {
    ok: true,
    settings: {
      ...DEFAULT_LISTING,
      askingPriceChf: price === "invalid" ? null : price,
      description: rawDescription ? rawDescription.replace(/\r\n/g, "\n") : null,
      contactName: text(formData, "contactName", 120),
      contactPhone: text(formData, "contactPhone", 40),
      contactEmail: email,
      ...visibility,
    },
  };
}
