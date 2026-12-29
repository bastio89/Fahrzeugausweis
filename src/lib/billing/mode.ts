import { isLiveDeployment } from "@/lib/deployment";
import { BETA_PLAN, PLAN_IDS, type PlanId } from "@/lib/plans";

/** mock: plans switch without payment (local, tests). beta: no plans for sale, everyone has BETA_PLAN. stripe: real payments. */
export type BillingMode = "mock" | "beta" | "stripe";

export function billingMode(): BillingMode {
  const v = process.env.BILLING_MODE;
  if (v === "stripe" || v === "beta") return v;
  return isLiveDeployment() ? "beta" : "mock";
}

export function isBeta(): boolean {
  return billingMode() === "beta";
}

/** Raises a plan to BETA_PLAN during the beta; a higher plan stays. */
export function withBetaPlan(plan: PlanId): PlanId {
  return isBeta() && PLAN_IDS.indexOf(plan) < PLAN_IDS.indexOf(BETA_PLAN) ? BETA_PLAN : plan;
}
