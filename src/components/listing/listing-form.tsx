"use client";

import { useActionState } from "react";
import { useTranslations } from "next-intl";
import { saveListingAction, type ListingFormState } from "@/app/[locale]/app/vehicles/[id]/dossier/actions";
import { Button } from "@/components/ui/button";
import { Checkbox, Field, Input, Textarea } from "@/components/ui/form";
import { VISIBILITY_KEYS, type ListingSettings } from "@/lib/listing/dossier";
import { MAX_DESCRIPTION } from "@/lib/listing/validation";

/** Order of the visibility switches: most used first, sensitive ones last. */
const VISIBILITY_ORDER = ["showPhoto", "showOdometer", "showHistory", "showConsumption", "showCosts", "showPlate", "showIdentifiers"] as const satisfies readonly (typeof VISIBILITY_KEYS)[number][];

export function ListingForm({ vehicleId, settings, hasPhoto }: { vehicleId: string; settings: ListingSettings; hasPhoto: boolean }) {
  const t = useTranslations("listing");
  const c = useTranslations("common");
  const [state, action, pending] = useActionState<ListingFormState, FormData>(saveListingAction, {});
  const value = (key: string, fallback: string | number | null) => state.values?.[key] ?? (fallback === null ? "" : String(fallback));
  const errors = state.errors ?? {};

  return (
    <form action={action} className="space-y-6" data-testid="listing-form" noValidate>
      <input type="hidden" name="vehicleId" value={vehicleId} />
      <div className="grid gap-4 sm:grid-cols-2">
        <Field label={t("price")} htmlFor="askingPrice" hint={t("priceHint")} error={errors.price && t("errorPrice")}>
          <Input
            id="askingPrice"
            name="askingPrice"
            inputMode="numeric"
            placeholder="18'900"
            defaultValue={value("askingPrice", settings.askingPriceChf)}
            aria-invalid={errors.price ? true : undefined}
          />
        </Field>
      </div>
      <Field label={t("description")} htmlFor="description" hint={t("descriptionHint")} error={errors.description && t("errorDescription")}>
        <Textarea
          id="description"
          name="description"
          rows={6}
          maxLength={MAX_DESCRIPTION}
          defaultValue={value("description", settings.description)}
          aria-invalid={errors.description ? true : undefined}
        />
      </Field>

      <fieldset className="space-y-3 border-t border-ink-100 pt-5">
        <legend className="float-left w-full text-sm font-semibold text-ink-900">{t("contactTitle")}</legend>
        <p className="clear-left pt-1 text-xs text-ink-500">{t("contactHint")}</p>
        <div className="grid gap-4 sm:grid-cols-3">
          <Field label={t("contactName")} htmlFor="contactName">
            <Input id="contactName" name="contactName" autoComplete="name" maxLength={120} defaultValue={value("contactName", settings.contactName)} />
          </Field>
          <Field label={t("contactPhone")} htmlFor="contactPhone">
            <Input id="contactPhone" name="contactPhone" type="tel" autoComplete="tel" maxLength={40} defaultValue={value("contactPhone", settings.contactPhone)} />
          </Field>
          <Field label={t("contactEmail")} htmlFor="contactEmail" error={errors.email && t("errorEmail")}>
            <Input
              id="contactEmail"
              name="contactEmail"
              type="email"
              autoComplete="email"
              maxLength={200}
              defaultValue={value("contactEmail", settings.contactEmail)}
              aria-invalid={errors.email ? true : undefined}
            />
          </Field>
        </div>
      </fieldset>

      <fieldset className="space-y-3 border-t border-ink-100 pt-5">
        <legend className="float-left w-full text-sm font-semibold text-ink-900">{t("visibilityTitle")}</legend>
        <div className="clear-left grid gap-x-6 gap-y-2.5 pt-1 sm:grid-cols-2">
          {VISIBILITY_ORDER.map((key) => (
            <label key={key} className="flex items-start gap-3 text-sm text-ink-800">
              <Checkbox name={key} defaultChecked={settings[key]} className="mt-0.5 shrink-0" />
              <span>
                {t(key)}
                {key === "showPhoto" && !hasPhoto && <span className="block text-xs text-ink-500">{t("noPhoto")}</span>}
              </span>
            </label>
          ))}
        </div>
        <p className="text-xs text-ink-500">{t("privacyHint")}</p>
      </fieldset>

      <div className="flex flex-wrap items-center gap-3">
        <Button type="submit" disabled={pending}>
          {pending ? c("saving") : t("save")}
        </Button>
        <span aria-live="polite" className="text-sm">
          {state.ok && <span className="text-emerald-700">{t("saved")}</span>}
          {state.error && <span className="text-red-600">{c("error")}</span>}
        </span>
      </div>
    </form>
  );
}
