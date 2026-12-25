/**
 * Findet ein Blatt Papier (Ausweis, Quittung) in einem Kamerabild: vier gerade
 * Kanten, die zusammen ein Viereck bilden. Reine Funktionen ohne Bibliothek,
 * schnell genug für mehrere Bilder pro Sekunde auf dem Handy.
 *
 * Ablauf: Farbkanten -> Geraden (Hough) -> alle plausiblen Vierecke bewerten.
 * Bewertet wird, wie durchgehend die Seiten im Bild zu sehen sind, ob die Farbe
 * an der Kante wechselt (Papier/Unterlage; bei gedruckten Tabellenlinien ist
 * beidseits Papier) und ob die Kanten an den Ecken aufhören.
 */
import type { Pt } from "@/lib/scan/form/geometry";

/** Ecken im Uhrzeigersinn, beginnend oben links. */
export type Quad = [Pt, Pt, Pt, Pt];

export type Rgba = { width: number; height: number; data: ArrayLike<number> };

export type Detection = {
  /** Ecken in Pixeln des untersuchten Bildes; bei `cut` liegen einzelne auf dem Bildrand */
  quad: Quad;
  /** Das Blatt ragt über den Bildrand hinaus */
  cut: boolean;
  /** Güte 0..1 */
  score: number;
};

export type DetectOptions = {
  /** Erwartetes Seitenverhältnis lang/kurz; ähnliche Formen zählen weniger, ganz andere gar nicht */
  ratio?: number;
};

/** So viele Pixel hat das Bild für die Suche: genug für schmale Ränder, wenig genug für das Handy. */
export const DETECT_PIXELS = 64_000;

const ANGLES = 180;
const MAX_LINES = 48;
/** Höchstens so viele Geraden ähnlicher Richtung: Dielen oder ein Karomuster verdrängen sonst die kurzen Blattkanten */
const MAX_PARALLEL = 16;
/** Kleinste Kantenstärke (0..255 pro Pixelschritt), die noch zählt: helles Papier auf hellem Tisch */
const MIN_EDGE = 2.2;
/** Mindestgüte für ein ganzes Blatt bzw. für eines, das über den Bildrand ragt (dort ist weniger zu sehen) */
const MIN_WHOLE = 0.6;
const MIN_CUT = 0.72;
/** So viel jeder Seite muss als Kante zu sehen sein (ein Finger oder Schatten darf etwas verdecken) */
const MIN_SIDE = 0.35;

type Line = {
  /** Richtung der Normalen in Grad, 0..179 */
  angle: number;
  nx: number;
  ny: number;
  rho: number;
  /** Bildrand statt Kante im Bild */
  border: boolean;
  /** Summe der belegten Punkte entlang der Geraden, ab Parameter t0 in Schritten von 1 Pixel */
  hits: Uint16Array;
  t0: number;
};

type Edges = { width: number; height: number; strength: Float32Array; angle: Uint8Array };

/** Schräg fotografiert wirkt ein Blatt kürzer: so weit (Logarithmus) darf das Format abweichen, 1.41 also 1.1 bis 1.8 */
const MAX_RATIO_OFF = 0.25;

const NONE = 255;

/** Kanalweise geglättet, drei Farbebenen hintereinander. */
function smoothPlanes({ width, height, data }: Rgba): Float32Array {
  const n = width * height;
  const out = new Float32Array(3 * n);
  const tmp = new Float32Array(n);
  for (let c = 0; c < 3; c++) {
    const plane = out.subarray(c * n, (c + 1) * n);
    for (let i = 0, p = c; i < n; i++, p += 4) plane[i] = data[p];
    // Zweimal [1 2 1]/4 in beide Richtungen: feine Schrift und Rauschen verschwinden, Kanten bleiben
    for (let pass = 0; pass < 2; pass++) {
      for (let y = 0; y < height; y++) {
        const row = y * width;
        for (let x = 0; x < width; x++) {
          tmp[row + x] = (plane[row + (x ? x - 1 : 0)] + 2 * plane[row + x] + plane[row + (x < width - 1 ? x + 1 : x)]) / 4;
        }
      }
      for (let y = 0; y < height; y++) {
        const row = y * width;
        const up = y ? row - width : row;
        const down = y < height - 1 ? row + width : row;
        for (let x = 0; x < width; x++) plane[row + x] = (tmp[up + x] + 2 * tmp[row + x] + tmp[down + x]) / 4;
      }
    }
  }
  return out;
}

