import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { ArrowLeft } from "lucide-react";
import { Link } from "@/i18n/navigation";
import { requireUser } from "@/lib/session";
import { getVehicle, vehicleName } from "@/lib/vehicles/service";
import { isOfferPlacement } from "@/lib/offers/eligibility";
import { buildPrefill, type PrefillField } from "@/lib/offers/handoff";
import { canPrefill, handoffLink, loadOfferContext } from "@/lib/offers/service";
import { formatDate, formatNumber } from "@/lib/utils";
import { Card, CardContent } from "@/components/ui/card";
import { HandoffChoices } from "@/components/offers/handoff-choices";

export async function generateMetadata({ params }: PageProps<"/[locale]/app/offers/[vehicleId]">): Promise<Metadata> {
  const { locale } = await params;
  const t = await getTranslations({ locale, namespace: "offers" });
  return { title: t("handoffMetaTitle"), robots: { index: false } };
}

/** Hand-off page with the choice about prefilling (docs/AFFILIATE.md 4.4). */
export default async function OfferHandoffPage({ params, searchParams }: PageProps<"/[locale]/app/offers/[vehicleId]">) {
  const { locale, vehicleId } = await params;
  setRequestLocale(locale);
  const user = await requireUser(locale);
  const ctx = await loadOfferContext(user);
  const v = ctx ? await getVehicle(user.id, vehicleId) : null;
  if (!ctx || !v) notFound();
  const sp = await searchParams;
  const placement = isOfferPlacement(sp.placement) ? sp.placement : "vehicle_card";
  const t = await getTranslations("offers");
  const vt = await getTranslations("vehicle");
  const types = await getTranslations("vehicleTypes");
  const fuels = await getTranslations("fuelTypes");
  const coverages = await getTranslations("insuranceCoverages");
  const partner = ctx.partner.name;

  const prefill = canPrefill(ctx) ? buildPrefill(v, ctx.partner.prefill) : { params: {}, fields: [] as PrefillField[] };
  const shown = (field: PrefillField): string => {
    switch (field) {
      case "firstRegistration":
        return v.firstRegistration ? `${v.firstRegistration.slice(5, 7)}.${v.firstRegistration.slice(0, 4)}` : "";
      case "vehicleType":
        return types(v.vehicleType as never);
      case "fuelType":
        return v.fuelType ? fuels(v.fuelType as never) : "";
      case "powerKw":
        return `${formatNumber(v.powerKw, locale, 0)} kW`;
      case "displacementCcm":
        return `${formatNumber(v.displacementCcm, locale, 0)} cm³`;
      case "insuranceCoverage":
        return v.insuranceCoverage ? coverages(v.insuranceCoverage as never) : "";
      case "insuranceRenewalDate":
        return formatDate(v.insuranceRenewalDate, locale);
      default:
        return String(v[field] ?? "");
    }
  };
  const withData = prefill.fields.length > 0;

  return (
    <div className="mx-auto flex max-w-lg flex-col gap-4 pb-6">
      <Link href={`/app/vehicles/${v.id}`} className="inline-flex items-center gap-1 text-sm font-medium text-ink-600 hover:text-ink-900">
        <ArrowLeft className="h-4 w-4" aria-hidden="true" />
        {vehicleName(v, vt("unnamed"))}
      </Link>
      <Card data-testid="offer-handoff">
        <CardContent className="space-y-5">
          <div className="space-y-2">
            <p className="text-xs font-semibold tracking-wide text-ink-500 uppercase">{t("label")}</p>
            <h1 className="text-2xl font-semibold tracking-[-0.02em] text-ink-950">{t("handoffTitle", { partner })}</h1>
            <p className="text-sm text-ink-600">{t("handoffText", { partner })}</p>
          </div>
          {withData && (
            <div className="space-y-2 rounded-2xl bg-ink-50 p-4">
              <p className="text-sm font-medium text-ink-900">{t("handoffPrefillQuestion")}</p>
              <dl className="space-y-1.5 text-sm" data-testid="offer-prefill-fields">
                {prefill.fields.map((f) => (
                  <div key={f} className="flex justify-between gap-4">
                    <dt className="text-ink-500">{t(`fields.${f}`)}</dt>
                    <dd className="text-right font-medium text-ink-900">{shown(f)}</dd>
                  </div>
                ))}
              </dl>
            </div>
          )}
          <p className="text-xs text-ink-500">{t("handoffNever")}</p>
          <HandoffChoices
            withData={withData ? { href: handoffLink(user.id, v.id, placement, locale, true), label: t("handoffWithData"), testId: "offer-go-with-data" } : null}
            without={{
              href: handoffLink(user.id, v.id, placement, locale, false),
              label: withData ? t("handoffWithoutData") : t("handoffContinue", { partner }),
              testId: "offer-go-without-data",
            }}
            rememberLabel={withData ? t("handoffRemember") : null}
          />
        </CardContent>
      </Card>
    </div>
  );
}
