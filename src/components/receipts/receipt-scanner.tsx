"use client";

import { useEffect, useRef, useState, useTransition } from "react";
import { useLocale, useTranslations } from "next-intl";
import { Camera, Cpu, ImageUp, Loader2, RotateCcw, ShieldCheck, Sparkles } from "lucide-react";
import { analyzeReceipt } from "@/app/[locale]/app/vehicles/[id]/receipt/actions";
import { Link } from "@/i18n/navigation";
import { cn } from "@/lib/utils";
import type { FuelUnit } from "@/lib/fuel/consumption";
import { fieldsToCheck, judgeReceipt, receiptFormValues, type ReceiptField, type ReceiptKind } from "@/lib/receipts/fields";
import type { ReceiptScanResult } from "@/lib/receipts";
import { Alert } from "@/components/ui/alert";
import { Button, buttonClasses } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/form";
import { CostForm, FuelForm } from "@/components/logbook/entry-forms";
import { DocumentCamera, hasLiveCamera } from "@/components/scan/camera/document-camera";
import { prepareImage, PrepareImageError, type PreparedImage } from "@/components/scan/prepare-image";
import { readReceiptOnDevice, type DeviceReceipt } from "./receipt-ocr";

const ACCEPT = "image/jpeg,image/png,image/webp,image/heic,image/heif";
const MAX_INPUT_BYTES = 25 * 1024 * 1024;

type ErrorCode =
  | "notAllowed"
  | "limit"
  | "rateLimited"
  | "invalidImage"
  | "notAReceipt"
  | "failed"
  | "aiUnavailable"
  | "tooLarge"
  | "wrongType"
  | "heicUnsupported";

type Props = {
  vehicleId: string;
  /** Tab the user came from: decides the form when the kind is unknown, and where "cancel" goes */
  from: "fuel" | "costs";
  maxEdge: number;
  scanLimit: number;
  /** Scans used this month when the page loaded */
  scansUsed: number;
  defaultUnit: FuelUnit;
  lastKm: number | null;
};

/** Form field that shows a receipt field */
const FORM_FIELD: Record<ReceiptKind, Partial<Record<ReceiptField, string>>> = {
  fuel: { date: "date", quantity: "quantity", total: "totalChf" },
  cost: { date: "date", total: "amount", category: "category" },
};

/**
 * Beleg scannen: Foto wählen, auf dem Gerät lesen (die KI nur, wenn das nicht
 * reicht), dann die vorbelegte Tankfüllung oder Kostenposition prüfen und speichern.
 */