/** Kanten auf ein Pixel verdünnt; je Pixel zählt der Farbkanal mit dem stärksten Wechsel. */
function findEdges(planes: Float32Array, width: number, height: number): Edges {
  const n = width * height;
  const strength = new Float32Array(n);
  const gxs = new Float32Array(n);
  const gys = new Float32Array(n);
  for (let y = 1; y < height - 1; y++) {
    for (let x = 1; x < width - 1; x++) {
      const i = y * width + x;
      let best = 0;
      for (let c = 0; c < 3; c++) {
        const p = c * n + i;
        const gx = (planes[p + 1] - planes[p - 1]) / 2;
        const gy = (planes[p + width] - planes[p - width]) / 2;
        const m = gx * gx + gy * gy;
        if (m > best) {
          best = m;
          gxs[i] = gx;
          gys[i] = gy;
        }
      }
      strength[i] = Math.sqrt(best);
    }
  }
  const angle = new Uint8Array(n).fill(NONE);
  for (let y = 2; y < height - 2; y++) {
    for (let x = 2; x < width - 2; x++) {
      const i = y * width + x;
      const m = strength[i];
      if (m < MIN_EDGE) continue;
      const gx = gxs[i];
      const gy = gys[i];
      const horizontal = Math.abs(gx) > Math.abs(gy);
      const slope = horizontal ? gy / gx : gx / gy;
      const step = Math.abs(slope) < 0.414 ? 0 : slope > 0 ? 1 : -1;
      const off = horizontal ? 1 + step * width : width + step;
      if (m < strength[i - off] || m <= strength[i + off]) continue;
      angle[i] = Math.round((Math.atan2(gy, gx) * 180) / Math.PI + 360) % ANGLES;
    }
  }
  return { width, height, strength, angle };
}

function angleDiff(a: number, b: number): number {
  const d = Math.abs(a - b) % ANGLES;
  return Math.min(d, ANGLES - d);
}

/** Belegung entlang einer Geraden vorausberechnen: danach kostet jede Teilstrecke nur eine Subtraktion. */
function makeLine(e: Edges, angle: number, rho: number, border = false): Line {
  const rad = (angle * Math.PI) / 180;
  const nx = Math.cos(rad);
  const ny = Math.sin(rad);
  const reach = Math.ceil(Math.hypot(e.width, e.height));
  const hits = new Uint16Array(2 * reach + 2);
  for (let k = 0; k <= 2 * reach; k++) {
    const t = k - reach;
    const x = nx * rho - ny * t;
    const y = ny * rho + nx * t;
    let hit = 0;
    if (!border) {
      for (let d = -1; d <= 1 && !hit; d++) {
        const px = Math.round(x + nx * d);
        const py = Math.round(y + ny * d);
        if (px < 0 || py < 0 || px >= e.width || py >= e.height) continue;
        const a = e.angle[py * e.width + px];
        if (a !== NONE && angleDiff(a, angle) <= 14) hit = 1;
      }
    }
    hits[k + 1] = hits[k] + hit;
  }
  return { angle, nx, ny, rho, border, hits, t0: -reach };
}

/** Anteil der Strecke t1..t2, auf dem eine Kante liegt. */
function coverage(l: Line, t1: number, t2: number): number {
  const max = l.hits.length - 1;
  const a = Math.min(max, Math.max(0, Math.round(Math.min(t1, t2) - l.t0)));
  const b = Math.min(max, Math.max(0, Math.round(Math.max(t1, t2) - l.t0)));
  return b > a ? (l.hits[b] - l.hits[a]) / (b - a) : 0;
}

