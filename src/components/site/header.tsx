import { getTranslations } from "next-intl/server";
import { Link } from "@/i18n/navigation";
import { buttonClasses } from "@/components/ui/button";
import { Logo } from "./logo";
import { LocaleSwitcher } from "./locale-switcher";
import { MobileMenu } from "./mobile-menu";

export async function SiteHeader() {
  const t = await getTranslations("nav");
  const links = [
    { href: "/features", label: t("features") },
    { href: "/guide", label: t("guide") },
    { href: "/pricing", label: t("pricing") },
    { href: "/faq", label: t("faq") },
  ];
  return (
    <header className="sticky top-0 z-40 border-b border-ink-200/80 bg-white/90 backdrop-blur no-print">
      <a
        href="#main"
        className="sr-only focus:not-sr-only focus:absolute focus:left-4 focus:top-2 focus:rounded focus:bg-white focus:px-3 focus:py-2 focus:shadow"
      >
        {t("skipToContent")}
      </a>
      <div className="mx-auto flex h-16 max-w-6xl items-center justify-between gap-4 px-4">
        <Link href="/" className="shrink-0" aria-label="Home">
          <Logo />
        </Link>
        <nav className="hidden items-center gap-1 md:flex" aria-label="Main">
          {links.map((l) => (
            <Link key={l.href} href={l.href} className="rounded-md px-3 py-2 text-sm font-medium text-ink-700 hover:bg-ink-100">
              {l.label}
            </Link>
          ))}
        </nav>
        <div className="flex items-center gap-2">
          <LocaleSwitcher className="hidden sm:flex" />
          <Link href="/login" className={buttonClasses("ghost", "sm", "hidden sm:inline-flex")}>
            {t("login")}
          </Link>
          <Link href="/register" className={buttonClasses("primary", "sm")}>
            <span className="sm:hidden">{t("registerShort")}</span>
            <span className="hidden sm:inline">{t("register")}</span>
          </Link>
          <MobileMenu
            links={[...links, { href: "/tools/mfk", label: t("mfkCalculator") }, { href: "/login", label: t("login") }]}
            label={t("menu")}
          />
        </div>
      </div>
    </header>
  );
}
