import type { Metadata } from "next";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { Container, PageHeader } from "@/components/site/section";
import { PricingTable } from "@/components/marketing/pricing-table";
import { FaqList } from "@/components/marketing/faq-list";
import { Alert } from "@/components/ui/alert";
import { faqItems } from "@/content/faq";
import { isBeta } from "@/lib/billing/mode";
import { pageMetadata } from "@/lib/seo";

export async function generateMetadata({ params }: PageProps<"/[locale]/pricing">): Promise<Metadata> {
  const { locale } = await params;
  const t = await getTranslations({ locale, namespace: "pricing" });
  return pageMetadata({ locale, path: "/pricing", title: t("title"), description: t("subtitle") });
}

export default async function PricingPage({ params }: PageProps<"/[locale]/pricing">) {
  const { locale } = await params;
  setRequestLocale(locale);
  const t = await getTranslations("pricing");
  const beta = isBeta();
  return (
    <>
      <PageHeader title={t("title")} subtitle={t("subtitle")} />
      <Container>
        {beta && (
          <Alert className="mx-auto mb-10 max-w-3xl" data-testid="beta-pricing">
            {t("betaNote")}
          </Alert>
        )}
        <PricingTable beta={beta} />
        <section className="mx-auto mt-20 max-w-3xl">
          <h2 className="mb-6 text-title text-ink-950">{t("faqTitle")}</h2>
          <FaqList items={faqItems().filter((f) => f.category === "billing")} locale={locale} />
        </section>
      </Container>
    </>
  );
}