/** Die stärksten Geraden im Bild. */
function findLines(e: Edges): Line[] {
  const { width, height } = e;
  const reach = Math.ceil(Math.hypot(width, height));
  const rhos = 2 * reach + 1;
  const votes = new Float32Array(ANGLES * rhos);
  const cos = new Float32Array(ANGLES);
  const sin = new Float32Array(ANGLES);
  for (let a = 0; a < ANGLES; a++) {
    cos[a] = Math.cos((a * Math.PI) / 180);
    sin[a] = Math.sin((a * Math.PI) / 180);
  }
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const i = y * width + x;
      if (e.angle[i] === NONE) continue;
      // Schwache Kanten zählen weniger, starke höchstens doppelt: die Länge entscheidet, nicht der Kontrast
      const w = Math.min(2, 0.5 + e.strength[i] / 12);
      for (let d = -4; d <= 4; d++) {
        const a = (e.angle[i] + d + ANGLES) % ANGLES;
        votes[a * rhos + Math.round(x * cos[a] + y * sin[a]) + reach] += w;
      }
    }
  }
  // Benachbarte rho zusammenfassen (eine Kante streut über zwei Fächer)
  const minVotes = Math.min(width, height) * 0.16;
  const peaks: { a: number; r: number; v: number }[] = [];
  for (let a = 0; a < ANGLES; a++) {
    for (let r = 1; r < rhos - 1; r++) {
      const i = a * rhos + r;
      const v = votes[i] + 0.5 * (votes[i - 1] + votes[i + 1]);
      if (v >= minVotes && votes[i] >= votes[i - 1] && votes[i] >= votes[i + 1]) peaks.push({ a, r, v });
    }
  }
  peaks.sort((p, q) => q.v - p.v);
  const kept: typeof peaks = [];
  for (const p of peaks) {
    if (kept.length >= MAX_LINES) break;
    let parallel = 0;
    const same = kept.some((k) => {
      const turn = angleDiff(k.a, p.a);
      if (turn <= 4) parallel++;
      if (turn > 5) return false;
      // Über 0°/180° hinweg wechselt rho das Vorzeichen
      const rho = Math.abs(k.a - p.a) > 90 ? 2 * reach - p.r : p.r;
      return Math.abs(k.r - rho) <= 3;
    });
    if (!same && parallel < MAX_PARALLEL) kept.push(p);
  }
  return kept.map((p) => makeLine(e, p.a, p.r - reach));
}

function intersect(a: Line, b: Line): Pt | null {
  const det = a.nx * b.ny - a.ny * b.nx;
  if (Math.abs(det) < 0.3) return null;
  return { x: (a.rho * b.ny - b.rho * a.ny) / det, y: (a.nx * b.rho - b.nx * a.rho) / det };
}

const along = (l: Line, p: Pt) => -l.ny * p.x + l.nx * p.y;

export function quadArea(q: readonly Pt[]): number {
  let s = 0;
  for (let i = 0; i < 4; i++) s += q[i].x * q[(i + 1) % 4].y - q[(i + 1) % 4].x * q[i].y;
  return s / 2;
}

/** Oben links zuerst, dann im Uhrzeigersinn. */
export function orderQuad(pts: readonly Pt[]): Quad {
  const ring = quadArea(pts) < 0 ? [...pts].reverse() : [...pts];
  let first = 0;
  for (let i = 1; i < 4; i++) if (ring[i].x + ring[i].y < ring[first].x + ring[first].y) first = i;
  return [0, 1, 2, 3].map((k) => ring[(first + k) % 4]) as Quad;
}

export function sideLengths(q: Quad): [number, number, number, number] {
  return [0, 1, 2, 3].map((i) => Math.hypot(q[(i + 1) % 4].x - q[i].x, q[(i + 1) % 4].y - q[i].y)) as [number, number, number, number];
}

/** Seitenverhältnis lang/kurz (gegenüberliegende Seiten gemittelt). */
export function quadRatio(q: Quad): number {
  const [a, b, c, d] = sideLengths(q);
  const w = (a + c) / 2;
  const h = (b + d) / 2;
  return Math.max(w, h) / Math.max(1, Math.min(w, h));
}

