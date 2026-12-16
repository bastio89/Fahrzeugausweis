"use client";

import { useTranslations } from "next-intl";
import { Bell, Car, LayoutDashboard, ScanLine, Settings, Shield } from "lucide-react";
import { Link, usePathname } from "@/i18n/navigation";
import { cn } from "@/lib/utils";

const items = [
  { href: "/app", key: "dashboard", icon: LayoutDashboard, exact: true },
  { href: "/app/vehicles", key: "vehicles", icon: Car },
  { href: "/app/scan", key: "scan", icon: ScanLine },
  { href: "/app/reminders", key: "reminders", icon: Bell },
  { href: "/app/settings", key: "settings", icon: Settings },
] as const;

function useActive() {
  const pathname = usePathname();
  return (href: string, exact?: boolean) => (exact ? pathname === href : pathname === href || pathname.startsWith(`${href}/`));
}

export function SideNav({ admin }: { admin: boolean }) {
  const t = useTranslations("nav");
  const isActive = useActive();
  const all = admin ? [...items, { href: "/app/admin", key: "admin", icon: Shield } as const] : items;
  return (
    <nav aria-label="App" className="flex flex-col gap-1">
      {all.map(({ href, key, icon: Icon, ...rest }) => {
        const active = isActive(href, "exact" in rest ? rest.exact : false);
        return (
          <Link
            key={href}
            href={href}
            aria-current={active ? "page" : undefined}
            className={cn(
              "flex items-center gap-3 rounded-lg px-3 py-2 text-sm font-medium transition-colors",
              active ? "bg-brand-50 text-brand-800" : "text-ink-700 hover:bg-ink-100",
            )}
          >
            <Icon className="h-5 w-5" aria-hidden="true" />
            {t(key)}
          </Link>
        );
      })}
    </nav>
  );
}

export function BottomNav() {
  const t = useTranslations("nav");
  const isActive = useActive();
  return (
    <nav
      aria-label="App"
      className="fixed inset-x-0 bottom-0 z-40 grid grid-cols-5 border-t border-ink-200 bg-white/95 pb-[env(safe-area-inset-bottom)] backdrop-blur lg:hidden no-print"
    >
      {items.map(({ href, key, icon: Icon, ...rest }) => {
        const active = isActive(href, "exact" in rest ? rest.exact : false);
        return (
          <Link
            key={href}
            href={href}
            aria-current={active ? "page" : undefined}
            className={cn("flex flex-col items-center gap-0.5 py-2 text-[11px] font-medium", active ? "text-brand-700" : "text-ink-500")}
          >
            <Icon className="h-5 w-5" aria-hidden="true" />
            <span className="max-w-full truncate px-1">{t(key)}</span>
          </Link>
        );
      })}
    </nav>
  );
}
