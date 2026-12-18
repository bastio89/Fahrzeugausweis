import type { Metadata, Viewport } from "next";
import { notFound } from "next/navigation";
import { hasLocale, NextIntlClientProvider } from "next-intl";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { routing } from "@/i18n/routing";
import { brand } from "@/config/brand";
import { appUrl, localeTag } from "@/lib/utils";
import { alternatesFor, brandTitle } from "@/lib/seo";
import { AnalyticsScript } from "@/components/site/analytics";
import "../globals.css";

export function generateStaticParams() {
  return routing.locales.map((locale) => ({ locale }));
}

export async function generateMetadata({ params }: LayoutProps<"/[locale]">): Promise<Metadata> {
  const { locale } = await params;
  const t = await getTranslations({ locale, namespace: "meta" });
  return {
    metadataBase: new URL(appUrl()),
    title: { default: brandTitle(t("tagline")), template: `%s | ${brand.name}` },
    description: t("description"),
    applicationName: brand.name,
    alternates: alternatesFor(locale, ""),
    openGraph: { siteName: brand.name, locale: `${locale}_CH`, type: "website" },
    appleWebApp: { capable: true, title: brand.shortName, statusBarStyle: "default" },
    formatDetection: { telephone: false },
  };
}

export const viewport: Viewport = {
  themeColor: brand.themeColor,
  width: "device-width",
  initialScale: 1,
  // Lets the floating tab bar sit above the home indicator (env(safe-area-inset-*))
  viewportFit: "cover",
};

export default async function LocaleLayout({ children, params }: LayoutProps<"/[locale]">) {
  const { locale } = await params;
  if (!hasLocale(routing.locales, locale)) notFound();
  setRequestLocale(locale);

  return (
    <html lang={localeTag(locale)} className="h-full antialiased">
      <body className="flex min-h-full flex-col">
        <NextIntlClientProvider>{children}</NextIntlClientProvider>
        <AnalyticsScript />
      </body>
    </html>
  );
}