/** Alle Winkel zwischen 50° und 130°: ein schräg fotografiertes Rechteck, kein Dreieck oder Pfeil. */
function rectangular(q: Quad): boolean {
  for (let i = 0; i < 4; i++) {
    const p = q[i];
    const a = q[(i + 3) % 4];
    const b = q[(i + 1) % 4];
    const ux = a.x - p.x;
    const uy = a.y - p.y;
    const vx = b.x - p.x;
    const vy = b.y - p.y;
    const cos = (ux * vx + uy * vy) / (Math.hypot(ux, uy) * Math.hypot(vx, vy));
    if (!(Math.abs(cos) < 0.643)) return false;
  }
  return true;
}

type Side = {
  /** Mittlere Farbe knapp innerhalb der Kante */
  inner: [number, number, number];
  /** Farbwechsel über die Kante hinweg (Median) */
  step: number;
  /** Farbwechsel auf fast der ganzen Länge (unteres Viertel): bei gedruckten Linien und Textzeilen fast 0 */
  least: number;
  /** Wie viel heller es innen ist als aussen (negativ: dunkler) */
  lift: number;
  /** Wie stark die Farbe entlang der Innenseite schwankt (Papier: kaum) */
  uneven: number;
};

const SAMPLES = 24;
const bright = new Float32Array(SAMPLES);
const change = new Float32Array(SAMPLES);

/**
 * Hellster Bildpunkt 4 bis 7 Pixel neben der Kante: das Papier (oder die Unterlage)
 * selbst, nicht die Tinte einer Linie oder Schrift, die gerade daneben steht.
 */
function brightest(planes: Float32Array, width: number, height: number, x: number, y: number, dx: number, dy: number): number {
  const n = width * height;
  let at = 0;
  let max = -1;
  for (let d = 4; d <= 7; d += 1.5) {
    const px = Math.min(width - 1, Math.max(0, Math.round(x + dx * d)));
    const py = Math.min(height - 1, Math.max(0, Math.round(y + dy * d)));
    const i = py * width + px;
    const v = planes[i] + planes[n + i] + planes[2 * n + i];
    if (v > max) {
      max = v;
      at = i;
    }
  }
  return at;
}

/** Farben beidseits einer Seite des Vierecks. */
function sideColour(planes: Float32Array, width: number, height: number, a: Pt, b: Pt, centre: Pt): Side {
  const n = width * height;
  const len = Math.hypot(b.x - a.x, b.y - a.y) || 1;
  let nx = -(b.y - a.y) / len;
  let ny = (b.x - a.x) / len;
  if ((centre.x - a.x) * nx + (centre.y - a.y) * ny < 0) {
    nx = -nx;
    ny = -ny;
  }
  const inner: [number, number, number] = [0, 0, 0];
  let lift = 0;
  for (let s = 0; s < SAMPLES; s++) {
    const f = 0.06 + (0.88 * (s + 0.5)) / SAMPLES;
    const x = a.x + (b.x - a.x) * f;
    const y = a.y + (b.y - a.y) * f;
    const pi = brightest(planes, width, height, x, y, nx, ny);
    const po = brightest(planes, width, height, x, y, -nx, -ny);
    let diff = 0;
    let sum = 0;
    for (let c = 0; c < 3; c++) {
      const vi = planes[c * n + pi];
      const vo = planes[c * n + po];
      inner[c] += vi;
      sum += vi;
      lift += (vi - vo) / 3;
      diff = Math.max(diff, Math.abs(vi - vo));
    }
    bright[s] = sum / 3;
    change[s] = diff;
  }
  for (let c = 0; c < 3; c++) inner[c] /= SAMPLES;
  // Abweichung von der Geraden durch die Werte: Ein Lichtverlauf ist kein Muster
  let sx = 0;
  let sy = 0;
  let sxx = 0;
  let sxy = 0;
  for (let i = 0; i < SAMPLES; i++) {
    sx += i;
    sy += bright[i];
    sxx += i * i;
    sxy += i * bright[i];
  }
  const det = SAMPLES * sxx - sx * sx;
  const m = det ? (SAMPLES * sxy - sx * sy) / det : 0;
  const q = (sy - m * sx) / SAMPLES;
  let uneven = 0;
  for (let i = 0; i < SAMPLES; i++) uneven += Math.abs(bright[i] - q - m * i) / SAMPLES;
  change.sort();
  return { inner, step: change[SAMPLES / 2], least: change[SAMPLES / 4], lift: lift / SAMPLES, uneven };
}

