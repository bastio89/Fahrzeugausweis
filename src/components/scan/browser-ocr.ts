/**
 * Texterkennung im Browser: Tesseract (WebAssembly) liest das vorbereitete Foto
 * auf dem Gerät. Die Dateien liegen unter /ocr (selbst gehostet, siehe
 * scripts/copy-ocr-assets.mjs); es geht nichts an Dritte.
 *
 * Ablauf (src/lib/scan/form/read.ts): Seite im Foto finden, dann jedes Feld
 * einzeln ausschneiden, gerade richten und lesen.
 */
import { grayFromRgba, type Gray } from "@/lib/scan/form/image";
import { readVehiclePage } from "@/lib/scan/form/read";
import { tesseractEngine } from "@/lib/scan/form/tesseract-engine";
import { completeFromText, ocrLanguageFor, type OcrFields } from "@/lib/scan/ocr";

export type DeviceOcrResult = OcrFields & { ms: number; lang: "deu" | "fra" | "ita" };

/** Länger wartet niemand auf dem Handy; danach übernimmt die KI. */
const OCR_TIMEOUT_MS = 60_000;
/** Anteil des Fortschrittsbalkens für das Laden von Tesseract */
const LOAD_SHARE = 0.15;

/** Foto -> Graustufen (die Ausrichtung nach EXIF ist beim Vorbereiten schon angewendet). */
async function decodeGray(image: Blob): Promise<Gray> {
  const bitmap = await createImageBitmap(image);
  const { width, height } = bitmap;
  const canvas = typeof OffscreenCanvas !== "undefined" ? new OffscreenCanvas(width, height) : Object.assign(document.createElement("canvas"), { width, height });
  const ctx = canvas.getContext("2d") as CanvasRenderingContext2D | OffscreenCanvasRenderingContext2D | null;
  if (!ctx) throw new Error("no 2d context");
  ctx.drawImage(bitmap, 0, 0);
  bitmap.close();
  return grayFromRgba(ctx.getImageData(0, 0, width, height).data, width, height);
}

export async function recognizeOnDevice(
  image: Blob,
  locale: string,
  onProgress?: (fraction: number) => void,
): Promise<DeviceOcrResult> {
  const started = performance.now();
  const lang = ocrLanguageFor(locale);
  const [{ createWorker, OEM }, gray] = await Promise.all([import("tesseract.js"), decodeGray(image)]);
  const starting = createWorker(lang, OEM.LSTM_ONLY, {
    workerPath: "/ocr/worker.min.js",
    corePath: "/ocr/core",
    langPath: "/ocr/lang",
    gzip: true,
    workerBlobURL: false,
    logger: (m: { status: string; progress: number }) => {
      if (onProgress && m.status !== "recognizing text") onProgress(Math.min(LOAD_SHARE, LOAD_SHARE * m.progress));
    },
  });
  const worker = await withTimeout(starting, () => starting.then((w) => w.terminate()));
  try {
    const read = await withTimeout(
      readVehiclePage(gray, tesseractEngine(worker), { onProgress: (f) => onProgress?.(LOAD_SHARE + (1 - LOAD_SHARE) * f) }),
      () => worker.terminate(),
    );
    const fields = completeFromText(read, read.pageText);
    return { ...fields, ms: Math.round(performance.now() - started), lang };
  } finally {
    await worker.terminate().catch(() => undefined);
  }
}

function withTimeout<T>(promise: Promise<T>, onTimeout?: () => unknown): Promise<T> {
  let timer: ReturnType<typeof setTimeout> | undefined;
  const timeout = new Promise<never>((_, reject) => {
    timer = setTimeout(() => {
      void Promise.resolve(onTimeout?.()).catch(() => undefined);
      reject(new Error("ocr timeout"));
    }, OCR_TIMEOUT_MS);
  });
  return Promise.race([promise, timeout]).finally(() => clearTimeout(timer));
}
