import type { Metadata } from "next";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { Container, PageHeader } from "@/components/site/section";
import { MfkCalculator } from "@/components/tools/mfk-calculator";
import { pageMetadata } from "@/lib/seo";

export async function generateMetadata({ params }: PageProps<"/[locale]/tools/mfk">): Promise<Metadata> {
  const { locale } = await params;
  const t = await getTranslations({ locale, namespace: "mfk" });
  return pageMetadata({ locale, path: "/tools/mfk", title: t("title"), description: t("intro").slice(0, 160) });
}

export default async function MfkPage({ params }: PageProps<"/[locale]/tools/mfk">) {
  const { locale } = await params;
  setRequestLocale(locale);
  const t = await getTranslations("mfk");
  return (
    <>
      <PageHeader title={t("title")} subtitle={t("intro")} className="max-w-4xl" />
      <Container className="max-w-4xl">
        <MfkCalculator />
      </Container>
    </>
  );
}
