import type { Metadata } from "next";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { ExternalLink } from "lucide-react";
import { Link } from "@/i18n/navigation";
import { Container, PageHeader } from "@/components/site/section";
import { Badge } from "@/components/ui/badge";
import { buttonClasses } from "@/components/ui/button";
import { VehicleTaxCalculator, type TaxCalculatorInitial } from "@/components/tools/vehicle-tax-calculator";
import { SWISS_CANTONS } from "@/lib/registration/fields";
import { TAX_BASIS, TCS_BOOKLET_URL, cantonName, isCanton } from "@/lib/tax/cantons";
import { DRIVES, EFFICIENCY_CLASSES, isCalculated, type Drive, type Efficiency } from "@/lib/tax/compute";
import { pageMetadata } from "@/lib/seo";
import { todayIso } from "@/lib/utils";

export async function generateMetadata({ params }: PageProps<"/[locale]/tools/vehicle-tax">): Promise<Metadata> {
  const { locale } = await params;
  const t = await getTranslations({ locale, namespace: "tax" });
  return pageMetadata({ locale, path: "/tools/vehicle-tax", title: t("title"), description: t("intro") });
}

const param = (v: string | string[] | undefined) => (typeof v === "string" ? v.slice(0, 12) : undefined);
const numeric = (v: string | string[] | undefined) => {
  const s = param(v);
  return s && /^\d+([.,]\d+)?$/.test(s) ? s : undefined;
};

export default async function VehicleTaxPage({ params, searchParams }: PageProps<"/[locale]/tools/vehicle-tax">) {
  const { locale } = await params;
  setRequestLocale(locale);
  const sp = await searchParams;
  const t = await getTranslations("tax");
  const taxYear = Number(todayIso().slice(0, 4));

  const canton = param(sp.canton)?.toUpperCase();
  const drive = param(sp.drive);
  const eff = param(sp.eff)?.toUpperCase();
  const first = param(sp.first);
  const initial: TaxCalculatorInitial = {
    canton: isCanton(canton) ? canton : undefined,
    drive: (DRIVES as readonly string[]).includes(drive ?? "") ? (drive as Drive) : undefined,
    displacementCcm: numeric(sp.ccm),
    grossWeightKg: numeric(sp.kg),
    curbWeightKg: numeric(sp.curb),
    powerKw: numeric(sp.kw),
    co2: numeric(sp.co2),
    efficiency: (EFFICIENCY_CLASSES as readonly string[]).includes(eff ?? "") ? (eff as Efficiency) : undefined,
    firstYear: first && /^\d{4}$/.test(first) ? first : undefined,
  };
  const cantons = [...SWISS_CANTONS].sort((a, b) => cantonName(a, locale).localeCompare(cantonName(b, locale), locale));

  return (
    <>
      <PageHeader title={t("title")} subtitle={t("intro")} />
      <Container className="max-w-5xl space-y-12">
        {/* Remount when a canton link below changes the query. */}
        <VehicleTaxCalculator key={JSON.stringify(initial)} initial={initial} taxYear={taxYear} />

        <section aria-labelledby="tax-cantons">
          <h2 id="tax-cantons" className="text-xl font-semibold tracking-tight text-ink-950">
            {t("overviewTitle")}
          </h2>
          <p className="mt-2 max-w-3xl text-sm text-ink-600">{t("overviewIntro")}</p>
          <ul className="mt-5 grid gap-x-6 gap-y-1 sm:grid-cols-2 lg:grid-cols-3" data-testid="tax-cantons">
            {cantons.map((c) => (
              <li key={c}>
                <Link
                  href={`/tools/vehicle-tax?canton=${c}#rechner`}
                  className="flex items-center justify-between gap-3 rounded-xl px-3 py-2 text-sm hover:bg-ink-50"
                >
                  <span className="min-w-0">
                    <span className="block font-medium text-ink-900">{cantonName(c, locale)}</span>
                    <span className="block text-xs text-ink-500">{t(`basis.${TAX_BASIS[c]}`)}</span>
                  </span>
                  {isCalculated(c) && <Badge tone="brand">{t("calculatedBadge")}</Badge>}
                </Link>
              </li>
            ))}
          </ul>
          <p className="mt-4 text-xs text-ink-500">
            {t("overviewSource")}{" "}
            <a href={TCS_BOOKLET_URL} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-1 underline hover:text-ink-800">
              {t("tcsBooklet")}
              <ExternalLink className="h-3 w-3" aria-hidden="true" />
            </a>
          </p>
        </section>

        <div className="rounded-2xl bg-brand-50 p-6">
          <p className="text-sm text-ink-700">{t("appHint")}</p>
          <Link href="/register" className={buttonClasses("primary", "md", "mt-4 h-auto min-h-10 whitespace-normal py-2 text-center")}>
            {t("appCta")}
          </Link>
        </div>
      </Container>
    </>
  );
}
