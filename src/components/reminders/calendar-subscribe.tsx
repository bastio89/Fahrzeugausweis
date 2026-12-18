import { getTranslations } from "next-intl/server";
import { CalendarPlus } from "lucide-react";
import { brand } from "@/config/brand";
import { calendarFeedAction } from "@/app/[locale]/app/reminders/actions";
import { feedUrl } from "@/lib/calendar/feed";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { buttonClasses } from "@/components/ui/button";
import { ConfirmButton } from "@/components/ui/confirm-button";
import { CopyField } from "@/components/ui/copy-field";

/**
 * Calendar subscription (ICS): the open reminders appear in Apple, Google or Outlook
 * calendars and stay up to date there.
 */
export async function CalendarSubscribe({ token, locale }: { token: string | null; locale: string }) {
  const t = await getTranslations("calendar");
  const hidden = (op: string) => (
    <>
      <input type="hidden" name="op" value={op} />
      <input type="hidden" name="locale" value={locale} />
    </>
  );

  const url = token ? feedUrl(token) : "";
  const webcal = url.replace(/^https?:\/\//, "webcal://");
  const name = t("calendarName", { brand: brand.name });
  const links = [
    { label: t("apple"), href: webcal },
    { label: t("google"), href: `https://calendar.google.com/calendar/render?cid=${encodeURIComponent(webcal)}` },
    { label: t("outlook"), href: `https://outlook.live.com/calendar/0/addfromweb?url=${encodeURIComponent(url)}&name=${encodeURIComponent(name)}` },
  ];

  return (
    <Card data-testid="calendar-subscribe">
      <CardHeader>
        <CardTitle className="flex items-center gap-2 text-base">
          <CalendarPlus className="h-[1.125rem] w-[1.125rem] text-brand-700" aria-hidden="true" />
          {t("title")}
        </CardTitle>
      </CardHeader>
      <CardContent className="space-y-3 text-sm text-ink-700">
        <p>{t("intro")}</p>
        {!token ? (
          <form action={calendarFeedAction}>
            {hidden("create")}
            <button type="submit" className={buttonClasses("outline", "sm")}>
              {t("enable")}
            </button>
          </form>
        ) : (
          <>
            <ul className="flex flex-wrap gap-2">
              {links.map((l) => (
                <li key={l.label}>
                  <a href={l.href} target={l.href.startsWith("webcal:") ? undefined : "_blank"} rel="noopener noreferrer" className={buttonClasses("outline", "sm")}>
                    {l.label}
                  </a>
                </li>
              ))}
            </ul>
            <CopyField value={url} label={t("urlLabel")} copyLabel={t("copy")} copiedLabel={t("copied")} />
            <p className="text-xs leading-relaxed text-ink-500">{t("secretNote")}</p>
            <div className="flex flex-wrap gap-x-4 gap-y-1">
              <form action={calendarFeedAction}>
                {hidden("reset")}
                <ConfirmButton message={t("resetConfirm")} className="text-sm font-medium text-brand-700 underline">
                  {t("reset")}
                </ConfirmButton>
              </form>
              <form action={calendarFeedAction}>
                {hidden("delete")}
                <ConfirmButton message={t("disableConfirm")} className="text-sm font-medium text-ink-600 underline">
                  {t("disable")}
                </ConfirmButton>
              </form>
            </div>
          </>
        )}
      </CardContent>
    </Card>
  );
}
