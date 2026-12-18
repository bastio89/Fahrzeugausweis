import type { Metadata } from "next";
import { headers } from "next/headers";
import { setRequestLocale } from "next-intl/server";
import { Shield } from "lucide-react";
import { Link, redirect } from "@/i18n/navigation";
import { isLocale } from "@/i18n/routing";
import { Logo, LogoMark } from "@/components/site/logo";
import { BottomNav, SideNav } from "@/components/app/app-nav";
import { AccountMenu } from "@/components/app/account-menu";
import { isAdmin, requireUser } from "@/lib/session";
import { brand } from "@/config/brand";

export const metadata: Metadata = { robots: { index: false, follow: false } };

function initialsOf(name: string) {
  return (
    name
      .split(/\s+/)
      .filter(Boolean)
      .slice(0, 2)
      .map((p) => p[0]?.toUpperCase())
      .join("") || "·"
  );
}

export default async function AppLayout({ children, params }: LayoutProps<"/[locale]/app">) {
  const { locale } = await params;
  setRequestLocale(locale);
  const user = await requireUser(locale);

  // The app speaks the account's language (also used for emails and reminders). Links from other
  // devices or a login started on a page in another language land here; keep the page they asked for.
  if (user.locale !== locale && isLocale(user.locale)) {
    const path = (await headers()).get("x-pathname")?.slice(locale.length + 1) ?? "";
    redirect({ href: /^\/app(?:[/?]|$)/.test(path) ? path : "/app", locale: user.locale });
  }

  const admin = isAdmin(user);
  const initials = initialsOf(user.name);

  return (
    <div className="flex min-h-full flex-1 flex-col bg-ink-50 lg:pl-[17rem] print:bg-white print:pl-0">
      {/* Desktop sidebar */}
      <aside className="fixed inset-y-0 left-0 z-30 hidden w-[17rem] flex-col border-r border-ink-200/70 bg-ink-100/70 px-3.5 pt-5 pb-4 lg:flex no-print">
        <Link href="/app" aria-label="Home" className="pressable mb-6 self-start rounded-xl px-2">
          <Logo />
        </Link>
        <SideNav admin={admin} />
        <div className="mt-auto border-t border-ink-200/80 pt-3">
          <AccountMenu variant="sidebar" name={user.name} email={user.email} initials={initials} />
        </div>
      </aside>

      {/* Phone top bar */}
      <header className="glass-chrome sticky top-0 z-30 border-b border-ink-200/50 lg:hidden no-print">
        <div className="mx-auto flex h-14 max-w-3xl items-center justify-between gap-3 px-4">
          <Link href="/app" aria-label="Home" className="pressable inline-flex items-center gap-2 rounded-xl font-semibold tracking-[-0.02em] text-ink-900">
            <LogoMark className="h-7 w-7" />
            <span className="max-[359px]:hidden">{brand.name}</span>
          </Link>
          <div className="flex items-center gap-0.5">
            {admin && (
              <Link href="/app/admin" aria-label="Admin" className="pressable inline-flex h-10 w-10 items-center justify-center rounded-full text-ink-600 hover:bg-ink-900/5">
                <Shield className="h-[1.125rem] w-[1.125rem]" aria-hidden="true" />
              </Link>
            )}
            <AccountMenu variant="avatar" name={user.name} email={user.email} initials={initials} />
          </div>
        </div>
      </header>

      <main id="main" className="mx-auto w-full max-w-5xl flex-1 px-4 pt-5 pb-32 sm:px-6 lg:px-10 lg:pt-10 lg:pb-14 print:max-w-none print:p-0">
        {children}
      </main>
      <BottomNav />
    </div>
  );
}
