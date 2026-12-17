/**
 * Liest die Fahrzeugseite des Fahrzeugausweises ohne KI, in zwei Durchgängen:
 *
 * 1. Ganze Seite erkennen und die gedruckten Feldbezeichnungen suchen. Daraus
 *    folgt, wo die Vorlage im Foto liegt (auch schräg oder perspektivisch).
 * 2. Jedes Wertfeld einzeln ausschneiden, gerade richten, Licht ausgleichen,
 *    Linienreste entfernen und als eine Textzeile lesen, mit den Zeichen, die
 *    in diesem Feld vorkommen können (z. B. nur Ziffern beim Gewicht).
 *
 * Die eigentliche Texterkennung (Tesseract) wird übergeben, damit derselbe
 * Ablauf im Browser und in Node (Tests, Eval) läuft.
 */
import { alignTemplate, matchAnchors, type Alignment, type PageWord } from "./align";
import type { Mat3 } from "./geometry";
import { colInk, components, crop, downscale, flattenLight, keepComponents, otsu, pad, removeLines, rowInk, sharpen, threshold, upscale, warpRect, type Component, type Gray } from "./image";
import { CELLS, type Cell, type CellKind } from "./template";
import { cellValue } from "./values";

export type LineResult = { text: string; confidence: number };

export type OcrEngine = {
  /** Ganze Seite: Wörter mit Lage (Pixel des übergebenen Bildes) und Gesamttext. */
  page(image: Gray): Promise<{ words: PageWord[]; text: string }>;
  /** Eine Textzeile; `whitelist` begrenzt die möglichen Zeichen. */
  line(image: Gray, whitelist?: string): Promise<LineResult>;
};

export type FormRead = {
  raw: Record<string, string>;
  confidence: Record<string, number>;
  /** Gesamttext der Seite (für den Rückfall über Muster wie die Stammnummer) */
  pageText: string;
  alignment: Alignment | null;
  /** Drehung des Fotos in Grad, mit der die Seite gefunden wurde */
  rotation: 0 | 90 | 180 | 270;
};

export type ReadOptions = {
  onProgress?: (fraction: number) => void;
  /** Für die Entwicklung: Zwischenbilder pro Feld */
  debug?: (name: string, image: Gray) => void;
};

const UPPER = "ABCDEFGHIJKLMNOPQRSTUVWXYZ";
const DIGITS = "0123456789";
const TEXT = `${UPPER}abcdefghijklmnopqrstuvwxyzÄÖÜäöüÀÂÇÈÉÊËÎÏÔÙÛàâçèéêëîïôùûœ${DIGITS} .,-'/()&+*`;

/** Zeichen, die in einem Feld vorkommen können. `**` heisst «kein Eintrag». */
const WHITELIST: Record<CellKind, string> = {
  plate: `${UPPER}${DIGITS} `,
  text: TEXT,
  vin: `${UPPER.replace(/[IOQ]/g, "")}${DIGITS} *`,
  stammnummer: `${DIGITS}. `,
  typeApproval: `${UPPER}${DIGITS} *`,
  seats: `${DIGITS} `,
  int: `${DIGITS}*' `,
  decimal: `${DIGITS}.,*' `,
  date: `${DIGITS}. ${UPPER}`,
  placeDate: TEXT,
  inspection: `${DIGITS}./ ${UPPER}`,
  emission: `${UPPER}abcdefghijklmnopqrstuvwxyz${DIGITS}*. -`,
};

/** Längste Seite für den ersten Durchgang; mehr bringt nichts, kostet aber Zeit. */
const PAGE_MAX_EDGE = 2000;
/** Rand um eine Zelle, in dem die gedruckten Linien gesucht werden (Vorlagen-Einheiten). */
const MARGIN = 22;
/** Ab so vielen passenden Bezeichnungen gilt die Lage als sicher (gute Fotos: 40–120). */
const STRONG_INLIERS = 30;

/** Dreht um 90° (1: im Uhrzeigersinn), 180° (2) oder 270° (3). */
export function rotate(img: Gray, quarter: 1 | 2 | 3): Gray {
  const { width, height, data } = img;
  const out = new Uint8Array(data.length);
  const w2 = quarter === 2 ? width : height;
  const h2 = quarter === 2 ? height : width;
  for (let y = 0; y < height; y++)
    for (let x = 0; x < width; x++) {
      const v = data[y * width + x];
      const [nx, ny] = quarter === 1 ? [height - 1 - y, x] : quarter === 2 ? [width - 1 - x, height - 1 - y] : [y, width - 1 - x];
      out[ny * w2 + nx] = v;
    }
  return { width: w2, height: h2, data: out };
}

