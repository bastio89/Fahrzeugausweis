import { notFound } from "next/navigation";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { ChevronLeft, Users } from "lucide-react";
import { requireUser } from "@/lib/session";
import { vehicleName } from "@/lib/vehicles/service";
import { getVehicleAccess } from "@/lib/vehicles/access";
import { Plate } from "@/components/vehicles/plate";
import { VehicleTabs } from "@/components/vehicles/vehicle-tabs";
import { PhotoUpload } from "@/components/vehicles/photo-upload";
import { VehiclePhoto } from "@/components/vehicles/vehicle-photo";
import { Link } from "@/i18n/navigation";

export default async function VehicleLayout({ children, params }: LayoutProps<"/[locale]/app/vehicles/[id]">) {
  const { locale, id } = await params;
  setRequestLocale(locale);
  const user = await requireUser(locale);
  const access = await getVehicleAccess(user.id, id);
  if (!access) notFound();
  const { vehicle: v, role } = access;
  const t = await getTranslations("vehicle");
  const vt = await getTranslations("vehicleTypes");

  return (
    <div className="space-y-6">
      <nav className="no-print">
        <Link href="/app/vehicles" className="pressable -ml-2 inline-flex h-9 items-center gap-0.5 rounded-full pr-3 pl-1.5 text-[0.9375rem] font-medium text-brand-700 hover:bg-brand-50">
          <ChevronLeft className="h-5 w-5" aria-hidden="true" />
          {t("listTitle")}
        </Link>
      </nav>
      <div className="no-print overflow-hidden rounded-[2rem] border border-ink-200/60 bg-white shadow-soft sm:flex">
        {v.photoKey && <VehiclePhoto photoKey={v.photoKey} className="aspect-[16/9] sm:aspect-auto sm:min-h-56 sm:w-[46%]" />}
        <div className="flex min-w-0 flex-1 flex-col justify-center gap-3 p-5 sm:p-7">
          <div className="flex flex-wrap items-center gap-2 text-sm text-ink-500">
            <span className="font-medium">{vt(v.vehicleType)}</span>
            {v.nickname && v.makeModel && <span className="truncate">· {v.makeModel}</span>}
          </div>
          <h1 className="font-display text-[1.875rem] leading-[1.1] font-bold tracking-[-0.028em] break-words text-ink-950 sm:text-[2.25rem]" data-testid="vehicle-name">
            {vehicleName(v, t("unnamed"))}
          </h1>
          <div>
            <Plate canton={v.plateCanton} number={v.plateNumber} className="block h-11 sm:h-12" />
          </div>
          {role === "owner" ? (
            <PhotoUpload vehicleId={v.id} hasPhoto={!!v.photoKey} />
          ) : (
            <p className="inline-flex items-center gap-1.5 text-sm text-ink-500" data-testid="shared-by">
              <Users className="h-4 w-4" aria-hidden="true" />
              {t("sharedBy", { name: access.ownerName })}
            </p>
          )}
        </div>
      </div>
      <VehicleTabs vehicleId={v.id} owner={role === "owner"} />
      {children}
    </div>
  );
}
