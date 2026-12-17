import type { Metadata } from "next";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { Link } from "@/i18n/navigation";
import { Container, PageHeader } from "@/components/site/section";
import { buttonClasses } from "@/components/ui/button";

export async function generateMetadata({ params }: PageProps<"/[locale]/offers/unsubscribed">): Promise<Metadata> {
  const { locale } = await params;
  const t = await getTranslations({ locale, namespace: "offers" });
  return { title: t("unsubscribedTitle"), robots: { index: false } };
}

/** Landing page of the unsubscribe link in offer e-mails. */
export default async function UnsubscribedPage({ params, searchParams }: PageProps<"/[locale]/offers/unsubscribed">) {
  const { locale } = await params;
  setRequestLocale(locale);
  const invalid = (await searchParams).invalid === "1";
  const t = await getTranslations("offers");
  return (
    <>
      <PageHeader title={invalid ? t("unsubscribeInvalidTitle") : t("unsubscribedTitle")} subtitle={invalid ? t("unsubscribeInvalidText") : t("unsubscribedText")} />
      <Container className="max-w-xl pb-20 text-center">
        <Link href="/app/settings#offers" className={buttonClasses("outline", "md")}>
          {t("unsubscribedSettings")}
        </Link>
      </Container>
    </>
  );
}
