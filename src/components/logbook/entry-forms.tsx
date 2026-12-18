"use client";

import { useActionState, useState, type ReactNode } from "react";
import { useLocale, useTranslations } from "next-intl";
import { saveCost, saveFuel, saveOdometer, type EntryFormState } from "@/app/[locale]/app/vehicles/[id]/logbook-actions";
import { COST_CATEGORIES } from "@/lib/costs/summary";
import { FUEL_UNITS, type FuelUnit } from "@/lib/fuel/consumption";
import { parseDecimal } from "@/lib/numbers";
import { localeTag, todayIso } from "@/lib/utils";
import { Alert } from "@/components/ui/alert";
import { Button, buttonClasses } from "@/components/ui/button";
import { Checkbox, Field, Input, Select, Textarea } from "@/components/ui/form";
import { Link } from "@/i18n/navigation";

type Values = Record<string, string | number | boolean | null | undefined>;

type Action = (s: EntryFormState, f: FormData) => Promise<EntryFormState>;

/** Used by the receipt scan: adds the photo before sending, extra fields and notes per field. */
export type EntryFormExtras = {
  /** Called with the form data right before it is sent */
  prepare?: (fd: FormData) => void;
  /** Rendered above the buttons (inside the form) */
  extra?: ReactNode;
  /** Notes under single fields, e.g. "please check" */
  attention?: Partial<Record<string, string>>;
};

function useEntryForm(action: Action, prepare?: (fd: FormData) => void) {
  const run: Action = prepare
    ? (s, fd) => {
        prepare(fd);
        return action(s, fd);
      }
    : action;
  const [state, formAction, pending] = useActionState<EntryFormState, FormData>(run, {});
  const t = useTranslations("form");
  const err = (k: string) => {
    const code = state.fieldErrors?.[k];
    return code ? t(code as "required") : undefined;
  };
  return { state, formAction, pending, err };
}

/** Note under a field the receipt scan could not read reliably */
const mark = (text?: string) => (text ? <span className="font-medium text-amber-700">{text}</span> : undefined);

function ReceiptError({ state }: { state: EntryFormState }) {
  const r = useTranslations("receipts");
  if (state.error !== "receipt") return null;
  return <Alert tone="danger">{r(`saveErrors.${state.receiptError ?? "invalidImage"}`)}</Alert>;
}

function Hidden({ vehicleId, id }: { vehicleId: string; id?: string }) {
  const locale = useLocale();
  return (
    <>
      <input type="hidden" name="locale" value={locale} />
      <input type="hidden" name="vehicleId" value={vehicleId} />
      {id && <input type="hidden" name="id" value={id} />}
    </>
  );
}

function Actions({ pending, cancelHref }: { pending: boolean; cancelHref?: string }) {
  const c = useTranslations("common");
  return (
    <div className="flex flex-wrap gap-3">
      <Button type="submit" disabled={pending}>
        {pending ? c("saving") : c("save")}
      </Button>
      {cancelHref && (
        <Link href={cancelHref} className={buttonClasses("ghost")}>
          {c("cancel")}
        </Link>
      )}
    </div>
  );
}

const str = (v: Values[string]) => (v === null || v === undefined ? "" : String(v));

