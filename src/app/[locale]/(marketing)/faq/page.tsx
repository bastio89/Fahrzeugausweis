import type { Metadata } from "next";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { Container, PageHeader } from "@/components/site/section";
import { FaqList } from "@/components/marketing/faq-list";
import { JsonLd } from "@/components/site/json-ld";
import { FAQ_CATEGORIES, faqItems } from "@/content/faq";
import { localized } from "@/lib/registration/fields";
import { pageMetadata } from "@/lib/seo";

export async function generateMetadata({ params }: PageProps<"/[locale]/faq">): Promise<Metadata> {
  const { locale } = await params;
  const t = await getTranslations({ locale, namespace: "faq" });
  return pageMetadata({ locale, path: "/faq", title: t("title"), description: t("subtitle") });
}

export default async function FaqPage({ params }: PageProps<"/[locale]/faq">) {
  const { locale } = await params;
  setRequestLocale(locale);
  const t = await getTranslations("faq");
  const jsonLd = {
    "@context": "https://schema.org",
    "@type": "FAQPage",
    mainEntity: faqItems().map((f) => ({
      "@type": "Question",
      name: localized(f.q, locale),
      acceptedAnswer: { "@type": "Answer", text: localized(f.a, locale) },
    })),
  };
  return (
    <>
      <JsonLd data={jsonLd} />
      <PageHeader title={t("title")} subtitle={t("subtitle")} />
      <Container className="max-w-3xl space-y-12 pb-12">
        {(Object.keys(FAQ_CATEGORIES) as (keyof typeof FAQ_CATEGORIES)[]).map((cat) => (
          <section key={cat}>
            <h2 className="mb-4 text-[1.375rem] font-semibold tracking-[-0.02em] text-ink-950">{localized(FAQ_CATEGORIES[cat], locale)}</h2>
            <FaqList items={faqItems().filter((f) => f.category === cat)} locale={locale} />
          </section>
        ))}
      </Container>
    </>
  );
}
