import type { Metadata } from "next";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { Mail, Zap } from "lucide-react";
import { Container, PageHeader } from "@/components/site/section";
import { brand } from "@/config/brand";
import { pageMetadata } from "@/lib/seo";
import { getLimits } from "@/lib/limits";
import { getSession } from "@/lib/session";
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
  // Logged in: prefill and, with Pro, say that the request is handled first.
  const session = await getSession();
  const priority = session ? (await getLimits(session.user.id)).limits.prioritySupport : false;
  return (
    <>
      <PageHeader title={t("title")} subtitle={t("subtitle")} />
      <Container className="max-w-xl space-y-6">
        {priority && (
          <p className="flex items-start gap-2.5 rounded-2xl border border-brand-100 bg-brand-50 px-4 py-3 text-sm text-brand-900" data-testid="contact-priority">
            <Zap className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
            {t("priorityNote")}
          </p>
        )}
        <ContactForm defaults={session ? { name: session.user.name, email: session.user.email } : undefined} />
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
