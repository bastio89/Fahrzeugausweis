/**
 * Ebene Geometrie für die Ausrichtung eines Fotos auf die Vorlage:
 * Ähnlichkeit, affine Abbildung und Homographie (Perspektive), jeweils als
 * 3×3-Matrix in Zeilenreihenfolge. Reine Funktionen, ohne Abhängigkeiten.
 */
export type Pt = { x: number; y: number };
export type Mat3 = [number, number, number, number, number, number, number, number, number];

export function apply(m: Mat3, p: Pt): Pt {
  const w = m[6] * p.x + m[7] * p.y + m[8];
  return { x: (m[0] * p.x + m[1] * p.y + m[2]) / w, y: (m[3] * p.x + m[4] * p.y + m[5]) / w };
}

export function multiply(a: Mat3, b: Mat3): Mat3 {
  const r = new Array(9).fill(0) as Mat3;
  for (let i = 0; i < 3; i++) for (let j = 0; j < 3; j++) for (let k = 0; k < 3; k++) r[i * 3 + j] += a[i * 3 + k] * b[k * 3 + j];
  return r;
}

export function invert(m: Mat3): Mat3 | null {
  const [a, b, c, d, e, f, g, h, i] = m;
  const A = e * i - f * h;
  const B = -(d * i - f * g);
  const C = d * h - e * g;
  const det = a * A + b * B + c * C;
  if (!Number.isFinite(det) || Math.abs(det) < 1e-12) return null;
  const inv: Mat3 = [A, -(b * i - c * h), b * f - c * e, B, a * i - c * g, -(a * f - c * d), C, -(a * h - b * g), a * e - b * d];
  return inv.map((v) => v / det) as Mat3;
}

/** Löst A·x = b (Gauss mit Spaltenpivot). */
function solve(A: number[][], b: number[]): number[] | null {
  const n = b.length;
  const M = A.map((row, i) => [...row, b[i]]);
  for (let col = 0; col < n; col++) {
    let pivot = col;
    for (let r = col + 1; r < n; r++) if (Math.abs(M[r][col]) > Math.abs(M[pivot][col])) pivot = r;
    if (Math.abs(M[pivot][col]) < 1e-12) return null;
    [M[col], M[pivot]] = [M[pivot], M[col]];
    for (let r = 0; r < n; r++) {
      if (r === col) continue;
      const f = M[r][col] / M[col][col];
      if (f) for (let c = col; c <= n; c++) M[r][c] -= f * M[col][c];
    }
  }
  return M.map((row, i) => row[n] / row[i]);
}

/** Kleinste Quadrate: Normalgleichungen aus Zeilen (Koeffizienten, Sollwert). */
function leastSquares(rows: [number[], number][], unknowns: number): number[] | null {
  const AtA = Array.from({ length: unknowns }, () => new Array(unknowns).fill(0));
  const Atb = new Array(unknowns).fill(0);
  for (const [a, y] of rows) {
    for (let i = 0; i < unknowns; i++) {
      Atb[i] += a[i] * y;
      for (let j = 0; j < unknowns; j++) AtA[i][j] += a[i] * a[j];
    }
  }
  return solve(AtA, Atb);
}

/** Verschiebt den Schwerpunkt in den Ursprung und skaliert auf mittleren Abstand √2 (numerische Stabilität). */
function normalizer(pts: Pt[]): Mat3 {
  const cx = pts.reduce((s, p) => s + p.x, 0) / pts.length;
  const cy = pts.reduce((s, p) => s + p.y, 0) / pts.length;
  const d = pts.reduce((s, p) => s + Math.hypot(p.x - cx, p.y - cy), 0) / pts.length || 1;
  const k = Math.SQRT2 / d;
  return [k, 0, -k * cx, 0, k, -k * cy, 0, 0, 1];
}

function fitNormalized(src: Pt[], dst: Pt[], fit: (s: Pt[], d: Pt[]) => Mat3 | null): Mat3 | null {
  const Ts = normalizer(src);
  const Td = normalizer(dst);
  const TdInv = invert(Td);
  const m = fit(
    src.map((p) => apply(Ts, p)),
    dst.map((p) => apply(Td, p)),
  );
  if (!m || !TdInv) return null;
  const r = multiply(TdInv, multiply(m, Ts));
  return Math.abs(r[8]) > 1e-12 ? (r.map((v) => v / r[8]) as Mat3) : null;
}

/** Ähnlichkeit (Drehung, gleichmässige Skalierung, Verschiebung); ab 2 Punkten. */
export function fitSimilarity(src: Pt[], dst: Pt[]): Mat3 | null {
  if (src.length < 2) return null;
  return fitNormalized(src, dst, (s, d) => {
    const rows: [number[], number][] = [];
    s.forEach((p, i) => {
      rows.push([[p.x, -p.y, 1, 0], d[i].x]);
      rows.push([[p.y, p.x, 0, 1], d[i].y]);
    });
    const x = leastSquares(rows, 4);
    return x ? [x[0], -x[1], x[2], x[1], x[0], x[3], 0, 0, 1] : null;
  });
}

/** Affine Abbildung; ab 3 Punkten. */
export function fitAffine(src: Pt[], dst: Pt[]): Mat3 | null {
  if (src.length < 3) return null;
  return fitNormalized(src, dst, (s, d) => {
    const ax = leastSquares(s.map((p, i) => [[p.x, p.y, 1], d[i].x]), 3);
    const ay = leastSquares(s.map((p, i) => [[p.x, p.y, 1], d[i].y]), 3);
    return ax && ay ? [ax[0], ax[1], ax[2], ay[0], ay[1], ay[2], 0, 0, 1] : null;
  });
}

/** Homographie (Perspektive); ab 4 Punkten. */
export function fitHomography(src: Pt[], dst: Pt[]): Mat3 | null {
  if (src.length < 4) return null;
  return fitNormalized(src, dst, (s, d) => {
    const rows: [number[], number][] = [];
    s.forEach((p, i) => {
      const { x: u, y: v } = d[i];
      rows.push([[p.x, p.y, 1, 0, 0, 0, -p.x * u, -p.y * u], u]);
      rows.push([[0, 0, 0, p.x, p.y, 1, -p.x * v, -p.y * v], v]);
    });
    const h = leastSquares(rows, 8);
    return h ? ([...h, 1] as Mat3) : null;
  });
}
