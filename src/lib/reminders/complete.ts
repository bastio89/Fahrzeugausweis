import { advanceDueDate, type RepeatOption } from "./schedule";

export type CompletableReminder = { type: string; dueDate: string; repeat: string; autoManaged: boolean };

export type CompletionPlan =
  /** Recurring: stays open with the next due date. */
  | { kind: "advance"; dueDate: string }
  /** MFK passed: store the inspection date on the vehicle; the next date is recalculated. */
  | { kind: "mfkPassed"; inspectionDate: string }
  /** One-off or auto reminder with a fixed date: mark as done. */
  | { kind: "done" };

export function completionPlan(r: CompletableReminder, opts: { inspectionDate?: string } = {}): CompletionPlan {
  if (r.type === "mfk" && r.autoManaged && opts.inspectionDate) {
    return { kind: "mfkPassed", inspectionDate: opts.inspectionDate };
  }
  const next = advanceDueDate(r.dueDate, r.repeat as RepeatOption);
  if (next) return { kind: "advance", dueDate: next };
  return { kind: "done" };
}
