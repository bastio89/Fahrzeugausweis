import type { Metadata } from "next";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { safeNext } from "@/components/auth/errors";
import { TwoFactorForm } from "./two-factor-form";

export async function generateMetadata({ params }: PageProps<"/[locale]/two-factor">): Promise<Metadata> {
  const { locale } = await params;
  const t = await getTranslations({ locale, namespace: "auth" });
  return { title: t("twoFactorTitle") };
}

export default async function TwoFactorPage({ params, searchParams }: PageProps<"/[locale]/two-factor">) {
  const { locale } = await params;
  setRequestLocale(locale);
  const sp = await searchParams;
  return <TwoFactorForm next={safeNext(typeof sp.next === "string" ? sp.next : null, locale)} />;
}
