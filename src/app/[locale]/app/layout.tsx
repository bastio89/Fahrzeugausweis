import type { Metadata } from "next";
import { setRequestLocale } from "next-intl/server";
import { Shield } from "lucide-react";
import { Link } from "@/i18n/navigation";
import { Logo, LogoMark } from "@/components/site/logo";
import { LocaleSwitcher } from "@/components/site/locale-switcher";
import { BottomNav, SideNav } from "@/components/app/app-nav";
import { LogoutButton } from "@/components/app/user-menu";
import { isAdmin, requireUser } from "@/lib/session";
import { brand } from "@/config/brand";

export const metadata: Metadata = { robots: { index: false, follow: false } };

function initials(name: string) {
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
  const admin = isAdmin(user);

  return (
    <div className="flex min-h-full flex-1 flex-col bg-ink-50 lg:pl-[17rem]">
      {/* Desktop sidebar */}
      <aside className="fixed inset-y-0 left-0 z-30 hidden w-[17rem] flex-col border-r border-ink-200/70 bg-ink-100/70 px-3.5 pt-5 pb-4 lg:flex no-print">
        <Link href="/app" aria-label="Home" className="pressable mb-6 self-start rounded-xl px-2">
          <Logo />
        </Link>
        <SideNav admin={admin} />
        <div className="mt-auto space-y-3 border-t border-ink-200/80 pt-4">
          <div className="flex items-center gap-3 px-1.5">
            <span
              aria-hidden="true"
              className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-[linear-gradient(160deg,#173a40,#0a1d21)] text-xs font-semibold text-white"
            >
              {initials(user.name)}
            </span>
            <div className="min-w-0">
              <p className="truncate text-sm font-semibold text-ink-900">{user.name}</p>
              <p className="truncate text-xs text-ink-500">{user.email}</p>
            </div>
          </div>
          <div className="flex items-center justify-between gap-2">
            <LocaleSwitcher />
            <LogoutButton />
          </div>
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
            <LocaleSwitcher className="hidden sm:flex" />
            {admin && (
              <Link href="/app/admin" aria-label="Admin" className="pressable inline-flex h-10 w-10 items-center justify-center rounded-full text-ink-600 hover:bg-ink-900/5">
                <Shield className="h-[1.125rem] w-[1.125rem]" aria-hidden="true" />
              </Link>
            )}
            <LogoutButton compact />
          </div>
        </div>
      </header>

      <main id="main" className="mx-auto w-full max-w-5xl flex-1 px-4 pt-5 pb-32 sm:px-6 lg:px-10 lg:pt-10 lg:pb-14">
        {children}
      </main>
      <BottomNav />
    </div>
  );
}
