import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { requireUser } from "@/lib/session";
import { CsvImport } from "@/components/import/csv-import";
import { getAccessibleVehicle } from "@/lib/vehicles/access";

export async function generateMetadata({ params }: PageProps<"/[locale]/app/vehicles/[id]/import">): Promise<Metadata> {
  const { locale } = await params;
  const t = await getTranslations({ locale, namespace: "import" });
  return { title: t("title") };
}

export default async function ImportPage({ params }: PageProps<"/[locale]/app/vehicles/[id]/import">) {
  const { locale, id } = await params;
  setRequestLocale(locale);
  const user = await requireUser(locale);
  const v = await getAccessibleVehicle(user.id, id);
  if (!v) notFound();
  const t = await getTranslations("import");
  return (
    <div className="max-w-5xl space-y-6">
      <div>
        <h2 className="text-xl font-semibold tracking-tight text-ink-950">{t("title")}</h2>
        <p className="mt-1 max-w-3xl text-sm text-ink-600">{t("intro")}</p>
      </div>
      <CsvImport vehicleId={v.id} />
    </div>
  );
}
