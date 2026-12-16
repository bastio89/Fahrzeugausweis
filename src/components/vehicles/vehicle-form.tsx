"use client";

import { useActionState } from "react";
import { useLocale, useTranslations } from "next-intl";
import { saveVehicle, type VehicleFormState } from "@/app/[locale]/app/vehicles/actions";
import { FUEL_TYPES, VEHICLE_TYPES } from "@/lib/vehicles/constants";
import { Button, buttonClasses } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Field, Input, Select } from "@/components/ui/form";
import { Alert } from "@/components/ui/alert";
import { Link } from "@/i18n/navigation";
import { RegistrationInputs } from "./registration-inputs";
import type { FieldDef } from "./field-defs";

export type VehicleFormInitial = {
  id?: string;
  values: Record<string, string>;
  extras: Record<string, string>;
};

export function VehicleForm({ fields, initial, cancelHref }: { fields: FieldDef[]; initial: VehicleFormInitial; cancelHref: string }) {
  const t = useTranslations("vehicle");
  const c = useTranslations("common");
  const vt = useTranslations("vehicleTypes");
  const ft = useTranslations("fuelTypes");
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
          <Field label={t("nextInspectionDate")} htmlFor="nextInspectionDate" hint={t("nextInspectionHint")}>
            <Input id="nextInspectionDate" name="nextInspectionDate" type="date" defaultValue={extras.nextInspectionDate} />
          </Field>
          <Field label={t("leasingEndDate")} htmlFor="leasingEndDate">
            <Input id="leasingEndDate" name="leasingEndDate" type="date" defaultValue={extras.leasingEndDate} />
          </Field>
          <Field label={t("insuranceCompany")} htmlFor="insuranceCompany">
            <Input id="insuranceCompany" name="insuranceCompany" maxLength={120} defaultValue={extras.insuranceCompany} />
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