export function ReceiptScanner({ vehicleId, from, maxEdge, scanLimit, scansUsed, defaultUnit, lastKm }: Props) {
  const t = useTranslations("receipts");
  const locale = useLocale();
  const cameraRef = useRef<HTMLInputElement>(null);
  const uploadRef = useRef<HTMLInputElement>(null);
  const previewRef = useRef<string | null>(null);
  const runRef = useRef(0);
  const [cameraOpen, setCameraOpen] = useState(false);
  const [prepared, setPrepared] = useState<PreparedImage | null>(null);
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [error, setError] = useState<ErrorCode | null>(null);
  const [result, setResult] = useState<ReceiptScanResult | null>(null);
  const [kind, setKind] = useState<ReceiptKind>(from === "fuel" ? "fuel" : "cost");
  const [phase, setPhase] = useState<"prepare" | "device" | "server">("prepare");
  const [progress, setProgress] = useState(0);
  const [pending, startTransition] = useTransition();
  const [used, setUsed] = useState(scansUsed);

  useEffect(
    () => () => {
      if (previewRef.current) URL.revokeObjectURL(previewRef.current);
    },
    [],
  );

  function showPreview(p: PreparedImage | null) {
    if (previewRef.current) URL.revokeObjectURL(previewRef.current);
    previewRef.current = p ? URL.createObjectURL(p.blob) : null;
    setPreviewUrl(previewRef.current);
    setPrepared(p);
  }

  function reset() {
    runRef.current++;
    showPreview(null);
    setResult(null);
    setError(null);
  }

  function onFile(e: React.ChangeEvent<HTMLInputElement>) {
    const f = e.target.files?.[0];
    e.target.value = "";
    if (f) read(f);
  }

  function read(f: File) {
    if (f.size > MAX_INPUT_BYTES) return setError("tooLarge");
    if (f.type && !f.type.startsWith("image/")) return setError("wrongType");
    const run = ++runRef.current;
    setError(null);
    setResult(null);
    startTransition(async () => {
      setPhase("prepare");
      setProgress(0);
      let image: PreparedImage;
      try {
        image = await prepareImage(f, { maxEdge });
      } catch (err) {
        if (run === runRef.current) setError(err instanceof PrepareImageError ? err.code : "wrongType");
        return;
      }
      if (run !== runRef.current) return;
      showPreview(image);

      // 1. On the device. 2. The photo only goes along if that is not enough.
      setPhase("device");
      let device: DeviceReceipt | null = null;
      try {
        device = await readReceiptOnDevice(image.blob, locale, setProgress);
      } catch (err) {
        console.warn("[receipt] on-device OCR failed", err);
      }
      if (run !== runRef.current) return;
      const enough = device ? judgeReceipt(device.fields, device.confidence).sufficient : false;
      const fd = new FormData();
      fd.set("vehicleId", vehicleId);
      if (device) fd.set("ocr", JSON.stringify(device));
      if (!enough) fd.set("image", new File([image.blob], "beleg.jpg", { type: "image/jpeg" }));
      setPhase("server");
      const res = await analyzeReceipt(fd);
      if (run !== runRef.current) return;
      if (!res.ok) return setError(res.error);
      setUsed((n) => n + 1);
      setResult(res);
      if (res.fields.kind) setKind(res.fields.kind);
    });
  }

  const tab = from === "fuel" ? "fuel" : "costs";
  const usage = (
    <p className="text-xs text-ink-500" data-testid="receipt-usage">
      {t("usage", { used, limit: scanLimit })}
    </p>
  );
  const manualHref = `/app/vehicles/${vehicleId}/${tab}`;

  if (result && prepared) {
    const values = receiptFormValues(result.fields);
    const check = fieldsToCheck(result.fields, result.confidence, kind);
    const attention: Record<string, string> = {};
    for (const f of check) {
      const field = FORM_FIELD[kind][f];
      if (field) attention[field] = result.fields[f] === null ? t("notRead") : t("pleaseCheck");
    }
    if (kind === "fuel" && result.fields.odometerKm === null) attention.odometerKm = t("enterKm");
    const prepare = (fd: FormData) => {
      if (fd.get("keepReceipt") === "on") fd.set("receipt", new File([prepared.blob], "beleg.jpg", { type: "image/jpeg" }));
    };
    const extra = (
      <>
        <input type="hidden" name="receiptJob" value={result.jobId} />
        <label className="flex items-start gap-2 rounded-2xl border border-ink-200/70 bg-ink-50/60 p-3 text-sm text-ink-800">
          <Checkbox name="keepReceipt" defaultChecked className="mt-0.5 shrink-0" data-testid="receipt-keep" />
          <span>
            {t("keep")}
            <span className="block text-xs text-ink-500">{t("keepHint")}</span>
          </span>
        </label>
      </>
    );
    const formKey = `${result.jobId}-${kind}`;

    return (
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-[16rem_minmax(0,1fr)]" data-testid="receipt-review">
        <div className="space-y-3 lg:sticky lg:top-24 lg:self-start">
          <figure className="overflow-hidden rounded-2xl border border-ink-200 bg-ink-900/5">
            {/* eslint-disable-next-line @next/next/no-img-element -- local blob preview */}
            <img src={previewUrl ?? ""} alt={t("preview")} className="mx-auto max-h-56 w-auto object-contain sm:max-h-80 lg:max-h-[70vh]" />
          </figure>
          <Button variant="ghost" size="sm" onClick={reset}>
            <RotateCcw className="h-4 w-4" aria-hidden="true" />
            {t("again")}
          </Button>
        </div>
        <div className="min-w-0 space-y-4">
          <Alert tone="info" data-testid="receipt-engine" data-engine={result.engine}>
            <span className="flex items-start gap-2">
              {result.engine === "ocr" ? <Cpu className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" /> : <Sparkles className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />}
              <span>
                {result.engine === "ai" ? t("readByAi") : result.fallback ? t("readOnDevicePartly") : t("readOnDevice")}
                {result.engine === "ocr" && !result.fallback && <span className="block text-xs">{t("photoStayed")}</span>}
              </span>
            </span>
          </Alert>
          {result.fields.currency && result.fields.currency !== "CHF" && (
            <Alert tone="warning" data-testid="receipt-currency">
              {t("foreignCurrency", { currency: result.fields.currency })}
            </Alert>
          )}
          <div className="inline-flex rounded-full border border-ink-200 bg-white p-1" role="group" aria-label={t("kindLabel")}>
            {(["fuel", "cost"] as const).map((k) => (
              <button
                key={k}
                type="button"
                aria-pressed={kind === k}
                onClick={() => setKind(k)}
                className={cn(
                  "rounded-full px-4 py-1.5 text-sm font-medium transition-colors",
                  kind === k ? "bg-brand-700 text-white" : "text-ink-600 hover:text-ink-900",
                )}
                data-testid={`receipt-kind-${k}`}
              >
                {t(k === "fuel" ? "kindFuel" : "kindCost")}
              </button>
            ))}
          </div>
          <div className="rounded-3xl border border-ink-200/70 bg-white p-5 shadow-soft">
            {kind === "fuel" ? (
              <FuelForm
                key={formKey}
                vehicleId={vehicleId}
                initial={{ ...values.fuel, unit: values.fuel.unit || defaultUnit }}
                defaultUnit={defaultUnit}
                lastKm={lastKm}
                cancelHref={manualHref}
                prepare={prepare}
                extra={extra}
                attention={attention}
              />
            ) : (
              <CostForm key={formKey} vehicleId={vehicleId} initial={values.cost} cancelHref={manualHref} prepare={prepare} extra={extra} attention={attention} />
            )}
          </div>
          {usage}
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-4">
      {error && (
        <Alert tone={error === "limit" ? "warning" : "danger"} data-testid="receipt-error">
          {error === "limit" ? t("errors.limit", { count: scanLimit }) : t(`errors.${error}`)}{" "}
          {error !== "limit" && error !== "notAllowed" && (
            <Link href={manualHref} className="font-medium underline">
              {t("manual")}
            </Link>
          )}
        </Alert>
      )}
      {!pending && (
        <div className="grid gap-3 sm:grid-cols-2">
          <Button size="lg" onClick={() => (hasLiveCamera() ? setCameraOpen(true) : cameraRef.current?.click())} className="h-auto min-h-14 py-3">
            <Camera className="h-5 w-5" aria-hidden="true" />
            {t("takePhoto")}
          </Button>
          <Button size="lg" variant="outline" onClick={() => uploadRef.current?.click()} className="h-auto min-h-14 py-3">
            <ImageUp className="h-5 w-5" aria-hidden="true" />
            {t("upload")}
          </Button>
        </div>
      )}
      {cameraOpen && (
        <DocumentCamera
          subject="receipt"
          maxEdge={maxEdge}
          review // reading starts right away and counts as a scan
          onCapture={(photo) => {
            setCameraOpen(false);
            read(photo);
          }}
          onClose={() => setCameraOpen(false)}
          onFallback={() => {
            setCameraOpen(false);
            cameraRef.current?.click();
          }}
        />
      )}
      <input ref={cameraRef} type="file" accept="image/*" capture="environment" className="sr-only" tabIndex={-1} onChange={onFile} aria-hidden="true" />
      <input ref={uploadRef} type="file" accept={ACCEPT} className="sr-only" tabIndex={-1} onChange={onFile} aria-label={t("upload")} data-testid="receipt-file" />

      {pending && (
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-[10rem_minmax(0,1fr)] sm:items-center" data-testid="receipt-status" data-phase={phase}>
          <figure className="overflow-hidden rounded-2xl border border-ink-200 bg-ink-900/5">
            {previewUrl ? (
              // eslint-disable-next-line @next/next/no-img-element -- local blob preview
              <img src={previewUrl} alt={t("preview")} className="mx-auto max-h-56 w-auto object-contain" />
            ) : (
              <div className="flex h-40 items-center justify-center text-ink-500">
                <Loader2 className="h-6 w-6 animate-spin" aria-hidden="true" />
              </div>
            )}
          </figure>
          <div className="space-y-2">
            <p className="flex items-center gap-2 text-sm font-medium text-ink-800" role="status">
              <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
              {phase === "server" ? t("analyzing") : t("readingOnDevice")}
            </p>
            {phase === "device" && (
              <div
                className="h-1.5 overflow-hidden rounded-full bg-ink-100"
                role="progressbar"
                aria-label={t("readingOnDevice")}
                aria-valuemin={0}
                aria-valuemax={100}
                aria-valuenow={Math.round(progress * 100)}
              >
                <div className="h-full rounded-full bg-brand-600 transition-[width]" style={{ width: `${Math.round(progress * 100)}%` }} />
              </div>
            )}
          </div>
        </div>
      )}

      <p className="flex items-start gap-2 text-xs text-ink-500">
        <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-brand-700" aria-hidden="true" />
        {t("privacy")}
      </p>
      <Link href={manualHref} className={buttonClasses("ghost", "sm")}>
        {t("manual")}
      </Link>
      {usage}
    </div>
  );
}
