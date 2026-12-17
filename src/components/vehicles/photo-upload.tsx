"use client";

import { useActionState, useRef } from "react";
import { useLocale, useTranslations } from "next-intl";
import { Camera, Trash2 } from "lucide-react";
import { removeVehiclePhoto, uploadVehiclePhoto, type PhotoState } from "@/app/[locale]/app/vehicles/actions";
import { Button } from "@/components/ui/button";

export function PhotoUpload({ vehicleId, hasPhoto }: { vehicleId: string; hasPhoto: boolean }) {
  const t = useTranslations("vehicle");
  const s = useTranslations("scan");
  const d = useTranslations("documents");
  const locale = useLocale();
  const formRef = useRef<HTMLFormElement>(null);
  const [state, action, pending] = useActionState<PhotoState, FormData>(uploadVehiclePhoto, {});
  const message =
    state.error === "tooLarge" ? s("tooLarge") : state.error === "wrongType" ? s("wrongType") : state.error === "quota" ? d("quotaExceeded") : null;

  return (
    <div className="flex flex-wrap items-center gap-2">
      <form ref={formRef} action={action}>
        <input type="hidden" name="id" value={vehicleId} />
        <input type="hidden" name="locale" value={locale} />
        <label className="inline-flex">
          <input
            type="file"
            name="photo"
            accept="image/*"
            className="sr-only"
            onChange={() => formRef.current?.requestSubmit()}
          />
          <span className="pressable inline-flex h-9 cursor-pointer items-center gap-2 rounded-full border border-ink-200 bg-white px-3.5 text-sm font-semibold text-ink-800 shadow-soft hover:bg-ink-50">
            <Camera className="h-4 w-4" aria-hidden="true" />
            {pending ? "…" : hasPhoto ? t("photoChange") : t("photo")}
          </span>
        </label>
      </form>
      {hasPhoto && (
        <form action={removeVehiclePhoto}>
          <input type="hidden" name="id" value={vehicleId} />
          <input type="hidden" name="locale" value={locale} />
          <Button type="submit" variant="ghost" size="sm" aria-label={t("photoRemove")}>
            <Trash2 className="h-4 w-4" aria-hidden="true" />
          </Button>
        </form>
      )}
      {message && <p className="w-full text-xs text-red-600">{message}</p>}
    </div>
  );
}