export function CostForm({
  vehicleId,
  initial = {},
  cancelHref,
  prepare,
  extra,
  attention = {},
}: { vehicleId: string; initial?: Values; cancelHref?: string } & EntryFormExtras) {
  const t = useTranslations("costs");
  const c = useTranslations("common");
  const f = useTranslations("form");
  const { state, formAction, pending, err } = useEntryForm(saveCost, prepare);
  const v = { ...Object.fromEntries(Object.entries(initial).map(([k, x]) => [k, str(x)])), ...state.values };
  return (
    <form action={formAction} className="space-y-4" noValidate data-testid="cost-form">
      <Hidden vehicleId={vehicleId} id={str(initial.id) || undefined} />
      {state.error === "invalid" && <Alert tone="danger">{f("invalidForm")}</Alert>}
      {state.error === "notFound" && <Alert tone="danger">{c("notFound")}</Alert>}
      <ReceiptError state={state} />
      <div className="grid gap-4 sm:grid-cols-2">
        <Field label={t("category")} htmlFor="category" error={err("category")} hint={mark(attention.category)}>
          <Select id="category" name="category" defaultValue={v.category || "service"} key={`cat-${v.category}`}>
            {COST_CATEGORIES.map((k) => (
              <option key={k} value={k}>
                {t(`categories.${k}`)}
              </option>
            ))}
          </Select>
        </Field>
        <Field label={t("amount")} htmlFor="amount" error={err("amount")} hint={mark(attention.amount)}>
          <Input id="amount" name="amount" inputMode="decimal" autoComplete="off" placeholder="120.00" defaultValue={v.amount} key={`a-${v.amount}`} aria-invalid={!!err("amount")} />
        </Field>
        <Field label={c("date")} htmlFor="date" error={err("date")} hint={mark(attention.date)}>
          <Input id="date" name="date" type="date" defaultValue={v.date || todayIso()} key={`d-${v.date}`} aria-invalid={!!err("date")} />
        </Field>
        <Field label={`${t("odometer")} (${c("optional")})`} htmlFor="odometerKm" error={err("odometerKm")}>
          <Input id="odometerKm" name="odometerKm" inputMode="numeric" autoComplete="off" defaultValue={v.odometerKm} key={`k-${v.odometerKm}`} aria-invalid={!!err("odometerKm")} />
        </Field>
      </div>
      <Field label={`${c("note")} (${c("optional")})`} htmlFor="note">
        <Textarea id="note" name="note" maxLength={500} defaultValue={v.note} key={`n-${v.note}`} className="min-h-16" />
      </Field>
      {extra}
      <Actions pending={pending} cancelHref={cancelHref} />
    </form>
  );
}

