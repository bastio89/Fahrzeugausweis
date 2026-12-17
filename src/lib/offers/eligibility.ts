import { addDays, daysBetween } from "@/lib/utils";
import { hasInsuranceData, insuranceNoticeDate } from "@/lib/vehicles/insurance";

export const OFFER_PLACEMENTS = ["vehicle_card", "reminder", "dashboard", "email"] as const;
export type OfferPlacement = (typeof OFFER_PLACEMENTS)[number];

export function isOfferPlacement(v: unknown): v is OfferPlacement {
  return typeof v === "string" && (OFFER_PLACEMENTS as readonly string[]).includes(v);
}

export type EligibilityVehicle = {
  insuranceCompany: string | null;
  insuranceRenewalDate: string | null;
  insuranceNoticeMonths: number | null;
};

/**
 * What the app shows for a vehicle (docs/AFFILIATE.md 4.2/4.3):
 * - none: offers off for this user, or no partner
 * - missing: no insurance data yet, ask to enter it instead of an offer
 * - link: insurance known, outside the window (or «Nicht jetzt»): only a subtle link
 * - window: within OFFERS_WINDOW_DAYS before the last day to give notice
 */
export type OfferState =
  | { kind: "none" }
  | { kind: "missing" }
  | { kind: "link"; noticeDate: string | null; dismissed: boolean }
  | { kind: "window"; noticeDate: string; daysLeft: number };

export function offerState(
  v: EligibilityVehicle,
  opts: { enabled: boolean; offersInApp: boolean; windowDays: number; dismissedUntil?: string | null; today: string },
): OfferState {
  if (!opts.enabled || !opts.offersInApp) return { kind: "none" };
  if (!hasInsuranceData(v)) return { kind: "missing" };
  const notice = insuranceNoticeDate(v, opts.today);
  if (!notice) return { kind: "link", noticeDate: null, dismissed: false };
  const daysLeft = daysBetween(opts.today, notice);
  const inWindow = daysLeft >= 0 && daysLeft <= opts.windowDays;
  if (!inWindow) return { kind: "link", noticeDate: notice, dismissed: false };
  // «Nicht jetzt» lasts until the end of the current window (the notice date).
  if (opts.dismissedUntil && opts.dismissedUntil >= opts.today) return { kind: "link", noticeDate: notice, dismissed: true };
  return { kind: "window", noticeDate: notice, daysLeft };
}

/** Days a «Hast du gewechselt?» question is asked after a click. */
export const SWITCH_PROMPT_DAYS = 30;

/** True while the switch question should be shown for the latest click. */
export function showSwitchPrompt(lastClickDay: string | null, answeredAfterClick: boolean, today: string) {
  if (!lastClickDay || answeredAfterClick) return false;
  return today <= addDays(lastClickDay, SWITCH_PROMPT_DAYS);
}
