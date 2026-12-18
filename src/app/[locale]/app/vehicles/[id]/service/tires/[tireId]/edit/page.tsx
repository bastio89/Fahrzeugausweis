import { notFound } from "next/navigation";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { requireUser } from "@/lib/session";
import { getTireSet } from "@/lib/service/service";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { TireForm } from "@/components/service/service-forms";

export default async function EditTirePage({ params }: PageProps<"/[locale]/app/vehicles/[id]/service/tires/[tireId]/edit">) {
  const { locale, id, tireId } = await params;
  setRequestLocale(locale);
  const user = await requireUser(locale);
  const set = await getTireSet(user.id, tireId);
  if (!set || set.vehicleId !== id) notFound();
  const t = await getTranslations("service");
  return (
    <Card className="max-w-2xl">
      <CardHeader>
        <CardTitle>{t("editTire")}</CardTitle>
      </CardHeader>
      <CardContent>
        <TireForm
          vehicleId={id}
          cancelHref={`/app/vehicles/${id}/service`}
          initial={{
            id: set.id,
            season: set.season,
            label: set.label,
            size: set.size,
            dot: set.dot,
            treadMm: set.treadMm,
            treadMeasuredAt: set.treadMeasuredAt,
            storage: set.storage,
            notes: set.notes,
          }}
        />
      </CardContent>
    </Card>
  );
}
