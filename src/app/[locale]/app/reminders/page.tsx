import type { Metadata } from "next";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { Plus } from "lucide-react";
import { Link } from "@/i18n/navigation";
import { requireUser } from "@/lib/session";
import { listReminders } from "@/lib/reminders/service";
import { listVehicles, vehicleName } from "@/lib/vehicles/service";
import { listSharedVehicles } from "@/lib/vehicles/access";
import { isPushConfigured } from "@/lib/push";
import { PageTitle } from "@/components/app/page-title";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { ReminderList } from "@/components/reminders/reminder-list";
import { ReminderForm } from "@/components/reminders/reminder-form";
import { PushToggle } from "@/components/reminders/push-toggle";
import { CalendarSubscribe } from "@/components/reminders/calendar-subscribe";
import { getFeedToken } from "@/lib/calendar/feed";
import { loadOfferContext, windowOffers } from "@/lib/offers/service";

export async function generateMetadata({ params }: PageProps<"/[locale]/app/reminders">): Promise<Metadata> {
  const { locale } = await params;
  const t = await getTranslations({ locale, namespace: "reminder" });
  return { title: t("title") };
}

export default async function RemindersPage({ params }: PageProps<"/[locale]/app/reminders">) {
  const { locale } = await params;
  setRequestLocale(locale);
  const user = await requireUser(locale);
  const t = await getTranslations("reminder");
  const s = await getTranslations("settings");
  const v = await getTranslations("vehicle");
  const [open, done, vehicles, shared, feedToken] = await Promise.all([
    listReminders(user.id, { status: "open" }),
    listReminders(user.id, { status: "done", limit: 50 }),
    listVehicles(user.id),
    listSharedVehicles(user.id),
    getFeedToken(user.id),
  ]);
  const offers = new Map([...windowOffers(await loadOfferContext(user), vehicles, "reminder", locale)].map(([id, o]) => [id, o.link]));
  const vehicleOptions = [...vehicles, ...shared].map((x) => ({ id: x.id, name: vehicleName(x, v("unnamed")) }));

  return (
    <div className="grid max-w-6xl grid-cols-1 gap-6 xl:grid-cols-[minmax(0,1fr)_20rem]">
      <div className="min-w-0 space-y-6">
        <PageTitle title={t("title")} subtitle={t("subtitle")} />
        <details className="group rounded-3xl border border-ink-200/70 bg-white shadow-soft" data-testid="new-reminder">
          <summary className="flex cursor-pointer list-none items-center gap-2 px-5 py-4 font-medium text-brand-800 [&::-webkit-details-marker]:hidden">
            <Plus className="h-4 w-4 transition-transform group-open:rotate-45" aria-hidden="true" />
            {t("new")}
          </summary>
          <div className="border-t border-ink-100 px-5 py-5">
            <ReminderForm vehicles={vehicleOptions} returnTo="/app/reminders" cancel={false} />
          </div>
        </details>
        <ReminderList open={open} done={done} locale={locale} returnTo="/app/reminders" offers={offers} />
      </div>
      <aside className="space-y-4">
        <Card>
          <CardHeader>
            <CardTitle className="text-base">{s("notifications")}</CardTitle>
          </CardHeader>
          <CardContent className="space-y-3 text-sm text-ink-700">
            <p>{user.emailReminders ? t("emailOn", { email: user.email }) : t("emailOff")}</p>
            <PushToggle publicKey={isPushConfigured() ? process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY! : null} />
            <Link href="/app/settings" className="inline-block font-medium text-brand-700 underline">
              {v("settingsLink")}
            </Link>
          </CardContent>
        </Card>
        <CalendarSubscribe token={feedToken} locale={locale} />
      </aside>
    </div>
  );
}
