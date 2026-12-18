import { getTranslations } from "next-intl/server";
import { ArrowUpRight, Bell, CalendarClock, CircleCheck, ClipboardCheck, FileText, Pencil, RefreshCw, RotateCcw, ShieldCheck, Sun, Snowflake, Ticket, Trash2, Wrench } from "lucide-react";
import { Link } from "@/i18n/navigation";
import { completeReminderAction, deleteReminderAction, reopenReminderAction } from "@/app/[locale]/app/reminders/actions";
import { dueState, VIGNETTE_SHOP_URL } from "@/lib/reminders/schedule";
import { reminderTitle } from "@/lib/reminders/titles";
import type { ReminderRow } from "@/lib/reminders/service";
import { vehicleName } from "@/lib/vehicles/service";
import { daysBetween, formatDate, todayIso, cn } from "@/lib/utils";
import { Badge } from "@/components/ui/badge";
import { Button, buttonClasses } from "@/components/ui/button";
import { Input } from "@/components/ui/form";
import { OfferCta } from "@/components/offers/offer-cta";
import type { OfferLink } from "@/lib/offers/service";
import { countImpression } from "@/lib/offers/tracking";

function TypeIcon({ type, dueDate }: { type: string; dueDate: string }) {
  const cls = "h-5 w-5";
  switch (type) {
    case "mfk":
      return <ClipboardCheck className={cls} aria-hidden="true" />;
    case "vignette":
      return <Ticket className={cls} aria-hidden="true" />;
    case "insurance":
      return <ShieldCheck className={cls} aria-hidden="true" />;
    case "service":
      return <Wrench className={cls} aria-hidden="true" />;
    case "tires":
      return Number(dueDate.slice(5, 7)) >= 7 ? <Snowflake className={cls} aria-hidden="true" /> : <Sun className={cls} aria-hidden="true" />;
    case "leasing":
      return <FileText className={cls} aria-hidden="true" />;
    default:
      return <Bell className={cls} aria-hidden="true" />;
  }
}

