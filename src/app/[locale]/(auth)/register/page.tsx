import type { Metadata } from "next";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { redirect } from "@/i18n/navigation";
import { getSession } from "@/lib/session";
import { isPlanId } from "@/lib/plans";
import { offersEnabled } from "@/lib/offers/config";
import { AuthCard } from "@/components/auth/auth-card";
import { Alert } from "@/components/ui/alert";
import { emailReady } from "@/lib/email";
import { RegisterForm } from "./register-form";

export async function generateMetadata({ params }: PageProps<"/[locale]/register">): Promise<Metadata> {
  const { locale } = await params;
  const t = await getTranslations({ locale, namespace: "auth" });
  return { title: t("registerTitle") };
}

export default async function RegisterPage({ params, searchParams }: PageProps<"/[locale]/register">) {
  const { locale } = await params;
  setRequestLocale(locale);
  const sp = await searchParams;
  const plan = typeof sp.plan === "string" && isPlanId(sp.plan) && sp.plan !== "free" ? sp.plan : null;
  const interval = sp.interval === "month" ? "month" : "year";
  const target = plan ? `/app/settings?upgrade=${plan}&interval=${interval}#billing` : "/app";
  // Already signed in (e.g. "Plus wählen" on the pricing page): straight to the plan choice.
  if (await getSession()) redirect({ href: target, locale });
  // Without email delivery nobody could confirm their address: say so instead of a dead end.
  if (!emailReady()) {
    const t = await getTranslations("auth");
    return (
      <AuthCard title={t("registerTitle")}>
        <Alert tone="warning" data-testid="register-closed">
          {t("registerClosed")}
        </Alert>
      </AuthCard>
    );
  }
  const callbackURL = `/${locale}${target}`;
  return <RegisterForm callbackURL={callbackURL} offersConsent={offersEnabled()} />;
}
