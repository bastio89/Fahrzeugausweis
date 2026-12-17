import { getTranslations } from "next-intl/server";
import { dueState } from "@/lib/reminders/schedule";
import type { ReminderRow } from "@/lib/reminders/service";
import type { OfferLink } from "@/lib/offers/service";
import { ReminderItem } from "./reminder-item";

export async function ReminderList({
  open,
  done,
  locale,
  showVehicle = true,
  returnTo,
  emptyText,
  offers,
}: {
  open: ReminderRow[];
  done: ReminderRow[];
  locale: string;
  showVehicle?: boolean;
  returnTo: string;
  emptyText?: string;
  /** vehicleId → partner offer for vehicles in their window (P2) */
  offers?: Map<string, OfferLink>;
}) {
  const t = await getTranslations("reminder");
  const groups = (["overdue", "soon", "upcoming"] as const)
    .map((state) => ({ state, items: open.filter((r) => dueState(r.dueDate, r.status) === state) }))
    .filter((g) => g.items.length > 0);

  return (
    <div className="space-y-6">
      {groups.length === 0 && <p className="text-sm text-ink-500">{emptyText ?? t("empty")}</p>}
      {groups.map((g) => (
        <section key={g.state} aria-labelledby={`rem-${g.state}`}>
          <h2 id={`rem-${g.state}`} className="text-sm font-semibold tracking-wide text-ink-500 uppercase">
            {t(g.state)} <span className="font-normal">({g.items.length})</span>
          </h2>
          <ul className="divide-y divide-ink-100">
            {g.items.map((r) => (
              <ReminderItem
                key={r.id}
                r={r}
                locale={locale}
                showVehicle={showVehicle}
                returnTo={returnTo}
                offer={r.vehicle ? offers?.get(r.vehicle.id) : null}
              />
            ))}
          </ul>
        </section>
      ))}
      {done.length > 0 && (
        <details className="rounded-2xl border border-ink-200/70 bg-white px-4 py-3 shadow-soft">
          <summary className="cursor-pointer text-sm font-medium text-ink-700">
            {t("showDone")} ({done.length})
          </summary>
          <ul className="divide-y divide-ink-100">
            {done.map((r) => (
              <ReminderItem key={r.id} r={r} locale={locale} showVehicle={showVehicle} returnTo={returnTo} />
            ))}
          </ul>
        </details>
      )}
    </div>
  );
}
