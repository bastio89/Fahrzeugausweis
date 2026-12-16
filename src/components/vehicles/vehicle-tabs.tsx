"use client";

import { useTranslations } from "next-intl";
import { Link, usePathname } from "@/i18n/navigation";
import { cn } from "@/lib/utils";

const tabs = [
  { key: "overview", path: "" },
  { key: "documents", path: "/documents" },
  { key: "costs", path: "/costs" },
  { key: "fuel", path: "/fuel" },
  { key: "reminders", path: "/reminders" },
] as const;

export function VehicleTabs({ vehicleId }: { vehicleId: string }) {
  const t = useTranslations("vehicle.tabs");
  const pathname = usePathname();
  const base = `/app/vehicles/${vehicleId}`;
  return (
    <nav aria-label="Vehicle" className="-mx-4 overflow-x-auto px-4">
      <ul className="flex min-w-max gap-1 border-b border-ink-200">
        {tabs.map((tab) => {
          const href = `${base}${tab.path}`;
          const active = tab.path === "" ? pathname === base || pathname === `${base}/edit` : pathname.startsWith(href);
          return (
            <li key={tab.key}>
              <Link
                href={href}
                aria-current={active ? "page" : undefined}
                className={cn(
                  "-mb-px inline-block border-b-2 px-3 py-2 text-sm font-medium",
                  active ? "border-brand-700 text-brand-800" : "border-transparent text-ink-600 hover:text-ink-900",
                )}
              >
                {t(tab.key)}
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