/** Sucht nahe `expected` eine gedruckte Linie im Profil (Anteil Tinte); gibt ihre Ausdehnung zurück. */
function findLine(profile: number[], expected: number, reach: number, min: number): { from: number; to: number } | null {
  let best = -1;
  for (let i = Math.max(0, Math.round(expected - reach)); i <= Math.min(profile.length - 1, Math.round(expected + reach)); i++)
    if (profile[i] >= min && (best < 0 || profile[i] > profile[best] || (profile[i] === profile[best] && Math.abs(i - expected) < Math.abs(best - expected)))) best = i;
  if (best < 0) return null;
  const limit = profile[best] * 0.45;
  let from = best;
  let to = best;
  while (from > 0 && profile[from - 1] >= limit) from--;
  while (to < profile.length - 1 && profile[to + 1] >= limit) to++;
  return { from, to };
}

/** Wie eine Zelle für die Zeilenerkennung aufbereitet wird. */
export type CellVariant = { scale: number; gray: boolean };

/**
 * Erster Versuch: 1 Pixel pro Vorlagen-Einheit (Grossbuchstaben ≈ 28 px hoch,
 * ideal für Tesseract), schwarz-weiss. Ist der Wert unplausibel, folgen grösser
 * und in Graustufen (Kanten bleiben weich).
 */
export const CELL_VARIANTS: CellVariant[] = [
  { scale: 1, gray: false },
  { scale: 1.4, gray: false },
  { scale: 1, gray: true },
];

/**
 * Schneidet eine Zelle aus und bereitet sie für die Zeilenerkennung vor.
 * `null`: Zelle leer (oder nur Linienreste).
 */
export function prepareCell(image: Gray, toImage: Mat3, cell: Cell, variant: CellVariant = CELL_VARIANTS[0]): Gray | null {
  const s = variant.scale;
  const m = MARGIN;
  const warped = warpRect(image, toImage, { x0: cell.x0 - m, y0: cell.y0 - m, x1: cell.x1 + m, y1: cell.y1 + m }, s);
  const flat = flattenLight(warped, Math.round(16 * s));
  const t = Math.min(185, Math.max(120, otsu(flat)));
  const bin = threshold(flat, t);

  const w = (cell.x1 - cell.x0) * s;
  const h = (cell.y1 - cell.y0) * s;
  const ex = { top: m * s, bottom: m * s + h, left: m * s, right: m * s + w };
  const reach = m * s;
  const rows = rowInk(bin, Math.round(ex.left + w * 0.1), Math.round(ex.right - w * 0.1));
  const top = cell.snap.top ? findLine(rows, ex.top, reach, 0.5) : null;
  const bottom = cell.snap.bottom ? findLine(rows, ex.bottom, reach, 0.5) : null;
  const y0 = top ? top.to + 3 * s : ex.top + 4 * s;
  const y1 = bottom ? bottom.from - 3 * s : ex.bottom - 4 * s;
  const cols = colInk(bin, Math.round(y0 + (y1 - y0) * 0.15), Math.round(y1 - (y1 - y0) * 0.15));
  const left = cell.snap.left ? findLine(cols, ex.left, reach, 0.6) : null;
  const right = cell.snap.right ? findLine(cols, ex.right, reach, 0.6) : null;
  const x0 = Math.round(left ? left.to + 3 * s : ex.left + 4 * s);
  const x1 = Math.round(right ? right.from - 3 * s : ex.right - 4 * s);
  const ry0 = Math.round(y0);
  const ry1 = Math.round(y1);
  if (x1 - x0 < 10 || ry1 - ry0 < 10) return null;

  const inner = removeLines(crop(bin, x0, ry0, x1, ry1), 45 * s, 44 * s);
  const kept = textLine(inner, cell.kind, s);
  if (!kept) return null;
  const out = variant.gray ? softInk(crop(flat, x0, ry0, x1, ry1), kept.image) : kept.image;
  return pad(crop(out, kept.x0, kept.y0, kept.x1 + 1, kept.y1 + 1), Math.round(14 * s));
}

