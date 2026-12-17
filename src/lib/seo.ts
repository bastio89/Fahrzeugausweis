import type { Metadata } from "next";
import { routing, type Locale } from "@/i18n/routing";
import { brand } from "@/config/brand";

/** Name and subtitle as one line, e.g. "Veholio – Dein Fahrzeugausweis, digital" (title of the home page). */
export function brandTitle(tagline: string): string {
  return `${brand.name} – ${tagline}`;
}

/** Canonical URL and hreflang alternates for a path without locale prefix ("" for home). */
export function alternatesFor(locale: string, path: string): Metadata["alternates"] {
  const languages: Record<string, string> = {};
  for (const l of routing.locales) languages[l] = `/${l}${path}`;
  languages["x-default"] = `/${routing.defaultLocale}${path}`;
  return { canonical: `/${locale}${path}`, languages };
}

export function pageMetadata(opts: {
  locale: Locale | string;
  path: string;
  title: string;
  description: string;
  noindex?: boolean;
}): Metadata {
  return {
    title: opts.title,
    description: opts.description,
    alternates: alternatesFor(opts.locale, opts.path),
    openGraph: {
      title: opts.title,
      description: opts.description,
      url: `/${opts.locale}${opts.path}`,
      siteName: brand.name,
      locale: `${opts.locale}_CH`,
      type: "website",
      // A page-level openGraph object replaces the inherited one, so the image is set here.
      images: [{ url: `/${opts.locale}/opengraph-image`, width: 1200, height: 630, alt: brand.name }],
    },
    twitter: { card: "summary_large_image" },
    robots: opts.noindex ? { index: false, follow: false } : undefined,
  };
}
