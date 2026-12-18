import { notFound } from "next/navigation";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { requireUser } from "@/lib/session";
import { getServiceEntry } from "@/lib/service/service";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { ServiceForm } from "@/components/service/service-forms";
import { getAccessibleVehicle } from "@/lib/vehicles/access";

export default async function EditServicePage({ params }: PageProps<"/[locale]/app/vehicles/[id]/service/[entryId]/edit">) {
  const { locale, id, entryId } = await params;
  setRequestLocale(locale);
  const user = await requireUser(locale);
  // Owner or household member; entries belong to the owner's account
  const v = await getAccessibleVehicle(user.id, id);
  if (!v) notFound();
  const entry = await getServiceEntry(v.userId, entryId);
  if (!entry || entry.vehicleId !== id) notFound();
  const t = await getTranslations("service");
  return (
    <Card className="max-w-2xl">
      <CardHeader>
        <CardTitle>{t("edit")}</CardTitle>
      </CardHeader>
      <CardContent>
        <ServiceForm
          vehicleId={id}
          cancelHref={`/app/vehicles/${id}/service`}
          initial={{
            id: entry.id,
            kind: entry.kind,
            date: entry.date,
            odometerKm: entry.odometerKm,
            workshop: entry.workshop,
            work: entry.work,
            amount: entry.amountChf !== null ? entry.amountChf.toFixed(2) : null,
          }}
        />
      </CardContent>
    </Card>
  );
}
