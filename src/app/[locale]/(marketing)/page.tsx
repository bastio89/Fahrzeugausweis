import type { Metadata } from "next";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { BellRing, CalendarClock, Check, Languages, MapPin, ShieldCheck, Sparkles } from "lucide-react";
import { Link } from "@/i18n/navigation";
import { buttonClasses } from "@/components/ui/button";
import { Container } from "@/components/site/section";
import { JsonLd } from "@/components/site/json-ld";
import { SampleDocument } from "@/components/guide/sample-document";
import { sampleFields } from "@/components/guide/sample-fields";
import { FEATURES } from "@/content/features";
import { PLANS } from "@/lib/plans";
import { brand } from "@/config/brand";
import { appUrl, formatChf } from "@/lib/utils";
import { pageMetadata } from "@/lib/seo";

export async function generateMetadata({ params }: PageProps<"/[locale]">): Promise<Metadata> {
  const { locale } = await params;
  const t = await getTranslations({ locale, namespace: "meta" });
  return { ...pageMetadata({ locale, path: "", title: t("title"), description: t("description") }), title: { absolute: t("title") } };
}

export default async function HomePage({ params }: PageProps<"/[locale]">) {
  const { locale } = await params;
  setRequestLocale(locale);
  const t = await getTranslations("home");
  const f = await getTranslations("features");
  const g = await getTranslations("guide");
  const meta = await getTranslations("meta");

  const jsonLd = {
    "@context": "https://schema.org",
    "@type": "SoftwareApplication",
    name: brand.name,
    applicationCategory: "LifestyleApplication",
    operatingSystem: "Web, iOS, Android",
    description: meta("description"),
    url: appUrl(`/${locale}`),
    inLanguage: ["de-CH", "fr-CH", "it-CH"],
    offers: [
      { "@type": "Offer", name: "Free", price: "0", priceCurrency: "CHF" },
      { "@type": "Offer", name: "Plus", price: PLANS.plus.priceMonthly.toFixed(2), priceCurrency: "CHF" },
      { "@type": "Offer", name: "Pro", price: PLANS.pro.priceMonthly.toFixed(2), priceCurrency: "CHF" },
    ],
  };

  const trust = [
    { icon: MapPin, text: t("trustData") },
    { icon: ShieldCheck, text: t("trustPrivacy") },
    { icon: Languages, text: t("trustLanguages") },
    { icon: Sparkles, text: t("trustFree") },
  ];

  const steps = [
    { n: 1, title: t("step1Title"), text: t("step1Text") },
    { n: 2, title: t("step2Title"), text: t("step2Text") },
    { n: 3, title: t("step3Title"), text: t("step3Text") },
  ];

  const reminders = [
    { label: t("reminderMfk"), tone: "bg-amber-100 text-amber-800", days: 24 },
    { label: t("reminderVignette"), tone: "bg-sky-100 text-sky-800", days: 15 },
    { label: t("reminderInsurance"), tone: "bg-violet-100 text-violet-800", days: 41 },
    { label: t("reminderTires"), tone: "bg-emerald-100 text-emerald-800", days: 63 },
  ];

  return (
    <>
      <JsonLd data={jsonLd} />
      {/* Hero */}
      <section className="relative overflow-hidden bg-gradient-to-b from-white to-ink-50">
        <Container className="grid items-center gap-12 py-16 lg:grid-cols-2 lg:py-24">
          <div>
            <p className="text-sm font-semibold text-brand-700">{t("eyebrow")}</p>
            <h1 className="mt-3 text-4xl font-bold tracking-tight text-ink-950 sm:text-5xl">{t("heroTitle")}</h1>
            <p className="mt-5 text-lg text-ink-600">{t("heroSubtitle")}</p>
            <div className="mt-8 flex flex-wrap gap-3">
              <Link href="/register" className={buttonClasses("primary", "lg")}>
                {t("heroCta")}
              </Link>
              <Link href="/guide" className={buttonClasses("outline", "lg")}>
                {t("heroSecondary")}
              </Link>
            </div>
            <ul className="mt-8 grid gap-2 text-sm text-ink-600 sm:grid-cols-2">
              {trust.map(({ icon: Icon, text }) => (
                <li key={text} className="flex items-center gap-2">
                  <Icon className="h-4 w-4 shrink-0 text-brand-700" aria-hidden="true" />
                  {text}
                </li>
              ))}
            </ul>
          </div>
          <div className="relative pb-12">
            <SampleDocument
              fields={sampleFields(locale)}
              watermark={g("sample").split(" ")[0]}
              holderTitle={g("holderSide")}
              vehicleTitle={g("vehicleSide")}
              fieldLabel={g("field", { nr: "{nr}" })}
              moreLabel={g("moreAbout", { nr: "{nr}" })}
              selectLabel={g("selectField")}
              interactive={false}
            />
            <div className="absolute bottom-0 left-4 right-4 rounded-xl border border-ink-200 bg-white p-4 shadow-lg sm:left-auto sm:w-72">
              <div className="flex items-start gap-3">
                <span className="rounded-lg bg-amber-100 p-2 text-amber-700">
                  <CalendarClock className="h-5 w-5" aria-hidden="true" />
                </span>
                <div>
                  <p className="text-sm font-semibold text-ink-900">{t("reminderMfk")}</p>
                  <p className="text-xs text-ink-500">VW Golf · ZH 123456</p>
                </div>
              </div>
            </div>
          </div>
        </Container>
      </section>

      {/* How it works */}
      <section className="py-20">
        <Container>
          <div className="mx-auto max-w-2xl text-center">
            <h2 className="text-3xl font-bold tracking-tight">{t("howTitle")}</h2>
            <p className="mt-3 text-ink-600">{t("howSubtitle")}</p>
          </div>
          <ol className="mt-12 grid gap-6 md:grid-cols-3">
            {steps.map((s) => (
              <li key={s.n} className="rounded-2xl border border-ink-200 bg-white p-6 shadow-sm">
                <span className="flex h-10 w-10 items-center justify-center rounded-full bg-brand-700 font-semibold text-white">
                  {s.n}
                </span>
                <h3 className="mt-4 text-lg font-semibold">{s.title}</h3>
                <p className="mt-2 text-ink-600">{s.text}</p>
              </li>
            ))}
          </ol>
        </Container>
      </section>

      {/* Features */}
      <section className="bg-white py-20">
        <Container>
          <div className="mx-auto max-w-2xl text-center">
            <h2 className="text-3xl font-bold tracking-tight">{t("featuresTitle")}</h2>
            <p className="mt-3 text-ink-600">{t("featuresSubtitle")}</p>
          </div>
          <div className="mt-12 grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
            {FEATURES.filter((x) => x.highlight).map(({ key, icon: Icon }) => (
              <div key={key} className="rounded-2xl border border-ink-200 p-6">
                <Icon className="h-6 w-6 text-brand-700" aria-hidden="true" />
                <h3 className="mt-4 font-semibold">{f(`${key}Title`)}</h3>
                <p className="mt-2 text-sm text-ink-600">{f(`${key}Text`)}</p>
              </div>
            ))}
          </div>
          <div className="mt-10 text-center">
            <Link href="/features" className={buttonClasses("outline", "md")}>
              {f("title")} →
            </Link>
          </div>
        </Container>
      </section>

      {/* Guide teaser */}
      <section className="py-20">
        <Container className="grid items-center gap-12 lg:grid-cols-2">
          <div>
            <h2 className="text-3xl font-bold tracking-tight">{t("guideTitle")}</h2>
            <p className="mt-4 text-lg text-ink-600">{t("guideText")}</p>
            <Link href="/guide" className={buttonClasses("primary", "md", "mt-6")}>
              {t("guideCta")}
            </Link>
          </div>
          <ul className="grid gap-3 sm:grid-cols-2">
            {["18", "24", "30", "39"].map((nr) => {
              const field = sampleFields(locale).find((x) => x.nr === nr)!;
              return (
                <li key={nr}>
                  <Link
                    href={`/guide/field/${nr}`}
                    className="block h-full rounded-xl border border-ink-200 bg-white p-4 shadow-sm hover:border-brand-500"
                  >
                    <span className="font-mono text-xs font-semibold text-brand-700">{g("field", { nr })}</span>
                    <span className="mt-1 block font-semibold">{field.label}</span>
                    <span className="mt-1 block text-sm text-ink-600">{field.short}</span>
                  </Link>
                </li>
              );
            })}
          </ul>
        </Container>
      </section>

      {/* Reminders */}
      <section className="bg-white py-20">
        <Container className="grid items-center gap-12 lg:grid-cols-2">
          <div className="order-2 lg:order-1">
            <ul className="space-y-3 rounded-2xl border border-ink-200 bg-ink-50 p-5" aria-hidden="true">
              {reminders.map((r) => (
                <li key={r.label} className="flex items-center justify-between rounded-xl bg-white p-4 shadow-sm">
                  <span className="flex items-center gap-3">
                    <BellRing className="h-5 w-5 text-brand-700" />
                    <span className="font-medium">{r.label}</span>
                  </span>
                  <span className={`rounded-full px-2.5 py-0.5 text-xs font-medium ${r.tone}`}>{r.days} d</span>
                </li>
              ))}
            </ul>
          </div>
          <div className="order-1 lg:order-2">
            <h2 className="text-3xl font-bold tracking-tight">{t("remindersTitle")}</h2>
            <p className="mt-4 text-lg text-ink-600">{t("remindersText")}</p>
          </div>
        </Container>
      </section>

      {/* Privacy */}
      <section className="py-20">
        <Container>
          <div className="rounded-3xl bg-brand-950 px-6 py-12 text-white sm:px-12">
            <ShieldCheck className="h-10 w-10 text-brand-300" aria-hidden="true" />
            <h2 className="mt-4 text-3xl font-bold tracking-tight">{t("privacyTitle")}</h2>
            <p className="mt-4 max-w-3xl text-lg text-brand-100">{t("privacyText")}</p>
          </div>
        </Container>
      </section>

      {/* Pricing teaser */}
      <section className="bg-white py-20">
        <Container className="text-center">
          <h2 className="text-3xl font-bold tracking-tight">{t("pricingTitle")}</h2>
          <p className="mx-auto mt-4 max-w-2xl text-lg text-ink-600">{t("pricingText")}</p>
          <div className="mx-auto mt-8 flex max-w-xl flex-wrap justify-center gap-3 text-sm">
            <span className="rounded-full bg-ink-100 px-4 py-2 font-medium">Free · {formatChf(0, locale)}</span>
            <span className="rounded-full bg-brand-50 px-4 py-2 font-medium text-brand-800">
              Plus · {formatChf(PLANS.plus.priceMonthly, locale)}
            </span>
            <span className="rounded-full bg-ink-100 px-4 py-2 font-medium">
              Pro · {formatChf(PLANS.pro.priceMonthly, locale)}
            </span>
          </div>
          <Link href="/pricing" className={buttonClasses("outline", "md", "mt-8")}>
            {t("pricingCta")}
          </Link>
        </Container>
      </section>

      {/* Not official + final CTA */}
      <section className="py-20">
        <Container className="grid gap-8 lg:grid-cols-2">
          <div className="rounded-2xl border border-ink-200 bg-white p-8">
            <h2 className="text-xl font-semibold">{t("notOfficialTitle")}</h2>
            <p className="mt-3 text-ink-600">{t("notOfficialText")}</p>
          </div>
          <div className="rounded-2xl bg-brand-700 p-8 text-white">
            <h2 className="text-2xl font-bold">{t("finalTitle")}</h2>
            <p className="mt-2 text-brand-100">{t("finalText")}</p>
            <ul className="mt-4 space-y-1 text-sm text-brand-50">
              {[t("trustFree"), t("trustData")].map((x) => (
                <li key={x} className="flex items-center gap-2">
                  <Check className="h-4 w-4" aria-hidden="true" />
                  {x}
                </li>
              ))}
            </ul>
            <Link href="/register" className={buttonClasses("secondary", "lg", "mt-6 bg-white text-brand-800 hover:bg-brand-50")}>
              {t("heroCta")}
            </Link>
          </div>
        </Container>
      </section>
    </>
  );
}