type Candidate = {
  pts: Pt[];
  sides: [Line, Line, Line, Line];
  borders: number;
  /** Abdeckung der Seiten durch Kanten, 0..1 */
  cover: number;
  /** Bevorzugt grosse Blätter (das äusserste Viereck) und das erwartete Format */
  weight: number;
};

/** Vierecke aus zwei Paaren ungefähr paralleler Geraden, grob bewertet nach Abdeckung und Grösse. */
function candidates(lines: Line[], width: number, height: number, ratio: number | undefined): Candidate[] {
  const n = lines.length;
  // Alle Schnittpunkte im Bild und ihre Lage auf beiden Geraden vorausberechnen: Es gibt
  // Zehntausende Kombinationen, die meisten scheitern an einem Schnittpunkt ausserhalb.
  const cross: (Pt | null)[] = new Array(n * n).fill(null);
  const at = new Float32Array(n * n);
  const slack = 1.5;
  for (let i = 0; i < n; i++) {
    for (let j = i + 1; j < n; j++) {
      if (angleDiff(lines[i].angle, lines[j].angle) < 50) continue;
      const p = intersect(lines[i], lines[j]);
      if (!p || p.x < -slack || p.y < -slack || p.x > width + slack || p.y > height + slack) continue;
      cross[i * n + j] = cross[j * n + i] = p;
      at[i * n + j] = along(lines[i], p);
      at[j * n + i] = along(lines[j], p);
    }
  }
  const pairs: [number, number][] = [];
  const minGap = Math.min(width, height) * 0.15;
  const mid = { x: width / 2, y: height / 2 };
  for (let i = 0; i < n; i++) {
    for (let j = i + 1; j < n; j++) {
      const a = lines[i];
      const b = lines[j];
      if (angleDiff(a.angle, b.angle) > 24) continue;
      const flip = Math.abs(a.angle - b.angle) > 90 ? -1 : 1;
      const da = a.nx * mid.x + a.ny * mid.y - a.rho;
      const db = flip * (b.nx * mid.x + b.ny * mid.y - b.rho);
      if (Math.abs(da - db) >= minGap) pairs.push([i, j]);
    }
  }
  /** Abdeckung der Geraden i zwischen den Schnittpunkten mit j und k */
  const between = (i: number, j: number, k: number) => (lines[i].border ? 1 : coverage(lines[i], at[i * n + j], at[i * n + k]));
  const total = width * height;
  const rough: { a: number; b: number; c: number; d: number; borders: number; cover: number; size: number }[] = [];
  for (let i = 0; i < pairs.length; i++) {
    const [a, c] = pairs[i];
    for (let j = i + 1; j < pairs.length; j++) {
      const [b, d] = pairs[j];
      const ab = cross[a * n + b];
      if (!ab) continue;
      const bc = cross[b * n + c];
      if (!bc) continue;
      const cd = cross[c * n + d];
      if (!cd) continue;
      const da = cross[d * n + a];
      if (!da) continue;
      const borders = +lines[a].border + +lines[b].border + +lines[c].border + +lines[d].border;
      if (borders > 2) continue;
      const ca = between(a, d, b);
      if (ca < MIN_SIDE) continue;
      const cb = between(b, a, c);
      if (cb < MIN_SIDE) continue;
      const cc = between(c, b, d);
      if (cc < MIN_SIDE) continue;
      const cdd = between(d, c, a);
      if (cdd < MIN_SIDE) continue;
      const mean = (ca + cb + cc + cdd - borders) / (4 - borders);
      if (mean < 0.58) continue;
      const area = Math.abs(quadArea([ab, bc, cd, da])) / total;
      if (area < 0.03) continue;
      rough.push({ a, b, c, d, borders, cover: 0.6 * mean + 0.4 * Math.min(ca, cb, cc, cdd), size: 0.55 + 0.45 * Math.sqrt(area) });
    }
  }
  rough.sort((x, y) => y.cover * y.size - x.cover * x.size);
  // Nur die besten genauer ansehen: Form, Format
  const out: Candidate[] = [];
  for (const { a, b, c, d, borders, cover, size } of rough.slice(0, 500)) {
    const pts = [cross[a * n + b]!, cross[b * n + c]!, cross[c * n + d]!, cross[d * n + a]!];
    const ordered = orderQuad(pts);
    if (!rectangular(ordered)) continue;
    const off = ratio && !borders ? Math.abs(Math.log(quadRatio(ordered) / ratio)) : 0;
    if (off > MAX_RATIO_OFF) continue;
    const shape = 1 - 1.2 * off;
    // Seite k liegt zwischen den Ecken k-1 und k
    out.push({ pts, sides: [lines[a], lines[b], lines[c], lines[d]], borders, cover, weight: size * (0.6 + 0.4 * shape) });
  }
  return out.sort((x, y) => y.cover * y.weight - x.cover * x.weight).slice(0, 150);
}

