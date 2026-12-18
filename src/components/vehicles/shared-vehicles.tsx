import { getTranslations } from "next-intl/server";
import { Users } from "lucide-react";
import type { SharedVehicle } from "@/lib/vehicles/access";
import { VehicleCard } from "./vehicle-card";

/** Vehicles other people share with the user (household), below the user's own. */
export async function SharedVehicles({ vehicles, locale, className = "mt-8" }: { vehicles: SharedVehicle[]; locale: string; className?: string }) {
  if (vehicles.length === 0) return null;
  const t = await getTranslations("household");
  return (
    <section className={className} data-testid="shared-vehicles">
      <h2 className="mb-3 text-xl font-semibold tracking-[-0.02em] text-ink-950">{t("sharedWithYou")}</h2>
      <ul className="grid grid-cols-1 gap-3 sm:grid-cols-2 sm:gap-4 2xl:grid-cols-3">
        {vehicles.map((v) => (
          <li key={v.id}>
            <VehicleCard
              vehicle={v}
              locale={locale}
              footer={
                <span className="inline-flex items-center gap-1.5">
                  <Users className="h-3.5 w-3.5" aria-hidden="true" />
                  {t("sharedByShort", { name: v.ownerName })}
                </span>
              }
            />
          </li>
        ))}
      </ul>
    </section>
  );
}
