"use client";

import { useRef, useState, type DragEvent } from "react";
import { useRouter } from "next/navigation";
import { useLocale, useTranslations } from "next-intl";
import { FileUp, X } from "lucide-react";
import { DOCUMENT_CATEGORIES } from "@/lib/documents/categories";
import { cn, formatBytes } from "@/lib/utils";
import { Alert } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Field, Input, Select } from "@/components/ui/form";

const MAX_BYTES = 15 * 1024 * 1024;
const TYPES = ["application/pdf", "image/jpeg", "image/png", "image/webp"];
type ErrorCode = "tooLarge" | "wrongType" | "quotaExceeded" | "invalidImage" | "rateLimited" | "failed";

/** Sends a request with upload progress (fetch has none). */
/** Request body limit of serverless functions (Vercel: 4.5 MB) minus multipart overhead. */
const APP_UPLOAD_LIMIT = 4 * 1024 * 1024;

function send(method: string, url: string, body: XMLHttpRequestBodyInit, headers: Record<string, string>, onProgress: (p: number) => void) {
  return new Promise<{ status: number; body: Record<string, unknown> }>((resolve, reject) => {
    const xhr = new XMLHttpRequest();
    xhr.open(method, url);
    for (const [k, v] of Object.entries(headers)) xhr.setRequestHeader(k, v);
    xhr.upload.onprogress = (e) => e.lengthComputable && onProgress(e.loaded / e.total);
    xhr.onload = () => {
      let parsed: Record<string, unknown> = {};
      try {
        parsed = JSON.parse(xhr.responseText || "{}");
      } catch {
        /* storage providers answer with XML or nothing */
      }
      resolve({ status: xhr.status, body: parsed });
    };
    xhr.onerror = () => reject(new Error("network"));
    xhr.send(body);
  });
}

