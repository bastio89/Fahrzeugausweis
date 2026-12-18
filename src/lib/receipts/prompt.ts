import { COST_CATEGORIES } from "@/lib/costs/summary";
import { receiptJsonSchema } from "./schema";

/**
 * Instructions for reading a receipt. In English like the registration prompt; the
 * receipt itself is usually German, French or Italian.
 */
export function buildReceiptPrompt(opts: { jsonMode: "json_schema" | "json_object"; today: string }) {
  const parts = [
    "You read receipts and invoices for a car owner in Switzerland: fuel receipts, EV charging receipts and invoices from garages, tyre shops, car washes, car parks and similar.",
    `Today is ${opts.today}.`,
    "",
    "Rules:",
    "1. isReceipt: true only if the image shows a receipt or an invoice. For anything else return false and null for all values.",
    "2. kind: 'fuel' for fuel, gas or EV charging (a quantity in litres, kg or kWh was bought for the vehicle); 'cost' for everything else.",
    "3. date: the date of the purchase or the invoice as YYYY-MM-DD. Not a due date, delivery date or printing date. Day comes before month on Swiss receipts (12.03.2026 = 2026-03-12).",
    "4. total: the final amount paid or to be paid, including VAT (MWST/TVA/IVA), as a number without currency. Not a subtotal, not the VAT amount, not change given back.",
    "5. currency: ISO code of the total (CHF, EUR, ...).",
    "6. quantity and unit: only for kind 'fuel': litres -> 'l', kWh -> 'kwh', kg (CNG) -> 'kg'. pricePerUnit: the price per litre, kWh or kg. Otherwise null.",
    `7. category: one of ${COST_CATEGORIES.join(", ")}. 'fuel' for fuel and charging, 'service' for maintenance and repairs, 'tax' only for the cantonal motor vehicle tax.`,
    "8. vendor: the name of the station, garage or shop (short, e.g. 'Shell' or 'Garage Muster AG'). Never a private person's name.",
    "9. odometerKm: only if a mileage reading of the vehicle is printed (e.g. 'Kilometerstand 45'210'), else null. Not a service interval.",
    "10. If a value is not printed or not readable, return null. Never guess or compute values that are not on the receipt.",
    "11. confidence: your certainty from 0 to 1 for kind, date, total, quantity and category. Below 0.8 for anything blurry, faded or ambiguous.",
    "12. Do not output names, addresses, card numbers or any other personal data.",
  ];
  if (opts.jsonMode === "json_object") {
    parts.push("", "Answer with a single JSON object only, without markdown, matching this JSON schema:", JSON.stringify(receiptJsonSchema()));
  }
  return parts.join("\n");
}

export const RECEIPT_USER_INSTRUCTION = "Read this receipt and answer in the required JSON format.";
