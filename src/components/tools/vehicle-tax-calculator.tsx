"use client";

import { useState } from "react";
import { useLocale, useTranslations } from "next-intl";
import { ExternalLink, Landmark } from "lucide-react";
import { SWISS_CANTONS } from "@/lib/registration/fields";
import { BASIS_FIELDS, TAX_BASIS, TCS_OVERVIEW_URL, cantonName, taxSource, type Canton } from "@/lib/tax/cantons";
import {
  CALCULATED_CANTONS,
  DRIVES,
  EFFICIENCY_CLASSES,
  computeVehicleTax,
  isCalculated,
  taxInputsFor,
  usesEfficiency,
  type Drive,
  type Efficiency,
  type TaxInputKey,
} from "@/lib/tax/compute";
import { parseDecimal } from "@/lib/numbers";
import { formatChf } from "@/lib/utils";
import { Field, Input, Select } from "@/components/ui/form";
import { Alert } from "@/components/ui/alert";

export type TaxCalculatorInitial = {
  canton?: Canton;
  drive?: Drive;
  displacementCcm?: string;
  grossWeightKg?: string;
  curbWeightKg?: string;
  powerKw?: string;
  co2?: string;
  efficiency?: Efficiency;
  firstYear?: string;
};

const INPUT_META: Record<TaxInputKey, { nr?: string; unit: string }> = {
  displacementCcm: { nr: "37", unit: "cm³" },
  grossWeightKg: { nr: "33", unit: "kg" },
  curbWeightKg: { nr: "30", unit: "kg" },
  powerKw: { nr: "76", unit: "kW" },
  co2: { unit: "g/km" },
};

const num = (s: string | undefined) => {
  const n = parseDecimal(s);
  return n !== null && Number.isFinite(n) ? n : null;
};

