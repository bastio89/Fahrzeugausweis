import { notFound } from "next/navigation";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { Car } from "lucide-react";
import { requireUser } from "@/lib/session";
import { getVehicle, plateText, vehicleName } from "@/lib/vehicles/service";
import { Plate } from "@/components/vehicles/plate";
import { VehicleTabs } from "@/components/vehicles/vehicle-tabs";
import { PhotoUpload } from "@/components/vehicles/photo-upload";
import { Link } from "@/i18n/navigation";

export default async function VehicleLayout({ children, params }: LayoutProps<"/[locale]/app/vehicles/[id]">) {
  const { locale, id } = await params;
  setRequestLocale(locale);
  const user = await requireUser(locale);
  const v = await getVehicle(user.id, id);
  if (!v) notFound();
  const t = await getTranslations("vehicle");
  const vt = await getTranslations("vehicleTypes");

  return (
    <div className="space-y-6">
      <nav className="text-sm text-ink-500">
        <Link href="/app/vehicles" className="hover:text-ink-900">
          {t("listTitle")}
        </Link>
      </nav>
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center">
        <div className="flex h-24 w-36 shrink-0 items-center justify-center overflow-hidden rounded-xl bg-ink-100">
          {v.photoKey ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={`/api/files/${v.photoKey}`} alt="" className="h-full w-full object-cover" />
          ) : (
            <Car className="h-10 w-10 text-ink-300" aria-hidden="true" />
          )}
        </div>
        <div className="min-w-0 flex-1 space-y-2">
          <h1 className="truncate text-2xl font-bold tracking-tight" data-testid="vehicle-name">
            {vehicleName(v, t("unnamed"))}
          </h1>
          <div className="flex flex-wrap items-center gap-2 text-sm text-ink-600">
            <Plate text={plateText(v)} />
            <span>{vt(v.vehicleType)}</span>
            {v.nickname && v.makeModel && <span>· {v.makeModel}</span>}
          </div>
          <PhotoUpload vehicleId={v.id} hasPhoto={!!v.photoKey} />
        </div>
      </div>
      <VehicleTabs vehicleId={v.id} />
      {children}
    </div>
  );
}
