import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { Plus, Sparkles } from "lucide-react";
import { requireUser } from "@/lib/session";
import { listReminders } from "@/lib/reminders/service";
import { vehicleName } from "@/lib/vehicles/service";
import { getVehicleAccess } from "@/lib/vehicles/access";
import { setupDefaultsAction } from "@/app/[locale]/app/reminders/actions";
import { Button } from "@/components/ui/button";
import { ReminderList } from "@/components/reminders/reminder-list";
import { ReminderForm } from "@/components/reminders/reminder-form";
import { loadOfferContext, windowOffers } from "@/lib/offers/service";

export async function generateMetadata({ params }: PageProps<"/[locale]/app/vehicles/[id]/reminders">): Promise<Metadata> {
  const { locale } = await params;
  const t = await getTranslations({ locale, namespace: "reminder" });
  return { title: t("title") };
}

export default async function VehicleRemindersPage({ params }: PageProps<"/[locale]/app/vehicles/[id]/reminders">) {
  const { locale, id } = await params;
  setRequestLocale(locale);
  const user = await requireUser(locale);
  const access = await getVehicleAccess(user.id, id);
  if (!access) notFound();
  // Reminders are personal: a household member sees and creates their own for this vehicle.
  const { vehicle: v, role } = access;
  const t = await getTranslations("reminder");
  const vt = await getTranslations("vehicle");
  const [open, done] = await Promise.all([
    listReminders(user.id, { vehicleId: v.id, status: "open" }),
    listReminders(user.id, { vehicleId: v.id, status: "done", limit: 50 }),
  ]);
  const hasTires = [...open, ...done].some((r) => r.type === "tires");
  const hasVignette = [...open, ...done].some((r) => r.type === "vignette");
  const returnTo = `/app/vehicles/${v.id}/reminders`;
  const offers = new Map(
    role === "owner" ? [...windowOffers(await loadOfferContext(user), [v], "reminder", locale)].map(([vid, o]) => [vid, o.link]) : [],
  );

  return (
    <div className="max-w-4xl space-y-6">
      {role === "owner" && (!hasTires || !hasVignette) && (
        <form action={setupDefaultsAction} className="flex flex-wrap items-center gap-3 rounded-2xl border border-brand-100 bg-brand-50/60 p-4">
          <input type="hidden" name="vehicleId" value={v.id} />
          <input type="hidden" name="locale" value={locale} />
          <p className="min-w-0 flex-1 text-sm text-ink-700">{t("setupHint")}</p>
          <Button type="submit" variant="outline" size="sm" className="h-auto min-h-9 max-w-full whitespace-normal py-2 text-left">
            <Sparkles className="h-4 w-4" aria-hidden="true" />
            {t("setupDefaults")}
          </Button>
        </form>
      )}
      <ReminderList open={open} done={done} locale={locale} showVehicle={false} returnTo={returnTo} emptyText={t("vehicleEmpty")} offers={offers} />
      <details className="group rounded-3xl border border-ink-200/70 bg-white shadow-soft" data-testid="new-reminder">
        <summary className="flex cursor-pointer list-none items-center gap-2 px-5 py-4 font-medium text-brand-800 [&::-webkit-details-marker]:hidden">
          <Plus className="h-4 w-4 transition-transform group-open:rotate-45" aria-hidden="true" />
          {t("new")}
        </summary>
        <div className="border-t border-ink-100 px-5 py-5">
          <ReminderForm
            vehicles={[{ id: v.id, name: vehicleName(v, vt("unnamed")) }]}
            initial={{ vehicleId: v.id }}
            returnTo={returnTo}
            cancel={false}
          />
        </div>
      </details>
    </div>
  );
}
