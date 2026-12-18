"use client";

import { useActionState, useRef } from "react";
import { useLocale, useTranslations } from "next-intl";
import { saveVehicle, type VehicleFormState } from "@/app/[locale]/app/vehicles/actions";
import { FUEL_TYPES, INSURANCE_COVERAGES, VEHICLE_TYPES } from "@/lib/vehicles/constants";
import { formatChf } from "@/lib/utils";
import { Button, buttonClasses } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Field, Input, Select } from "@/components/ui/form";
import { Alert } from "@/components/ui/alert";
import { Link } from "@/i18n/navigation";
import { RegistrationInputs } from "./registration-inputs";
import type { FieldDef } from "./field-defs";
import { DocumentPhotoReader } from "@/components/scan/document-photo-reader";

export type VehicleFormInitial = {
  id?: string;
  values: Record<string, string>;
  extras: Record<string, string>;
};

export function VehicleForm({
  fields,
  initial,
  cancelHref,
  premiumSuggestion = null,
  photo = false,
}: {
  fields: FieldDef[];
  initial: VehicleFormInitial;
  cancelHref: string;
  /** Offer reading the MFK notice and the policy from a photo (needs an AI provider). */
  photo?: boolean;
  /** Sum of the insurance cost entries of the last 12 months, offered as the yearly premium. */
  premiumSuggestion?: number | null;
}) {
  const t = useTranslations("vehicle");
  const c = useTranslations("common");
  const vt = useTranslations("vehicleTypes");
  const ft = useTranslations("fuelTypes");
  const ct = useTranslations("insuranceCoverages");
  const premiumRef = useRef<HTMLInputElement>(null);
  const locale = useLocale();
  const [state, action, pending] = useActionState<VehicleFormState, FormData>(saveVehicle, {});
  const values = state.values ?? initial.values;
  const extras = state.extras ?? initial.extras;
  // Remount inputs when the server returns corrected values
  const formKey = JSON.stringify(state.values ?? null);

  return (
    <form action={action} className="space-y-6" key={formKey} noValidate>
      <input type="hidden" name="locale" value={locale} />
      {initial.id && <input type="hidden" name="id" value={initial.id} />}
      {state.error === "invalid" && <Alert tone="danger">{t("invalidData")}</Alert>}
      {state.error === "limit" && (
        <Alert tone="warning">
          {t("limitReached")}{" "}
          <Link href="/app/settings#billing" className="font-medium underline">
            {t("limitReachedCta")}
          </Link>
        </Alert>
      )}
      <Card>
        <CardContent className="grid gap-4 sm:grid-cols-3">
          <Field label={t("nickname")} htmlFor="nickname">
            <Input id="nickname" name="nickname" maxLength={80} defaultValue={extras.nickname} />
          </Field>
          <Field label={t("vehicleType")} htmlFor="vehicleType">
            <Select id="vehicleType" name="vehicleType" defaultValue={extras.vehicleType || "pw"}>
              {VEHICLE_TYPES.map((v) => (
                <option key={v} value={v}>
                  {vt(v)}
                </option>
              ))}
            </Select>
          </Field>
          <Field label={t("fuelType")} htmlFor="fuelType" hint={t("fuelTypeHint")}>
            <Select id="fuelType" name="fuelType" defaultValue={extras.fuelType}>
              <option value="">–</option>
              {FUEL_TYPES.map((v) => (
                <option key={v} value={v}>
                  {ft(v)}
                </option>
              ))}
            </Select>
          </Field>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>{t("registrationData")}</CardTitle>
        </CardHeader>
        <CardContent>
          <RegistrationInputs fields={fields} values={values} issues={state.issues} />
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>{t("datesTitle")}</CardTitle>
        </CardHeader>
        <CardContent className="grid gap-4 sm:grid-cols-2">
          {photo && <DocumentPhotoReader kind="mfkNotice" target="mfk" vehicleId={initial.id} className="sm:col-span-2" />}
          <Field label={t("nextInspectionDate")} htmlFor="nextInspectionDate" hint={t("nextInspectionHint")}>
            <Input id="nextInspectionDate" name="nextInspectionDate" type="date" defaultValue={extras.nextInspectionDate} />
          </Field>
        </CardContent>
      </Card>

      <Card id="leasing" className="scroll-mt-24">
        <CardHeader>
          <CardTitle>{t("leasingTitle")}</CardTitle>
          <CardDescription>{t("leasingIntro")}</CardDescription>
        </CardHeader>
        <CardContent className="grid gap-4 sm:grid-cols-2">
          <Field
            label={t("leasingStartDate")}
            htmlFor="leasingStartDate"
            error={state.extrasErrors?.includes("leasingStartDate") ? t("leasingDatesInvalid") : undefined}
          >
            <Input id="leasingStartDate" name="leasingStartDate" type="date" defaultValue={extras.leasingStartDate} />
          </Field>
          <Field
            label={t("leasingEnd")}
            htmlFor="leasingEndDate"
            error={state.extrasErrors?.includes("leasingEndDate") ? t("leasingDatesInvalid") : undefined}
          >
            <Input id="leasingEndDate" name="leasingEndDate" type="date" defaultValue={extras.leasingEndDate} />
          </Field>
          <Field
            label={t("leasingKmPerYear")}
            htmlFor="leasingKmPerYear"
            hint={t("leasingKmPerYearHint")}
            error={state.extrasErrors?.includes("leasingKmPerYear") ? t("leasingKmPerYearInvalid") : undefined}
          >
            <Input id="leasingKmPerYear" name="leasingKmPerYear" inputMode="numeric" maxLength={12} placeholder="15'000" defaultValue={extras.leasingKmPerYear} />
          </Field>
          <Field
            label={t("leasingStartKm")}
            htmlFor="leasingStartKm"
            hint={t("leasingStartKmHint")}
            error={state.extrasErrors?.includes("leasingStartKm") ? t("leasingStartKmInvalid") : undefined}
          >
            <Input id="leasingStartKm" name="leasingStartKm" inputMode="numeric" maxLength={12} placeholder="0" defaultValue={extras.leasingStartKm} />
          </Field>
          <Field
            label={t("leasingExcess")}
            htmlFor="leasingExcessChfPerKm"
            hint={t("leasingExcessHint")}
            error={state.extrasErrors?.includes("leasingExcessChfPerKm") ? t("leasingExcessInvalid") : undefined}
          >
            <Input id="leasingExcessChfPerKm" name="leasingExcessChfPerKm" inputMode="decimal" maxLength={10} placeholder="0.15" defaultValue={extras.leasingExcessChfPerKm} />
          </Field>
        </CardContent>
      </Card>

      <Card id="insurance" className="scroll-mt-24">
        <CardHeader>
          <CardTitle>{t("insuranceTitle")}</CardTitle>
          <CardDescription>{t("insuranceIntro")}</CardDescription>
        </CardHeader>
        <CardContent className="grid gap-4 sm:grid-cols-2">
          {photo && <DocumentPhotoReader kind="policy" target="insurance" vehicleId={initial.id} className="sm:col-span-2" />}
          <Field label={t("insuranceCompany")} htmlFor="insuranceCompany">
            <Input id="insuranceCompany" name="insuranceCompany" maxLength={120} defaultValue={extras.insuranceCompany} />
          </Field>
          <Field label={t("insuranceCoverage")} htmlFor="insuranceCoverage">
            <Select id="insuranceCoverage" name="insuranceCoverage" defaultValue={extras.insuranceCoverage}>
              <option value="">–</option>
              {INSURANCE_COVERAGES.map((v) => (
                <option key={v} value={v}>
                  {ct(v)}
                </option>
              ))}
            </Select>
          </Field>
          <Field
            label={t("insurancePremium")}
            htmlFor="insurancePremiumChf"
            error={state.extrasErrors?.includes("insurancePremiumChf") ? t("insurancePremiumInvalid") : undefined}
            hint={
              premiumSuggestion !== null && !extras.insurancePremiumChf ? (
                <>
                  {t("insurancePremiumSuggestion", { amount: formatChf(premiumSuggestion, locale) })}{" "}
                  <button
                    type="button"
                    className="font-semibold text-brand-700 underline"
                    onClick={() => {
                      if (premiumRef.current) premiumRef.current.value = premiumSuggestion.toFixed(2);
                    }}
                  >
                    {t("insurancePremiumApply")}
                  </button>
                </>
              ) : (
                t("insurancePremiumHint")
              )
            }
          >
            <Input
              ref={premiumRef}
              id="insurancePremiumChf"
              name="insurancePremiumChf"
              inputMode="decimal"
              maxLength={20}
              placeholder="1'240.00"
              defaultValue={extras.insurancePremiumChf}
            />
          </Field>
          <div className="grid grid-cols-2 gap-4">
            <Field label={t("insuranceRenewalDate")} htmlFor="insuranceRenewalDate">
              <Input id="insuranceRenewalDate" name="insuranceRenewalDate" type="date" defaultValue={extras.insuranceRenewalDate} />
            </Field>
            <Field label={t("insuranceNoticeMonths")} htmlFor="insuranceNoticeMonths">
              <Input
                id="insuranceNoticeMonths"
                name="insuranceNoticeMonths"
                type="number"
                min={0}
                max={24}
                defaultValue={extras.insuranceNoticeMonths || "3"}
              />
            </Field>
          </div>
        </CardContent>
      </Card>

      <div className="flex flex-wrap gap-3">
        <Button type="submit" size="lg" disabled={pending}>
          {pending ? c("saving") : c("save")}
        </Button>
        <Link href={cancelHref} className={buttonClasses("ghost", "lg")}>
          {c("cancel")}
        </Link>
      </div>
    </form>
  );
}
