import { getTranslations } from "next-intl/server";
import { Landmark } from "lucide-react";
import { Link } from "@/i18n/navigation";
import type { Vehicle } from "@/lib/vehicles/service";
import { TAX_BASIS, cantonName, isCanton } from "@/lib/tax/cantons";
import { computeVehicleTax, driveFromFuel } from "@/lib/tax/compute";
import { loadTypeDataOnce, typeCo2 } from "@/lib/type-data/service";
import { formatChf, formatNumber, todayIso } from "@/lib/utils";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { buttonClasses } from "@/components/ui/button";

/** Link to the tax calculator with the vehicle's registration values (and the type's CO2) filled in. */
export function taxCalculatorHref(v: Vehicle, co2: number | null = null): string {
  const q = new URLSearchParams();
  if (isCanton(v.plateCanton)) q.set("canton", v.plateCanton);
  q.set("drive", driveFromFuel(v.fuelType));
  if (v.displacementCcm) q.set("ccm", String(v.displacementCcm));
  if (v.grossWeightKg) q.set("kg", String(v.grossWeightKg));
  if (v.curbWeightKg) q.set("curb", String(v.curbWeightKg));
  if (v.powerKw) q.set("kw", String(Number(v.powerKw)));
  if (v.firstRegistration) q.set("first", v.firstRegistration.slice(0, 4));
  if (co2 !== null) q.set("co2", String(co2));
  return `/tools/vehicle-tax?${q.toString()}`;
}

/** Estimated yearly vehicle tax for passenger cars on the overview. */
export async function TaxCard({ v, locale }: { v: Vehicle; locale: string }) {
  if (v.vehicleType !== "pw") return null;
  const t = await getTranslations("tax");
  const canton = isCanton(v.plateCanton) ? v.plateCanton : null;
  const year = Number(todayIso().slice(0, 4));
  // CO2 is not on the registration document; ASTRA's type data has it for types since about 2018.
  const typeData = await loadTypeDataOnce(v.typeApproval, locale);
  const co2 = typeCo2(typeData.status === "ok" ? typeData.data : null);
  const result = canton
    ? computeVehicleTax({
        canton,
        drive: driveFromFuel(v.fuelType),
        displacementCcm: v.displacementCcm,
        grossWeightKg: v.grossWeightKg,
        curbWeightKg: v.curbWeightKg,
        powerKw: v.powerKw === null ? null : Number(v.powerKw),
        firstRegistration: v.firstRegistration,
        co2,
        year,
      })
    : null;
  const name = canton ? cantonName(canton, locale) : "";
  // The card has no energy label or CO2 value: say when they could change the amount.
  const refine = result?.status === "ok" && result.notes.some((n) => n === "needEfficiency" || n === "needCo2" || n === "sgNoLabel" || n === "vdCo2");

  return (
    <Card data-testid="tax-card" data-status={result?.status ?? "noCanton"}>
      <CardHeader>
        <CardTitle className="flex items-center gap-2">
          <Landmark className="h-5 w-5 text-brand-700" aria-hidden="true" />
          {t("cardTitle")}
        </CardTitle>
      </CardHeader>
      <CardContent className="space-y-3 text-sm">
        {result?.status === "ok" && (
          <div>
            <p className="text-xs text-ink-500">{t("cardLabel", { canton: name, year })}</p>
            <p className="mt-0.5 text-xl font-semibold tabular-nums text-ink-950" data-testid="tax-card-amount">
              {t("cardAmount", { amount: formatChf(result.amount, locale, { whole: true }) })}
            </p>
            {result.notes.includes("evExempt") && <p className="mt-1 text-ink-600">{t("notes.evExempt")}</p>}
            {co2 !== null && (
              <p className="mt-1 text-ink-600" data-testid="tax-card-co2">
                {t("cardCo2", { co2: formatNumber(co2, locale) })}
              </p>
            )}
            {refine && <p className="mt-1 text-ink-600">{t("cardRefine")}</p>}
          </div>
        )}
        {result?.status === "missing" && <p className="text-ink-600">{t("cardMissing", { canton: name })}</p>}
        {result?.status === "unsupported" && canton && (
          <p className="text-ink-600">{t("guideBasis", { canton: name, basis: t(`basis.${TAX_BASIS[canton]}`) })}</p>
        )}
        {!result && <p className="text-ink-600">{t("cardNoCanton")}</p>}
        <Link href={taxCalculatorHref(v, co2)} className={buttonClasses("outline", "sm")} data-testid="tax-card-link">
          {result?.status === "ok" ? t("cardAdjust") : t("cardOpen")}
        </Link>
      </CardContent>
    </Card>
  );
}
