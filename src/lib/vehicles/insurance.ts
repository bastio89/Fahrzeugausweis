import { nextInsuranceNoticeDate } from "@/lib/reminders/schedule";
import { todayIso } from "@/lib/utils";

type InsuranceFields = {
  insuranceCompany: string | null;
  insuranceRenewalDate: string | null;
  insuranceNoticeMonths: number | null;
};

/** Last day to give notice, if the policy data allows a calculation. */
export function insuranceNoticeDate(v: Pick<InsuranceFields, "insuranceRenewalDate" | "insuranceNoticeMonths">, today = todayIso()): string | null {
  if (!v.insuranceRenewalDate || !v.insuranceNoticeMonths || v.insuranceNoticeMonths <= 0) return null;
  return nextInsuranceNoticeDate(v.insuranceRenewalDate, v.insuranceNoticeMonths, today);
}

/** True once the user entered at least the insurer or the policy end. */
export function hasInsuranceData(v: Pick<InsuranceFields, "insuranceCompany" | "insuranceRenewalDate">) {
  return Boolean(v.insuranceCompany || v.insuranceRenewalDate);
}
