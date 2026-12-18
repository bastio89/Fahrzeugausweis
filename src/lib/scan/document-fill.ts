import type { ServiceKind } from "@/lib/service/validation";
import type { DocReading, ReceiptType } from "./documents";

/**
 * The forms a reading can fill. Costs and fuel have their own receipt scan (lib/receipts);
 * this reader fills the service book, the insurance and the MFK date.
 */
export type FillTarget = "service" | "insurance" | "mfk";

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
    if (target === "service") {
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
