/**
 * Kopiert die Dateien für die Texterkennung im Browser nach public/ocr/
 * (selbst gehostet: kein CDN, keine Daten an Dritte). Läuft vor `next dev` und `next build`.
 *
 *   public/ocr/worker.min.js          Web Worker von tesseract.js
 *   public/ocr/core/*.wasm.js         Tesseract als WebAssembly (nur LSTM, drei CPU-Varianten)
 *   public/ocr/lang/{deu,fra,ita}.traineddata.gz   Sprachdaten (4.0.0_best_int)
 */
import { copyFile, mkdir, stat } from "node:fs/promises";
import { createRequire } from "node:module";
import path from "node:path";

const require = createRequire(import.meta.url);
const root = process.cwd();
const out = path.join(root, "public", "ocr");
const pkgDir = (name) => path.dirname(require.resolve(`${name}/package.json`));

const tesseract = pkgDir("tesseract.js");
const core = path.dirname(require.resolve("tesseract.js-core/package.json", { paths: [tesseract] }));

const files = [
  [path.join(tesseract, "dist", "worker.min.js"), path.join(out, "worker.min.js")],
  ...["tesseract-core-relaxedsimd-lstm.wasm.js", "tesseract-core-simd-lstm.wasm.js", "tesseract-core-lstm.wasm.js"].map((f) => [
    path.join(core, f),
    path.join(out, "core", f),
  ]),
  ...["deu", "fra", "ita"].map((lang) => [
    path.join(pkgDir(`@tesseract.js-data/${lang}`), "4.0.0_best_int", `${lang}.traineddata.gz`),
    path.join(out, "lang", `${lang}.traineddata.gz`),
  ]),
];

let copied = 0;
for (const [from, to] of files) {
  const [src, dst] = await Promise.all([stat(from), stat(to).catch(() => null)]);
  if (dst && dst.size === src.size && dst.mtimeMs >= src.mtimeMs) continue;
  await mkdir(path.dirname(to), { recursive: true });
  await copyFile(from, to);
  copied++;
}
console.log(`OCR-Dateien: ${copied} kopiert, ${files.length - copied} aktuell (public/ocr/)`);
