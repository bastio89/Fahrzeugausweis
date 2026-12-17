/**
 * Tesseract als Texterkennung für `readVehiclePage`, im Browser wie in Node.
 * Bilder gehen als PGM an den Worker (kein Canvas nötig).
 */
import type { PSM, Worker } from "tesseract.js";
import { wordsFromBlocks } from "../ocr";
import { toPgm } from "./image";
import type { OcrEngine } from "./read";

// Werte von tesseract.js' PSM; als Text, damit das Paket nur dynamisch geladen wird
const SPARSE_TEXT = "11" as PSM;
const SINGLE_LINE = "7" as PSM;

export function tesseractEngine(worker: Worker): OcrEngine {
  return {
    async page(image) {
      // Ganze Seite: verstreute Wörter (Tabelle), Schwellwert nach Sauvola gegen ungleichmässiges Licht
      await worker.setParameters({ tessedit_pageseg_mode: SPARSE_TEXT, thresholding_method: "2", tessedit_char_whitelist: "" });
      const { data } = await worker.recognize(toPgm(image) as unknown as Blob, {}, { text: true, blocks: true });
      return { words: wordsFromBlocks(data.blocks), text: data.text ?? "" };
    },
    async line(image, whitelist = "") {
      // Eine Zeile, bereits schwarz-weiss oder ausgeglichen: einfacher Schwellwert genügt
      await worker.setParameters({ tessedit_pageseg_mode: SINGLE_LINE, thresholding_method: "0", tessedit_char_whitelist: whitelist });
      const { data } = await worker.recognize(toPgm(image) as unknown as Blob);
      return { text: data.text ?? "", confidence: data.confidence ?? 0 };
    },
  };
}
