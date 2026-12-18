import { getTranslations } from "next-intl/server";
import { Link } from "@/i18n/navigation";
import { brand } from "@/config/brand";
import { Logo } from "./logo";
import { LocaleMenu } from "./locale-menu";

export async function SiteFooter() {
  const t = await getTranslations("footer");
  const nav = await getTranslations("nav");
  const meta = await getTranslations("meta");
  const year = new Date().getFullYear();
  const cols = [
    {
      title: t("product"),
      links: [
        { href: "/features", label: nav("features") },
        { href: "/pricing", label: nav("pricing") },
        { href: "/register", label: nav("register") },
        { href: "/login", label: nav("login") },
      ],
    },
    {
      title: t("knowledge"),
      links: [
        { href: "/guide", label: nav("guide") },
        { href: "/tools/mfk", label: nav("mfkCalculator") },
        { href: "/tools/kw-ps", label: nav("kwPsCalculator") },
        { href: "/tools/vehicle-tax", label: nav("taxCalculator") },
        { href: "/faq", label: nav("faq") },
      ],
    },
    {
      title: t("legal"),
      links: [
        { href: "/imprint", label: t("imprint") },
        { href: "/privacy", label: t("privacy") },
        { href: "/terms", label: t("terms") },
        { href: "/how-we-earn", label: t("howWeEarn") },
        { href: "/contact", label: nav("contact") },
      ],
    },
  ];
  return (
    <footer className="border-t border-ink-200/70 bg-ink-100/60 no-print">
      <div className="mx-auto grid max-w-6xl gap-10 px-5 py-14 sm:px-6 md:grid-cols-[1.4fr_1fr_1fr_1fr]">
        <div className="space-y-4">
          <Logo tagline={meta("tagline")} />
          <p className="max-w-xs text-sm leading-relaxed text-ink-500">{t("dataLocation")}</p>
          <LocaleMenu label="name" side="top" align="start" />
        </div>
        <div className="grid grid-cols-2 gap-8 sm:grid-cols-3 md:col-span-3">
          {cols.map((c) => (
            <div key={c.title}>
              <h2 className="text-xs font-semibold uppercase tracking-[0.08em] text-ink-500">{c.title}</h2>
              <ul className="mt-4 space-y-3">
                {c.links.map((l) => (
                  <li key={l.href}>
                    <Link href={l.href} className="text-sm text-ink-700 transition-colors hover:text-brand-700">
                      {l.label}
                    </Link>
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </div>
      </div>
      <div className="border-t border-ink-200/70">
        <div className="mx-auto max-w-6xl space-y-2 px-5 py-6 text-xs leading-relaxed text-ink-500 sm:px-6">
          <p>{t("disclaimer")}</p>
          <p>
            © {year} {brand.company.name}. {t("rights")}
          </p>
        </div>
      </div>
    </footer>
  );
}