export function FuelForm({
  vehicleId,
  initial = {},
  defaultUnit,
  lastKm,
  cancelHref,
  prepare,
  extra,
  attention = {},
}: {
  vehicleId: string;
  initial?: Values;
  defaultUnit: FuelUnit;
  lastKm?: number | null;
  cancelHref?: string;
} & EntryFormExtras) {
  const t = useTranslations("fuel");
  const c = useTranslations("common");
  const f = useTranslations("form");
  const locale = useLocale();
  const { state, formAction, pending, err } = useEntryForm(saveFuel, prepare);
  const v = { ...Object.fromEntries(Object.entries(initial).map(([k, x]) => [k, str(x)])), ...state.values };
  const [qty, setQty] = useState(v.quantity ?? "");
  const [total, setTotal] = useState(v.totalChf ?? "");
  const [unit, setUnit] = useState<string>(v.unit || defaultUnit);
  const q = parseDecimal(qty);
  const sum = parseDecimal(total);
  const price = q && sum !== null && q > 0 ? sum / q : null;
  const fullDefault = state.values ? state.values.fullTank === "on" : initial.fullTank !== false;

  return (
    <form action={formAction} className="space-y-4" noValidate data-testid="fuel-form">
      <Hidden vehicleId={vehicleId} id={str(initial.id) || undefined} />
      {state.error === "invalid" && <Alert tone="danger">{f("invalidForm")}</Alert>}
      {state.error === "notFound" && <Alert tone="danger">{c("notFound")}</Alert>}
      <ReceiptError state={state} />
      <div className="grid gap-4 sm:grid-cols-2">
        <Field label={c("date")} htmlFor="date" error={err("date")} hint={mark(attention.date)}>
          <Input id="date" name="date" type="date" max={todayIso()} defaultValue={v.date || todayIso()} key={`d-${v.date}`} aria-invalid={!!err("date")} />
        </Field>
        <Field
          label={t("odometer")}
          htmlFor="odometerKm"
          error={err("odometerKm")}
          hint={
            attention.odometerKm ? (
              mark(attention.odometerKm)
            ) : lastKm ? (
              t("lastKm", { km: new Intl.NumberFormat(localeTag(locale)).format(lastKm) })
            ) : undefined
          }
        >
          <Input id="odometerKm" name="odometerKm" inputMode="numeric" autoComplete="off" defaultValue={v.odometerKm} key={`k-${v.odometerKm}`} aria-invalid={!!err("odometerKm")} />
        </Field>
        <Field label={t("quantity")} htmlFor="quantity" error={err("quantity") ?? err("unit")} hint={mark(attention.quantity)}>
          <div className="flex gap-2">
            <Input id="quantity" name="quantity" inputMode="decimal" autoComplete="off" value={qty} onChange={(e) => setQty(e.target.value)} aria-invalid={!!err("quantity")} />
            <Select name="unit" aria-label={t("unit")} value={unit} onChange={(e) => setUnit(e.target.value)} className="w-24 shrink-0">
              {FUEL_UNITS.map((u) => (
                <option key={u} value={u}>
                  {t(`units.${u}`)}
                </option>
              ))}
            </Select>
          </div>
        </Field>
        <Field
          label={t("total")}
          htmlFor="totalChf"
          error={err("totalChf")}
          hint={
            attention.totalChf ? (
              mark(attention.totalChf)
            ) : price !== null ? (
              t("pricePerUnitValue", {
                price: new Intl.NumberFormat(localeTag(locale), { minimumFractionDigits: 2, maximumFractionDigits: 3 }).format(price),
                unit: t(`units.${unit as FuelUnit}`),
              })
            ) : undefined
          }
        >
          <Input id="totalChf" name="totalChf" inputMode="decimal" autoComplete="off" value={total} onChange={(e) => setTotal(e.target.value)} aria-invalid={!!err("totalChf")} />
        </Field>
      </div>
      <label className="flex items-start gap-2 text-sm text-ink-800">
        <Checkbox name="fullTank" defaultChecked={fullDefault} key={`ft-${fullDefault}`} className="mt-0.5" />
        <span>
          {t("fullTank")}
          <span className="block text-xs text-ink-500">{t("consumptionHint")}</span>
        </span>
      </label>
      <Field label={`${c("note")} (${c("optional")})`} htmlFor="note">
        <Input id="note" name="note" maxLength={500} defaultValue={v.note} key={`n-${v.note}`} />
      </Field>
      {extra}
      <Actions pending={pending} cancelHref={cancelHref} />
    </form>
  );
}

export function OdometerForm({ vehicleId, tab }: { vehicleId: string; tab?: "fuel" }) {
  const t = useTranslations("fuel");
  const c = useTranslations("common");
  const { state, formAction, pending, err } = useEntryForm(saveOdometer);
  const v = state.values ?? {};
  return (
    <form action={formAction} className="space-y-3" noValidate data-testid="odometer-form">
      <Hidden vehicleId={vehicleId} />
      {tab && <input type="hidden" name="tab" value={tab} />}
      <div className="grid grid-cols-2 gap-3">
        <Field label={c("date")} htmlFor="odo-date" error={err("date")}>
          <Input id="odo-date" name="date" type="date" max={todayIso()} defaultValue={v.date || todayIso()} key={`d-${v.date}`} />
        </Field>
        <Field label={t("km")} htmlFor="odo-km" error={err("km")}>
          <Input id="odo-km" name="km" inputMode="numeric" autoComplete="off" defaultValue={v.km} key={`k-${v.km}`} aria-invalid={!!err("km")} />
        </Field>
      </div>
      <Button type="submit" size="sm" variant="outline" disabled={pending}>
        {t("addOdometer")}
      </Button>
    </form>
  );
}