export function DocumentUpload({ vehicleId, defaultCategory = "other" }: { vehicleId: string; defaultCategory?: string }) {
  const t = useTranslations("documents");
  const c = useTranslations("common");
  const locale = useLocale();
  const router = useRouter();
  const inputRef = useRef<HTMLInputElement>(null);
  const [file, setFile] = useState<File | null>(null);
  const [title, setTitle] = useState("");
  const [category, setCategory] = useState(defaultCategory);
  const [date, setDate] = useState("");
  const [progress, setProgress] = useState<number | null>(null);
  const [error, setError] = useState<ErrorCode | null>(null);
  const [drag, setDrag] = useState(false);

  const errorKeys: Record<ErrorCode, string> = {
    tooLarge: t("tooLarge"),
    wrongType: t("wrongType"),
    quotaExceeded: t("quotaExceeded"),
    invalidImage: t("invalidImage"),
    rateLimited: t("rateLimited"),
    failed: c("error"),
  };

  function choose(f: File | undefined | null) {
    setError(null);
    if (!f) return;
    if (!TYPES.includes(f.type)) return setError("wrongType");
    if (f.size > MAX_BYTES) return setError("tooLarge");
    setFile(f);
    setTitle(f.name.replace(/\.[a-z0-9]{1,5}$/i, "").replace(/[_-]+/g, " ").trim());
  }

  function reset() {
    setFile(null);
    setTitle("");
    setDate("");
    setProgress(null);
    if (inputRef.current) inputRef.current.value = "";
  }

  async function upload() {
    if (!file) return;
    setError(null);
    setProgress(0);
    const meta = { vehicleId, category, title: title.trim(), documentDate: date };
    try {
      const prep = await fetch("/api/documents/upload-url", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ vehicleId, size: file.size, contentType: file.type }),
      });
      const plan = (await prep.json().catch(() => ({}))) as { mode?: string; url?: string; key?: string; error?: ErrorCode };
      if (!prep.ok) throw plan.error ?? "failed";

      const viaApp = () => {
        const form = new FormData();
        for (const [k, v] of Object.entries(meta)) form.set(k, v);
        form.set("file", file);
        return send("POST", "/api/documents", form, {}, (p) => setProgress(p * 0.95));
      };

      let res;
      if (plan.mode === "direct" && plan.url && plan.key) {
        let put: { status: number } | null = null;
        try {
          put = await send("PUT", plan.url, file, { "Content-Type": file.type }, (p) => setProgress(p * 0.95));
        } catch (err) {
          // Usually CORS on the storage bucket. Small files can still go through the app.
          console.warn("direct upload failed, check the bucket's CORS rules", err);
          if (file.size > APP_UPLOAD_LIMIT) throw "failed";
        }
        if (put && (put.status < 200 || put.status >= 300)) throw "failed";
        res = put
          ? await send("POST", "/api/documents", JSON.stringify({ ...meta, uploadKey: plan.key, fileName: file.name }), { "Content-Type": "application/json" }, () => undefined)
          : await viaApp();
      } else {
        res = await viaApp();
      }
      if (res.status !== 201) throw (res.body.error as ErrorCode) ?? "failed";
      setProgress(1);
      reset();
      router.refresh();
    } catch (e) {
      setProgress(null);
      setError(typeof e === "string" && e in errorKeys ? (e as ErrorCode) : "failed");
    }
  }

  const onDrop = (e: DragEvent) => {
    e.preventDefault();
    setDrag(false);
    choose(e.dataTransfer.files?.[0]);
  };

  return (
    <div className="space-y-4" data-testid="document-upload">
      {error && (
        <Alert tone="danger" data-testid="upload-error">
          {errorKeys[error]}
        </Alert>
      )}
      {!file ? (
        <label
          onDragOver={(e) => {
            e.preventDefault();
            setDrag(true);
          }}
          onDragLeave={() => setDrag(false)}
          onDrop={onDrop}
          className={cn(
            "flex cursor-pointer flex-col items-center justify-center gap-2 rounded-xl border-2 border-dashed px-4 py-8 text-center transition-colors",
            drag ? "border-brand-600 bg-brand-50" : "border-ink-300 hover:border-brand-600 hover:bg-ink-50",
          )}
        >
          <FileUp className="h-8 w-8 text-brand-700" aria-hidden="true" />
          <span className="font-medium text-ink-900">{t("chooseFile")}</span>
          <span className="text-sm text-ink-500">{t("file")}</span>
          <input
            ref={inputRef}
            type="file"
            accept={TYPES.join(",")}
            className="sr-only"
            data-testid="document-file"
            onChange={(e) => choose(e.target.files?.[0])}
          />
        </label>
      ) : (
        <div className="space-y-4">
          <div className="flex items-center gap-3 rounded-xl border border-ink-200 bg-ink-50 px-4 py-3 text-sm">
            <FileUp className="h-5 w-5 shrink-0 text-brand-700" aria-hidden="true" />
            <span className="min-w-0 flex-1 truncate font-medium">{file.name}</span>
            <span className="shrink-0 text-ink-500">{formatBytes(file.size, locale)}</span>
            {progress === null && (
              <button type="button" onClick={reset} className="shrink-0 rounded p-1 text-ink-500 hover:bg-ink-200" aria-label={c("cancel")}>
                <X className="h-4 w-4" aria-hidden="true" />
              </button>
            )}
          </div>
          <div className="grid gap-4 sm:grid-cols-3">
            <Field label={t("titleField")} htmlFor="doc-title" className="sm:col-span-3">
              <Input id="doc-title" value={title} maxLength={120} onChange={(e) => setTitle(e.target.value)} />
            </Field>
            <Field label={t("category")} htmlFor="doc-category" className="sm:col-span-2">
              <Select id="doc-category" value={category} onChange={(e) => setCategory(e.target.value)}>
                {DOCUMENT_CATEGORIES.map((k) => (
                  <option key={k} value={k}>
                    {t(`categories.${k}`)}
                  </option>
                ))}
              </Select>
            </Field>
            <Field label={`${t("documentDate")} (${c("optional")})`} htmlFor="doc-date">
              <Input id="doc-date" type="date" value={date} onChange={(e) => setDate(e.target.value)} />
            </Field>
          </div>
          {progress !== null && (
            <div className="h-2 overflow-hidden rounded-full bg-ink-100" role="progressbar" aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.round(progress * 100)}>
              <div className="h-full rounded-full bg-brand-600 transition-[width]" style={{ width: `${Math.round(progress * 100)}%` }} />
            </div>
          )}
          <Button type="button" onClick={upload} disabled={progress !== null} data-testid="document-submit">
            {progress !== null ? t("uploading") : t("upload")}
          </Button>
        </div>
      )}
    </div>
  );
}
