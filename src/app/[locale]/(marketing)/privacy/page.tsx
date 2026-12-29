import type { Metadata } from "next";
import { setRequestLocale } from "next-intl/server";
import { LegalDocView } from "@/components/marketing/legal-doc";
import { privacyDoc } from "@/content/legal";
import { localized } from "@/lib/registration/fields";
import { pageMetadata } from "@/lib/seo";

export async function generateMetadata({ params }: PageProps<"/[locale]/privacy">): Promise<Metadata> {
  const { locale } = await params;
  const title = localized(privacyDoc().title, locale);
  return pageMetadata({ locale, path: "/privacy", title, description: title });
}

export default async function Page({ params }: PageProps<"/[locale]/privacy">) {
  const { locale } = await params;
  setRequestLocale(locale);
  return <LegalDocView doc={privacyDoc()} locale={locale} />;
}