export function VehicleTaxCalculator({ initial, taxYear }: { initial: TaxCalculatorInitial; taxYear: number }) {
  const t = useTranslations("tax");
  const locale = useLocale();
  const [canton, setCanton] = useState<Canton>(initial.canton ?? "ZH");
  const [drive, setDrive] = useState<Drive>(initial.drive ?? "combustion");
  const [values, setValues] = useState<Record<TaxInputKey, string>>({
    displacementCcm: initial.displacementCcm ?? "",
    grossWeightKg: initial.grossWeightKg ?? "",
    curbWeightKg: initial.curbWeightKg ?? "",
    powerKw: initial.powerKw ?? "",
    co2: initial.co2 ?? "",
  });
  const [efficiency, setEfficiency] = useState<Efficiency | "">(initial.efficiency ?? "");
  const [firstYear, setFirstYear] = useState(initial.firstYear ?? "");

  const calculated = isCalculated(canton);
  const inputs = taxInputsFor(canton, drive);
  const showEfficiency = usesEfficiency(canton, drive);
  const showFirstYear = calculated && canton !== "AG" && !(canton === "ZH" && drive === "electric");
  const year = /^\d{4}$/.test(firstYear) ? Number(firstYear) : null;
  const result = computeVehicleTax({
    canton,
    drive,
    displacementCcm: num(values.displacementCcm),
    grossWeightKg: num(values.grossWeightKg),
    curbWeightKg: num(values.curbWeightKg),
    powerKw: num(values.powerKw),
    co2: num(values.co2),
    efficiency: efficiency || null,
    firstRegistration: year && year >= 1900 && year <= taxYear ? `${year}-01-01` : null,
    year: taxYear,
  });
  const name = cantonName(canton, locale);
  const source = taxSource(canton, locale);
  const fieldLabel = (k: TaxInputKey) => {
    const meta = INPUT_META[k];
    return meta.nr ? `${t(`inputs.${k}`)} (${t("field", { nr: meta.nr })})` : t(`inputs.${k}`);
  };
  const byName = (a: Canton, b: Canton) => cantonName(a, locale).localeCompare(cantonName(b, locale), locale);

  return (
    <div className="grid gap-6 md:grid-cols-2" id="rechner">
      <form
        onSubmit={(e) => e.preventDefault()}
        className="space-y-4 self-start rounded-3xl border border-ink-200/70 bg-white p-6 shadow-soft"
        aria-label={t("formLabel")}
      >
        <div className="grid gap-4 sm:grid-cols-2 md:grid-cols-1 lg:grid-cols-2">
          <Field label={t("canton")} htmlFor="tax-canton">
            <Select id="tax-canton" value={canton} onChange={(e) => setCanton(e.target.value as Canton)}>
              <optgroup label={t("groupCalculated")}>
                {[...CALCULATED_CANTONS].sort(byName).map((c) => (
                  <option key={c} value={c}>
                    {cantonName(c, locale)}
                  </option>
                ))}
              </optgroup>
              <optgroup label={t("groupGuide")}>
                {SWISS_CANTONS.filter((c) => !isCalculated(c))
                  .sort(byName)
                  .map((c) => (
                    <option key={c} value={c}>
                      {cantonName(c, locale)}
                    </option>
                  ))}
              </optgroup>
            </Select>
          </Field>
          <Field label={t("drive")} htmlFor="tax-drive">
            <Select id="tax-drive" value={drive} onChange={(e) => setDrive(e.target.value as Drive)}>
              {DRIVES.map((d) => (
                <option key={d} value={d}>
                  {t(`drives.${d}`)}
                </option>
              ))}
            </Select>
          </Field>
        </div>
        {calculated && (inputs.length > 0 || showEfficiency || showFirstYear) && (
          <div className="grid gap-4 border-t border-ink-100 pt-4 sm:grid-cols-2 md:grid-cols-1 lg:grid-cols-2">
            {inputs.map((k) => (
              <Field
                key={k}
                label={fieldLabel(k)}
                htmlFor={`tax-${k}`}
                hint={k === "co2" ? t("co2Hint") : k === "powerKw" && drive !== "combustion" && drive !== "electric" ? t("kwHybridHint") : undefined}
              >
                <div className="relative">
                  <Input
                    id={`tax-${k}`}
                    inputMode="decimal"
                    autoComplete="off"
                    className="pr-14"
                    value={values[k]}
                    onChange={(e) => setValues((v) => ({ ...v, [k]: e.target.value }))}
                  />
                  <span className="pointer-events-none absolute inset-y-0 right-3.5 flex items-center text-sm text-ink-400">
                    {INPUT_META[k].unit}
                  </span>
                </div>
              </Field>
            ))}
            {showEfficiency && (
              <Field label={t("efficiency")} htmlFor="tax-efficiency" hint={t("efficiencyHint")}>
                <Select id="tax-efficiency" value={efficiency} onChange={(e) => setEfficiency(e.target.value as Efficiency | "")}>
                  <option value="">{t("efficiencyUnknown")}</option>
                  {EFFICIENCY_CLASSES.map((c) => (
                    <option key={c} value={c}>
                      {c}
                    </option>
                  ))}
                </Select>
              </Field>
            )}
            {showFirstYear && (
              <Field label={`${t("firstYear")} (${t("field", { nr: "36" })})`} htmlFor="tax-first">
                <Input
                  id="tax-first"
                  inputMode="numeric"
                  autoComplete="off"
                  placeholder={t("firstYearPlaceholder")}
                  maxLength={4}
                  value={firstYear}
                  onChange={(e) => setFirstYear(e.target.value.replace(/\D/g, ""))}
                />
              </Field>
            )}
          </div>
        )}
        {calculated && drive === "electric" && canton === "ZH" && <p className="text-sm text-ink-600">{t("zhEvInfo")}</p>}
      </form>

      <div aria-live="polite" className="space-y-4" data-testid="tax-result" data-status={result.status}>
        {result.status === "ok" && (
          <>
            <div className="rounded-3xl bg-[linear-gradient(160deg,#0f8a75,#0a5f53)] p-6 text-white shadow-lift">
              <Landmark className="h-8 w-8 text-brand-200" aria-hidden="true" />
              <p className="mt-3 text-sm text-brand-100">{t("resultLabel", { canton: name, year: taxYear })}</p>
              <p className="mt-1 text-3xl font-bold tabular-nums" data-testid="tax-amount">
                {formatChf(result.amount, locale, { whole: true })}
              </p>
              <p className="mt-1 text-sm text-brand-100">{t("perYear")}</p>
            </div>
            {(result.parts.length > 0 || result.adjustments.length > 0) && (
              <div className="rounded-3xl border border-ink-200/70 bg-white p-5 shadow-soft">
                <h2 className="text-sm font-semibold text-ink-950">{t("breakdown")}</h2>
                <dl className="mt-3 space-y-2 text-sm" data-testid="tax-breakdown">
                  {result.parts.map((p) => (
                    <div key={p.key} className="flex justify-between gap-4">
                      <dt className="text-ink-600">{t(`parts.${p.key}`)}</dt>
                      <dd className="font-medium tabular-nums">{formatChf(p.amount, locale)}</dd>
                    </div>
                  ))}
                  {result.adjustments.map((a, i) => (
                    <div key={`${a.key}-${a.scope}-${i}`} className="flex justify-between gap-4">
                      <dt className="text-ink-600">
                        {t(`adjustments.${a.key}`)}
                        {a.scope !== "total" && <span className="text-ink-400"> · {t(`scopes.${a.scope}`)}</span>}
                      </dt>
                      <dd className={a.percent < 0 ? "font-medium text-brand-700 tabular-nums" : "font-medium text-amber-700 tabular-nums"}>
                        {a.percent > 0 ? "+" : "−"}
                        {Math.abs(a.percent)} %
                      </dd>
                    </div>
                  ))}
                  <div className="flex justify-between gap-4 border-t border-ink-100 pt-2 font-semibold text-ink-950">
                    <dt>{t("total")}</dt>
                    <dd className="tabular-nums">{formatChf(result.exact, locale)}</dd>
                  </div>
                </dl>
              </div>
            )}
            {result.notes.map((n) => (
              <Alert key={n} tone={n === "evExempt" ? "success" : "info"} data-testid={`tax-note-${n}`}>
                {t(`notes.${n}`)}
              </Alert>
            ))}
          </>
        )}
        {result.status === "missing" && (
          <div className="rounded-3xl border border-dashed border-ink-300 bg-white p-6">
            <p className="font-medium text-ink-900">{t("missingTitle", { canton: name })}</p>
            <ul className="mt-2 list-disc space-y-1 pl-5 text-sm text-ink-600" data-testid="tax-missing">
              {result.missing.map((k) => (
                <li key={k}>{fieldLabel(k)}</li>
              ))}
            </ul>
          </div>
        )}
        {result.status === "unsupported" && (
          <div className="space-y-3 rounded-3xl border border-ink-200/70 bg-white p-6 shadow-soft" data-testid="tax-guide">
            <p className="font-semibold text-ink-950">{t("guideTitle", { canton: name })}</p>
            <p className="text-sm text-ink-700">
              {t("guideBasis", { canton: name, basis: t(`basis.${TAX_BASIS[canton]}`) })}
            </p>
            {BASIS_FIELDS[TAX_BASIS[canton]].length > 0 && (
              <p className="text-sm text-ink-600">
                {t("guideFields", { fields: BASIS_FIELDS[TAX_BASIS[canton]].map((nr) => t("field", { nr })).join(", ") })}
              </p>
            )}
            <p className="text-sm text-ink-600">{t("guideWhy")}</p>
            <a
              href={TCS_OVERVIEW_URL}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1.5 text-sm font-medium text-brand-700 hover:underline"
            >
              {t("tcsLink")}
              <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
            </a>
          </div>
        )}
        {calculated && (
          <p className="text-xs leading-relaxed text-ink-500">
            {t("disclaimer")}
            {source && (
              <>
                {" "}
                {t("sourceLabel")}:{" "}
                <a href={source.url} target="_blank" rel="noopener noreferrer" className="underline hover:text-ink-800">
                  {source.label}
                </a>
                .
              </>
            )}
          </p>
        )}
      </div>
    </div>
  );
}
