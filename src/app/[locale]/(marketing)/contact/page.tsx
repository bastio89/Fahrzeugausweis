import type { Metadata } from "next";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { Mail } from "lucide-react";
import { Container, PageHeader } from "@/components/site/section";
import { brand } from "@/config/brand";
import { pageMetadata } from "@/lib/seo";
import { ContactForm } from "./contact-form";

export async function generateMetadata({ params }: PageProps<"/[locale]/contact">): Promise<Metadata> {
  const { locale } = await params;
  const t = await getTranslations({ locale, namespace: "contact" });
  return pageMetadata({ locale, path: "/contact", title: t("title"), description: t("subtitle") });
}

export default async function ContactPage({ params }: PageProps<"/[locale]/contact">) {
  const { locale } = await params;
  setRequestLocale(locale);
  const t = await getTranslations("contact");
  return (
    <>
      <PageHeader title={t("title")} subtitle={t("subtitle")} />
      <Container className="max-w-xl space-y-6">
        <ContactForm />
        <p className="flex items-center justify-center gap-2 text-sm text-ink-600">
          <Mail className="h-4 w-4" aria-hidden="true" />
          <a href={`mailto:${brand.supportEmail}`} className="hover:underline">
            {brand.supportEmail}
          </a>
        </p>
      </Container>
    </>
  );
}
