import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { Link } from "@/i18n/navigation";
import { buttonClasses } from "@/components/ui/button";
import { Container } from "@/components/site/section";
import { JsonLd } from "@/components/site/json-ld";
import { REGISTRATION_FIELDS, getField, localized } from "@/lib/registration/fields";
import { routing } from "@/i18n/routing";
import { pageMetadata } from "@/lib/seo";
import { appUrl } from "@/lib/utils";

export function generateStaticParams() {
  return routing.locales.flatMap((locale) => REGISTRATION_FIELDS.map((f) => ({ locale, nr: f.nr })));
}

export const dynamicParams = false;

export async function generateMetadata({ params }: PageProps<"/[locale]/guide/field/[nr]">): Promise<Metadata> {
  const { locale, nr } = await params;
  const field = getField(nr);
  if (!field) return {};
  const t = await getTranslations({ locale, namespace: "guide" });
  return pageMetadata({
    locale,
    path: `/guide/field/${nr}`,
    title: t("fieldPageTitle", { nr, label: localized(field.label, locale) }),
    description: localized(field.short, locale),
  });
}

export default async function FieldPage({ params }: PageProps<"/[locale]/guide/field/[nr]">) {
  const { locale, nr } = await params;
  setRequestLocale(locale);
  const field = getField(nr);
  if (!field) notFound();
  const t = await getTranslations("guide");
  const nav = await getTranslations("nav");
  const idx = REGISTRATION_FIELDS.findIndex((f) => f.nr === nr);
  const others = [REGISTRATION_FIELDS[idx - 1], REGISTRATION_FIELDS[idx + 1]].filter(Boolean);
  const label = localized(field.label, locale);

  const jsonLd = {
    "@context": "https://schema.org",
    "@type": "BreadcrumbList",
    itemListElement: [
      { "@type": "ListItem", position: 1, name: nav("guide"), item: appUrl(`/${locale}/guide`) },
      { "@type": "ListItem", position: 2, name: label, item: appUrl(`/${locale}/guide/field/${nr}`) },
    ],
  };

  return (
    <Container className="max-w-3xl py-14">
      <JsonLd data={jsonLd} />
      <nav aria-label="Breadcrumb" className="text-sm text-ink-500">
        <Link href="/guide" className="hover:text-ink-900">
          {nav("guide")}
        </Link>{" "}
        / {t("field", { nr })}
      </nav>
      <h1 className="mt-4 text-3xl font-bold tracking-tight">{t("fieldPageTitle", { nr, label })}</h1>
      <p className="mt-4 text-lg text-ink-700">{localized(field.short, locale)}</p>
      <div className="mt-6 space-y-4 rounded-3xl border border-ink-200/70 bg-white p-6 shadow-soft">
        <p className="leading-relaxed text-ink-700">{localized(field.explanation, locale)}</p>
        {(field.example || field.unit) && (
          <dl className="grid grid-cols-2 gap-4 border-t border-ink-100 pt-4 text-sm">
            {field.example && (
              <div>
                <dt className="text-ink-500">{t("example")}</dt>
                <dd className="font-mono font-medium">
                  {field.example}
                  {field.unit ? ` ${field.unit}` : ""}
                </dd>
              </div>
            )}
            {field.unit && (
              <div>
                <dt className="text-ink-500">{t("unit")}</dt>
                <dd className="font-medium">{field.unit}</dd>
              </div>
            )}
          </dl>
        )}
      </div>
      <p className="mt-4 text-sm text-ink-500">{t("notDocumentNote")}</p>
      <div className="mt-10 rounded-2xl bg-brand-50 p-6">
        <Link href="/register" className={buttonClasses("primary", "md", "h-auto min-h-10 whitespace-normal py-2 text-center")}>
          {t("scanCta")}
        </Link>
      </div>
      <section className="mt-10">
        <h2 className="mb-3 font-semibold">{t("otherFields")}</h2>
        <div className="flex flex-wrap gap-2">
          {others.map((f) => (
            <Link key={f.nr} href={`/guide/field/${f.nr}`} className={buttonClasses("outline", "sm")}>
              {f.nr} · {localized(f.label, locale)}
            </Link>
          ))}
          <Link href="/guide" className={buttonClasses("ghost", "sm")}>
            {t("allFields")}
          </Link>
        </div>
      </section>
    </Container>
  );
}
