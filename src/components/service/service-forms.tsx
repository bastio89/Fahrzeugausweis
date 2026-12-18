"use client";

import { useActionState } from "react";
import { useLocale, useTranslations } from "next-intl";
import { saveService, saveTire } from "@/app/[locale]/app/vehicles/[id]/service-actions";
import type { EntryFormState } from "@/app/[locale]/app/vehicles/[id]/logbook-actions";
import { SERVICE_KINDS, TIRE_SEASONS } from "@/lib/service/validation";
import { localeTag, todayIso } from "@/lib/utils";
import { Alert } from "@/components/ui/alert";
import { Button, buttonClasses } from "@/components/ui/button";
import { Field, Input, Select, Textarea } from "@/components/ui/form";
import { Link } from "@/i18n/navigation";
import { DocumentPhotoReader } from "@/components/scan/document-photo-reader";

type Values = Record<string, string | number | boolean | null | undefined>;
const str = (v: Values[string]) => (v === null || v === undefined ? "" : String(v));

function useForm(action: (s: EntryFormState, f: FormData) => Promise<EntryFormState>, initial: Values) {
  const [state, formAction, pending] = useActionState<EntryFormState, FormData>(action, {});
  const t = useTranslations("form");
  const err = (k: string) => {
    const code = state.fieldErrors?.[k];
    return code ? t(code as "required") : undefined;
  };
  const v: Record<string, string> = { ...Object.fromEntries(Object.entries(initial).map(([k, x]) => [k, str(x)])), ...state.values };
  return { state, formAction, pending, err, v };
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

function Footer({ pending, cancelHref, state }: { pending: boolean; cancelHref?: string; state: EntryFormState }) {
  const c = useTranslations("common");
  return (
    <>
      {state.error === "notFound" && <Alert tone="danger">{c("notFound")}</Alert>}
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
    </>
  );
}

export function ServiceForm({
  vehicleId,
  initial = {},
  cancelHref,
  lastKm,
  photo,
}: {
  vehicleId: string;
  initial?: Values;
  cancelHref?: string;
  lastKm?: number | null;
  photo?: boolean;
}) {
  const t = useTranslations("service");
  const c = useTranslations("common");
  const f = useTranslations("form");
  const locale = useLocale();
  const { state, formAction, pending, err, v } = useForm(saveService, initial);
  const isNew = !initial.id;
  return (
    <form action={formAction} className="space-y-4" noValidate data-testid="service-form">
      <Hidden vehicleId={vehicleId} id={str(initial.id) || undefined} />
      {photo && <DocumentPhotoReader kind="receipt" target="service" hint="service" vehicleId={vehicleId} />}
      {state.error === "invalid" && <Alert tone="danger">{f("invalidForm")}</Alert>}
      <div className="grid gap-4 sm:grid-cols-2">
        <Field label={t("kind")} htmlFor="kind" error={err("kind")}>
          <Select id="kind" name="kind" defaultValue={v.kind || "service"} key={`k-${v.kind}`}>
            {SERVICE_KINDS.map((k) => (
              <option key={k} value={k}>
                {t(`kinds.${k}`)}
              </option>
            ))}
          </Select>
        </Field>
        <Field label={c("date")} htmlFor="date" error={err("date")}>
          <Input id="date" name="date" type="date" max={todayIso()} defaultValue={v.date || todayIso()} key={`d-${v.date}`} aria-invalid={!!err("date")} />
        </Field>
        <Field
          label={`${t("odometer")} (${c("optional")})`}
          htmlFor="odometerKm"
          error={err("odometerKm")}
          hint={lastKm ? t("lastKm", { km: new Intl.NumberFormat(localeTag(locale)).format(lastKm) }) : undefined}
        >
          <Input id="odometerKm" name="odometerKm" inputMode="numeric" autoComplete="off" defaultValue={v.odometerKm} key={`o-${v.odometerKm}`} aria-invalid={!!err("odometerKm")} />
        </Field>
        <Field label={`${t("amount")} (${c("optional")})`} htmlFor="amount" error={err("amount")} hint={t("amountHint")}>
          <Input id="amount" name="amount" inputMode="decimal" autoComplete="off" placeholder="480.00" defaultValue={v.amount} key={`a-${v.amount}`} aria-invalid={!!err("amount")} />
        </Field>
        <Field label={`${t("workshop")} (${c("optional")})`} htmlFor="workshop" className="sm:col-span-2">
          <Input id="workshop" name="workshop" maxLength={120} autoComplete="organization" placeholder={t("workshopPlaceholder")} defaultValue={v.workshop} key={`w-${v.workshop}`} />
        </Field>
      </div>
      <Field label={`${t("work")} (${c("optional")})`} htmlFor="work">
        <Textarea id="work" name="work" maxLength={1000} placeholder={t("workPlaceholder")} defaultValue={v.work} key={`x-${v.work}`} className="min-h-20" />
      </Field>
      {isNew && (
        <Field label={`${t("nextDate")} (${c("optional")})`} htmlFor="nextDate" error={err("nextDate")} hint={t("nextDateHint")}>
          <Input id="nextDate" name="nextDate" type="date" min={todayIso()} defaultValue={v.nextDate} key={`n-${v.nextDate}`} aria-invalid={!!err("nextDate")} className="sm:max-w-xs" />
        </Field>
      )}
      <Footer pending={pending} cancelHref={cancelHref} state={state} />
    </form>
  );
}

export function TireForm({
  vehicleId,
  initial = {},
  cancelHref,
  sizes = [],
}: {
  vehicleId: string;
  initial?: Values;
  cancelHref?: string;
  /** Sizes approved for the type (ASTRA type data), offered as suggestions. */
  sizes?: string[];
}) {
  const t = useTranslations("service");
  const c = useTranslations("common");
  const f = useTranslations("form");
  const { state, formAction, pending, err, v } = useForm(saveTire, initial);
  return (
    <form action={formAction} className="space-y-4" noValidate data-testid="tire-form">
      <Hidden vehicleId={vehicleId} id={str(initial.id) || undefined} />
      {state.error === "invalid" && <Alert tone="danger">{f("invalidForm")}</Alert>}
      <div className="grid gap-4 sm:grid-cols-2">
        <Field label={t("season")} htmlFor="season" error={err("season")}>
          <Select id="season" name="season" defaultValue={v.season || "winter"} key={`s-${v.season}`}>
            {TIRE_SEASONS.map((k) => (
              <option key={k} value={k}>
                {t(`seasons.${k}`)}
              </option>
            ))}
          </Select>
        </Field>
        <Field label={`${t("tireLabel")} (${c("optional")})`} htmlFor="label">
          <Input id="label" name="label" maxLength={80} placeholder="Michelin Alpin 6" defaultValue={v.label} key={`l-${v.label}`} />
        </Field>
        <Field
          label={`${t("size")} (${c("optional")})`}
          htmlFor="size"
          hint={sizes.length ? t("sizeHintApproved", { sizes: sizes.slice(0, 3).join(", ") + (sizes.length > 3 ? " …" : "") }) : t("sizeHint")}
        >
          <Input
            id="size"
            name="size"
            maxLength={40}
            placeholder={sizes[0] ?? "205/55 R16 91H"}
            autoCapitalize="characters"
            list={sizes.length ? "tire-sizes" : undefined}
            defaultValue={v.size}
            key={`z-${v.size}`}
          />
          {sizes.length > 0 && (
            <datalist id="tire-sizes">
              {sizes.map((s) => (
                <option key={s} value={s} />
              ))}
            </datalist>
          )}
        </Field>
        <Field label={`${t("dot")} (${c("optional")})`} htmlFor="dot" error={err("dot")} hint={t("dotHint")}>
          <Input id="dot" name="dot" inputMode="numeric" maxLength={5} placeholder="2321" defaultValue={v.dot} key={`d-${v.dot}`} aria-invalid={!!err("dot")} />
        </Field>
        <Field label={`${t("tread")} (${c("optional")})`} htmlFor="treadMm" error={err("treadMm")} hint={t("treadHint")}>
          <Input id="treadMm" name="treadMm" inputMode="decimal" placeholder="5.5" defaultValue={v.treadMm} key={`t-${v.treadMm}`} aria-invalid={!!err("treadMm")} />
        </Field>
        <Field label={`${t("treadMeasuredAt")} (${c("optional")})`} htmlFor="treadMeasuredAt" error={err("treadMeasuredAt")}>
          <Input id="treadMeasuredAt" name="treadMeasuredAt" type="date" max={todayIso()} defaultValue={v.treadMeasuredAt} key={`m-${v.treadMeasuredAt}`} />
        </Field>
        <Field label={`${t("storage")} (${c("optional")})`} htmlFor="storage" className="sm:col-span-2">
          <Input id="storage" name="storage" maxLength={120} placeholder={t("storagePlaceholder")} defaultValue={v.storage} key={`st-${v.storage}`} />
        </Field>
      </div>
      <Field label={`${c("note")} (${c("optional")})`} htmlFor="notes">
        <Textarea id="notes" name="notes" maxLength={500} defaultValue={v.notes} key={`no-${v.notes}`} className="min-h-16" />
      </Field>
      <Footer pending={pending} cancelHref={cancelHref} state={state} />
    </form>
  );
}
