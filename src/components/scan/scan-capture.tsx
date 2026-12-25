"use client";

import { useEffect, useRef, useState, useTransition, type ReactNode } from "react";
import { useLocale, useTranslations } from "next-intl";
import { Camera, ImageUp, Loader2, RotateCcw, ScanLine } from "lucide-react";
import { analyzeScan } from "@/app/[locale]/app/scan/actions";
import { useRouter } from "@/i18n/navigation";
import { Alert } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/form";
import { judgeOcr } from "@/lib/scan/ocr";
import { recognizeOnDevice, type DeviceOcrResult } from "./browser-ocr";
import { DocumentCamera, hasLiveCamera } from "./camera/document-camera";
import { rememberScanImage } from "./local-scan-image";
import { prepareImage, PrepareImageError, type PreparedImage } from "./prepare-image";

const ACCEPT = "image/jpeg,image/png,image/webp,image/heic,image/heif";
const MAX_INPUT_BYTES = 25 * 1024 * 1024; // before browser-side compression

type ErrorCode =
  | "limit"
  | "rateLimited"
  | "invalidImage"
  | "notADocument"
  | "failed"
  | "aiUnavailable"
  | "tooLarge"
  | "wrongType"
  | "heicUnsupported";

type ScanCaptureProps = {
  vehicleId?: string;
  maxEdge: number;
  scanLimit: number;
  /** Photo must reach the server anyway (kept as document / holder data read by the AI). */
  uploadImageAlways: boolean;
  /** Decorative framing guide shown until a photo is chosen. */
  viewfinder?: ReactNode;
};

