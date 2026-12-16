import type { Metadata } from "next";
import { setRequestLocale } from "next-intl/server";
import { Link } from "@/i18n/navigation";
import { Logo } from "@/components/site/logo";
import { LocaleSwitcher } from "@/components/site/locale-switcher";
import { BottomNav, SideNav } from "@/components/app/app-nav";
import { LogoutButton } from "@/components/app/user-menu";
import { isAdmin, requireUser } from "@/lib/session";

export const metadata: Metadata = { robots: { index: false, follow: false } };

export default async function AppLayout({ children, params }: LayoutProps<"/[locale]/app">) {
  const { locale } = await params;
  setRequestLocale(locale);
  const user = await requireUser(locale);

  return (
    <div className="flex min-h-full flex-1 flex-col">
      <header className="sticky top-0 z-30 border-b border-ink-200 bg-white/95 backdrop-blur no-print">
        <div className="mx-auto flex h-14 max-w-7xl items-center justify-between gap-4 px-4">
          <Link href="/app" aria-label="Home">
            <Logo />
          </Link>
          <div className="flex items-center gap-2">
            <span className="hidden max-w-48 truncate text-sm text-ink-600 md:inline">{user.name}</span>
            <LocaleSwitcher className="hidden sm:flex" />
            <LogoutButton />
          </div>
        </div>
      </header>
      <div className="mx-auto flex w-full max-w-7xl flex-1 gap-8 px-4 pt-6 pb-24 lg:pb-10">
        <aside className="hidden w-56 shrink-0 lg:block no-print">
          <div className="sticky top-20">
            <SideNav admin={isAdmin(user)} />
          </div>
        </aside>
        <main id="main" className="min-w-0 flex-1">
          {children}
        </main>
      </div>
      <BottomNav />
    </div>
  );
}
