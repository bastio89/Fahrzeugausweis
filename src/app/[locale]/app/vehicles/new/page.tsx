import type { Metadata } from "next";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { ScanLine } from "lucide-react";
import { Link } from "@/i18n/navigation";
import { requireUser } from "@/lib/session";
import { canAddVehicle } from "@/lib/limits";
import { PageTitle } from "@/components/app/page-title";
import { Alert } from "@/components/ui/alert";
import { buttonClasses } from "@/components/ui/button";
import { VehicleForm } from "@/components/vehicles/vehicle-form";
import { vehicleFieldDefs } from "@/components/vehicles/field-defs";
import { canReadDocuments } from "@/lib/scan/read-document";

export async function generateMetadata({ params }: PageProps<"/[locale]/app/vehicles/new">): Promise<Metadata> {
  const { locale } = await params;
  const t = await getTranslations({ locale, namespace: "vehicle" });
  return { title: t("new") };
}

export default async function NewVehiclePage({ params }: PageProps<"/[locale]/app/vehicles/new">) {
  const { locale } = await params;
  setRequestLocale(locale);
  const user = await requireUser(locale);
  const t = await getTranslations("vehicle");
  const a = await getTranslations("app");

  if (!(await canAddVehicle(user.id))) {
    return (
      <div className="max-w-3xl">
        <PageTitle title={t("new")} />
        <Alert tone="warning">
          {t("limitReached")}{" "}
          <Link href="/app/settings#billing" className="font-medium underline">
            {t("limitReachedCta")}
          </Link>
        </Alert>
      </div>
    );
  }

  return (
    <div className="max-w-4xl">
      <PageTitle
        title={t("new")}
        subtitle={t("newSubtitle")}
        actions={
          <Link href="/app/scan" className={buttonClasses("outline", "md")}>
            <ScanLine className="h-4 w-4" aria-hidden="true" />
            {a("scanDocument")}
          </Link>
        }
      />
      <VehicleForm fields={vehicleFieldDefs(locale)} initial={{ values: {}, extras: { vehicleType: "pw" } }} cancelHref="/app/vehicles" photo={await canReadDocuments(user.id)} />
    </div>
  );
}
