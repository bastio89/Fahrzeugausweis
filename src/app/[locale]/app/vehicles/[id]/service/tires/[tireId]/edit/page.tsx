import { notFound } from "next/navigation";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { requireUser } from "@/lib/session";
import { getTireSet } from "@/lib/service/service";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { TireForm } from "@/components/service/service-forms";
import { getAccessibleVehicle } from "@/lib/vehicles/access";
import { cachedTypeData } from "@/lib/type-data/service";
import { approvedTireSizes } from "@/lib/type-data/astra";

export default async function EditTirePage({ params }: PageProps<"/[locale]/app/vehicles/[id]/service/tires/[tireId]/edit">) {
  const { locale, id, tireId } = await params;
  setRequestLocale(locale);
  const user = await requireUser(locale);
  // Owner or household member; entries belong to the owner's account
  const v = await getAccessibleVehicle(user.id, id);
  if (!v) notFound();
  const set = await getTireSet(v.userId, tireId);
  if (!set || set.vehicleId !== id) notFound();
  const t = await getTranslations("service");
  // Suggestions from the type data the overview already loaded (no request to ASTRA here).
  const sizes = approvedTireSizes(await cachedTypeData(v.typeApproval, locale));
  return (
    <Card className="max-w-2xl">
      <CardHeader>
        <CardTitle>{t("editTire")}</CardTitle>
      </CardHeader>
      <CardContent>
        <TireForm
          vehicleId={id}
          cancelHref={`/app/vehicles/${id}/service`}
          sizes={sizes}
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
