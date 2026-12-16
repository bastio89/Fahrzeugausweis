import { REGISTRATION_FIELDS } from "@/lib/registration/fields";

/** Public, indexable paths (without locale prefix). Used by sitemap.ts. */
export function publicPaths(): string[] {
  return [
    "",
    "/features",
    "/pricing",
    "/faq",
    "/guide",
    ...REGISTRATION_FIELDS.map((f) => `/guide/field/${f.nr}`),
    "/tools/mfk",
    "/tools/kw-ps",
    "/contact",
    "/imprint",
    "/privacy",
    "/terms",
  ];
}
