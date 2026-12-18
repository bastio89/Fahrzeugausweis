import type { CostCategory } from "@/lib/costs/summary";
import type { ServiceKind } from "@/lib/service/validation";
import type { DocReading, ReceiptType } from "./documents";

/** The forms a reading can fill. */
export type FillTarget = "cost" | "fuel" | "service" | "insurance" | "mfk";

const COST_CATEGORY: Record<ReceiptType, CostCategory> = {
  fuel: "fuel",
  service: "service",
  repair: "service",
  tires: "tires",
  parking: "parking",
  wash: "cleaning",
  other: "other",
};

const SERVICE_KIND: Partial<Record<ReceiptType, ServiceKind>> = { service: "service", repair: "repair", tires: "tires" };

const chf = (n: number | null) => (n === null ? null : n.toFixed(2));
const int = (n: number | null) => (n === null ? null : String(n));

/**
 * Form values (by input name) for a reading. Only values that were read are
 * returned, so the form keeps what the user already entered elsewhere.
 */
export function formValuesFor(target: FillTarget, reading: DocReading): Record<string, string> {
  const out: Record<string, string | null> = {};
  if (reading.kind === "receipt") {
    const r = reading.data;
    if (target === "cost") {
      out.category = r.type ? COST_CATEGORY[r.type] : null;
      out.amount = chf(r.totalChf);
      out.date = r.date;
      out.odometerKm = int(r.odometerKm);
      out.note = [r.vendor, r.description].filter(Boolean).join(" – ") || null;
    } else if (target === "fuel") {
      out.date = r.date;
      out.quantity = r.quantity === null ? null : String(r.quantity);
      out.unit = r.quantity === null ? null : r.unit;
      out.totalChf = chf(r.totalChf);
      out.odometerKm = int(r.odometerKm);
      out.note = r.vendor;
    } else if (target === "service") {
      out.kind = (r.type && SERVICE_KIND[r.type]) || null;
      out.date = r.date;
      out.odometerKm = int(r.odometerKm);
      out.amount = chf(r.totalChf);
      out.workshop = r.vendor;
      out.work = r.description;
    }
  } else if (reading.kind === "policy" && target === "insurance") {
    const p = reading.data;
    out.insuranceCompany = p.insurer;
    out.insuranceCoverage = p.coverage;
    out.insurancePremiumChf = chf(p.premiumChf);
    out.insuranceRenewalDate = p.renewalDate;
    out.insuranceNoticeMonths = int(p.noticeMonths);
  } else if (reading.kind === "mfkNotice" && target === "mfk") {
    out.nextInspectionDate = reading.data.appointmentDate ?? reading.data.deadlineDate;
  }
  return Object.fromEntries(Object.entries(out).filter((e): e is [string, string] => typeof e[1] === "string" && e[1] !== ""));
}
