import type { Metadata } from "next";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { Container, PageHeader } from "@/components/site/section";
import { KwPsConverter } from "@/components/tools/kw-ps-converter";
import { pageMetadata } from "@/lib/seo";

export async function generateMetadata({ params }: PageProps<"/[locale]/tools/kw-ps">): Promise<Metadata> {
  const { locale } = await params;
  const t = await getTranslations({ locale, namespace: "kwps" });
  return pageMetadata({ locale, path: "/tools/kw-ps", title: t("title"), description: t("intro") });
}

export default async function KwPsPage({ params }: PageProps<"/[locale]/tools/kw-ps">) {
  const { locale } = await params;
  setRequestLocale(locale);
  const t = await getTranslations("kwps");
  return (
    <>
      <PageHeader title={t("title")} subtitle={t("intro")} />
      <Container className="max-w-2xl">
        <KwPsConverter />
      </Container>
    </>
  );
}
