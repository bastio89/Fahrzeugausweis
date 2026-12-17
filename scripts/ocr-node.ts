/**
 * Tesseract in Node, für das Eval-Skript. In der App läuft dieselbe Erkennung
 * im Browser (src/components/scan/browser-ocr.ts) mit denselben Sprachdaten.
 */
import path from "node:path";
import { createWorker, OEM, type Worker } from "tesseract.js";
import { readRegistrationFromOcr, wordsFromBlocks, type OcrFields } from "../src/lib/scan/ocr";

export type NodeOcr = { recognize(image: Buffer): Promise<OcrFields & { text: string; pageConfidence: number }>; close(): Promise<void> };

export async function createNodeOcr(lang: "deu" | "fra" | "ita" = "deu"): Promise<NodeOcr> {
  const langPath = path.join(process.cwd(), "node_modules", "@tesseract.js-data", lang, "4.0.0_best_int");
  const worker: Worker = await createWorker(lang, OEM.LSTM_ONLY, { langPath, gzip: true, cacheMethod: "none" });
  return {
    async recognize(image) {
      const { data } = await worker.recognize(image, { rotateAuto: process.env.OCR_ROTATE !== "0" }, { text: true, blocks: true });
      const fields = readRegistrationFromOcr(wordsFromBlocks(data.blocks), data.text ?? "");
      return { ...fields, text: data.text ?? "", pageConfidence: data.confidence };
    },
    close: () => worker.terminate().then(() => undefined),
  };
}
