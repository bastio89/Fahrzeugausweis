import { and, asc, desc, eq, inArray } from "drizzle-orm";
import { db, schema } from "@/lib/db";
import { todayIso } from "@/lib/utils";
import { completionPlan } from "./complete";
import { DEFAULT_LEAD_DAYS, nextTireChangeDate, nextVignetteDueDate } from "./schedule";
import { syncAutoReminders } from "./sync";

export type Reminder = typeof schema.reminder.$inferSelect;
export type ReminderRow = Reminder & {
  vehicle: { id: string; nickname: string | null; makeModel: string | null; plateCanton: string | null; plateNumber: string | null; nextInspectionDate: string | null } | null;
};

const vehicleCols = {
  id: schema.vehicle.id,
  nickname: schema.vehicle.nickname,
  makeModel: schema.vehicle.makeModel,
  plateCanton: schema.vehicle.plateCanton,
  plateNumber: schema.vehicle.plateNumber,
  nextInspectionDate: schema.vehicle.nextInspectionDate,
};

export async function listReminders(
  userId: string,
  opts: { vehicleId?: string; status?: "open" | "done"; limit?: number } = {},
): Promise<ReminderRow[]> {
  const conds = [eq(schema.reminder.userId, userId)];
  if (opts.vehicleId) conds.push(eq(schema.reminder.vehicleId, opts.vehicleId));
  if (opts.status) conds.push(eq(schema.reminder.status, opts.status));
  const q = db
    .select({ reminder: schema.reminder, vehicle: vehicleCols })
    .from(schema.reminder)
    .leftJoin(schema.vehicle, eq(schema.vehicle.id, schema.reminder.vehicleId))
    .where(and(...conds))
    .orderBy(opts.status === "done" ? desc(schema.reminder.updatedAt) : asc(schema.reminder.dueDate))
    .$dynamic();
  const rows = await (opts.limit ? q.limit(opts.limit) : q);
  return rows.map((r) => ({ ...r.reminder, vehicle: r.vehicle?.id ? r.vehicle : null }));
}

export async function getReminder(userId: string, id: string): Promise<Reminder | null> {
  if (!/^[0-9a-f-]{36}$/i.test(id)) return null;
  const [r] = await db
    .select()
    .from(schema.reminder)
    .where(and(eq(schema.reminder.id, id), eq(schema.reminder.userId, userId)))
    .limit(1);
  return r ?? null;
}

/** Marks a reminder as done; recurring ones move to the next date, MFK updates the vehicle. */
export async function completeReminder(userId: string, id: string, opts: { inspectionDate?: string } = {}) {
  const r = await getReminder(userId, id);
  if (!r || r.status !== "open") return null;
  const plan = completionPlan(r, opts);
  if (plan.kind === "mfkPassed" && r.vehicleId) {
    await db
      .update(schema.vehicle)
      .set({ lastInspectionDate: plan.inspectionDate, nextInspectionDate: null, updatedAt: new Date() })
      .where(and(eq(schema.vehicle.id, r.vehicleId), eq(schema.vehicle.userId, userId)));
    await syncAutoReminders(r.vehicleId);
  } else if (plan.kind === "advance") {
    await db.update(schema.reminder).set({ dueDate: plan.dueDate, updatedAt: new Date() }).where(eq(schema.reminder.id, r.id));
  } else {
    await db.update(schema.reminder).set({ status: "done", updatedAt: new Date() }).where(eq(schema.reminder.id, r.id));
  }
  return plan;
}

export async function reopenReminder(userId: string, id: string) {
  await db
    .update(schema.reminder)
    .set({ status: "open", updatedAt: new Date() })
    .where(and(eq(schema.reminder.id, id), eq(schema.reminder.userId, userId)));
}

/** Only reminders created by the user can be deleted; auto ones follow the vehicle data. */
export async function deleteReminder(userId: string, id: string) {
  await db
    .delete(schema.reminder)
    .where(and(eq(schema.reminder.id, id), eq(schema.reminder.userId, userId), eq(schema.reminder.autoManaged, false)));
}

/** Adds the vignette and the two yearly tyre change reminders if they do not exist yet. */
export async function setupDefaultReminders(userId: string, vehicleId: string, today = todayIso()) {
  const existing = await db
    .select({ type: schema.reminder.type, dueDate: schema.reminder.dueDate })
    .from(schema.reminder)
    .where(and(eq(schema.reminder.vehicleId, vehicleId), inArray(schema.reminder.type, ["vignette", "tires"])));
  const rows: (typeof schema.reminder.$inferInsert)[] = [];
  if (!existing.some((e) => e.type === "vignette")) {
    rows.push({ userId, vehicleId, type: "vignette", dueDate: nextVignetteDueDate(today), leadDays: DEFAULT_LEAD_DAYS.vignette, repeat: "yearly" });
  }
  const tires = existing.filter((e) => e.type === "tires").map((e) => e.dueDate.slice(5));
  const first = nextTireChangeDate(today);
  const second = nextTireChangeDate(`${first.slice(0, 4)}-${first.slice(5) === "04-15" ? "04-16" : "10-16"}`);
  for (const due of [first, second]) {
    if (!tires.includes(due.slice(5))) {
      rows.push({ userId, vehicleId, type: "tires", dueDate: due, leadDays: DEFAULT_LEAD_DAYS.tires, repeat: "yearly" });
    }
  }
  if (rows.length) await db.insert(schema.reminder).values(rows);
  return rows.length;
}