/**
 * Güte 0..1: Kanten durchgehend sichtbar, Farbwechsel an der Kante, innen
 * ringsum dieselbe gleichmässige Papierfarbe, Kanten enden an den Ecken.
 */
function rate(c: Candidate, planes: Float32Array, width: number, height: number): number {
  const centre = { x: c.pts.reduce((s, p) => s + p.x, 0) / 4, y: c.pts.reduce((s, p) => s + p.y, 0) / 4 };
  const n = 4 - c.borders;
  let step = 0;
  let weakest = 1;
  let beyond = 0;
  let uneven = 0;
  let darker = 0;
  let loose = 0;
  const inner: Side["inner"][] = [];
  for (let k = 0; k < 4; k++) {
    if (c.sides[k].border) continue;
    const from = c.pts[(k + 3) % 4];
    const to = c.pts[k];
    const s = sideColour(planes, width, height, from, to, centre);
    const strong = Math.min(1, s.step / 18);
    step += strong / n;
    weakest = Math.min(weakest, s.least / 7);
    uneven += Math.min(1, Math.max(0, s.uneven - 5) / 20) / n;
    darker += Math.min(1, Math.max(0, -s.lift - 6) / 30) / n;
    inner.push(s.inner);
    const l = c.sides[k];
    const t1 = along(l, from);
    const t2 = along(l, to);
    const dir = Math.sign(t2 - t1) || 1;
    const ext = Math.abs(t2 - t1) * 0.2;
    // Wer über den Bildrand ragt, dessen Kanten reichen auch bis dorthin
    if (c.sides[(k + 3) % 4].border) loose += 1 - coverage(l, t1 + dir * 3, t1 + dir * (3 + ext));
    if (c.sides[(k + 1) % 4].border) loose += 1 - coverage(l, t2 - dir * 3, t2 - dir * (3 + ext));
    beyond += (coverage(l, t1 - dir * 3, t1 - dir * (3 + ext)) + coverage(l, t2 + dir * 3, t2 + dir * (3 + ext))) / (2 * n);
  }
  let spread = 0;
  for (const a of inner) for (const b of inner) spread = Math.max(spread, Math.abs(a[0] - b[0]) + Math.abs(a[1] - b[1]) + Math.abs(a[2] - b[2]));
  let score = c.cover - 0.22 * (1 - step) - 0.35 * (1 - weakest) - 0.15 * beyond - 0.3 * uneven - 0.2 * darker - 0.12 * Math.min(1, Math.max(0, spread - 60) / 240);
  if (c.borders) {
    // Mit weniger Kanten muss es wenigstens nach Papier aussehen: hell und kaum farbig
    const mean = [0, 1, 2].map((i) => inner.reduce((s, v) => s + v[i], 0) / inner.length);
    const colourful = 1 - Math.min(...mean) / Math.max(1, ...mean);
    score -= Math.min(1, Math.max(0, colourful - 0.18) / 0.15) * 0.4 + loose * 0.2;
  }
  return Math.max(0, Math.min(1, score));
}

