"use client";

import { useTranslations } from "next-intl";
import { Bell, Car, LayoutGrid, ScanLine, Settings, Shield } from "lucide-react";
import { Link, usePathname } from "@/i18n/navigation";
import { cn } from "@/lib/utils";

const items = [
  { href: "/app", key: "dashboard", icon: LayoutGrid, exact: true },
  { href: "/app/vehicles", key: "vehicles", icon: Car },
  { href: "/app/scan", key: "scan", icon: ScanLine },
  { href: "/app/reminders", key: "reminders", icon: Bell },
  { href: "/app/settings", key: "settings", icon: Settings },
] as const;

function useActive() {
  const pathname = usePathname();
  return (href: string, exact?: boolean) => (exact ? pathname === href : pathname === href || pathname.startsWith(`${href}/`));
}

/** Desktop sidebar list (iPadOS-style: tinted icon tiles, active row lifts). */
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
              "pressable group flex items-center gap-3 rounded-2xl px-2.5 py-2 text-[0.9375rem] font-medium",
              active ? "bg-white text-ink-950 shadow-soft" : "text-ink-700 hover:bg-ink-900/[0.04]",
            )}
          >
            <span
              className={cn(
                "inline-flex h-8 w-8 items-center justify-center rounded-[10px] transition-colors",
                active ? "bg-brand-700 text-white shadow-[0_4px_10px_-4px_rgb(10_117_101/0.7)]" : "bg-ink-900/[0.05] text-ink-600 group-hover:text-ink-900",
              )}
            >
              <Icon className="h-[1.0625rem] w-[1.0625rem]" aria-hidden="true" />
            </span>
            {t(key)}
          </Link>
        );
      })}
    </nav>
  );
}

/** Floating glass tab bar for phones, with the scan action raised in the middle. */
export function BottomNav() {
  const t = useTranslations("nav");
  const isActive = useActive();
  return (
    <nav
      aria-label="App"
      className="fixed inset-x-3 bottom-[calc(env(safe-area-inset-bottom)+0.625rem)] z-40 mx-auto max-w-md lg:hidden no-print"
    >
      <div className="glass grid grid-cols-5 items-end rounded-[1.75rem] px-1 pt-1.5 pb-1.5 shadow-float">
        {items.map(({ href, key, icon: Icon, ...rest }) => {
          const active = isActive(href, "exact" in rest ? rest.exact : false);
          if (key === "scan") {
            return (
              <Link key={href} href={href} aria-current={active ? "page" : undefined} className="pressable flex flex-col items-center">
                <span
                  className={cn(
                    "-mt-7 inline-flex h-[3.75rem] w-[3.75rem] items-center justify-center rounded-full text-white ring-4 ring-ink-50/90",
                    "bg-[linear-gradient(160deg,#12b596,#0a7565)] shadow-[0_12px_24px_-8px_rgb(10_117_101/0.75)]",
                  )}
                >
                  <Icon className="h-6 w-6" aria-hidden="true" />
                </span>
                <span className="sr-only">{t(key)}</span>
              </Link>
            );
          }
          return (
            <Link
              key={href}
              href={href}
              aria-current={active ? "page" : undefined}
              className={cn(
                "pressable flex min-h-12 min-w-0 flex-col items-center justify-center gap-0.5 rounded-2xl py-1 text-[10px] font-medium tracking-[-0.015em] max-[389px]:tracking-[-0.04em] max-[359px]:text-[9px]",
                active ? "text-brand-700" : "text-ink-500",
              )}
            >
              <Icon className={cn("h-[1.375rem] w-[1.375rem]", active && "stroke-[2.25]")} aria-hidden="true" />
              <span className="max-w-full truncate">{t(key)}</span>
            </Link>
          );
        })}
      </div>
    </nav>
  );
}
