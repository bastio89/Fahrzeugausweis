import type { Metadata } from "next";
import { getTranslations, setRequestLocale } from "next-intl/server";
import Image from "next/image";
import { Link } from "@/i18n/navigation";
import { buttonClasses } from "@/components/ui/button";
import { Container, PageHeader } from "@/components/site/section";
import { FEATURES } from "@/content/features";
import { pageMetadata } from "@/lib/seo";

/** Glass illustrations for the features that have one. */
const GLASS: Record<string, string> = {
  scan: "/media/icon-scan.webp",
  garage: "/media/icon-key.webp",
  reminders: "/media/icon-bell.webp",
  documents: "/media/icon-docs.webp",
  costs: "/media/icon-costs.webp",
  privacy: "/media/icon-shield.webp",
};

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
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3 lg:gap-5">
          {FEATURES.map(({ key, icon: Icon }) => (
            <section key={key} className="reveal rounded-[1.75rem] border border-ink-200/60 bg-white p-6 shadow-soft sm:p-7">
              {GLASS[key] ? (
                <Image src={GLASS[key]} alt="" width={80} height={80} className="h-16 w-16 object-contain" />
              ) : (
                <span className="inline-flex h-16 w-16 items-center justify-center">
                  <span className="inline-flex h-12 w-12 items-center justify-center rounded-2xl bg-[linear-gradient(160deg,#34cfae,#0a7565)] text-white shadow-[0_10px_20px_-10px_rgb(10_117_101/0.9)]">
                    <Icon className="h-6 w-6" aria-hidden="true" />
                  </span>
                </span>
              )}
              <h2 className="mt-4 text-lg font-semibold tracking-[-0.015em] text-ink-950">{t(`${key}Title`)}</h2>
              <p className="mt-2 leading-relaxed text-ink-600">{t(`${key}Text`)}</p>
            </section>
          ))}
        </div>
        <section className="mt-5 rounded-[1.75rem] bg-night-900 p-6 text-white sm:p-8">
          <h2 className="text-lg font-semibold tracking-[-0.015em]">{t("comingTitle")}</h2>
          <p className="mt-2 max-w-3xl leading-relaxed text-white/70">{t("comingText")}</p>
        </section>
        <div className="mt-12 pb-8 text-center">
          <Link href="/register" className={buttonClasses("primary", "lg")}>
            {nav("register")}
          </Link>
        </div>
      </Container>
    </>
  );
}