export function ScanCapture({ vehicleId, maxEdge, scanLimit, uploadImageAlways, viewfinder }: ScanCaptureProps) {
  const t = useTranslations("scan");
  const locale = useLocale();
  const router = useRouter();
  const cameraRef = useRef<HTMLInputElement>(null);
  const uploadRef = useRef<HTMLInputElement>(null);
  const [cameraOpen, setCameraOpen] = useState(false);
  const [file, setFile] = useState<File | null>(null);
  const [mask, setMask] = useState(false);
  const [prepared, setPrepared] = useState<PreparedImage | null>(null);
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [error, setError] = useState<ErrorCode | null>(null);
  const [preparing, setPreparing] = useState(false);
  const [pending, startTransition] = useTransition();
  const [phase, setPhase] = useState<"device" | "server">("device");
  const [progress, setProgress] = useState(0);

  const previewRef = useRef<string | null>(null);
  const runRef = useRef(0);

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

  /** Prepares the image in the browser; stale runs (fast re-selection) are ignored. */
  async function process(f: File, maskLeft: boolean) {
    const run = ++runRef.current;
    setPreparing(true);
    try {
      const p = await prepareImage(f, { maxEdge, maskLeft });
      if (run !== runRef.current) return;
      showPreview(p);
      setError(null);
    } catch (err) {
      if (run !== runRef.current) return;
      showPreview(null);
      setError(err instanceof PrepareImageError ? err.code : "wrongType");
    } finally {
      if (run === runRef.current) setPreparing(false);
    }
  }

  function onFile(e: React.ChangeEvent<HTMLInputElement>) {
    const f = e.target.files?.[0];
    e.target.value = "";
    if (f) choose(f);
  }

  function choose(f: File) {
    if (f.size > MAX_INPUT_BYTES) {
      setError("tooLarge");
      return;
    }
    if (f.type && !f.type.startsWith("image/")) {
      setError("wrongType");
      return;
    }
    setError(null);
    setFile(f);
    void process(f, mask);
  }

  function onMask(e: React.ChangeEvent<HTMLInputElement>) {
    setMask(e.target.checked);
    if (file) void process(file, e.target.checked);
  }

  function reset() {
    runRef.current++;
    setFile(null);
    showPreview(null);
    setError(null);
    setPreparing(false);
  }

  /**
   * 1. Read the document on the device (OCR). 2. Send the result; the photo only
   * goes along if the OCR is not enough (the AI reads it) or the settings need it.
   */
  function analyze() {
    if (!prepared) return;
    const image = prepared.blob;
    startTransition(async () => {
      setPhase("device");
      setProgress(0);
      let ocr: DeviceOcrResult | null = null;
      try {
        ocr = await recognizeOnDevice(image, locale, setProgress);
      } catch (err) {
        // Old browser, blocked WebAssembly, timeout: the AI reads the photo instead.
        console.warn("[scan] on-device OCR failed", err);
      }
      const enough = ocr ? judgeOcr(ocr).sufficient : false;
      const fd = new FormData();
      if (ocr) fd.set("ocr", JSON.stringify(ocr));
      if (!enough || uploadImageAlways) fd.set("image", new File([image], "scan.jpg", { type: "image/jpeg" }));
      setPhase("server");
      const res = await analyzeScan(fd);
      if (res.ok) {
        rememberScanImage(res.jobId, image);
        router.push(vehicleId ? `/app/scan/${res.jobId}?vehicle=${vehicleId}` : `/app/scan/${res.jobId}`);
      } else {
        setError(res.error);
      }
    });
  }

  const busy = preparing || pending;

  return (
    <div className="space-y-4">
      {error && (
        <Alert tone={error === "limit" ? "warning" : "danger"} data-testid="scan-error">
          {error === "limit" ? t("limitReached", { count: scanLimit }) : t(error)}
        </Alert>
      )}

      {!file && viewfinder}
      {!file && (
        <div className="grid gap-3 sm:grid-cols-2">
          <Button size="lg" onClick={() => (hasLiveCamera() ? setCameraOpen(true) : cameraRef.current?.click())} className="h-auto min-h-14 py-3">
            <Camera className="h-5 w-5" aria-hidden="true" />
            {t("takePhoto")}
          </Button>
          <Button size="lg" variant="outline" onClick={() => uploadRef.current?.click()} className="h-auto min-h-14 py-3">
            <ImageUp className="h-5 w-5" aria-hidden="true" />
            {t("uploadImage")}
          </Button>
        </div>
      )}
      {cameraOpen && (
        <DocumentCamera
          subject="registration"
          maxEdge={maxEdge}
          onCapture={(photo) => {
            setCameraOpen(false);
            choose(photo);
          }}
          onClose={() => setCameraOpen(false)}
          onFallback={() => {
            setCameraOpen(false);
            cameraRef.current?.click();
          }}
        />
      )}
      <input ref={cameraRef} type="file" accept="image/*" capture="environment" className="sr-only" tabIndex={-1} onChange={onFile} aria-hidden="true" />
      <input
        ref={uploadRef}
        type="file"
        accept={ACCEPT}
        className="sr-only"
        tabIndex={-1}
        onChange={onFile}
        data-testid="scan-file"
        aria-label={t("uploadImage")}
      />

      <label className="flex items-start gap-3 rounded-2xl border border-ink-200/70 bg-white p-4 text-sm shadow-soft">
        <Checkbox checked={mask} onChange={onMask} className="mt-0.5" name="mask" />
        <span>
          <span className="font-medium text-ink-900">{t("maskHolder")}</span>
          <span className="mt-0.5 block text-ink-500">{t("maskHolderHint")}</span>
        </span>
      </label>

      {file && (
        <div className="space-y-4">
          <figure className="overflow-hidden rounded-2xl border border-ink-200 bg-ink-900/5">
            {previewUrl ? (
              // eslint-disable-next-line @next/next/no-img-element -- local blob preview
              <img src={previewUrl} alt={t("preview")} className="mx-auto max-h-[60vh] w-auto object-contain" data-testid="scan-preview" />
            ) : (
              <div className="flex h-48 items-center justify-center text-ink-500">
                <Loader2 className="h-6 w-6 animate-spin" aria-hidden="true" />
              </div>
            )}
          </figure>
          <div className="flex flex-wrap gap-3">
            <Button size="lg" onClick={analyze} disabled={busy || !prepared} data-testid="scan-analyze">
              {pending ? <Loader2 className="h-5 w-5 animate-spin" aria-hidden="true" /> : <ScanLine className="h-5 w-5" aria-hidden="true" />}
              {pending ? (phase === "device" ? t("readingShort") : t("analyzing")) : t("analyze")}
            </Button>
            <Button size="lg" variant="ghost" onClick={reset} disabled={pending}>
              <RotateCcw className="h-4 w-4" aria-hidden="true" />
              {t("retake")}
            </Button>
          </div>
          {pending && (
            <div className="space-y-2" data-testid="scan-status" data-phase={phase}>
              <p className="text-sm text-ink-500" role="status">
                {phase === "device" ? t("readingOnDevice") : t("analyzing")}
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
          )}
        </div>
      )}
    </div>
  );
}
