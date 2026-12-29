export const PLAN_IDS = ["free", "plus", "pro"] as const;
export type PlanId = (typeof PLAN_IDS)[number];
export type BillingInterval = "month" | "year";
/** What every account gets for free during the beta (BILLING_MODE=beta). */
export const BETA_PLAN: PlanId = "plus";

export type PlanLimits = {
  vehicles: number;
  storageBytes: number;
  scansPerMonth: number;
  shareLinks: boolean;
  /** People per vehicle who can use it together with the owner (household sharing). */
  householdMembers: number;
  pdfExport: boolean;
  csvExport: boolean;
  /** Beleg-Scan: receipts become cost and fuel entries */
  receiptScan: boolean;
  prioritySupport: boolean;
};

const MB = 1024 * 1024;
const GB = 1024 * MB;

export const PLANS: Record<PlanId, { priceMonthly: number; priceYearly: number; limits: PlanLimits }> = {
  free: {
    priceMonthly: 0,
    priceYearly: 0,
    limits: {
      vehicles: 3,
      storageBytes: 200 * MB,
      scansPerMonth: 10,
      shareLinks: false,
      householdMembers: 0,
      pdfExport: false,
      csvExport: true,
      receiptScan: false,
      prioritySupport: false,
    },
  },
  plus: {
    priceMonthly: 3.9,
    priceYearly: 39,
    limits: {
      vehicles: 10,
      storageBytes: 5 * GB,
      scansPerMonth: 50,
      shareLinks: true,
      householdMembers: 3,
      pdfExport: true,
      csvExport: true,
      receiptScan: true,
      prioritySupport: false,
    },
  },
  pro: {
    priceMonthly: 9.9,
    priceYearly: 99,
    limits: {
      vehicles: 30,
      storageBytes: 25 * GB,
      scansPerMonth: 150,
      shareLinks: true,
      householdMembers: 5,
      pdfExport: true,
      csvExport: true,
      receiptScan: true,
      prioritySupport: true,
    },
  },
};

export function isPlanId(value: unknown): value is PlanId {
  return typeof value === "string" && (PLAN_IDS as readonly string[]).includes(value);
}

export function limitsFor(plan: string | null | undefined): PlanLimits {
  return PLANS[isPlanId(plan) ? plan : "free"].limits;
}
