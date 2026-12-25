/**
 * Schneidet das gefundene Blatt aus dem Foto und richtet es gerade: Die Ecken
 * werden im grossen Bild nachgeführt, dann wird die Perspektive herausgerechnet.
 * Was ausserhalb liegt (Tisch, Hände, andere Papiere), kommt nicht mit.
 */
import { apply, fitHomography, type Pt } from "@/lib/scan/form/geometry";
import { orderQuad, quadArea, sideLengths, type Quad, type Rgba } from "./detect";

/** Gerade a·x + b·y = c durch Punkte, Ausreisser (Finger, Schatten) fallen in drei Runden weg. */
function fitLine(points: { p: Pt; w: number }[], tol: number): { a: number; b: number; c: number; kept: number } | null {
  let use = points;
  let line: { a: number; b: number; c: number } | null = null;
  for (const limit of [Infinity, tol * 2, tol]) {
    if (line) {
      const { a, b, c } = line;
      use = points.filter(({ p }) => Math.abs(a * p.x + b * p.y - c) <= limit);
    }
    if (use.length < 6) return null;
    const sw = use.reduce((s, u) => s + u.w, 0);
    const mx = use.reduce((s, u) => s + u.w * u.p.x, 0) / sw;
    const my = use.reduce((s, u) => s + u.w * u.p.y, 0) / sw;
    let xx = 0;
    let xy = 0;
    let yy = 0;
    for (const { p, w } of use) {
      xx += w * (p.x - mx) ** 2;
      xy += w * (p.x - mx) * (p.y - my);
      yy += w * (p.y - my) ** 2;
    }
    const dir = 0.5 * Math.atan2(2 * xy, xx - yy);
    const a = -Math.sin(dir);
    const b = Math.cos(dir);
    line = { a, b, c: a * mx + b * my };
  }
  return line && { ...line, kept: use.length / points.length };
}

/**
 * Führt die Ecken im grossen Bild nach. `reach` ist der Suchbereich quer zur
 * Kante in Pixeln; die kleine Vorschau trifft die Kante nur auf ein, zwei
 * Vorschau-Pixel genau. Seiten ohne klare Kante bleiben, wie sie sind.
 */
export function refineQuad(img: Rgba, quad: Quad, reach: number): Quad {
  const { width, height, data } = img;
  const r = Math.max(2, Math.ceil(reach));
  const sides = quad.map((from, i) => {
    const to = quad[(i + 1) % 4];
    const len = Math.hypot(to.x - from.x, to.y - from.y) || 1;
    const dx = (to.x - from.x) / len;
    const dy = (to.y - from.y) / len;
    const start = { a: -dy, b: dx, c: -dy * from.x + dx * from.y };
    const points: { p: Pt; w: number }[] = [];
    const profile = new Float32Array((2 * r + 3) * 3);
    for (let s = 0; s < 48; s++) {
      const t = len * (0.05 + (0.9 * (s + 0.5)) / 48);
      profile.fill(0);
      let inside = true;
      // Quer zur Kante lesen, entlang der Kante über fünf Punkte gemittelt
      for (let k = 0; k < 2 * r + 3 && inside; k++) {
        const off = k - r - 1;
        for (let j = -2; j <= 2; j++) {
          const x = Math.round(from.x + dx * (t + j) - dy * off);
          const y = Math.round(from.y + dy * (t + j) + dx * off);
          if (x < 0 || y < 0 || x >= width || y >= height) {
            inside = false;
            break;
          }
          const o = (y * width + x) * 4;
          for (let c = 0; c < 3; c++) profile[k * 3 + c] += data[o + c] / 5;
        }
      }
      if (!inside) continue;
      let top = 0;
      let at = 0;
      for (let k = 1; k < 2 * r + 2; k++) {
        let g = 0;
        for (let c = 0; c < 3; c++) g = Math.max(g, Math.abs(profile[(k + 1) * 3 + c] - profile[(k - 1) * 3 + c]));
        // Leicht zur vermuteten Kante hin gewichtet, damit eine gedruckte Linie daneben nicht gewinnt
        g *= 1 - 0.4 * (Math.abs(k - r - 1) / r) ** 2;
        if (g > top) {
          top = g;
          at = k - r - 1;
        }
      }
      if (top >= 6) points.push({ p: { x: from.x + dx * t - dy * at, y: from.y + dy * t + dx * at }, w: Math.min(top, 60) });
    }
    const line = points.length >= 16 ? fitLine(points, Math.max(1.5, r * 0.15)) : null;
    if (!line || line.kept < 0.5 || Math.abs(line.a * start.a + line.b * start.b) < 0.995) return start;
    return line;
  });
  const pts: Pt[] = [];
  for (let i = 0; i < 4; i++) {
    const p = sides[(i + 3) % 4];
    const q = sides[i];
    const det = p.a * q.b - p.b * q.a;
    if (Math.abs(det) < 0.2) return quad;
    pts.push({ x: (p.c * q.b - q.c * p.b) / det, y: (p.a * q.c - q.a * p.c) / det });
  }
  if (pts.some((p, i) => Math.hypot(p.x - quad[i].x, p.y - quad[i].y) > 3 * r)) return quad;
  return orderQuad(pts);
}

