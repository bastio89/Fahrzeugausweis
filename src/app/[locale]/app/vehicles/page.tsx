import type { Metadata } from "next";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { Car, Plus, ScanLine } from "lucide-react";
import { Link } from "@/i18n/navigation";
import { requireUser } from "@/lib/session";
import { getLimits } from "@/lib/limits";
import { listVehicles, nextMfk, plateText, vehicleName } from "@/lib/vehicles/service";
import { PageTitle } from "@/components/app/page-title";
import { buttonClasses } from "@/components/ui/button";
import { Plate } from "@/components/vehicles/plate";
import { MfkBadge } from "@/components/vehicles/mfk-badge";

export async function generateMetadata({ params }: PageProps<"/[locale]/app/vehicles">): Promise<Metadata> {
  const { locale } = await params;
  const t = await getTranslations({ locale, namespace: "vehicle" });
  return { title: t("listTitle") };
}

export default async function VehiclesPage({ params }: PageProps<"/[locale]/app/vehicles">) {
  const { locale } = await params;
  setRequestLocale(locale);
  const user = await requireUser(locale);
  const [vehicles, { limits }] = await Promise.all([listVehicles(user.id), getLimits(user.id)]);
  const t = await getTranslations("vehicle");
  const a = await getTranslations("app");
  const vt = await getTranslations("vehicleTypes");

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
      {vehicles.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-ink-300 bg-white p-10 text-center">
          <Car className="mx-auto h-10 w-10 text-ink-300" aria-hidden="true" />
          <p className="mt-3 font-medium">{a("noVehicles")}</p>
          <p className="mt-1 text-sm text-ink-600">{a("noVehiclesText")}</p>
        </div>
      ) : (
        <ul className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-3">
          {vehicles.map((v) => (
            <li key={v.id}>
              <Link
                href={`/app/vehicles/${v.id}`}
                className="block overflow-hidden rounded-2xl border border-ink-200 bg-white shadow-sm transition hover:border-brand-500 hover:shadow"
              >
                <div className="flex aspect-[16/9] items-center justify-center bg-ink-100">
                  {v.photoKey ? (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img src={`/api/files/${v.photoKey}`} alt="" className="h-full w-full object-cover" />
                  ) : (
                    <Car className="h-12 w-12 text-ink-300" aria-hidden="true" />
                  )}
                </div>
                <div className="space-y-2 p-4">
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <p className="truncate font-semibold text-ink-900">{vehicleName(v, t("unnamed"))}</p>
                      <p className="truncate text-sm text-ink-500">
                        {[v.nickname ? v.makeModel : null, vt(v.vehicleType)].filter(Boolean).join(" · ")}
                      </p>
                    </div>
                    <Plate text={plateText(v)} className="shrink-0 text-xs" />
                  </div>
                  <MfkBadge result={nextMfk(v)} locale={locale} />
                </div>
              </Link>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
