"use client";

import { useActionState, useMemo, useState } from "react";
import { useLocale, useTranslations } from "next-intl";
import { AlertTriangle } from "lucide-react";
import { confirmScan, discardScan, type ConfirmState } from "@/app/[locale]/app/scan/actions";
import { FUEL_TYPES, VEHICLE_TYPES } from "@/lib/vehicles/constants";
import type { Issue } from "@/lib/registration/validation";
import { Alert } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Field, Input, Select } from "@/components/ui/form";
import { Link } from "@/i18n/navigation";
import { RegistrationInputs } from "@/components/vehicles/registration-inputs";
import type { FieldDef } from "@/components/vehicles/field-defs";

export type ReviewVehicle = { id: string; name: string; stammnummer: string | null; vin: string | null };

export function ScanReviewForm({
  jobId,
  fields,
  values,
  issues,
  confidence,
  vehicles,
  defaultTarget,
  guessedType,
}: {
  jobId: string;
  fields: FieldDef[];
  values: Record<string, string>;
  issues: Issue[];
  confidence: Record<string, number>;
  vehicles: ReviewVehicle[];
  defaultTarget: string;
  guessedType: string;
}) {
  const t = useTranslations("scan");
  const v = useTranslations("vehicle");
  const c = useTranslations("common");
  const vt = useTranslations("vehicleTypes");
  const ft = useTranslations("fuelTypes");
  const locale = useLocale();
  const [state, action, pending] = useActionState<ConfirmState, FormData>(confirmScan, {});
  const [target, setTarget] = useState(defaultTarget);
  const shownValues = state.values ?? values;
  const shownIssues = state.issues ?? issues;
  const extras = state.extras ?? {};
  const formKey = JSON.stringify(state.values ?? null);

  const targetVehicle = vehicles.find((x) => x.id === target);
  const mismatch = useMemo(() => {
    if (!targetVehicle) return false;
    const sn = values["18"];
    const vin = values["23"];
    return (
      (!!sn && !!targetVehicle.stammnummer && sn !== targetVehicle.stammnummer) ||
      (!!vin && !!targetVehicle.vin && vin !== targetVehicle.vin)
    );
  }, [targetVehicle, values]);

  return (
    <div className="space-y-6">
      <form action={action} className="space-y-6" key={formKey} noValidate>
        <input type="hidden" name="locale" value={locale} />
        <input type="hidden" name="jobId" value={jobId} />
        {state.error === "invalid" && <Alert tone="danger">{v("invalidData")}</Alert>}
        {state.error === "notFound" && <Alert tone="danger">{t("expired")}</Alert>}
        {state.error === "limit" && (
          <Alert tone="warning">
            {v("limitReached")}{" "}
            <Link href="/app/settings#billing" className="font-medium underline">
              {v("limitReachedCta")}
            </Link>
          </Alert>
        )}

        <Card>
          <CardContent className="space-y-4">
            <Field label={t("vehicleTarget")} htmlFor="target">
              <Select id="target" name="target" value={target} onChange={(e) => setTarget(e.target.value)}>
                <option value="new">{t("newVehicle")}</option>
                {vehicles.map((x) => (
                  <option key={x.id} value={x.id}>
                    {t("updateVehicle", { name: x.name })}
                  </option>
                ))}
              </Select>
            </Field>
            {targetVehicle && <p className="text-sm text-ink-600">{t("forVehicle", { name: targetVehicle.name })}</p>}
            {mismatch && (
              <Alert tone="warning" className="flex items-start gap-2">
                <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
                {t("mismatchWarning")}
              </Alert>
            )}
            {target === "new" && (
              <div className="grid gap-4 sm:grid-cols-2">
                <Field label={v("nickname")} htmlFor="nickname" className="sm:col-span-2">
                  <Input id="nickname" name="nickname" maxLength={80} defaultValue={extras.nickname} />
                </Field>
                <Field label={v("vehicleType")} htmlFor="vehicleType">
                  <Select id="vehicleType" name="vehicleType" defaultValue={extras.vehicleType || guessedType}>
                    {VEHICLE_TYPES.map((x) => (
                      <option key={x} value={x}>
                        {vt(x)}
                      </option>
                    ))}
                  </Select>
                </Field>
                <Field label={v("fuelType")} htmlFor="fuelType" hint={v("fuelTypeHint")}>
                  <Select id="fuelType" name="fuelType" defaultValue={extras.fuelType}>
                    <option value="">–</option>
                    {FUEL_TYPES.map((x) => (
                      <option key={x} value={x}>
                        {ft(x)}
                      </option>
                    ))}
                  </Select>
                </Field>
              </div>
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>{v("registrationData")}</CardTitle>
          </CardHeader>
          <CardContent>
            <RegistrationInputs fields={fields} values={shownValues} issues={shownIssues} confidence={state.values ? undefined : confidence} />
          </CardContent>
        </Card>

        <div className="flex flex-wrap gap-3">
          <Button type="submit" size="lg" disabled={pending} data-testid="scan-confirm">
            {pending ? c("saving") : t("confirm")}
          </Button>
          <Button type="submit" variant="ghost" size="lg" formAction={discardScan} disabled={pending}>
            {t("discard")}
          </Button>
        </div>
      </form>
    </div>
  );
}
