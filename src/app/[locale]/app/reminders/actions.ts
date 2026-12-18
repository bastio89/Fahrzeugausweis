"use server";

import { revalidatePath } from "next/cache";
import { and, eq } from "drizzle-orm";
import { z } from "zod";
import { redirect } from "@/i18n/navigation";
import { db, schema } from "@/lib/db";
import { getSession } from "@/lib/session";
import { todayIso } from "@/lib/utils";
import { getVehicle } from "@/lib/vehicles/service";
import { getAccessibleVehicle } from "@/lib/vehicles/access";
import { REMINDER_TYPES, REPEAT_OPTIONS } from "@/lib/reminders/schedule";
import { completeReminder, deleteReminder, getReminder, reopenReminder, setupDefaultReminders } from "@/lib/reminders/service";
import { createOrResetFeed, deleteFeed } from "@/lib/calendar/feed";

export type ReminderFormState = { error?: "invalid" | "notFound"; fieldErrors?: string[]; values?: Record<string, string> };

const isoDate = z.string().regex(/^\d{4}-\d{2}-\d{2}$/);

const reminderSchema = z.object({
  type: z.enum(REMINDER_TYPES),
  vehicleId: z.string().uuid().nullable(),
  title: z.string().trim().max(120).nullable(),
  dueDate: isoDate,
  leadDays: z.coerce.number().int().min(0).max(365),
  repeat: z.enum(REPEAT_OPTIONS),
  notes: z.string().trim().max(1000).nullable(),
});

const KEYS = ["type", "vehicleId", "title", "dueDate", "leadDays", "repeat", "notes"] as const;

function back(formData: FormData) {
  const v = String(formData.get("returnTo") ?? "");
  return /^\/app(\/[\w/-]*)?$/.test(v) ? v : "/app/reminders";
}

export async function saveReminder(_prev: ReminderFormState, formData: FormData): Promise<ReminderFormState> {
  const session = await getSession();
  if (!session) return { error: "notFound" };
  const userId = session.user.id;
  const locale = String(formData.get("locale") ?? "de");
  const id = String(formData.get("id") ?? "") || null;

  const raw: Record<string, string> = {};
  const val: Record<string, string | null> = {};
  for (const k of KEYS) {
    raw[k] = String(formData.get(k) ?? "").trim();
    val[k] = raw[k] === "" ? null : raw[k];
  }

  if (id) {
    const existing = await getReminder(userId, id);
    if (!existing) return { error: "notFound" };
    if (existing.autoManaged) {
      // Date and type follow the vehicle data; only lead time and notes can be changed.
      const partial = reminderSchema.pick({ leadDays: true, notes: true }).safeParse(val);
      if (!partial.success) return { error: "invalid", fieldErrors: partial.error.issues.map((i) => String(i.path[0])), values: raw };
      await db.update(schema.reminder).set({ ...partial.data, updatedAt: new Date() }).where(eq(schema.reminder.id, id));
      revalidatePath(`/${locale}/app`, "layout");
      redirect({ href: back(formData), locale });
    }
  }

  const parsed = reminderSchema.safeParse(val);
  const fieldErrors = parsed.success ? [] : parsed.error.issues.map((i) => String(i.path[0]));
  if (parsed.success && parsed.data.type === "custom" && !parsed.data.title) fieldErrors.push("title");
  if (!parsed.success || fieldErrors.length) return { error: "invalid", fieldErrors, values: raw };
  const data = parsed.data;
  // Own reminders, also for a vehicle shared with the user
  if (data.vehicleId && !(await getAccessibleVehicle(userId, data.vehicleId))) return { error: "invalid", fieldErrors: ["vehicleId"], values: raw };

  if (id) {
    await db
      .update(schema.reminder)
      .set({ ...data, status: "open", updatedAt: new Date() })
      .where(and(eq(schema.reminder.id, id), eq(schema.reminder.userId, userId)));
  } else {
    await db.insert(schema.reminder).values({ ...data, userId });
  }
  revalidatePath(`/${locale}/app`, "layout");
  redirect({ href: back(formData), locale });
  return {};
}

export async function completeReminderAction(formData: FormData) {
  const session = await getSession();
  if (!session) return;
  const locale = String(formData.get("locale") ?? "de");
  const date = String(formData.get("inspectionDate") ?? "");
  const inspectionDate = /^\d{4}-\d{2}-\d{2}$/.test(date) && date <= todayIso() ? date : undefined;
  await completeReminder(session.user.id, String(formData.get("id")), { inspectionDate });
  revalidatePath(`/${locale}/app`, "layout");
}

export async function reopenReminderAction(formData: FormData) {
  const session = await getSession();
  if (!session) return;
  await reopenReminder(session.user.id, String(formData.get("id")));
  revalidatePath(`/${String(formData.get("locale") ?? "de")}/app`, "layout");
}

export async function deleteReminderAction(formData: FormData) {
  const session = await getSession();
  if (!session) return;
  const locale = String(formData.get("locale") ?? "de");
  await deleteReminder(session.user.id, String(formData.get("id")));
  revalidatePath(`/${locale}/app`, "layout");
  if (formData.get("returnTo")) redirect({ href: back(formData), locale });
}

export async function setupDefaultsAction(formData: FormData) {
  const session = await getSession();
  if (!session) return;
  const v = await getVehicle(session.user.id, String(formData.get("vehicleId")));
  if (!v) return;
  await setupDefaultReminders(session.user.id, v.id);
  revalidatePath(`/${String(formData.get("locale") ?? "de")}/app`, "layout");
}

/** Calendar subscription: create, replace (old link stops working) or end the secret link. */
export async function calendarFeedAction(formData: FormData) {
  const session = await getSession();
  if (!session) return;
  const op = String(formData.get("op") ?? "");
  if (op === "delete") await deleteFeed(session.user.id);
  else if (op === "create" || op === "reset") await createOrResetFeed(session.user.id);
  revalidatePath(`/${String(formData.get("locale") ?? "de")}/app/reminders`);
}
