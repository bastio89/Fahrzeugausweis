"use client";

import { useState } from "react";
import { useLocale, useTranslations } from "next-intl";
import { CalendarCheck } from "lucide-react";
import { calculateNextMfk, type MfkResult } from "@/lib/mfk";
import { VEHICLE_TYPES } from "@/lib/vehicles/constants";
import { formatDate, todayIso } from "@/lib/utils";
import { Button, buttonClasses } from "@/components/ui/button";
import { Field, Input, Select } from "@/components/ui/form";
import { Alert } from "@/components/ui/alert";
import { Link } from "@/i18n/navigation";

export function MfkCalculator() {
  const t = useTranslations("mfk");
  const vt = useTranslations("vehicleTypes");
  const locale = useLocale();
  const [vehicleType, setVehicleType] = useState("pw");
  const [firstRegistration, setFirstRegistration] = useState("");
  const [lastInspection, setLastInspection] = useState("");
  const [result, setResult] = useState<MfkResult | null>(null);

  function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    setResult(
      calculateNextMfk({
        vehicleType,
        firstRegistration: firstRegistration || null,
        lastInspectionDate: lastInspection || null,
      }),
    );
  }

  return (
    <div className="grid gap-6 md:grid-cols-2">
      <form onSubmit={onSubmit} className="space-y-4 rounded-3xl border border-ink-200/70 bg-white shadow-soft p-6">
        <Field label={t("vehicleType")} htmlFor="mfk-type">
          <Select id="mfk-type" value={vehicleType} onChange={(e) => setVehicleType(e.target.value)}>
            {VEHICLE_TYPES.map((v) => (
              <option key={v} value={v}>
                {vt(v)}
              </option>
            ))}
          </Select>
        </Field>
        <Field label={t("firstRegistration")} htmlFor="mfk-fr">
          <Input
            id="mfk-fr"
            type="date"
            max={todayIso()}
            value={firstRegistration}
            onChange={(e) => setFirstRegistration(e.target.value)}
          />
        </Field>
        <Field label={t("lastInspection")} htmlFor="mfk-last" hint={t("lastInspectionHint")}>
          <Input
            id="mfk-last"
            type="date"
            max={todayIso()}
            value={lastInspection}
            onChange={(e) => setLastInspection(e.target.value)}
          />
        </Field>
        <Button type="submit" className="w-full">
          {t("calculate")}
        </Button>
      </form>
      <div aria-live="polite" className="space-y-4">
        {result?.source === "calculated" && (
          <div className="rounded-3xl bg-[linear-gradient(160deg,#0f8a75,#0a5f53)] p-6 text-white shadow-lift">
            <CalendarCheck className="h-8 w-8 text-brand-200" aria-hidden="true" />
            <p className="mt-3 text-sm text-brand-100">{t("result")}</p>
            <p className="mt-1 text-3xl font-bold" data-testid="mfk-result">
              {formatDate(result.dueDate, locale)}
            </p>
            <p className="mt-3 text-sm text-brand-100">{t("resultNote")}</p>
            {result.basis === "projected" && <p className="mt-2 text-sm text-brand-100">{t("projectedNote")}</p>}
          </div>
        )}
        {result?.source === "calculated" && result.dueDate < todayIso() && <Alert tone="warning">{t("overdue")}</Alert>}
        {result?.source === "unknown" && (
          <Alert tone="warning">{result.reason === "unsupportedType" ? t("unsupported") : t("missingDates")}</Alert>
        )}
        {result && (
          <Link href="/register" className={buttonClasses("outline", "md")}>
            {t("appCta")}
          </Link>
        )}
      </div>
    </div>
  );
}
