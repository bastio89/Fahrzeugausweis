import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { eq } from "drizzle-orm";
import { db, schema } from "@/lib/db";
import { requireUser } from "@/lib/session";
import { getReminder } from "@/lib/reminders/service";
import { reminderTitle } from "@/lib/reminders/titles";
import { listVehicles, vehicleName } from "@/lib/vehicles/service";
import { listSharedVehicles } from "@/lib/vehicles/access";
import { formatDate } from "@/lib/utils";
import { PageTitle } from "@/components/app/page-title";
import { Card, CardContent } from "@/components/ui/card";
import { ReminderForm } from "@/components/reminders/reminder-form";

export async function generateMetadata({ params }: PageProps<"/[locale]/app/reminders/[id]/edit">): Promise<Metadata> {
  const { locale } = await params;
  const t = await getTranslations({ locale, namespace: "reminder" });
  return { title: t("edit") };
}

export default async function EditReminderPage({ params, searchParams }: PageProps<"/[locale]/app/reminders/[id]/edit">) {
  const { locale, id } = await params;
  setRequestLocale(locale);
  const user = await requireUser(locale);
  const r = await getReminder(user.id, id);
  if (!r) notFound();
  const t = await getTranslations("reminder");
  const v = await getTranslations("vehicle");
  const sp = await searchParams;
  const returnTo = typeof sp.returnTo === "string" && /^\/app(\/[\w/-]*)?$/.test(sp.returnTo) ? sp.returnTo : "/app/reminders";
  const [own, shared] = await Promise.all([listVehicles(user.id), listSharedVehicles(user.id)]);
  const vehicles = [...own, ...shared].map((x) => ({ id: x.id, name: vehicleName(x, v("unnamed")) }));
  let autoSummary: string | undefined;
  if (r.autoManaged) {
    const [veh] = r.vehicleId
      ? await db.select().from(schema.vehicle).where(eq(schema.vehicle.id, r.vehicleId)).limit(1)
      : [];
    const translate = (key: string, values?: Record<string, string | number>) => t(key as never, values as never);
    autoSummary = `${reminderTitle({ ...r, vehicleNextInspectionDate: veh?.nextInspectionDate }, translate)} · ${formatDate(r.dueDate, locale)}${veh ? ` · ${vehicleName(veh, v("unnamed"))}` : ""}`;
  }

  return (
    <div className="max-w-3xl">
      <PageTitle title={t("edit")} />
      <Card>
        <CardContent>
          <ReminderForm
            vehicles={vehicles}
            returnTo={returnTo}
            autoSummary={autoSummary}
            initial={{
              id: r.id,
              autoManaged: r.autoManaged,
              type: r.type,
              vehicleId: r.vehicleId,
              title: r.title,
              dueDate: r.dueDate,
              leadDays: r.leadDays,
              repeat: r.repeat,
              notes: r.notes,
            }}
          />
        </CardContent>
      </Card>
    </div>
  );
}
