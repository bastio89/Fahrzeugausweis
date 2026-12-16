import { notFound } from "next/navigation";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { requireUser } from "@/lib/session";
import { getCost } from "@/lib/costs/service";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { CostForm } from "@/components/logbook/entry-forms";

export default async function EditCostPage({ params }: PageProps<"/[locale]/app/vehicles/[id]/costs/[entryId]/edit">) {
  const { locale, id, entryId } = await params;
  setRequestLocale(locale);
  const user = await requireUser(locale);
  const entry = await getCost(user.id, entryId);
  if (!entry || entry.vehicleId !== id) notFound();
  const t = await getTranslations("costs");
  return (
    <Card className="max-w-2xl">
      <CardHeader>
        <CardTitle>{t("edit")}</CardTitle>
      </CardHeader>
      <CardContent>
        <CostForm
          vehicleId={id}
          cancelHref={`/app/vehicles/${id}/costs`}
          initial={{ id: entry.id, category: entry.category, amount: entry.amountChf, date: entry.date, odometerKm: entry.odometerKm, note: entry.note }}
        />
      </CardContent>
    </Card>
  );
}
