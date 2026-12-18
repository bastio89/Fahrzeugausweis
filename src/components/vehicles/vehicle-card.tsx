import type { ReactNode } from "react";
import { getTranslations } from "next-intl/server";
import { Link } from "@/i18n/navigation";
import type { Vehicle } from "@/lib/db/schema";
import { nextMfk, vehicleName } from "@/lib/vehicles/service";
import { Plate } from "./plate";
import { MfkBadge } from "./mfk-badge";
import { VehiclePhoto } from "./vehicle-photo";

/** Keeps short hyphenated words such as "Mercedes-Benz" or "Rolls-Royce" on one line. */
function KeepHyphenated({ text }: { text: string }) {
  return text.split(/(\s+)/).map((part, i) =>
    part.includes("-") && part.length <= 16 ? (
      <span key={i} className="whitespace-nowrap">
        {part}
      </span>
    ) : (
      part
    ),
  );
}

/**
 * One vehicle in a list. Make and model are never cut off: two cars of the same make
 * must be told apart at a glance, so the name wraps and the plate sits below it.
 * The user's own photo shows as a thumbnail; without one there is no picture.
 * The vehicle type is only named when it is not a passenger car.
 */
export async function VehicleCard({ vehicle, locale, footer }: { vehicle: Vehicle; locale: string; footer?: ReactNode }) {
  const t = await getTranslations("vehicle");
  const vt = await getTranslations("vehicleTypes");
  const name = vehicleName(vehicle, t("unnamed"));
  const subtitle = vehicle.nickname ? vehicle.makeModel : null;
  const hasPlate = Boolean(vehicle.plateCanton || vehicle.plateNumber);
  // Almost every vehicle is a passenger car; only name the type when it is something else
  const type = vehicle.vehicleType === "pw" ? null : vt(vehicle.vehicleType);

  return (
    <Link
      href={`/app/vehicles/${vehicle.id}`}
      data-testid="vehicle-card"
      className="pressable @container flex h-full flex-col gap-4 rounded-[1.75rem] border border-ink-200/60 bg-white p-5 shadow-soft hover:shadow-lift"
    >
      {/* flow-root + float: the name runs beside the photo and then uses the full width below it */}
      <div className="flow-root">
        {vehicle.photoKey && <VehiclePhoto photoKey={vehicle.photoKey} className="float-right mb-2 ml-3 h-12 w-16 rounded-xl @2xs:h-16 @2xs:w-24 @2xs:rounded-2xl" />}
        <p className="text-[1.125rem] leading-snug font-semibold tracking-[-0.015em] text-pretty break-words text-ink-950" data-testid="vehicle-card-name">
          <KeepHyphenated text={name} />
        </p>
        {subtitle && (
          <p className="mt-0.5 text-[0.9375rem] leading-snug break-words text-ink-700">
            <KeepHyphenated text={subtitle} />
          </p>
        )}
        {(hasPlate || type) && (
          <div className="mt-2.5 flex flex-wrap items-center gap-x-2.5 gap-y-1.5">
            <Plate canton={vehicle.plateCanton} number={vehicle.plateNumber} />
            {type && <span className="text-sm text-ink-500">{type}</span>}
          </div>
        )}
      </div>
      <MfkBadge result={nextMfk(vehicle)} locale={locale} />
      {footer && <div className="mt-auto border-t border-ink-100 pt-3 text-xs text-ink-500">{footer}</div>}
    </Link>
  );
}
