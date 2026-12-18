"use client";

import { useId, useRef, useState } from "react";
import { useLocale, useTranslations } from "next-intl";
import { Camera, LoaderCircle } from "lucide-react";
import { readDocumentAction, type ReadDocumentState } from "@/app/[locale]/app/vehicles/read-actions";
import { formValuesFor, type FillTarget } from "@/lib/scan/document-fill";
import type { DocKind } from "@/lib/scan/documents";
import { Alert } from "@/components/ui/alert";
import { Checkbox } from "@/components/ui/form";
import { cn } from "@/lib/utils";

const MAX_EDGE = 2400;

/** Shrinks a phone photo before the upload; falls back to the original file. */
async function shrink(file: File): Promise<File> {
  try {
    const bitmap = await createImageBitmap(file, { imageOrientation: "from-image" });
    const scale = Math.min(1, MAX_EDGE / Math.max(bitmap.width, bitmap.height));
    if (scale === 1 && file.size < 2_500_000 && file.type === "image/jpeg") return file;
    const canvas = document.createElement("canvas");
    canvas.width = Math.round(bitmap.width * scale);
    canvas.height = Math.round(bitmap.height * scale);
    canvas.getContext("2d")!.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
    const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, "image/jpeg", 0.85));
    return blob ? new File([blob], file.name.replace(/\.[a-z0-9]+$/i, "") + ".jpg", { type: "image/jpeg" }) : file;
  } catch {
    return file;
  }
}

/** Sets a form control's value so that React's onChange also fires for controlled inputs. */
function setControl(form: HTMLFormElement, name: string, value: string): boolean {
  const el = form.elements.namedItem(name);
  if (el instanceof HTMLSelectElement) {
    if (![...el.options].some((o) => o.value === value)) return false;
    Object.getOwnPropertyDescriptor(HTMLSelectElement.prototype, "value")!.set!.call(el, value);
    el.dispatchEvent(new Event("change", { bubbles: true }));
  } else if (el instanceof HTMLInputElement || el instanceof HTMLTextAreaElement) {
    const proto = el instanceof HTMLInputElement ? HTMLInputElement.prototype : HTMLTextAreaElement.prototype;
    Object.getOwnPropertyDescriptor(proto, "value")!.set!.call(el, value);
    el.dispatchEvent(new Event("input", { bubbles: true }));
  } else return false;
  el.dataset.filled = "true";
  // The highlight goes away as soon as the user changes the value.
  el.addEventListener(el instanceof HTMLSelectElement ? "change" : "input", () => delete el.dataset.filled, { once: true });
  return true;
}

/**
 * "Read from photo" box inside a form: sends the photo to the AI, fills the
 * form's inputs with what it read and leaves saving to the user.
 */
export function DocumentPhotoReader({
  kind,
  target,
  vehicleId,
  hint,
  className,
}: {
  kind: DocKind;
  target: FillTarget;
  vehicleId?: string;
  hint?: "fuel" | "cost" | "service";
  className?: string;
}) {
  const t = useTranslations("docRead");
  const locale = useLocale();
  const id = useId();
  const box = useRef<HTMLDivElement>(null);
  const input = useRef<HTMLInputElement>(null);
  const [keep, setKeep] = useState(true);
  const [busy, setBusy] = useState(false);
  const [state, setState] = useState<(ReadDocumentState & { filled?: number }) | null>(null);

  async function onFile(file: File | undefined) {
    if (!file) return;
    setBusy(true);
    setState(null);
    try {
      const fd = new FormData();
      fd.set("kind", kind);
      fd.set("locale", locale);
      if (vehicleId) fd.set("vehicleId", vehicleId);
      if (hint) fd.set("hint", hint);
      if (vehicleId && keep) fd.set("keep", "1");
      fd.set("photo", await shrink(file));
      const res = await readDocumentAction(fd);
      let filled = 0;
      const form = box.current?.closest("form");
      if (res.ok && form) {
        for (const [name, value] of Object.entries(formValuesFor(target, res.reading))) if (setControl(form, name, value)) filled++;
      }
      setState(res.ok && filled === 0 ? { ok: false, error: "nothingFound" } : { ...res, filled });
    } catch {
      setState({ ok: false, error: "failed" });
    } finally {
      setBusy(false);
      if (input.current) input.current.value = "";
    }
  }

  return (
    <div ref={box} className={cn("rounded-2xl border border-dashed border-brand-300 bg-brand-50/50 p-4", className)} data-testid={`doc-reader-${kind}`}>
      <div className="flex flex-wrap items-center gap-x-4 gap-y-3">
        <label
          htmlFor={id}
          className={cn(
            "pressable inline-flex h-10 cursor-pointer items-center gap-2 rounded-full bg-white px-4 text-sm font-semibold text-brand-800 shadow-soft ring-1 ring-brand-700/15 hover:bg-brand-50",
            busy && "pointer-events-none opacity-70",
          )}
        >
          {busy ? <LoaderCircle className="h-4 w-4 animate-spin" aria-hidden="true" /> : <Camera className="h-4 w-4" aria-hidden="true" />}
          {busy ? t("reading") : t(`button.${kind}`)}
        </label>
        <input
          ref={input}
          id={id}
          type="file"
          accept="image/*"
          className="sr-only"
          disabled={busy}
          onChange={(e) => onFile(e.target.files?.[0])}
          data-testid="doc-reader-input"
        />
        {vehicleId && (
          <label className="flex items-center gap-2 text-sm text-ink-700">
            <Checkbox checked={keep} onChange={(e) => setKeep(e.target.checked)} />
            {t("keep")}
          </label>
        )}
      </div>
      <p className="mt-2 text-xs leading-relaxed text-ink-500">{t(`hint.${kind}`)}</p>
      <div aria-live="polite">
        {state?.ok && (
          <Alert tone="success" className="mt-3" data-testid="doc-reader-result">
            {t("filled", { count: state.filled ?? 0 })}
            {state.stored && ` ${t("stored")}`}
            {state.storeError === "quota" && ` ${t("storeQuota")}`}
            {state.storeError === "failed" && ` ${t("storeFailed")}`}
          </Alert>
        )}
        {state && !state.ok && (
          <Alert tone={state.error === "nothingFound" || state.error === "notADocument" ? "warning" : "danger"} className="mt-3" data-testid="doc-reader-error">
            {t(`errors.${state.error}`, { kind: t(`names.${kind}`) })}
          </Alert>
        )}
      </div>
    </div>
  );
}
