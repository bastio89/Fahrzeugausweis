"use client";

import { useEffect, useRef, useState, useTransition } from "react";
import { useTranslations } from "next-intl";
import { Camera, ImageUp, Loader2, RotateCcw, ScanLine } from "lucide-react";
import { analyzeScan } from "@/app/[locale]/app/scan/actions";
import { useRouter } from "@/i18n/navigation";
import { Alert } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/form";
import { prepareImage, PrepareImageError, type PreparedImage } from "./prepare-image";

const ACCEPT = "image/jpeg,image/png,image/webp,image/heic,image/heif";
const MAX_INPUT_BYTES = 25 * 1024 * 1024; // before browser-side compression

type ErrorCode =
  | "limit"
  | "rateLimited"
  | "invalidImage"
  | "notADocument"
  | "failed"
  | "tooLarge"
  | "wrongType"
  | "heicUnsupported";

export function ScanCapture({ vehicleId, maxEdge, scanLimit }: { vehicleId?: string; maxEdge: number; scanLimit: number }) {
  const t = useTranslations("scan");
  const router = useRouter();
  const cameraRef = useRef<HTMLInputElement>(null);
  const uploadRef = useRef<HTMLInputElement>(null);
  const [file, setFile] = useState<File | null>(null);
  const [mask, setMask] = useState(false);
  const [prepared, setPrepared] = useState<PreparedImage | null>(null);
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [error, setError] = useState<ErrorCode | null>(null);
  const [preparing, setPreparing] = useState(false);
  const [pending, startTransition] = useTransition();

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
    if (!f) return;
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

  function analyze() {
    if (!prepared) return;
    const fd = new FormData();
    fd.set("image", new File([prepared.blob], "scan.jpg", { type: "image/jpeg" }));
    startTransition(async () => {
      const res = await analyzeScan(fd);
      if (res.ok) {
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

      {!file && (
        <div className="grid gap-3 sm:grid-cols-2">
          <Button size="lg" onClick={() => cameraRef.current?.click()} className="h-auto min-h-14 py-3">
            <Camera className="h-5 w-5" aria-hidden="true" />
            {t("takePhoto")}
          </Button>
          <Button size="lg" variant="outline" onClick={() => uploadRef.current?.click()} className="h-auto min-h-14 py-3">
            <ImageUp className="h-5 w-5" aria-hidden="true" />
            {t("uploadImage")}
          </Button>
        </div>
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

      <label className="flex items-start gap-3 rounded-xl border border-ink-200 bg-white p-4 text-sm">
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
              {pending ? t("analyzing") : t("analyze")}
            </Button>
            <Button size="lg" variant="ghost" onClick={reset} disabled={pending}>
              <RotateCcw className="h-4 w-4" aria-hidden="true" />
              {t("retake")}
            </Button>
          </div>
          {pending && (
            <p className="text-sm text-ink-500" role="status">
              {t("analyzing")}
            </p>
          )}
        </div>
      )}
    </div>
  );
}
