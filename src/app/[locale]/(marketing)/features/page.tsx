import type { Metadata } from "next";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { Link } from "@/i18n/navigation";
import { buttonClasses } from "@/components/ui/button";
import { Container, PageHeader } from "@/components/site/section";
import { FEATURES } from "@/content/features";
import { pageMetadata } from "@/lib/seo";

export async function generateMetadata({ params }: PageProps<"/[locale]/features">): Promise<Metadata> {
  const { locale } = await params;
  const t = await getTranslations({ locale, namespace: "features" });
  return pageMetadata({ locale, path: "/features", title: t("title"), description: t("subtitle") });
}

export default async function FeaturesPage({ params }: PageProps<"/[locale]/features">) {
  const { locale } = await params;
  setRequestLocale(locale);
  const t = await getTranslations("features");
  const nav = await getTranslations("nav");
  return (
    <>
      <PageHeader title={t("title")} subtitle={t("subtitle")} />
      <Container>
        <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
          {FEATURES.map(({ key, icon: Icon }) => (
            <section key={key} className="rounded-2xl border border-ink-200 bg-white p-6 shadow-sm">
              <span className="inline-flex rounded-xl bg-brand-50 p-2.5 text-brand-700">
                <Icon className="h-6 w-6" aria-hidden="true" />
              </span>
              <h2 className="mt-4 text-lg font-semibold">{t(`${key}Title`)}</h2>
              <p className="mt-2 text-ink-600">{t(`${key}Text`)}</p>
            </section>
          ))}
        </div>
        <section className="mt-10 rounded-2xl border border-dashed border-ink-300 bg-white p-6">
          <h2 className="text-lg font-semibold">{t("comingTitle")}</h2>
          <p className="mt-2 text-ink-600">{t("comingText")}</p>
        </section>
        <div className="mt-12 text-center">
          <Link href="/register" className={buttonClasses("primary", "lg")}>
            {nav("register")}
          </Link>
        </div>
      </Container>
    </>
  );
}
