"use client";

import { useActionState } from "react";
import { useTranslations } from "next-intl";
import { routing } from "@/i18n/routing";
import { Button } from "@/components/ui/button";
import { Checkbox, Field, Input, Select } from "@/components/ui/form";
import { Alert } from "@/components/ui/alert";
import { deleteAccount, updatePreferences, updateProfile, type ActionState } from "./actions";

const localeNames: Record<string, string> = { de: "Deutsch", fr: "Français", it: "Italiano" };

export function ProfileForm({ name, email, locale }: { name: string; email: string; locale: string }) {
  const t = useTranslations("settings");
  const c = useTranslations("common");
  const [state, action, pending] = useActionState<ActionState, FormData>(updateProfile, {});
  return (
    <form action={action} className="grid gap-4 sm:grid-cols-2">
      <input type="hidden" name="currentLocale" value={locale} />
      <Field label={t("name")} htmlFor="s-name">
        <Input id="s-name" name="name" defaultValue={name} required maxLength={100} />
      </Field>
      <Field label={t("email")} htmlFor="s-email">
        <Input id="s-email" value={email} disabled readOnly />
      </Field>
      <Field label={t("language")} htmlFor="s-locale">
        <Select id="s-locale" name="locale" defaultValue={locale}>
          {routing.locales.map((l) => (
            <option key={l} value={l}>
              {localeNames[l]}
            </option>
          ))}
        </Select>
      </Field>
      <div className="flex items-end gap-3 sm:col-span-2">
        <Button type="submit" disabled={pending}>
          {pending ? c("saving") : c("save")}
        </Button>
        {state.ok && <span className="text-sm text-emerald-700">{c("saved")}</span>}
        {state.error && <span className="text-sm text-red-600">{c("error")}</span>}
      </div>
    </form>
  );
}

export function PreferencesForm(props: {
  emailReminders: boolean;
  pushReminders: boolean;
  storeHolderData: boolean;
  keepScanImages: boolean;
}) {
  const t = useTranslations("settings");
  const c = useTranslations("common");
  const [state, action, pending] = useActionState<ActionState, FormData>(updatePreferences, {});
  const row = (name: keyof typeof props, label: string, hint?: string) => (
    <label className="flex items-start gap-3">
      <Checkbox name={name} defaultChecked={props[name]} className="mt-0.5" />
      <span>
        <span className="block text-sm font-medium text-ink-900">{label}</span>
        {hint && <span className="block text-xs text-ink-500">{hint}</span>}
      </span>
    </label>
  );
  return (
    <form action={action} className="space-y-4">
      <fieldset className="space-y-3">
        <legend className="mb-2 text-sm font-semibold text-ink-700">{t("notifications")}</legend>
        {row("emailReminders", t("emailReminders"))}
        {row("pushReminders", t("pushReminders"))}
      </fieldset>
      <fieldset className="space-y-3 border-t border-ink-100 pt-4">
        <legend className="mb-2 text-sm font-semibold text-ink-700">{t("privacy")}</legend>
        {row("storeHolderData", t("storeHolderData"), t("storeHolderDataHint"))}
        {row("keepScanImages", t("keepScanImages"), t("keepScanImagesHint"))}
      </fieldset>
      <div className="flex items-center gap-3">
        <Button type="submit" disabled={pending}>
          {pending ? c("saving") : c("save")}
        </Button>
        {state.ok && <span className="text-sm text-emerald-700">{c("saved")}</span>}
      </div>
    </form>
  );
}

export function DeleteAccountForm({ locale }: { locale: string }) {
  const t = useTranslations("settings");
  const c = useTranslations("common");
  const [state, action, pending] = useActionState<ActionState, FormData>(deleteAccount, {});
  const word = t("deleteAccountWord");
  return (
    <form action={action} className="space-y-3 rounded-xl border border-red-200 bg-red-50/50 p-4">
      <h3 className="font-semibold text-red-800">{t("deleteAccount")}</h3>
      <p className="text-sm text-red-900/80">{t("deleteAccountText")}</p>
      <input type="hidden" name="locale" value={locale} />
      <input type="hidden" name="expected" value={word} />
      <Field label={t("deleteAccountConfirm")} htmlFor="s-delete">
        <Input id="s-delete" name="confirm" autoComplete="off" required pattern={word} />
      </Field>
      {state.error && <Alert tone="danger">{c("error")}</Alert>}
      <Button type="submit" variant="danger" disabled={pending}>
        {t("deleteAccount")}
      </Button>
    </form>
  );
}
