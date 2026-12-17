/**
 * Texterkennung im Browser: Tesseract (WebAssembly) liest das vorbereitete Foto
 * auf dem Gerät. Die Dateien liegen unter /ocr (selbst gehostet, siehe
 * scripts/copy-ocr-assets.mjs); es geht nichts an Dritte.
 */
import { ocrLanguageFor, readRegistrationFromOcr, wordsFromBlocks, type OcrFields } from "@/lib/scan/ocr";

export type DeviceOcrResult = OcrFields & { ms: number; lang: "deu" | "fra" | "ita" };

/** Länger wartet niemand auf dem Handy; danach übernimmt die KI. */
const OCR_TIMEOUT_MS = 60_000;

export async function recognizeOnDevice(
  image: Blob,
  locale: string,
  onProgress?: (fraction: number) => void,
): Promise<DeviceOcrResult> {
  const started = performance.now();
  const lang = ocrLanguageFor(locale);
  const { createWorker, OEM } = await import("tesseract.js");
  const starting = createWorker(lang, OEM.LSTM_ONLY, {
    workerPath: "/ocr/worker.min.js",
    corePath: "/ocr/core",
    langPath: "/ocr/lang",
    gzip: true,
    workerBlobURL: false,
    logger: (m: { status: string; progress: number }) => {
      if (!onProgress) return;
      // Laden ≈ 30 %, Erkennen ≈ 70 % des Balkens
      onProgress(m.status === "recognizing text" ? 0.3 + 0.7 * m.progress : Math.min(0.3, 0.3 * m.progress));
    },
  });
  const worker = await withTimeout(starting, () => starting.then((w) => w.terminate()));
  try {
    const { data } = await withTimeout(
      worker.recognize(image, { rotateAuto: true }, { text: true, blocks: true }),
      () => worker.terminate(),
    );
    const fields = readRegistrationFromOcr(wordsFromBlocks(data.blocks), data.text ?? "");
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
