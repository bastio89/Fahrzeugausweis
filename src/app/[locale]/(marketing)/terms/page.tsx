import type { Metadata } from "next";
import { setRequestLocale } from "next-intl/server";
import { LegalDocView } from "@/components/marketing/legal-doc";
import { termsDoc } from "@/content/legal";
import { localized } from "@/lib/registration/fields";
import { pageMetadata } from "@/lib/seo";

export async function generateMetadata({ params }: PageProps<"/[locale]/terms">): Promise<Metadata> {
  const { locale } = await params;
  const title = localized(termsDoc().title, locale);
  return pageMetadata({ locale, path: "/terms", title, description: title });
}

export default async function Page({ params }: PageProps<"/[locale]/terms">) {
  const { locale } = await params;
  setRequestLocale(locale);
  return <LegalDocView doc={termsDoc()} locale={locale} />;
}
