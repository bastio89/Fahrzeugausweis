/**
 * Findet die Vorlage im Foto: Erkannte Wörter werden mit den gedruckten
 * Feldbezeichnungen verglichen (unscharf, weil die OCR Buchstaben verwechselt),
 * dann wird per RANSAC die Abbildung gesucht, die möglichst viele dieser
 * Paare erklärt. Falsche Paare (Werte, die zufällig wie eine Bezeichnung
 * aussehen) fallen dabei heraus.
 */
import { apply, fitAffine, fitHomography, fitSimilarity, invert, type Mat3, type Pt } from "./geometry";
import { ANCHORS, type Anchor } from "./template";

export type PageWord = { text: string; bbox: { x0: number; y0: number; x1: number; y1: number } };

export type AnchorMatch = { anchor: number; word: number; t: Pt; i: Pt; similarity: number };

export type Alignment = {
  /** Vorlage -> Bild */
  toImage: Mat3;
  /** Anzahl Anker, die zur gefundenen Lage passen */
  inliers: number;
  /** Mittlere Abweichung der passenden Anker in Vorlagen-Einheiten */
  residual: number;
  model: "similarity" | "affine" | "homography";
};

/** Kleinbuchstaben ohne Akzente, nur Buchstaben und Ziffern. */
export function normalizeWord(s: string): string {
  return s
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]/g, "");
}

