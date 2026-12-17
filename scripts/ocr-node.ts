/**
 * Tesseract in Node, für das Eval-Skript. In der App läuft derselbe Ablauf im
 * Browser (src/components/scan/browser-ocr.ts) mit denselben Sprachdaten.
 */
import path from "node:path";
import sharp from "sharp";
import { createWorker, OEM, type Worker } from "tesseract.js";
import type { Gray } from "../src/lib/scan/form/image";
import { readVehiclePage } from "../src/lib/scan/form/read";
import { tesseractEngine } from "../src/lib/scan/form/tesseract-engine";
import { completeFromText, type OcrFields } from "../src/lib/scan/ocr";

export type NodeOcr = { recognize(image: Buffer): Promise<OcrFields & { text: string; aligned: boolean }>; close(): Promise<void> };

export async function loadGray(image: Buffer): Promise<Gray> {
  const { data, info } = await sharp(image).rotate().grayscale().raw().toBuffer({ resolveWithObject: true });
  return { width: info.width, height: info.height, data: new Uint8Array(data.buffer, data.byteOffset, data.length) };
}

export async function createNodeOcr(lang: "deu" | "fra" | "ita" = "deu"): Promise<NodeOcr> {
  const langPath = path.join(process.cwd(), "node_modules", "@tesseract.js-data", lang, "4.0.0_best_int");
  const worker: Worker = await createWorker(lang, OEM.LSTM_ONLY, { langPath, gzip: true, cacheMethod: "none" });
  const engine = tesseractEngine(worker);
  return {
    async recognize(image) {
      const read = await readVehiclePage(await loadGray(image), engine);
      return { ...completeFromText(read, read.pageText), text: read.pageText, aligned: !!read.alignment };
    },
    close: () => worker.terminate().then(() => undefined),
  };
}
