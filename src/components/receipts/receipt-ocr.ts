/**
 * Texterkennung für Belege im Browser: Tesseract liest das vorbereitete Foto als
 * eine Textspalte, der Parser (src/lib/receipts/parse.ts) sucht darin Datum,
 * Betrag und Menge. Das Foto verlässt dabei das Gerät nicht.
 */
import { ocrLanguageFor } from "@/lib/scan/ocr";
import { parseReceiptText } from "@/lib/receipts/parse";
import type { ReceiptConfidence, ReceiptFields } from "@/lib/receipts/fields";
import { todayIso } from "@/lib/utils";

export type DeviceReceipt = { fields: ReceiptFields; confidence: ReceiptConfidence; ms: number; lang: "deu" | "fra" | "ita" };

const OCR_TIMEOUT_MS = 45_000;
const LOAD_SHARE = 0.2;
// Werte von tesseract.js' PSM; als Text, damit das Paket nur dynamisch geladen wird
const SINGLE_COLUMN = "4";

export async function readReceiptOnDevice(image: Blob, locale: string, onProgress?: (fraction: number) => void): Promise<DeviceReceipt> {
  const started = performance.now();
  const lang = ocrLanguageFor(locale);
  const { createWorker, OEM } = await import("tesseract.js");
  let worker: Awaited<ReturnType<typeof createWorker>> | null = null;
  let finished = false;
  let timer: ReturnType<typeof setTimeout> | undefined;
  const timeout = new Promise<never>((_, reject) => {
    timer = setTimeout(() => reject(new Error("ocr timeout")), OCR_TIMEOUT_MS);
  });
  try {
    const run = async () => {
      const w = await createWorker(lang, OEM.LSTM_ONLY, {
        workerPath: "/ocr/worker.min.js",
        corePath: "/ocr/core",
        langPath: "/ocr/lang",
        gzip: true,
        workerBlobURL: false,
        logger: (m: { status: string; progress: number }) => {
          if (!onProgress) return;
          if (m.status === "recognizing text") onProgress(LOAD_SHARE + (1 - LOAD_SHARE) * m.progress);
          else onProgress(Math.min(LOAD_SHARE, LOAD_SHARE * m.progress));
        },
      });
      if (finished) {
        // timed out while loading: nobody waits for this worker any more
        await w.terminate().catch(() => undefined);
        throw new Error("ocr cancelled");
      }
      worker = w;
      // Eine Spalte mit Zeilen unterschiedlicher Grösse; Sauvola gegen Schatten auf zerknittertem Papier
      await w.setParameters({ tessedit_pageseg_mode: SINGLE_COLUMN as never, thresholding_method: "2", preserve_interword_spaces: "1" });
      const { data } = await w.recognize(image);
      return data.text ?? "";
    };
    const text = await Promise.race([run(), timeout]);
    const { fields, confidence } = parseReceiptText(text, todayIso());
    return { fields, confidence, ms: Math.round(performance.now() - started), lang };
  } finally {
    finished = true;
    clearTimeout(timer);
    await (worker as { terminate(): Promise<unknown> } | null)?.terminate().catch(() => undefined);
  }
}