export function editDistance(a: string, b: string): number {
  if (a === b) return 0;
  let prev = Array.from({ length: b.length + 1 }, (_, j) => j);
  for (let i = 1; i <= a.length; i++) {
    const cur = [i];
    for (let j = 1; j <= b.length; j++) cur[j] = Math.min(prev[j] + 1, cur[j - 1] + 1, prev[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
    prev = cur;
  }
  return prev[b.length];
}

/** Kurze Wörter müssen genau stimmen, lange dürfen ein paar Fehler haben. */
function similarEnough(word: string, anchor: string): number {
  if (word.length < 4 || Math.abs(word.length - anchor.length) > Math.max(1, anchor.length * 0.3)) return 0;
  const s = 1 - editDistance(word, anchor) / Math.max(word.length, anchor.length);
  const min = anchor.length <= 4 ? 1 : anchor.length <= 6 ? 0.8 : 0.72;
  return s >= min ? s : 0;
}

export function matchAnchors(words: PageWord[], anchors: Anchor[] = ANCHORS): AnchorMatch[] {
  const keys = anchors.map((a) => normalizeWord(a.text));
  const matches: AnchorMatch[] = [];
  words.forEach((w, wi) => {
    const n = normalizeWord(w.text);
    if (n.length < 4 || w.bbox.x1 <= w.bbox.x0) return;
    const i = { x: (w.bbox.x0 + w.bbox.x1) / 2, y: (w.bbox.y0 + w.bbox.y1) / 2 };
    keys.forEach((k, ai) => {
      const similarity = similarEnough(n, k);
      if (similarity) matches.push({ anchor: ai, word: wi, t: { x: anchors[ai].x, y: anchors[ai].y }, i, similarity });
    });
  });
  return matches;
}

/** Kleiner, deterministischer Zufallsgenerator: gleiche Eingabe, gleiches Ergebnis. */
function rng(seed: number) {
  let s = seed >>> 0 || 1;
  return () => {
    s ^= s << 13;
    s ^= s >>> 17;
    s ^= s << 5;
    return (s >>> 0) / 4294967296;
  };
}

/** Passende Paare unter einer Abbildung Bild -> Vorlage; jeder Anker und jedes Wort höchstens einmal. */
function inliersOf(toTemplate: Mat3, matches: AnchorMatch[], tol: number): { set: AnchorMatch[]; residual: number } {
  const scored = matches
    .map((m) => {
      const p = apply(toTemplate, m.i);
      return { m, d: Math.hypot(p.x - m.t.x, p.y - m.t.y) };
    })
    .filter((s) => Number.isFinite(s.d) && s.d < tol)
    .sort((a, b) => a.d - b.d);
  const usedA = new Set<number>();
  const usedW = new Set<number>();
  const set: AnchorMatch[] = [];
  let sum = 0;
  for (const s of scored) {
    if (usedA.has(s.m.anchor) || usedW.has(s.m.word)) continue;
    usedA.add(s.m.anchor);
    usedW.add(s.m.word);
    set.push(s.m);
    sum += s.d;
  }
  return { set, residual: set.length ? sum / set.length : Infinity };
}

/** Lineare Verzerrung im erlaubten Rahmen (kein Spiegeln, kaum Scherung)? */
function plausible(toTemplate: Mat3): boolean {
  const [a, b, , d, e] = toTemplate;
  const det = a * e - b * d;
  if (!(det > 0)) return false;
  const sx = Math.hypot(a, d);
  const sy = Math.hypot(b, e);
  if (sx / sy > 1.6 || sy / sx > 1.6) return false;
  // Seiten der Vorlage stehen fast senkrecht aufeinander
  const cos = (a * b + d * e) / (sx * sy);
  return Math.abs(cos) < 0.35;
}

function spread(set: AnchorMatch[]) {
  const xs = set.map((m) => m.t.x);
  const ys = set.map((m) => m.t.y);
  return { x: Math.max(...xs) - Math.min(...xs), y: Math.max(...ys) - Math.min(...ys) };
}

/**
 * Lage der Vorlage im Bild. `null`, wenn zu wenige Bezeichnungen gefunden wurden
 * (falsches Dokument, Halterseite, zu unscharf).
 */
export function alignTemplate(matches: AnchorMatch[], opts: { iterations?: number; seed?: number } = {}): Alignment | null {
  const anchorsSeen = new Set(matches.map((m) => m.anchor));
  if (anchorsSeen.size < 5) return null;
  const random = rng(opts.seed ?? 7);
  const iterations = opts.iterations ?? 1500;

  // 1. Grobe Lage: Ähnlichkeit aus zwei Paaren, grosszügige Toleranz (Perspektive ist noch nicht erfasst)
  let best: { set: AnchorMatch[]; residual: number } = { set: [], residual: Infinity };
  for (let it = 0; it < iterations; it++) {
    const a = matches[Math.floor(random() * matches.length)];
    const b = matches[Math.floor(random() * matches.length)];
    if (a.anchor === b.anchor || a.word === b.word) continue;
    if (Math.hypot(a.t.x - b.t.x, a.t.y - b.t.y) < 150) continue;
    const m = fitSimilarity([a.i, b.i], [a.t, b.t]);
    if (!m || !plausible(m)) continue;
    const r = inliersOf(m, matches, 40);
    if (r.set.length > best.set.length || (r.set.length === best.set.length && r.residual < best.residual)) best = r;
  }
  if (best.set.length < 5) return null;

  // 2. Verfeinern: affine Abbildung, dann Perspektive, solange genug Paare gut verteilt sind
  let model: Alignment["model"] = "similarity";
  let toTemplate = fitSimilarity(
    best.set.map((m) => m.i),
    best.set.map((m) => m.t),
  );
  for (const tol of [30, 22, 18]) {
    if (!toTemplate) return null;
    const r = inliersOf(toTemplate, matches, tol);
    if (r.set.length < 5) break;
    best = r;
    const s = spread(r.set);
    const src = r.set.map((m) => m.i);
    const dst = r.set.map((m) => m.t);
    let next: Mat3 | null = null;
    if (r.set.length >= 10 && s.x >= 400 && s.y >= 600) {
      next = fitHomography(src, dst);
      model = "homography";
    }
    if (!next && r.set.length >= 6 && s.x >= 250 && s.y >= 400) {
      next = fitAffine(src, dst);
      model = "affine";
    }
    if (!next) {
      next = fitSimilarity(src, dst);
      model = "similarity";
    }
    if (!next || !plausible(next)) break;
    toTemplate = next;
  }
  if (!toTemplate) return null;
  const final = inliersOf(toTemplate, matches, 18);
  const toImage = invert(toTemplate);
  if (!toImage || final.set.length < 5 || spread(final.set).y < 300) return null;
  return { toImage, inliers: final.set.length, residual: Math.round(final.residual * 10) / 10, model };
}
