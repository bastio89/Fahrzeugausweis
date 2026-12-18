import type { Metadata } from "next";
import Image from "next/image";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { ArrowRight, Check, Fuel, Languages, MapPin, ShieldCheck, Sparkles } from "lucide-react";
import { Link } from "@/i18n/navigation";
import { buttonClasses } from "@/components/ui/button";
import { Container, SectionHeading } from "@/components/site/section";
import { JsonLd } from "@/components/site/json-ld";
import { LogoMark } from "@/components/site/logo";
import { sampleFields } from "@/components/guide/sample-fields";
import { HeroFilm } from "@/components/home/hero";
import { ScanStory } from "@/components/home/scan-story";
import { ParkScene } from "@/components/home/park-scene";
import { PLANS, PLAN_IDS } from "@/lib/plans";
import { brand } from "@/config/brand";
import { appUrl, cn, formatChf } from "@/lib/utils";
import { brandTitle, pageMetadata } from "@/lib/seo";

export async function generateMetadata({ params }: PageProps<"/[locale]">): Promise<Metadata> {
  const { locale } = await params;
  const t = await getTranslations({ locale, namespace: "meta" });
  const title = brandTitle(t("tagline"));
  return { ...pageMetadata({ locale, path: "", title, description: t("description") }), title: { absolute: title } };
}

const VEHICLES = ["pw", "motorrad", "wohnmobil", "lieferwagen", "anhaenger"] as const;

