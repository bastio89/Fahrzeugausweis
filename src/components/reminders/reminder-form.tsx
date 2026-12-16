"use client";

import { useActionState, useState } from "react";
import { useLocale, useTranslations } from "next-intl";
import { saveReminder, type ReminderFormState } from "@/app/[locale]/app/reminders/actions";
import { DEFAULT_LEAD_DAYS, REMINDER_TYPES, REPEAT_OPTIONS, type ReminderType } from "@/lib/reminders/schedule";
import { Alert } from "@/components/ui/alert";
import { Button, buttonClasses } from "@/components/ui/button";
import { Field, Input, Select, Textarea } from "@/components/ui/form";
import { Link } from "@/i18n/navigation";

export type ReminderFormInitial = {
  id?: string;
  autoManaged?: boolean;
  type?: string;
  vehicleId?: string | null;
  title?: string | null;
  dueDate?: string;
  leadDays?: number;
  repeat?: string;
  notes?: string | null;
};

const USER_TYPES: string[] = REMINDER_TYPES.filter((t) => t !== "mfk" && t !== "leasing");

export function ReminderForm({
  vehicles,
  initial = {},
  returnTo,
  cancel = true,
  autoSummary,
}: {
  vehicles: { id: string; name: string }[];
  initial?: ReminderFormInitial;
  returnTo: string;
  cancel?: boolean;
  /** Shown instead of type and date for auto-managed reminders. */
  autoSummary?: string;
}) {
  const t = useTranslations("reminder");
  const c = useTranslations("common");
  const locale = useLocale();
  const [state, action, pending] = useActionState<ReminderFormState, FormData>(saveReminder, {});
  const values = state.values;
  const [type, setType] = useState<string>(values?.type ?? initial.type ?? "service");
  const [leadDays, setLeadDays] = useState<string>(values?.leadDays ?? String(initial.leadDays ?? DEFAULT_LEAD_DAYS.service));
  const [leadTouched, setLeadTouched] = useState(!!initial.id);
  const err = (k: string) => state.fieldErrors?.includes(k);
  const types = initial.type && !USER_TYPES.includes(initial.type) ? [initial.type, ...USER_TYPES] : USER_TYPES;

  return (
    <form action={action} className="space-y-4" noValidate>
      <input type="hidden" name="locale" value={locale} />
      <input type="hidden" name="returnTo" value={returnTo} />
      {initial.id && <input type="hidden" name="id" value={initial.id} />}
      {state.error === "invalid" && <Alert tone="danger">{t("invalid")}</Alert>}
      {state.error === "notFound" && <Alert tone="danger">{c("notFound")}</Alert>}

      {initial.autoManaged ? (
        <Alert tone="info">
          <span className="font-medium">{autoSummary}</span>
          <span className="mt-1 block text-sm">{t("autoEditHint")}</span>
        </Alert>
      ) : (
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label={t("type")} htmlFor="type">
            <Select
              id="type"
              name="type"
              value={type}
              onChange={(e) => {
                setType(e.target.value);
                if (!leadTouched) setLeadDays(String(DEFAULT_LEAD_DAYS[e.target.value as ReminderType] ?? 7));
              }}
            >
              {types.map((x) => (
                <option key={x} value={x}>
                  {t(`types.${x}` as never)}
                </option>
              ))}
            </Select>
          </Field>
          <Field label={t("vehicle")} htmlFor="vehicleId" error={err("vehicleId") ? t("fieldInvalid") : undefined}>
            <Select id="vehicleId" name="vehicleId" defaultValue={values?.vehicleId ?? initial.vehicleId ?? ""}>
              <option value="">{t("noVehicle")}</option>
              {vehicles.map((v) => (
                <option key={v.id} value={v.id}>
                  {v.name}
                </option>
              ))}
            </Select>
          </Field>
          <Field
            label={t("titleField")}
            htmlFor="title"
            hint={type === "custom" ? undefined : t("titleHint")}
            error={err("title") ? t("titleRequired") : undefined}
            className="sm:col-span-2"
          >
            <Input id="title" name="title" maxLength={120} defaultValue={values?.title ?? initial.title ?? ""} aria-invalid={err("title") || undefined} />
          </Field>
          <Field label={t("dueDate")} htmlFor="dueDate" error={err("dueDate") ? t("fieldInvalid") : undefined}>
            <Input id="dueDate" name="dueDate" type="date" required defaultValue={values?.dueDate ?? initial.dueDate ?? ""} aria-invalid={err("dueDate") || undefined} />
          </Field>
          <Field label={t("repeat")} htmlFor="repeat">
            <Select id="repeat" name="repeat" defaultValue={values?.repeat ?? initial.repeat ?? "none"}>
              {REPEAT_OPTIONS.map((x) => (
                <option key={x} value={x}>
                  {t(`repeatOptions.${x}` as never)}
                </option>
              ))}
            </Select>
          </Field>
        </div>
      )}

      <div className="grid gap-4 sm:grid-cols-2">
        <Field label={t("leadDays")} htmlFor="leadDays" error={err("leadDays") ? t("fieldInvalid") : undefined}>
          <Input
            id="leadDays"
            name="leadDays"
            type="number"
            min={0}
            max={365}
            value={leadDays}
            onChange={(e) => {
              setLeadDays(e.target.value);
              setLeadTouched(true);
            }}
          />
        </Field>
        <Field label={t("notes")} htmlFor="notes" className="sm:col-span-2">
          <Textarea id="notes" name="notes" rows={2} maxLength={1000} defaultValue={values?.notes ?? initial.notes ?? ""} />
        </Field>
      </div>

      <div className="flex flex-wrap gap-3">
        <Button type="submit" disabled={pending}>
          {pending ? c("saving") : c("save")}
        </Button>
        {cancel && (
          <Link href={returnTo} className={buttonClasses("ghost", "md")}>
            {c("cancel")}
          </Link>
        )}
      </div>
    </form>
  );
}
