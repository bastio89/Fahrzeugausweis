import type { Metadata } from "next";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { requireUser } from "@/lib/session";
import { PageTitle } from "@/components/app/page-title";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { ProfileForm, PreferencesForm, OffersForm, DeleteAccountForm } from "./forms";
import { Link } from "@/i18n/navigation";
import { isDataSharingMode, offersEnabled } from "@/lib/offers/config";
import { formatDate } from "@/lib/utils";
import { LanguageSetting } from "./language-setting";
import { PasswordForm } from "./password-form";
import { TwoFactorSection } from "./two-factor";
import { buttonClasses } from "@/components/ui/button";
import { PushToggle } from "@/components/reminders/push-toggle";
import { isPushConfigured } from "@/lib/push";
import { BillingSection, billingParams } from "./billing-section";
import { getLimits } from "@/lib/limits";

export async function generateMetadata({ params }: PageProps<"/[locale]/app/settings">): Promise<Metadata> {
  const { locale } = await params;
  const t = await getTranslations({ locale, namespace: "settings" });
  return { title: t("title") };
}

const exportButton = "max-sm:h-auto max-sm:min-h-11 max-sm:w-full max-sm:py-2.5 max-sm:text-center max-sm:whitespace-normal";

export default async function SettingsPage({ params, searchParams }: PageProps<"/[locale]/app/settings">) {
  const { locale } = await params;
  const sp = await searchParams;
  setRequestLocale(locale);
  const user = await requireUser(locale);
  const t = await getTranslations("settings");
  const c = await getTranslations("common");
  const { limits } = await getLimits(user.id);

  return (
    <div className="max-w-3xl space-y-6">
      <PageTitle title={t("title")} />
      <Card id="profile">
        <CardHeader>
          <CardTitle>{t("profile")}</CardTitle>
        </CardHeader>
        <CardContent>
          <ProfileForm name={user.name} email={user.email} />
        </CardContent>
      </Card>

      <Card id="language">
        <CardHeader>
          <CardTitle>{c("language")}</CardTitle>
        </CardHeader>
        <CardContent>
          <LanguageSetting />
        </CardContent>
      </Card>

      <Card id="security">
        <CardHeader>
          <CardTitle>{t("security")}</CardTitle>
        </CardHeader>
        <CardContent className="space-y-8">
          <PasswordForm />
          <TwoFactorSection enabled={!!user.twoFactorEnabled} />
        </CardContent>
      </Card>

      <BillingSection userId={user.id} locale={locale} params={billingParams(sp)} />

      <Card id="preferences">
        <CardHeader>
          <CardTitle>
            {t("notifications")} · {t("privacy")}
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-5">
          <PreferencesForm
            emailReminders={user.emailReminders}
            pushReminders={user.pushReminders}
            storeHolderData={user.storeHolderData}
            keepScanImages={user.keepScanImages}
          />
          <div className="border-t border-ink-100 pt-4">
            <PushToggle publicKey={isPushConfigured() ? process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY! : null} />
          </div>
        </CardContent>
      </Card>

      {offersEnabled() && (
        <Card id="offers">
          <CardHeader>
            <CardTitle>{t("offers")}</CardTitle>
            <CardDescription>
              {t.rich("offersIntro", {
                more: (chunks) => (
                  <Link href="/how-we-earn" className="text-brand-700 underline">
                    {chunks}
                  </Link>
                ),
              })}
            </CardDescription>
          </CardHeader>
          <CardContent>
            <OffersForm
              offersInApp={user.offersInApp}
              offersEmail={user.offersEmail}
              offersEmailConsentAt={user.offersEmailConsentAt ? formatDate(user.offersEmailConsentAt, locale) : null}
              offersDataSharing={isDataSharingMode(user.offersDataSharing) ? user.offersDataSharing : "ask"}
            />
          </CardContent>
        </Card>
      )}

      <Card id="support">
        <CardHeader>
          <CardTitle>{t("support")}</CardTitle>
          <CardDescription>{limits.prioritySupport ? t("supportPriority") : t("supportText")}</CardDescription>
        </CardHeader>
        <CardContent className="flex flex-wrap gap-3">
          <Link href="/contact" className={buttonClasses("outline", "md")}>
            {t("supportContact")}
          </Link>
          <Link href="/faq" className={buttonClasses("ghost", "md")}>
            {t("supportFaq")}
          </Link>
        </CardContent>
      </Card>

      <Card id="data">
        <CardHeader>
          <CardTitle>{t("data")}</CardTitle>
        </CardHeader>
        <CardContent className="space-y-6">
          {/* On phones the labels may wrap ("Exporter coûts et carnet de carburant (CSV)" is longer than the screen) */}
          <div className="flex flex-wrap gap-3">
            <a href="/api/export" className={buttonClasses("outline", "md", exportButton)} download>
              {t("export")}
            </a>
            <a href="/api/export?format=csv" className={buttonClasses("outline", "md", exportButton)} download>
              {t("exportCsv")}
            </a>
          </div>
          <DeleteAccountForm locale={locale} />
        </CardContent>
      </Card>
    </div>
  );
}