export default async function HomePage({ params }: PageProps<"/[locale]">) {
  const { locale } = await params;
  setRequestLocale(locale);
  const t = await getTranslations("home");
  const f = await getTranslations("features");
  const g = await getTranslations("guide");
  const p = await getTranslations("pricing");
  const vt = await getTranslations("vehicleTypes");
  const meta = await getTranslations("meta");

  const jsonLd = {
    "@context": "https://schema.org",
    "@type": "SoftwareApplication",
    name: brand.name,
    applicationCategory: "LifestyleApplication",
    operatingSystem: "Web, iOS, Android",
    description: meta("description"),
    url: appUrl(`/${locale}`),
    inLanguage: ["de-CH", "fr-CH", "it-CH", "en-CH"],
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

  const fields = sampleFields(locale);
  const byNr = (nr: string) => fields.find((x) => x.nr === nr)!;
  const docValues = Object.fromEntries(fields.filter((x) => x.side === "vehicle").map((x) => [x.nr, x.value === "—" ? "" : x.value]));
  const checkFields = [
    { nr: "15", uncertain: false },
    { nr: "18", uncertain: false },
    { nr: "24", uncertain: true },
    { nr: "36", uncertain: false },
    { nr: "30", uncertain: false },
  ].map(({ nr, uncertain }) => {
    const x = byNr(nr);
    return { nr, label: x.label, value: x.unit ? `${x.value} ${x.unit}` : x.value, uncertain };
  });

  const reminders = [
    { label: t("reminderMfk"), when: t("notificationNow"), dot: "bg-glow-400" },
    { label: t("reminderVignette"), when: t("notificationIn", { days: 15 }), dot: "bg-sky-400" },
    { label: t("reminderInsurance"), when: t("notificationIn", { days: 41 }), dot: "bg-violet-400" },
    { label: t("reminderTires"), when: t("notificationIn", { days: 63 }), dot: "bg-brand-400" },
  ];

  const bento = [
    { key: "scan", img: "/media/icon-scan.webp", span: "lg:col-span-2", tone: "bg-[linear-gradient(140deg,#ffffff_40%,#e3f6f0)]" },
    { key: "reminders", img: "/media/icon-bell.webp", span: "", tone: "bg-[linear-gradient(160deg,#ffffff_45%,#fff1e2)]" },
    { key: "documents", img: "/media/icon-docs.webp", span: "", tone: "bg-white" },
    { key: "costs", img: "/media/icon-costs.webp", span: "", tone: "bg-white" },
    { key: "fuel", img: null, span: "", tone: "bg-white" },
  ] as const;

  return (
    <>
      <JsonLd data={jsonLd} />

      {/* 1 — Hero film */}
      <HeroFilm pauseLabel={t("videoPause")} playLabel={t("videoPlay")}>
        <Container className="pb-[calc(env(safe-area-inset-bottom)+5rem)] sm:pb-20 lg:pb-24">
          <p className="text-eyebrow text-white/80">{t("eyebrow")}</p>
          <h1 className="text-display mt-3 max-w-4xl text-balance text-white">{t("heroTitle")}</h1>
          <p className="text-lead mt-5 max-w-xl text-pretty text-white/80">{t("heroSubtitle")}</p>
          <div className="mt-8 flex flex-wrap gap-3">
            <Link href="/register" className={buttonClasses("light", "lg")}>
              {t("heroCta")}
            </Link>
            <Link href="/guide" className={buttonClasses("glass", "lg")}>
              {t("heroSecondary")}
            </Link>
          </div>
          <ul className="mt-9 hidden flex-wrap gap-x-6 gap-y-2 text-sm text-white/75 sm:flex">
            {trust.map(({ icon: Icon, text }) => (
              <li key={text} className="flex items-center gap-2">
                <Icon className="h-4 w-4 shrink-0 text-brand-300" aria-hidden="true" />
                {text}
              </li>
            ))}
          </ul>
        </Container>
      </HeroFilm>

      {/* Trust strip for phones (the hero keeps only the essentials there) */}
      <Container className="pt-8 sm:hidden">
        <ul className="grid grid-cols-2 gap-2.5 text-[0.8125rem] leading-snug text-ink-700">
          {trust.map(({ icon: Icon, text }) => (
            <li key={text} className="flex items-start gap-2 rounded-2xl bg-white p-3 shadow-soft">
              <Icon className="mt-0.5 h-4 w-4 shrink-0 text-brand-700" aria-hidden="true" />
              {text}
            </li>
          ))}
        </ul>
      </Container>

      {/* 2 — How it works, told by scrolling */}
      <ScanStory
        docValues={docValues}
        checkFields={checkFields}
        text={{
          eyebrow: t("howTitle"),
          title: t("howSubtitle"),
          steps: [
            { title: t("step1Title"), text: t("step1Text") },
            { title: t("step2Title"), text: t("step2Text") },
            { title: t("step3Title"), text: t("step3Text") },
          ],
          align: t("storyAlign"),
          reading: t("storyReading"),
          checkTitle: t("storyCheckTitle"),
          uncertain: t("storyUncertain"),
          save: (await getTranslations("common"))("save"),
          garage: t("storyGarage"),
          nickname: t("storyNickname"),
          nextMfk: t("storyNextMfk"),
          inDays: t("storyInDays"),
          watermark: g("sample").split(" ")[0],
          upcoming: [
            { label: t("reminderVignette"), when: t("notificationIn", { days: 15 }), dot: "bg-sky-400" },
            { label: t("reminderInsurance"), when: t("notificationIn", { days: 41 }), dot: "bg-violet-400" },
          ],
        }}
      />

      {/* 3 — The parked car: digital garage */}
      <ParkScene
        callouts={[
          { kind: "plate", label: t("parkPlate"), value: "ZH 123456" },
          { kind: "vignette", label: t("parkVignette"), value: t("parkVignetteValue") },
          { kind: "mfk", label: t("storyNextMfk"), value: t("storyInDays") },
          { kind: "tires", label: t("parkTires"), value: t("parkTiresValue") },
          { kind: "insurance", label: t("parkInsurance"), value: t("parkInsuranceValue") },
        ]}
      >
        <div className="mx-auto max-w-3xl px-5 pt-24 pb-4 text-center sm:pt-32 wide:max-w-7xl wide:pt-28 wide:text-left lg:px-8">
          <div className="wide:max-w-md xl:wide:max-w-lg">
            <p className="text-eyebrow text-brand-800">{t("driveEyebrow")}</p>
            <h2 id="park-title" className="text-headline mt-3 text-balance text-ink-950">
              {t("driveTitle")}
            </h2>
            <p className="text-lead mx-auto mt-4 max-w-xl text-pretty text-ink-700 wide:mx-0 wide:text-ink-800">{t("driveText")}</p>
          </div>
        </div>
      </ParkScene>

      {/* 4 — Features bento (slides over the end of the drive like a sheet) */}
      <section className="relative z-10 -mt-12 rounded-t-[2.5rem] bg-white py-24 shadow-[0_-20px_40px_-20px_rgb(15_18_22/0.18)] sm:py-32">
        <Container>
          <SectionHeading eyebrow={t("featuresEyebrow")} title={t("featuresTitle")} text={t("featuresSubtitle")} />
          <div className="mt-14 grid gap-4 sm:grid-cols-2 lg:grid-cols-3 lg:gap-5">
            {bento.map(({ key, img, span, tone }) => (
              <article
                key={key}
                className={cn("reveal relative overflow-hidden rounded-[2rem] border border-ink-200/60 p-7 shadow-soft sm:p-8", span, tone)}
              >
                {img ? (
                  <Image src={img} alt="" width={112} height={112} className={cn("h-24 w-24 object-contain", key === "scan" && "lg:absolute lg:top-8 lg:right-10 lg:h-40 lg:w-40")} />
                ) : (
                  <span className="inline-flex h-24 w-24 items-center justify-center">
                    <span className="inline-flex h-16 w-16 items-center justify-center rounded-[1.25rem] bg-[linear-gradient(160deg,#34cfae,#0a7565)] text-white shadow-[0_12px_24px_-10px_rgb(10_117_101/0.8)]">
                      <Fuel className="h-8 w-8" aria-hidden="true" />
                    </span>
                  </span>
                )}
                <h3 className={cn("mt-5 text-[1.375rem] font-semibold tracking-[-0.022em] text-ink-950", key === "scan" && "lg:mt-24 lg:text-[1.75rem]")}>
                  {f(`${key}Title`)}
                </h3>
                <p className={cn("mt-2 leading-relaxed text-ink-600", key === "scan" && "lg:max-w-md lg:text-lg")}>{f(`${key}Text`)}</p>
              </article>
            ))}
            <article className="reveal relative overflow-hidden rounded-[2rem] bg-night-900 p-7 text-white shadow-lift sm:col-span-2 sm:p-8 lg:col-span-3">
              <div className="grid items-end gap-8 lg:grid-cols-[1fr_2fr]">
                <div>
                  <Image src="/media/icon-key.webp" alt="" width={112} height={112} className="h-24 w-24 object-contain" />
                  <h3 className="mt-5 text-[1.375rem] font-semibold tracking-[-0.022em]">{f("garageTitle")}</h3>
                  <p className="mt-2 leading-relaxed text-white/70">{f("garageText")}</p>
                </div>
                <ul className="no-scrollbar -mx-7 flex snap-x gap-3 overflow-x-auto px-7 pb-1 sm:-mx-8 sm:px-8 lg:mx-0 lg:grid lg:grid-cols-5 lg:overflow-visible lg:px-0">
                  {VEHICLES.map((v) => (
                    <li key={v} className="w-40 shrink-0 snap-start rounded-3xl bg-white/[0.06] p-3 ring-1 ring-white/10 lg:w-auto">
                      <div className="relative aspect-[4/3]">
                        <Image src={`/media/vehicle-${v}.webp`} alt="" fill sizes="160px" className="object-contain" />
                      </div>
                      <p className="mt-2 text-center text-xs font-medium text-white/75">{vt(v)}</p>
                    </li>
                  ))}
                </ul>
              </div>
            </article>
          </div>
          <div className="mt-12 text-center">
            <Link href="/features" className={buttonClasses("outline", "md")}>
              {f("title")}
              <ArrowRight className="h-4 w-4" aria-hidden="true" />
            </Link>
          </div>
        </Container>
      </section>

      {/* 5 — Reminders over a winter evening */}
      <section data-header-theme="dark" className="relative isolate overflow-hidden bg-night-950 py-24 text-white sm:py-32">
        <Image src="/media/winter.webp" alt="" fill sizes="100vw" className="-z-10 object-cover object-[70%_50%] opacity-90" />
        <div className="absolute inset-0 -z-10 bg-[linear-gradient(90deg,rgb(6_18_21/0.9)_0%,rgb(6_18_21/0.65)_45%,rgb(6_18_21/0.15)_100%)] max-lg:bg-[linear-gradient(180deg,rgb(6_18_21/0.88),rgb(6_18_21/0.55)_60%,rgb(6_18_21/0.8))]" />
        <Container className="grid items-center gap-12 lg:grid-cols-2">
          <SectionHeading align="left" tone="dark" eyebrow={t("remindersEyebrow")} title={t("remindersTitle")} text={t("remindersText")} />
          <ul className="mx-auto w-full max-w-md space-y-3" aria-label={t("remindersEyebrow")}>
            {reminders.map((r) => (
              <li key={r.label} className="reveal glass-dark flex items-center gap-3 rounded-[1.4rem] p-3.5 pr-4 shadow-float">
                <LogoMark className="h-10 w-10 shrink-0" />
                <div className="min-w-0 flex-1">
                  <div className="flex items-center justify-between gap-3 text-[0.75rem] text-white/60">
                    <span className="font-semibold tracking-wide uppercase">{brand.name}</span>
                    <span>{r.when}</span>
                  </div>
                  <p className="mt-0.5 flex items-center gap-2 truncate text-[0.9375rem] font-semibold">
                    <span className={cn("h-2 w-2 shrink-0 rounded-full", r.dot)} aria-hidden="true" />
                    {r.label}
                  </p>
                </div>
              </li>
            ))}
          </ul>
        </Container>
      </section>

      {/* 6 — Guide teaser (long German compounds such as "Typengenehmigung" may break on narrow phones) */}
      <section className="py-24 sm:py-32">
        <Container className="grid grid-cols-1 items-center gap-12 break-words hyphens-auto lg:grid-cols-[1fr_1.1fr]">
          <div>
            <SectionHeading align="left" eyebrow={t("guideEyebrow")} title={t("guideTitle")} text={t("guideText")} />
            <Link href="/guide" className={buttonClasses("primary", "lg", "mt-8")}>
              {t("guideCta")}
              <ArrowRight className="h-4 w-4" aria-hidden="true" />
            </Link>
          </div>
          <ul className="grid gap-3 sm:grid-cols-2">
            {["18", "24", "30", "39"].map((nr) => {
              const field = byNr(nr);
              return (
                <li key={nr} className="reveal">
                  <Link
                    href={`/guide/field/${nr}`}
                    className="pressable group block h-full rounded-3xl border border-ink-200/70 bg-white p-5 shadow-soft hover:shadow-lift"
                  >
                    <span className="inline-flex rounded-full bg-brand-50 px-2.5 py-1 font-mono text-xs font-semibold text-brand-700">{g("field", { nr })}</span>
                    <span className="mt-3 block text-[1.0625rem] font-semibold tracking-[-0.015em] text-ink-950">{field.label}</span>
                    <span className="mt-1 block text-sm leading-relaxed text-ink-600">{field.short}</span>
                    <ArrowRight className="mt-3 h-4 w-4 text-ink-400 transition-transform group-hover:translate-x-1 group-hover:text-brand-700" aria-hidden="true" />
                  </Link>
                </li>
              );
            })}
          </ul>
        </Container>
      </section>

      {/* 7 — Privacy */}
      <section data-header-theme="dark" className="relative isolate overflow-hidden bg-night-950 py-24 text-white sm:py-32">
        <div className="absolute inset-0 -z-10 bg-[radial-gradient(50%_60%_at_50%_0%,rgb(18_181_150/0.28),transparent_70%)]" />
        <Container className="text-center">
          <Image src="/media/icon-shield.webp" alt="" width={160} height={160} className="reveal mx-auto h-32 w-32 object-contain sm:h-40 sm:w-40" />
          <SectionHeading className="mt-8" tone="dark" eyebrow={t("privacyEyebrow")} title={t("privacyTitle")} text={t("privacyText")} />
          <ul className="mx-auto mt-10 grid max-w-4xl gap-3 text-left sm:grid-cols-3">
            {[t("privacyPoint1"), t("privacyPoint2"), t("privacyPoint3")].map((x) => (
              <li key={x} className="reveal flex items-start gap-3 rounded-3xl bg-white/[0.06] p-5 ring-1 ring-white/10">
                <span className="inline-flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-brand-500 text-night-950">
                  <Check className="h-3.5 w-3.5" strokeWidth={3} aria-hidden="true" />
                </span>
                <span className="text-[0.9375rem] leading-snug text-white/85">{x}</span>
              </li>
            ))}
          </ul>
        </Container>
      </section>

      {/* 8 — Pricing teaser */}
      <section className="bg-white py-24 sm:py-32">
        <Container>
          <SectionHeading eyebrow={t("pricingEyebrow")} title={t("pricingTitle")} text={t("pricingText")} />
          <div className="mx-auto mt-12 grid max-w-4xl gap-4 sm:grid-cols-3">
            {PLAN_IDS.map((id) => {
              const plan = PLANS[id];
              const featured = id === "plus";
              return (
                <div
                  key={id}
                  className={cn(
                    "reveal rounded-[1.75rem] p-6 text-left",
                    featured ? "bg-night-900 text-white shadow-lift" : "border border-ink-200/70 bg-ink-50",
                  )}
                >
                  <div className="flex items-center justify-between">
                    <p className="font-semibold">{p(id)}</p>
                    {featured && <span className="rounded-full bg-brand-500 px-2.5 py-0.5 text-xs font-semibold text-night-950">{p("popular")}</span>}
                  </div>
                  <p className="mt-4 font-display text-4xl font-bold tracking-[-0.03em]">
                    {formatChf(plan.priceMonthly, locale)}
                    <span className={cn("ml-1 text-sm font-medium tracking-normal", featured ? "text-white/60" : "text-ink-500")}>{p("perMonthShort")}</span>
                  </p>
                  <p className={cn("mt-2 text-sm", featured ? "text-white/70" : "text-ink-600")}>{p("vehicles", { count: plan.limits.vehicles })}</p>
                </div>
              );
            })}
          </div>
          <div className="mt-10 text-center">
            <Link href="/pricing" className={buttonClasses("outline", "md")}>
              {t("pricingCta")}
              <ArrowRight className="h-4 w-4" aria-hidden="true" />
            </Link>
          </div>
        </Container>
      </section>

      {/* 9 — Not official + final call */}
      <section className="py-24 sm:py-28">
        <Container className="space-y-5">
          <div className="reveal rounded-[1.75rem] border border-ink-200/70 bg-white p-6 shadow-soft sm:p-8">
            <h2 className="text-lg font-semibold tracking-[-0.015em] text-ink-950">{t("notOfficialTitle")}</h2>
            <p className="mt-2 max-w-3xl leading-relaxed text-ink-600">{t("notOfficialText")}</p>
          </div>
          <div data-header-theme="dark" className="reveal relative isolate overflow-hidden rounded-[2rem] bg-night-950 px-6 py-16 text-center text-white sm:rounded-[2.5rem] sm:px-12 sm:py-24">
            <Image src="/media/hero-poster.webp" alt="" fill sizes="(min-width: 1152px) 1152px, 100vw" className="-z-10 object-cover opacity-70" />
            <div className="absolute inset-0 -z-10 bg-[linear-gradient(180deg,rgb(6_18_21/0.35),rgb(6_18_21/0.85))]" />
            <h2 className="text-headline mx-auto max-w-2xl text-balance">{t("finalTitle")}</h2>
            <p className="text-lead mx-auto mt-4 max-w-xl text-white/75">{t("finalText")}</p>
            <Link href="/register" className={buttonClasses("light", "lg", "mt-8")}>
              {t("heroCta")}
            </Link>
            <ul className="mt-6 flex flex-wrap justify-center gap-x-6 gap-y-2 text-sm text-white/70">
              {[t("trustFree"), t("trustData")].map((x) => (
                <li key={x} className="flex items-center gap-2">
                  <Check className="h-4 w-4 text-brand-300" aria-hidden="true" />
                  {x}
                </li>
              ))}
            </ul>
          </div>
        </Container>
      </section>
    </>
  );
}