export async function ReminderItem({
  r,
  locale,
  showVehicle = true,
  returnTo,
  offer,
}: {
  r: ReminderRow;
  locale: string;
  showVehicle?: boolean;
  returnTo: string;
  /** Partner offer for an insurance notice reminder in its window (P2). */
  offer?: OfferLink | null;
}) {
  const t = await getTranslations("reminder");
  const c = await getTranslations("common");
  const v = await getTranslations("vehicle");
  const ot = await getTranslations("offers");
  const translate = (key: string, values?: Record<string, string | number>) => t(key as never, values as never);
  const title = reminderTitle({ ...r, vehicleNextInspectionDate: r.vehicle?.nextInspectionDate }, translate);
  const today = todayIso();
  const state = dueState(r.dueDate, r.status, today);
  const days = daysBetween(today, r.dueDate);
  const relative = days === 0 ? t("today") : days > 0 ? t("inDays", { days }) : t("daysAgo", { days: -days });
  const tone = state === "overdue" ? "danger" : state === "soon" ? "warning" : state === "done" ? "success" : "neutral";
  const showOffer = Boolean(offer) && r.type === "insurance" && r.status === "open";
  if (showOffer && offer) countImpression(offer.partnerId, "reminder");
  const hidden = (
    <>
      <input type="hidden" name="id" value={r.id} />
      <input type="hidden" name="locale" value={locale} />
    </>
  );

  return (
    <li
      className="flex flex-col gap-3 py-4 sm:flex-row sm:items-start"
      data-testid="reminder"
      data-type={r.type}
      data-state={state}
    >
      <div className="flex min-w-0 flex-1 gap-3">
        <span
          className={cn(
            "mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-lg",
            state === "overdue" ? "bg-red-50 text-red-700" : state === "soon" ? "bg-amber-50 text-amber-700" : "bg-brand-50 text-brand-700",
          )}
        >
          <TypeIcon type={r.type} dueDate={r.dueDate} />
        </span>
        <div className="min-w-0">
          <p className={cn("font-medium text-ink-900", r.status === "done" && "text-ink-500 line-through")} data-testid="reminder-title">
            {title}
          </p>
          <p className="mt-0.5 flex flex-wrap items-center gap-x-2 gap-y-1 text-sm text-ink-600">
            {showVehicle && r.vehicle && (
              <Link href={`/app/vehicles/${r.vehicle.id}`} className="font-medium text-ink-700 hover:underline">
                {vehicleName(r.vehicle, v("unnamed"))}
              </Link>
            )}
            <span className="inline-flex items-center gap-1">
              <CalendarClock className="h-3.5 w-3.5" aria-hidden="true" />
              {formatDate(r.dueDate, locale)}
            </span>
            {r.status === "open" && <Badge tone={tone}>{relative}</Badge>}
            {r.repeat !== "none" && <span className="text-xs text-ink-500">{t(`repeatOptions.${r.repeat}` as never)}</span>}
            {r.autoManaged && (
              <span className="inline-flex items-center gap-1 text-xs text-ink-500" title={t("autoHint")}>
                <RefreshCw className="h-3 w-3" aria-hidden="true" />
                {t("auto")}
              </span>
            )}
          </p>
          {r.notes && <p className="mt-1 text-sm whitespace-pre-line text-ink-500">{r.notes}</p>}
          {r.type === "vignette" && r.status === "open" && (
            <div className="mt-2 flex flex-wrap items-center gap-x-3 gap-y-1.5">
              <a href={VIGNETTE_SHOP_URL} target="_blank" rel="noopener noreferrer" className={buttonClasses("outline", "sm")} data-testid="vignette-shop">
                {t("vignetteBuy")}
                <ArrowUpRight className="h-4 w-4" aria-hidden="true" />
              </a>
              <span className="text-xs text-ink-500">{t("vignetteHint")}</span>
            </div>
          )}
          {showOffer && offer && (
            <div className="mt-2 space-y-1.5">
              <OfferCta link={offer} className={buttonClasses("primary", "sm")} testId="reminder-offer">
                {ot("compareShort")}
                {offer.direct && <ArrowUpRight className="h-4 w-4" aria-hidden="true" />}
              </OfferCta>
              <p className="text-xs text-ink-500">{ot("disclosure", { partner: offer.partnerName })}</p>
            </div>
          )}
        </div>
      </div>
      <div className="flex flex-wrap items-center gap-2 pl-12 sm:pl-0">
        {r.status === "open" && r.type === "mfk" && r.autoManaged ? (
          <details className="group relative">
            <summary className={cn(buttonClasses("outline", "sm"), "cursor-pointer list-none [&::-webkit-details-marker]:hidden")}>
              <CircleCheck className="h-4 w-4" aria-hidden="true" />
              {t("markMfkDone")}
            </summary>
            <form action={completeReminderAction} className="mt-2 flex flex-wrap items-end gap-2 rounded-2xl border border-ink-200/70 bg-white p-3 shadow-lift sm:absolute sm:right-0 sm:z-10 sm:w-72">
              {hidden}
              <label className="w-full text-xs text-ink-600" htmlFor={`insp-${r.id}`}>
                {t("inspectionDate")}
              </label>
              <Input id={`insp-${r.id}`} type="date" name="inspectionDate" defaultValue={today} max={today} className="flex-1" required />
              <Button type="submit" size="sm">
                {c("save")}
              </Button>
            </form>
          </details>
        ) : r.status === "open" ? (
          <form action={completeReminderAction}>
            {hidden}
            <Button type="submit" variant="outline" size="sm">
              <CircleCheck className="h-4 w-4" aria-hidden="true" />
              {t("markDone")}
            </Button>
          </form>
        ) : (
          <form action={reopenReminderAction}>
            {hidden}
            <Button type="submit" variant="ghost" size="sm">
              <RotateCcw className="h-4 w-4" aria-hidden="true" />
              {t("reopen")}
            </Button>
          </form>
        )}
        <Link
          href={`/app/reminders/${r.id}/edit?returnTo=${encodeURIComponent(returnTo)}`}
          className={buttonClasses("ghost", "icon")}
          aria-label={c("edit")}
          title={c("edit")}
        >
          <Pencil className="h-4 w-4" aria-hidden="true" />
        </Link>
        {!r.autoManaged && (
          <form action={deleteReminderAction}>
            {hidden}
            <Button type="submit" variant="ghost" size="icon" aria-label={c("delete")} title={c("delete")}>
              <Trash2 className="h-4 w-4" aria-hidden="true" />
            </Button>
          </form>
        )}
      </div>
    </li>
  );
}
