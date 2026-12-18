import { addDays, addMonths, addYears, todayIso } from "../utils";

export const REMINDER_TYPES = ["mfk", "vignette", "insurance", "service", "tires", "leasing", "custom"] as const;
export type ReminderType = (typeof REMINDER_TYPES)[number];

export const REPEAT_OPTIONS = ["none", "yearly", "semiannual"] as const;
export type RepeatOption = (typeof REPEAT_OPTIONS)[number];

/** Default lead time (days before due date) per reminder type. */
export const DEFAULT_LEAD_DAYS: Record<ReminderType, number> = {
  mfk: 30,
  vignette: 45,
  insurance: 30,
  service: 14,
  tires: 10,
  leasing: 90,
  custom: 7,
};

/** Official e-vignette shop of the BAZG («Via»); there are no official resellers. */
export const VIGNETTE_SHOP_URL = "https://via.admin.ch/shop/";

/**
 * Vignette: a vignette for year Y is valid from 1 Dec (Y-1) to 31 Jan (Y+1).
 * The reminder is due on the next 31 January on or after today.
 */
export function nextVignetteDueDate(today = todayIso()): string {
  const year = Number(today.slice(0, 4));
  const thisYear = `${year}-01-31`;
  return today <= thisYear ? thisYear : `${year + 1}-01-31`;
}

/** Tyre change "von O bis O": 15 October (winter) and 15 April (summer). */
export function nextTireChangeDate(today = todayIso()): string {
  const year = Number(today.slice(0, 4));
  const candidates = [`${year}-04-15`, `${year}-10-15`, `${year + 1}-04-15`];
  return candidates.find((d) => d >= today) as string;
}

/** Last day to give notice for an insurance policy, rolled forward to the next upcoming one. */
export function nextInsuranceNoticeDate(renewalDate: string, noticeMonths: number, today = todayIso()): string {
  let renewal = renewalDate;
  let notice = addMonths(renewal, -noticeMonths);
  let guard = 0;
  while (notice < today && guard < 50) {
    renewal = addYears(renewal, 1);
    notice = addMonths(renewal, -noticeMonths);
    guard++;
  }
  return notice;
}

export function advanceDueDate(dueDate: string, repeat: RepeatOption): string | null {
  if (repeat === "yearly") return addYears(dueDate, 1);
  if (repeat === "semiannual") return addMonths(dueDate, 6);
  return null;
}

export type NotifiableReminder = {
  status: string;
  dueDate: string;
  leadDays: number;
  notifiedForDueDate: string | null;
};

/** A reminder is sent once per due date, as soon as the lead window starts. */
export function shouldNotify(r: NotifiableReminder, today = todayIso()): boolean {
  if (r.status !== "open") return false;
  if (r.notifiedForDueDate === r.dueDate) return false;
  return today >= addDays(r.dueDate, -r.leadDays);
}

export type DueState = "overdue" | "soon" | "upcoming" | "done";

export function dueState(dueDate: string, status: string, today = todayIso()): DueState {
  if (status === "done") return "done";
  if (dueDate < today) return "overdue";
  if (dueDate <= addDays(today, 30)) return "soon";
  return "upcoming";
}
