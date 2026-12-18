import type { Metadata } from "next";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { Users } from "lucide-react";
import { Link } from "@/i18n/navigation";
import { requireUser } from "@/lib/session";
import { findInvite, normalizeEmail } from "@/lib/vehicles/access";
import { vehicleName } from "@/lib/vehicles/service";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Alert } from "@/components/ui/alert";
import { buttonClasses } from "@/components/ui/button";
import { acceptInviteAction } from "./actions";

const ERRORS = ["invalid", "wrongEmail", "own", "plan", "limit"] as const;

export async function generateMetadata({ params }: PageProps<"/[locale]/app/invite/[token]">): Promise<Metadata> {
  const { locale } = await params;
  const t = await getTranslations({ locale, namespace: "household" });
  return { title: t("inviteTitle"), robots: { index: false }, referrer: "no-referrer" };
}

/** Landing page of an invitation email: shows who shares which vehicle and lets the invited person accept. */
export default async function InvitePage({ params, searchParams }: PageProps<"/[locale]/app/invite/[token]">) {
  const { locale, token } = await params;
  setRequestLocale(locale);
  const user = await requireUser(locale);
  const t = await getTranslations("household");
  const vt = await getTranslations("vehicle");
  const sp = await searchParams;
  const errorParam = typeof sp.error === "string" ? sp.error : null;
  const error = (ERRORS as readonly string[]).includes(errorParam ?? "") ? (errorParam as (typeof ERRORS)[number]) : null;

  const invite = await findInvite(token);
  const problem =
    !invite ? "invalid" : invite.vehicle.userId === user.id ? "own" : normalizeEmail(user.email) !== invite.email ? "wrongEmail" : error;

  return (
    <Card className="mx-auto max-w-xl" data-testid="invite-page">
      <CardHeader>
        <CardTitle className="flex items-center gap-2">
          <Users className="h-[1.125rem] w-[1.125rem] text-brand-700" aria-hidden="true" />
          {t("inviteTitle")}
        </CardTitle>
      </CardHeader>
      <CardContent className="space-y-4 text-sm text-ink-700">
        {invite && (
          <p className="text-base text-ink-900" data-testid="invite-summary">
            {t("inviteSummary", { owner: invite.ownerName, vehicle: vehicleName(invite.vehicle, vt("unnamed")) })}
          </p>
        )}
        {problem ? (
          <Alert tone="warning" data-testid="invite-problem">
            {t(`acceptErrors.${problem}`, { email: invite?.email ?? "", current: user.email })}
          </Alert>
        ) : (
          <>
            <p>{t("inviteExplain")}</p>
            <form action={acceptInviteAction}>
              <input type="hidden" name="token" value={token} />
              <input type="hidden" name="locale" value={locale} />
              <button type="submit" className={buttonClasses("primary", "md")} data-testid="invite-accept">
                {t("accept")}
              </button>
            </form>
          </>
        )}
        <Link href="/app" className="inline-block text-sm font-medium text-brand-700 underline">
          {t("toDashboard")}
        </Link>
      </CardContent>
    </Card>
  );
}