/** Grösse des geraden Bildes: so viele Pixel, wie das Foto hergibt, höchstens `maxEdge` an der langen Seite. */
export function cropSize(quad: Quad, maxEdge: number): { width: number; height: number } {
  const [top, right, bottom, left] = sideLengths(quad);
  const w = Math.max(top, bottom);
  const h = Math.max(left, right);
  const k = Math.min(1, maxEdge / Math.max(w, h));
  return { width: Math.max(1, Math.round(w * k)), height: Math.max(1, Math.round(h * k)) };
}

/** Rechnet das Viereck in ein gerades Farbbild um (bilinear, bei Verkleinerung mit Mittelwert). */
export function cropDocument(img: Rgba, quad: Quad, maxEdge: number): { width: number; height: number; data: Uint8ClampedArray<ArrayBuffer> } | null {
  if (Math.abs(quadArea(quad)) < 100) return null;
  const { width, height } = cropSize(quad, maxEdge);
  const m = fitHomography(
    [
      { x: 0, y: 0 },
      { x: width, y: 0 },
      { x: width, y: height },
      { x: 0, y: height },
    ],
    quad,
  );
  if (!m) return null;
  const src = img.data;
  const sw = img.width;
  const maxX = sw - 1.001;
  const maxY = img.height - 1.001;
  const a = apply(m, { x: width / 2, y: height / 2 });
  const b = apply(m, { x: width / 2 + 1, y: height / 2 });
  const n = Math.hypot(b.x - a.x, b.y - a.y) > 1.4 ? 2 : 1;
  const out = new Uint8ClampedArray(width * height * 4);
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      let red = 0;
      let green = 0;
      let blue = 0;
      for (let k = 0; k < n * n; k++) {
        const u = x + ((k % n) + 0.5) / n;
        const v = y + (Math.floor(k / n) + 0.5) / n;
        const w = m[6] * u + m[7] * v + m[8];
        const px = Math.min(maxX, Math.max(0, (m[0] * u + m[1] * v + m[2]) / w - 0.5));
        const py = Math.min(maxY, Math.max(0, (m[3] * u + m[4] * v + m[5]) / w - 0.5));
        const x0 = px | 0;
        const y0 = py | 0;
        const fx = px - x0;
        const fy = py - y0;
        const i = (y0 * sw + x0) * 4;
        const j = i + sw * 4;
        const w00 = (1 - fx) * (1 - fy);
        const w10 = fx * (1 - fy);
        const w01 = (1 - fx) * fy;
        const w11 = fx * fy;
        red += src[i] * w00 + src[i + 4] * w10 + src[j] * w01 + src[j + 4] * w11;
        green += src[i + 1] * w00 + src[i + 5] * w10 + src[j + 1] * w01 + src[j + 5] * w11;
        blue += src[i + 2] * w00 + src[i + 6] * w10 + src[j + 2] * w01 + src[j + 6] * w11;
      }
      const o = (y * width + x) * 4;
      out[o] = red / (n * n);
      out[o + 1] = green / (n * n);
      out[o + 2] = blue / (n * n);
      out[o + 3] = 255;
    }
  }
  return { width, height, data: out };
}
