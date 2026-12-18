"use client";

import { useTranslations } from "next-intl";
import { Link, usePathname } from "@/i18n/navigation";
import { cn } from "@/lib/utils";

const tabs = [
  { key: "overview", path: "" },
  { key: "documents", path: "/documents" },
  { key: "costs", path: "/costs" },
  { key: "fuel", path: "/fuel" },
  { key: "service", path: "/service" },
  { key: "reminders", path: "/reminders" },
  { key: "dossier", path: "/dossier" },
] as const;

export function VehicleTabs({ vehicleId, owner = true }: { vehicleId: string; owner?: boolean }) {
  const t = useTranslations("vehicle.tabs");
  const pathname = usePathname();
  const base = `/app/vehicles/${vehicleId}`;
  return (
    <nav aria-label="Vehicle" className="no-print no-scrollbar -mx-4 overflow-x-auto px-4 sm:mx-0 sm:px-0">
      <ul className="inline-flex min-w-max gap-1 rounded-full bg-ink-900/[0.05] p-1">
        {tabs.filter((tab) => owner || tab.key !== "dossier").map((tab) => {
          const href = `${base}${tab.path}`;
          const active = tab.path === "" ? pathname === base || pathname === `${base}/edit` : pathname.startsWith(href);
          return (
            <li key={tab.key}>
              <Link
                href={href}
                aria-current={active ? "page" : undefined}
                className={cn(
                  "pressable inline-flex min-h-9 items-center rounded-full px-4 text-sm font-semibold",
                  active ? "bg-white text-ink-950 shadow-soft" : "text-ink-600 hover:text-ink-900",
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
