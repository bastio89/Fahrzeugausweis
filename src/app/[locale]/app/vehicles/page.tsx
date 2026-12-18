import type { Metadata } from "next";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { Plus, ScanLine } from "lucide-react";
import { Link } from "@/i18n/navigation";
import { requireUser } from "@/lib/session";
import { getLimits } from "@/lib/limits";
import { listVehicles } from "@/lib/vehicles/service";
import { listSharedVehicles } from "@/lib/vehicles/access";
import { PageTitle } from "@/components/app/page-title";
import { buttonClasses } from "@/components/ui/button";
import { VehicleCard } from "@/components/vehicles/vehicle-card";
import { EmptyState } from "@/components/app/empty-state";
import { SharedVehicles } from "@/components/vehicles/shared-vehicles";

export async function generateMetadata({ params }: PageProps<"/[locale]/app/vehicles">): Promise<Metadata> {
  const { locale } = await params;
  const t = await getTranslations({ locale, namespace: "vehicle" });
  return { title: t("listTitle") };
}

export default async function VehiclesPage({ params }: PageProps<"/[locale]/app/vehicles">) {
  const { locale } = await params;
  setRequestLocale(locale);
  const user = await requireUser(locale);
  const [vehicles, shared, { limits }] = await Promise.all([listVehicles(user.id), listSharedVehicles(user.id), getLimits(user.id)]);
  const t = await getTranslations("vehicle");
  const a = await getTranslations("app");

  return (
    <div>
      <PageTitle
        title={t("listTitle")}
        subtitle={a("vehiclesUsed", { used: vehicles.length, max: limits.vehicles })}
        actions={
          <>
            <Link href="/app/scan" className={buttonClasses("primary", "md")}>
              <ScanLine className="h-4 w-4" aria-hidden="true" />
              {a("scanDocument")}
            </Link>
            <Link href="/app/vehicles/new" className={buttonClasses("outline", "md")}>
              <Plus className="h-4 w-4" aria-hidden="true" />
              {a("addVehicle")}
            </Link>
          </>
        }
      />
      {vehicles.length === 0 && shared.length === 0 ? (
        <EmptyState title={a("noVehicles")} text={a("noVehiclesText")} />
      ) : vehicles.length === 0 ? null : (
        <ul className="grid grid-cols-1 gap-3 sm:grid-cols-2 sm:gap-4 2xl:grid-cols-3">
          {vehicles.map((v) => (
            <li key={v.id}>
              <VehicleCard vehicle={v} locale={locale} />
            </li>
          ))}
        </ul>
      )}
      <SharedVehicles vehicles={shared} locale={locale} />
    </div>
  );
}
