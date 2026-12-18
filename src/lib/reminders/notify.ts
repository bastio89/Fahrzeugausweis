import { and, eq, inArray, lt, sql } from "drizzle-orm";
import { getTranslations } from "next-intl/server";
import { db, schema } from "@/lib/db";
import { sendEmail } from "@/lib/email";
import { reminderEmail } from "@/lib/email/templates";
import { sendPushToUser } from "@/lib/push";
import { appUrl, formatDate, todayIso } from "@/lib/utils";
import { routing } from "@/i18n/routing";
import { vehicleName } from "@/lib/vehicles/service";
import { shouldNotify } from "./schedule";
import { syncAutoReminders } from "./sync";
import { reminderTitle } from "./titles";
import { emailOffer } from "@/lib/offers/email";
import { addImpressions } from "@/lib/offers/tracking";

export type NotifyReport = { rolledOver: number; users: number; reminders: number; emails: number; pushes: number; errors: number };

/**
 * Daily job:
 * 1. Auto reminders whose date has passed are recalculated (e.g. next year's
 *    insurance notice date).
 * 2. Every open reminder whose lead window has started is sent once per due date,
 *    grouped into one email (and one push message) per user.
 */
export async function runReminderNotifications(today = todayIso()): Promise<NotifyReport> {
  const report: NotifyReport = { rolledOver: 0, users: 0, reminders: 0, emails: 0, pushes: 0, errors: 0 };

  const stale = await db
    .selectDistinct({ vehicleId: schema.reminder.vehicleId })
    .from(schema.reminder)
    .where(and(eq(schema.reminder.autoManaged, true), lt(schema.reminder.dueDate, today)));
  for (const { vehicleId } of stale) {
    if (!vehicleId) continue;
    await syncAutoReminders(vehicleId, today);
    report.rolledOver++;
  }

  // Candidates: lead window started and not yet notified for this due date (checked again below)
  const rows = await db
    .select({ reminder: schema.reminder, vehicle: schema.vehicle })
    .from(schema.reminder)
    .leftJoin(schema.vehicle, eq(schema.vehicle.id, schema.reminder.vehicleId))
    .where(
      and(
        eq(schema.reminder.status, "open"),
        sql`${schema.reminder.dueDate} - ${schema.reminder.leadDays} <= ${today}::date`,
        sql`(${schema.reminder.notifiedForDueDate} is null or ${schema.reminder.notifiedForDueDate} <> ${schema.reminder.dueDate})`,
      ),
    );
  const due = rows.filter((r) => shouldNotify(r.reminder, today));
  const byUser = new Map<string, typeof due>();
  for (const r of due) byUser.set(r.reminder.userId, [...(byUser.get(r.reminder.userId) ?? []), r]);
  if (byUser.size === 0) return report;

  const users = await db.select().from(schema.user).where(inArray(schema.user.id, [...byUser.keys()]));
  for (const user of users) {
    const items = (byUser.get(user.id) ?? []).sort((a, b) => a.reminder.dueDate.localeCompare(b.reminder.dueDate));
    const locale = (routing.locales as readonly string[]).includes(user.locale ?? "") ? user.locale! : routing.defaultLocale;
    try {
      const t = await getTranslations({ locale, namespace: "reminder" });
      const v = await getTranslations({ locale, namespace: "vehicle" });
      const translate = (key: string, values?: Record<string, string | number>) => t(key as never, values as never);
      const list = items.map((r) => ({
        title: reminderTitle({ ...r.reminder, vehicleNextInspectionDate: r.vehicle?.nextInspectionDate }, translate),
        date: formatDate(r.reminder.dueDate, locale),
        vehicle: r.vehicle ? vehicleName(r.vehicle, v("unnamed")) : null,
      }));
      const url = appUrl(`/${locale}/app/reminders`);

      if (user.emailReminders && user.emailVerified) {
        const offer = await emailOffer(
          user,
          items.map((r) => ({
            type: r.reminder.type,
            vehicle: r.vehicle ? { ...r.vehicle, name: vehicleName(r.vehicle, v("unnamed")) } : null,
          })),
          locale,
          today,
        );
        const mail = await reminderEmail({ name: user.name, items: list, url, locale, offer });
        await sendEmail({ to: user.email, ...mail });
        if (offer) await addImpressions(offer.partnerId, "email");
        report.emails++;
      }
      if (user.pushReminders) {
        const first = list[0];
        const body = list.length === 1 ? `${first.date}${first.vehicle ? ` · ${first.vehicle}` : ""}` : list.map((l) => l.title).join(", ");
        report.pushes += await sendPushToUser(user.id, {
          title: list.length === 1 ? first.title : t("pushDigestTitle", { count: list.length }),
          body: body.slice(0, 180),
          url: `/${locale}/app/reminders`,
          tag: "reminders",
        });
      }
      await db
        .update(schema.reminder)
        .set({ notifiedForDueDate: sql`${schema.reminder.dueDate}`, lastNotifiedAt: new Date() })
        .where(inArray(schema.reminder.id, items.map((r) => r.reminder.id)));
      report.users++;
      report.reminders += items.length;
    } catch (err) {
      report.errors++;
      console.error("[reminders] notification failed", { userId: user.id, err });
    }
  }
  return report;
}
