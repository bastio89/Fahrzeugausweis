import { and, eq } from "drizzle-orm";
import { db, schema } from "@/lib/db";
import { calculateNextMfk } from "@/lib/mfk";
import { todayIso } from "@/lib/utils";
import { DEFAULT_LEAD_DAYS, nextInsuranceNoticeDate, nextVignetteDueDate, type ReminderType } from "./schedule";

type Vehicle = typeof schema.vehicle.$inferSelect;

/** Due dates derived from vehicle data. Missing entries mean "no auto reminder of this type". */
export function desiredAutoReminders(v: Vehicle, today = todayIso()): Partial<Record<ReminderType, string>> {
  const out: Partial<Record<ReminderType, string>> = {};
  const mfk = calculateNextMfk({
    vehicleType: v.vehicleType,
    firstRegistration: v.firstRegistration,
    lastInspectionDate: v.lastInspectionDate,
    nextInspectionDate: v.nextInspectionDate,
  });
  if (mfk.source !== "unknown") out.mfk = mfk.dueDate;
  if (v.insuranceRenewalDate && v.insuranceNoticeMonths && v.insuranceNoticeMonths > 0) {
    out.insurance = nextInsuranceNoticeDate(v.insuranceRenewalDate, v.insuranceNoticeMonths, today);
  }
  if (v.leasingEndDate) out.leasing = v.leasingEndDate;
  return out;
}

const AUTO_TYPES: ReminderType[] = ["mfk", "insurance", "leasing"];

/** Creates, updates or removes the auto-managed reminders of one vehicle. */
export async function syncAutoReminders(vehicleId: string, today = todayIso()) {
  const [v] = await db.select().from(schema.vehicle).where(eq(schema.vehicle.id, vehicleId)).limit(1);
  if (!v) return;
  const desired = desiredAutoReminders(v, today);
  const existing = await db
    .select()
    .from(schema.reminder)
    .where(and(eq(schema.reminder.vehicleId, vehicleId), eq(schema.reminder.autoManaged, true)));

  for (const type of AUTO_TYPES) {
    const due = desired[type];
    const current = existing.filter((r) => r.type === type);
    const [first, ...dupes] = current;
    for (const d of dupes) await db.delete(schema.reminder).where(eq(schema.reminder.id, d.id));
    if (due && !first) {
      await db.insert(schema.reminder).values({
        userId: v.userId,
        vehicleId,
        type,
        dueDate: due,
        leadDays: DEFAULT_LEAD_DAYS[type],
        autoManaged: true,
      });
    } else if (due && first && first.dueDate !== due) {
      await db
        .update(schema.reminder)
        .set({ dueDate: due, status: "open", updatedAt: new Date() })
        .where(eq(schema.reminder.id, first.id));
    } else if (!due && first) {
      await db.delete(schema.reminder).where(eq(schema.reminder.id, first.id));
    }
  }
}

/** Recurring default reminders offered for motor vehicles. */
export async function createVignetteReminder(userId: string, vehicleId: string, today = todayIso()) {
  await db.insert(schema.reminder).values({
    userId,
    vehicleId,
    type: "vignette",
    dueDate: nextVignetteDueDate(today),
    leadDays: DEFAULT_LEAD_DAYS.vignette,
    repeat: "yearly",
  });
}
