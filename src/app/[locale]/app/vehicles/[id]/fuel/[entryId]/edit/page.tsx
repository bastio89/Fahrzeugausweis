import { notFound } from "next/navigation";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { requireUser } from "@/lib/session";
import { getFuel } from "@/lib/costs/service";
import type { FuelUnit } from "@/lib/fuel/consumption";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { FuelForm } from "@/components/logbook/entry-forms";
import { getAccessibleVehicle } from "@/lib/vehicles/access";

export default async function EditFuelPage({ params }: PageProps<"/[locale]/app/vehicles/[id]/fuel/[entryId]/edit">) {
  const { locale, id, entryId } = await params;
  setRequestLocale(locale);
  const user = await requireUser(locale);
  // Owner or household member; entries belong to the owner's account
  const v = await getAccessibleVehicle(user.id, id);
  if (!v) notFound();
  const e = await getFuel(v.userId, entryId);
  if (!e || e.vehicleId !== id) notFound();
  const t = await getTranslations("fuel");
  return (
    <Card className="max-w-2xl">
      <CardHeader>
        <CardTitle>{t("edit")}</CardTitle>
      </CardHeader>
      <CardContent>
        <FuelForm
          vehicleId={id}
          defaultUnit={e.unit as FuelUnit}
          cancelHref={`/app/vehicles/${id}/fuel`}
          initial={{ id: e.id, date: e.date, quantity: e.quantity, unit: e.unit, totalChf: e.totalChf, odometerKm: e.odometerKm, fullTank: e.fullTank, note: e.note }}
        />
      </CardContent>
    </Card>
  );
}
