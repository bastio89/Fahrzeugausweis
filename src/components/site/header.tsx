import { getTranslations } from "next-intl/server";
import { Link } from "@/i18n/navigation";
import { cn } from "@/lib/utils";
import { Logo } from "./logo";
import { LocaleMenu } from "./locale-menu";
import { MobileMenu } from "./mobile-menu";
import { HeaderShell } from "./header-shell";

const onDark = "group-data-[theme=dark]/header:";

export async function SiteHeader() {
  const t = await getTranslations("nav");
  const links = [
    { href: "/features", label: t("features") },
    { href: "/guide", label: t("guide") },
    { href: "/pricing", label: t("pricing") },
    { href: "/faq", label: t("faq") },
  ];
  return (
    <HeaderShell>
      <a
        href="#main"
        className="sr-only focus:not-sr-only focus:absolute focus:left-4 focus:top-2 focus:z-50 focus:rounded-full focus:bg-white focus:px-4 focus:py-2 focus:text-ink-900 focus:shadow-lift"
      >
        {t("skipToContent")}
      </a>
      <div className="mx-auto flex h-16 max-w-6xl items-center justify-between gap-2 px-3 min-[380px]:px-4 min-[400px]:gap-4 sm:px-6">
        <Link href="/" className="pressable shrink-0 rounded-xl" aria-label="Home">
          {/* No subtitle here: next to the navigation (FR, even at full width) and the phone buttons
              (FR/IT below 430px) it pushes elements off the line. The hero headline says the same.
              Below 360px the name gives way to language, sign-up and menu; the mark stays. */}
          <Logo tone="current" nameClassName="max-[359px]:hidden" />
        </Link>
        <nav className="hidden items-center gap-0.5 md:flex" aria-label="Main">
          {links.map((l) => (
            <Link
              key={l.href}
              href={l.href}
              className="rounded-full px-3.5 py-2 text-sm font-medium text-current/75 transition-colors hover:bg-current/8 hover:text-current"
            >
              {l.label}
            </Link>
          ))}
        </nav>
        <div className="flex items-center gap-1 min-[400px]:gap-1.5 sm:gap-2">
          <LocaleMenu tone="current" collapse />
          <Link
            href="/login"
            className="pressable hidden h-9 items-center rounded-full px-3.5 text-sm font-semibold text-current/85 hover:bg-current/8 hover:text-current sm:inline-flex"
          >
            {t("login")}
          </Link>
          <Link
            href="/register"
            className={cn(
              "pressable inline-flex h-9 items-center whitespace-nowrap rounded-full bg-brand-700 px-4 text-sm font-semibold text-white shadow-[0_6px_16px_-6px_rgb(10_117_101/0.6)] hover:bg-brand-800",
              `${onDark}bg-white ${onDark}text-ink-950 ${onDark}shadow-none ${onDark}hover:bg-white/90`,
            )}
          >
            <span className="sm:hidden">{t("registerShort")}</span>
            <span className="hidden sm:inline">{t("register")}</span>
          </Link>
          <MobileMenu
            links={[
              ...links,
              { href: "/tools/mfk", label: t("mfkCalculator") },
              { href: "/tools/kw-ps", label: t("kwPsCalculator") },
              { href: "/tools/vehicle-tax", label: t("taxCalculator") },
              { href: "/contact", label: t("contact") },
            ]}
            loginLabel={t("login")}
            registerLabel={t("register")}
            label={t("menu")}
          />
        </div>
      </div>
    </HeaderShell>
  );
}