/** Graustufen nur dort, wo Tinte der Textzeile ist (mit 1 Pixel Rand), sonst Papierweiss. */
function softInk(gray: Gray, mask: Gray): Gray {
  const { width, height } = mask;
  const data = new Uint8Array(width * height).fill(255);
  for (let y = 0; y < height; y++)
    for (let x = 0; x < width; x++) {
      let near = false;
      for (let dy = -1; dy <= 1 && !near; dy++)
        for (let dx = -1; dx <= 1 && !near; dx++) {
          const nx = x + dx;
          const ny = y + dy;
          near = nx >= 0 && ny >= 0 && nx < width && ny < height && !mask.data[ny * width + nx];
        }
      if (near) data[y * width + x] = gray.data[y * width + x];
    }
  return { width, height, data };
}

/**
 * Behält nur die Textzeile: grosse Zeichen und kleine Zeichen auf ihrer Höhe
 * (Punkt, Bindestrich). Weg fallen Staub, Linienreste über und unter der Zeile
 * und Sterne vor dem Wert («**1845»). Nur Sterne («**», kein Eintrag) -> null.
 */
export function textLine(img: Gray, kind: CellKind, s = 1) {
  const { comps, labels } = components(img);
  const h = (c: Component) => c.y1 - c.y0 + 1;
  const w = (c: Component) => c.x1 - c.x0 + 1;
  // Staub weg; ebenso alles, was höher als eine Textzeile ist (Klammer, Strichcode, Linienrest)
  const real = comps.map((c) => c.pixels >= 6 * s * s && h(c) <= img.height * 0.6);
  const maxH = Math.max(0, ...comps.filter((_, i) => real[i]).map(h));
  // Sterne sind etwa halb so hoch wie Ziffern; ohne grosse Zeichen ist die Zelle leer
  const tallMin = Math.max(18 * s, maxH * 0.55);
  const tall = comps.filter((c, i) => real[i] && h(c) >= tallMin);
  if (!tall.length) return null;
  const cap = tall.map(h).sort((a, b) => a - b)[Math.floor(tall.length / 2)];
  const capTop = tall.map((c) => c.y0).sort((a, b) => a - b)[Math.floor(tall.length / 2)];
  const top = Math.min(...tall.map((c) => c.y0)) - cap * 0.25;
  const bottom = Math.max(...tall.map((c) => c.y1)) + cap * 0.35;
  const left = Math.min(...tall.map((c) => c.x0));
  const right = Math.max(...tall.map((c) => c.x1));
  const keep = comps.map((c, i) => {
    if (!real[i]) return false;
    if (kind === "seats" && h(c) < tallMin) return false;
    if (c.y1 < top || c.y0 > bottom) return false;
    if (c.x1 < left - cap * 2 || c.x0 > right + cap * 2) return false;
    // Flache Striche über der Schrift: Reste einer schrägen Linie (Umlautpunkte sind rund)
    if (h(c) <= 4 * s && w(c) >= h(c) * 2.5 && c.y1 < capTop + 2 * s) return false;
    // Sterne vor dem Wert
    if (c.x1 < left && h(c) < cap * 0.7) return false;
    return true;
  });
  const kept = comps.filter((_, i) => keep[i]);
  return {
    image: keepComponents(img, labels, keep),
    x0: Math.min(...kept.map((c) => c.x0)),
    y0: Math.min(...kept.map((c) => c.y0)),
    x1: Math.max(...kept.map((c) => c.x1)),
    y1: Math.max(...kept.map((c) => c.y1)),
  };
}

/**
 * Liegt die Schrift quer? Textzeilen und Tabellenlinien machen das Profil
 * quer zur Schrift unruhig: Vergleich der Unruhe von Zeilen- und Spaltenprofil.
 */
export function looksSideways(image: Gray): boolean {
  const { image: small } = downscale(image, 600);
  const flat = flattenLight(small, 12);
  const bin = threshold(flat, Math.min(185, Math.max(120, otsu(flat))));
  const roughness = (p: number[]) => p.slice(1).reduce((s, v, i) => s + Math.abs(v - p[i]), 0) / Math.max(1, p.length - 1);
  return roughness(colInk(bin)) > roughness(rowInk(bin)) * 1.25;
}

/** Wie die Seite für den ersten Durchgang aufbereitet wird. */
type PageMode = "plain" | "enlarge" | "sharpen";

