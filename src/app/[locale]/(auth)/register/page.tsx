import type { Metadata } from "next";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { redirect } from "@/i18n/navigation";
import { getSession } from "@/lib/session";
import { isPlanId } from "@/lib/plans";
import { RegisterForm } from "./register-form";

export async function generateMetadata({ params }: PageProps<"/[locale]/register">): Promise<Metadata> {
  const { locale } = await params;
  const t = await getTranslations({ locale, namespace: "auth" });
  return { title: t("registerTitle") };
}

export default async function RegisterPage({ params, searchParams }: PageProps<"/[locale]/register">) {
  const { locale } = await params;
  setRequestLocale(locale);
  if (await getSession()) redirect({ href: "/app", locale });
  const sp = await searchParams;
  const plan = typeof sp.plan === "string" && isPlanId(sp.plan) && sp.plan !== "free" ? sp.plan : null;
  const interval = sp.interval === "month" ? "month" : "year";
  const callbackURL = plan ? `/${locale}/app/settings?upgrade=${plan}&interval=${interval}` : `/${locale}/app`;
  return <RegisterForm callbackURL={callbackURL} />;
}
