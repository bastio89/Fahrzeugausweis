import type { MetadataRoute } from "next";
import { routing } from "@/i18n/routing";
import { publicPaths } from "@/lib/public-routes";
import { appUrl } from "@/lib/utils";

export default function sitemap(): MetadataRoute.Sitemap {
  return publicPaths().map((path) => ({
    url: appUrl(`/${routing.defaultLocale}${path}`),
    changeFrequency: path.startsWith("/guide") ? "monthly" : "weekly",
    priority: path === "" ? 1 : path.startsWith("/guide/field") ? 0.5 : 0.7,
    alternates: {
      languages: Object.fromEntries(routing.locales.map((l) => [l, appUrl(`/${l}${path}`)])),
    },
  }));
}