/** Legt jede Seite mit kleinsten Quadraten durch ihre Kantenpunkte: ruhige Ecken von Bild zu Bild. */
function fitSides(c: Candidate, e: Edges): Pt[] {
  const fitted = c.sides.map((l, k) => {
    if (l.border) return l;
    const from = c.pts[(k + 3) % 4];
    const to = c.pts[k];
    const len = Math.hypot(to.x - from.x, to.y - from.y);
    let sw = 0;
    let st = 0;
    let sd = 0;
    let stt = 0;
    let std = 0;
    for (let s = Math.floor(len * 0.04); s < len * 0.96; s++) {
      const x = from.x + ((to.x - from.x) * s) / len;
      const y = from.y + ((to.y - from.y) * s) / len;
      for (let d = -2; d <= 2; d++) {
        const px = Math.round(x + l.nx * d);
        const py = Math.round(y + l.ny * d);
        if (px < 0 || py < 0 || px >= e.width || py >= e.height) continue;
        const i = py * e.width + px;
        if (e.angle[i] === NONE || angleDiff(e.angle[i], l.angle) > 14) continue;
        const w = Math.min(20, e.strength[i]);
        const t = -l.ny * px + l.nx * py;
        const off = l.nx * px + l.ny * py - l.rho;
        sw += w;
        st += w * t;
        sd += w * off;
        stt += w * t * t;
        std += w * t * off;
      }
    }
    const det = sw * stt - st * st;
    if (sw < 40 || Math.abs(det) < 1e-6) return l;
    const m = (sw * std - st * sd) / det;
    const b = (sd - m * st) / sw;
    if (Math.abs(m) > 0.08) return l;
    // off = m·t + b  ->  neue Normale (n - m·d) normiert
    const h = Math.hypot(1, m);
    return { ...l, nx: (l.nx + m * l.ny) / h, ny: (l.ny - m * l.nx) / h, rho: (l.rho + b) / h };
  });
  const pts = [0, 1, 2, 3].map((k) => intersect(fitted[k], fitted[(k + 1) % 4]));
  return pts.every((p) => p !== null) ? (pts as Pt[]) : c.pts;
}

function best(cands: Candidate[], min: number, planes: Float32Array, width: number, height: number): { c: Candidate; score: number } | null {
  let top: { c: Candidate; score: number; rank: number } | null = null;
  for (const c of cands) {
    const score = rate(c, planes, width, height);
    const rank = score * c.weight;
    if (score >= min && (!top || rank > top.rank)) top = { c, score, rank };
  }
  return top;
}

/** Sucht das Blatt im Bild; das Bild sollte rund `DETECT_PIXELS` Pixel haben. */
export function detectDocument(img: Rgba, opts: DetectOptions = {}): Detection | null {
  const { width, height } = img;
  if (width < 40 || height < 40) return null;
  const planes = smoothPlanes(img);
  const edges = findEdges(planes, width, height);
  const lines = findLines(edges);

  const whole = best(candidates(lines, width, height, opts.ratio), MIN_WHOLE, planes, width, height);
  if (whole) return { quad: orderQuad(fitSides(whole.c, edges)), cut: false, score: whole.score };

  // Kein ganzes Blatt: Ragt eines über den Rand? Dann stehen Bildränder für die fehlenden Seiten.
  const frame = [makeLine(edges, 0, 0, true), makeLine(edges, 0, width, true), makeLine(edges, 90, 0, true), makeLine(edges, 90, height, true)];
  const open = candidates([...lines, ...frame], width, height, opts.ratio).filter((c) => c.borders > 0);
  const cut = best(open, MIN_CUT, planes, width, height);
  return cut ? { quad: orderQuad(fitSides(cut.c, edges)), cut: true, score: cut.score } : null;
}