async function locate(image: Gray, engine: OcrEngine, quarter: 0 | 1 | 2 | 3, mode: PageMode = "plain") {
  const rotated = quarter ? rotate(image, quarter) : image;
  // Kleine Bilder vergrössern; unscharfe zusätzlich nachschärfen
  const sized = mode !== "plain" && Math.max(rotated.width, rotated.height) < PAGE_MAX_EDGE ? upscale(rotated, PAGE_MAX_EDGE) : downscale(rotated, PAGE_MAX_EDGE);
  const small = mode === "sharpen" ? sharpen(sized.image, Math.max(1, Math.round(Math.max(sized.image.width, sized.image.height) / 700)), 1.5) : sized.image;
  const scale = sized.scale;
  const page = await engine.page(small);
  const words = page.words.map((w) => ({
    text: w.text,
    bbox: { x0: w.bbox.x0 / scale, y0: w.bbox.y0 / scale, x1: w.bbox.x1 / scale, y1: w.bbox.y1 / scale },
  }));
  const matches = matchAnchors(words);
  return { rotated, text: page.text, alignment: alignTemplate(matches), matched: new Set(matches.map((m) => m.anchor)).size };
}

export async function readVehiclePage(image: Gray, engine: OcrEngine, opts: ReadOptions = {}): Promise<FormRead> {
  const progress = opts.onProgress ?? (() => undefined);
  progress(0);
  // Seite suchen. Liegt das Foto quer, zuerst die gedrehten Lagen; dann verbessert (unscharf, klein);
  // ganz zuletzt auf dem Kopf.
  const order: (0 | 1 | 2 | 3)[] = looksSideways(image) ? [1, 3, 0] : [0, 1, 3];
  let found: Awaited<ReturnType<typeof locate>> | null = null;
  let rotation: FormRead["rotation"] = 0;
  const small = Math.max(image.width, image.height) < PAGE_MAX_EDGE * 0.8;
  const attempts: [0 | 1 | 2 | 3, PageMode][] = [
    [order[0], "plain"],
    ...(small ? [[order[0], "enlarge"] as [0 | 1 | 2 | 3, PageMode]] : []),
    [order[0], "sharpen"],
    [order[1], "plain"],
    [order[2], "plain"],
    [2, "plain"],
  ];
  let best: Awaited<ReturnType<typeof locate>> | null = null;
  for (const [i, [q, mode]] of attempts.entries()) {
    if (found) {
      // Gefunden. Bei wenigen Bezugspunkten (kleines oder unscharfes Bild) ist die Lage ungenau:
      // dann in derselben Drehung vergrössert bzw. geschärft nochmals suchen und den besseren Treffer nehmen.
      if (found.alignment!.inliers >= STRONG_INLIERS || q !== rotation / 90) break;
    } else if (q !== order[0] && best && best.matched >= 12) {
      // Andere Drehungen nur, wenn in der ersten Lage kaum Bezeichnungen gefunden wurden
      break;
    }
    const next = await locate(image, engine, q, mode);
    if (!best || next.matched > best.matched) best = next;
    if (next.alignment && (!found || next.alignment.inliers > found.alignment!.inliers)) {
      found = next;
      rotation = (q * 90) as FormRead["rotation"];
    }
    progress(Math.min(0.4, 0.1 * (i + 1)));
  }
  found ??= best!;
  progress(0.5);
  const raw: Record<string, string> = {};
  const confidence: Record<string, number> = {};
  const { alignment } = found;
  if (!alignment) return { raw, confidence, pageText: found.text, alignment: null, rotation };

  const entries = Object.entries(CELLS);
  let done = 0;
  for (const [nr, cell] of entries) {
    let best: { text: string; plausible: boolean; confidence: number } | null = null;
    for (const [i, variant] of CELL_VARIANTS.entries()) {
      const prepared = prepareCell(found.rotated, alignment.toImage, cell, variant);
      if (!prepared) {
        if (i === 0) break; // leer («**» oder nichts)
        continue;
      }
      if (i === 0) opts.debug?.(nr, prepared);
      const line = await engine.line(prepared, WHITELIST[cell.kind]);
      const value = cellValue(cell.kind, line.text);
      const conf = Math.max(0, Math.min(1, line.confidence / 100));
      if (value && (!best || (value.plausible && !best.plausible) || (value.plausible === best.plausible && conf > best.confidence)))
        best = { ...value, confidence: conf };
      if (best?.plausible && best.confidence >= 0.6) break;
    }
    if (best) {
      raw[nr] = best.text;
      confidence[nr] = Math.round((best.plausible ? best.confidence : Math.min(best.confidence, 0.5)) * 100) / 100;
    }
    progress(0.5 + (0.5 * ++done) / entries.length);
  }
  return { raw, confidence, pageText: found.text, alignment, rotation };
}

