import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { requireUser } from "@/lib/session";
import { getVehicle, rowToRegistration } from "@/lib/vehicles/service";
import { toFieldTexts } from "@/lib/registration/validation";
import { VehicleForm } from "@/components/vehicles/vehicle-form";
import { vehicleFieldDefs } from "@/components/vehicles/field-defs";
import { insuranceCostsLastYear } from "@/lib/costs/service";
import { todayIso } from "@/lib/utils";
import { canReadDocuments } from "@/lib/scan/read-document";

export async function generateMetadata({ params }: PageProps<"/[locale]/app/vehicles/[id]/edit">): Promise<Metadata> {
  const { locale } = await params;
  const t = await getTranslations({ locale, namespace: "vehicle" });
  return { title: t("editTitle") };
}

export default async function EditVehiclePage({ params }: PageProps<"/[locale]/app/vehicles/[id]/edit">) {
  const { locale, id } = await params;
  setRequestLocale(locale);
  const user = await requireUser(locale);
  const v = await getVehicle(user.id, id);
  if (!v) notFound();
  const s = (x: string | number | null) => (x === null ? "" : String(x));
  const premiumSuggestion = v.insurancePremiumChf === null ? await insuranceCostsLastYear(user.id, v.id, todayIso()) : null;
  return (
    <div className="max-w-4xl">
      <VehicleForm
        fields={vehicleFieldDefs(locale)}
        cancelHref={`/app/vehicles/${v.id}`}
        premiumSuggestion={premiumSuggestion}
        photo={await canReadDocuments(user.id)}
        initial={{
          id: v.id,
          values: toFieldTexts(rowToRegistration(v)),
          extras: {
            nickname: s(v.nickname),
            vehicleType: v.vehicleType,
            fuelType: s(v.fuelType),
            nextInspectionDate: s(v.nextInspectionDate),
            insuranceCompany: s(v.insuranceCompany),
            insuranceRenewalDate: s(v.insuranceRenewalDate),
            insuranceNoticeMonths: s(v.insuranceNoticeMonths),
            insuranceCoverage: s(v.insuranceCoverage),
            insurancePremiumChf: s(v.insurancePremiumChf),
            leasingStartDate: s(v.leasingStartDate),
            leasingEndDate: s(v.leasingEndDate),
            leasingKmPerYear: s(v.leasingKmPerYear),
            leasingStartKm: s(v.leasingStartKm),
            leasingExcessChfPerKm: v.leasingExcessChfPerKm === null ? "" : String(Number(v.leasingExcessChfPerKm)),
          },
        }}
      />
    </div>
  );
}
