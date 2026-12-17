import type { Metadata } from "next";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { BadgePercent, CreditCard, ShieldCheck, SlidersHorizontal } from "lucide-react";
import { Link } from "@/i18n/navigation";
import { Container, PageHeader } from "@/components/site/section";
import { pageMetadata } from "@/lib/seo";

export async function generateMetadata({ params }: PageProps<"/[locale]/how-we-earn">): Promise<Metadata> {
  const { locale } = await params;
  const t = await getTranslations({ locale, namespace: "howWeEarn" });
  return pageMetadata({ locale, path: "/how-we-earn", title: t("title"), description: t("subtitle") });
}

/** Public explanation of the business model, linked from the consent texts (docs/AFFILIATE.md 4.8). */
export default async function HowWeEarnPage({ params }: PageProps<"/[locale]/how-we-earn">) {
  const { locale } = await params;
  setRequestLocale(locale);
  const t = await getTranslations("howWeEarn");
  const link = (href: string) => {
    const RichLink = (chunks: React.ReactNode) => (
      <Link href={href} className="text-brand-700 underline">
        {chunks}
      </Link>
    );
    return RichLink;
  };
  const sections = [
    { icon: CreditCard, title: t("plansTitle"), body: t.rich("plansText", { pricing: link("/pricing") }) },
    { icon: BadgePercent, title: t("offersTitle"), body: t.rich("offersText") },
    { icon: ShieldCheck, title: t("dataTitle"), body: t.rich("dataText", { privacy: link("/privacy") }) },
    { icon: SlidersHorizontal, title: t("controlTitle"), body: t.rich("controlText", { settings: link("/app/settings#offers") }) },
  ];
  return (
    <>
      <PageHeader title={t("title")} subtitle={t("subtitle")} />
      <Container className="max-w-3xl space-y-6 pb-20">
        {sections.map((s) => (
          <section key={s.title} className="flex gap-4 rounded-3xl border border-ink-200/60 bg-white p-6 shadow-soft">
            <span className="flex size-10 shrink-0 items-center justify-center rounded-2xl bg-brand-50 text-brand-700" aria-hidden="true">
              <s.icon className="size-5" />
            </span>
            <div>
              <h2 className="text-lg font-semibold tracking-[-0.01em] text-ink-950">{s.title}</h2>
              <p className="mt-2 text-[0.9375rem] leading-relaxed text-ink-600">{s.body}</p>
            </div>
          </section>
        ))}
      </Container>
    </>
  );
}
