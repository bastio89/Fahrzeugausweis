import type { Metadata } from "next";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { Link } from "@/i18n/navigation";
import { buttonClasses } from "@/components/ui/button";
import { Alert } from "@/components/ui/alert";
import { Container, PageHeader } from "@/components/site/section";
import { SampleDocument } from "@/components/guide/sample-document";
import { sampleFields } from "@/components/guide/sample-fields";
import { HOLDER_FIELDS, VEHICLE_FIELDS, localized } from "@/lib/registration/fields";
import { pageMetadata } from "@/lib/seo";

export async function generateMetadata({ params }: PageProps<"/[locale]/guide">): Promise<Metadata> {
  const { locale } = await params;
  const t = await getTranslations({ locale, namespace: "guide" });
  return pageMetadata({ locale, path: "/guide", title: t("title"), description: t("intro").slice(0, 160) });
}

export default async function GuidePage({ params }: PageProps<"/[locale]/guide">) {
  const { locale } = await params;
  setRequestLocale(locale);
  const t = await getTranslations("guide");

  const list = (title: string, fields: typeof VEHICLE_FIELDS) => (
    <section>
      <h3 className="mb-3 text-lg font-semibold">{title}</h3>
      <ul className="divide-y divide-ink-100 overflow-hidden rounded-3xl border border-ink-200/70 bg-white shadow-soft">
        {fields.map((f) => (
          <li key={f.nr}>
            <Link href={`/guide/field/${f.nr}`} className="flex gap-4 p-4 hover:bg-ink-50">
              <span className="w-14 shrink-0 font-mono text-sm font-semibold text-brand-700">{f.nr}</span>
              <span>
                <span className="block font-medium text-ink-900">{localized(f.label, locale)}</span>
                <span className="block text-sm text-ink-600">{localized(f.short, locale)}</span>
              </span>
            </Link>
          </li>
        ))}
      </ul>
    </section>
  );

  return (
    <>
      <PageHeader title={t("title")} subtitle={t("intro")} className="max-w-4xl" />
      <Container className="space-y-12">
        <SampleDocument
          fields={sampleFields(locale)}
          watermark={t("sample").split(" ")[0]}
          holderTitle={t("holderSide")}
          vehicleTitle={t("vehicleSide")}
          fieldLabel={t("field", { nr: "{nr}" })}
          moreLabel={t("moreAbout", { nr: "{nr}" })}
          selectLabel={t("selectField")}
        />
        <Alert tone="info">{t("privacyTip")}</Alert>
        <div>
          <h2 className="mb-2 text-2xl font-bold">{t("allFields")}</h2>
          <p className="mb-6 text-sm text-ink-500">{t("numberingNote")}</p>
          <div className="grid gap-8 lg:grid-cols-2">
            {list(t("vehicleSide"), VEHICLE_FIELDS)}
            {list(t("holderSide"), HOLDER_FIELDS)}
          </div>
        </div>
        <p className="text-sm text-ink-500">{t("notDocumentNote")}</p>
        <div className="text-center">
          <Link href="/register" className={buttonClasses("primary", "lg", "h-auto min-h-12 whitespace-normal py-3 text-center")}>
            {t("scanCta")}
          </Link>
        </div>
      </Container>
    </>
  );
}
