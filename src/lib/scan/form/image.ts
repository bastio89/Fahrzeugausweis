/**
 * Bildverarbeitung für die Texterkennung, ohne Canvas und ohne Bibliothek:
 * läuft im Browser (Web) und in Node (Tests, Eval) gleich.
 *
 * Graustufenbild: 1 Byte pro Pixel, zeilenweise.
 */
import { apply, type Mat3 } from "./geometry";

export type Gray = { width: number; height: number; data: Uint8Array };

export function grayFromRgba(rgba: ArrayLike<number>, width: number, height: number): Gray {
  const data = new Uint8Array(width * height);
  for (let i = 0, p = 0; i < data.length; i++, p += 4) data[i] = (rgba[p] * 77 + rgba[p + 1] * 150 + rgba[p + 2] * 29) >> 8;
  return { width, height, data };
}

/** Bild im PGM-Format (P5); Tesseract liest es direkt, im Browser wie in Node. */
export function toPgm(img: Gray): Uint8Array {
  const header = new TextEncoder().encode(`P5\n${img.width} ${img.height}\n255\n`);
  const out = new Uint8Array(header.length + img.data.length);
  out.set(header);
  out.set(img.data, header.length);
  return out;
}

/** Verkleinert mit Mittelwert über Blöcke (kein Flimmern feiner Muster). */
export function downscale(img: Gray, maxEdge: number): { image: Gray; scale: number } {
  const long = Math.max(img.width, img.height);
  if (long <= maxEdge) return { image: img, scale: 1 };
  const scale = maxEdge / long;
  const width = Math.max(1, Math.round(img.width * scale));
  const height = Math.max(1, Math.round(img.height * scale));
  const data = new Uint8Array(width * height);
  const inv = 1 / scale;
  for (let y = 0; y < height; y++) {
    const sy0 = Math.floor(y * inv);
    const sy1 = Math.min(img.height, Math.max(sy0 + 1, Math.floor((y + 1) * inv)));
    for (let x = 0; x < width; x++) {
      const sx0 = Math.floor(x * inv);
      const sx1 = Math.min(img.width, Math.max(sx0 + 1, Math.floor((x + 1) * inv)));
      let sum = 0;
      for (let yy = sy0; yy < sy1; yy++) for (let xx = sx0; xx < sx1; xx++) sum += img.data[yy * img.width + xx];
      data[y * width + x] = sum / ((sy1 - sy0) * (sx1 - sx0));
    }
  }
  return { image: { width, height, data }, scale };
}

/** Vergrössert bilinear, bis die längste Seite `longEdge` erreicht. */
export function upscale(img: Gray, longEdge: number): { image: Gray; scale: number } {
  const scale = longEdge / Math.max(img.width, img.height);
  if (scale <= 1) return { image: img, scale: 1 };
  const width = Math.round(img.width * scale);
  const height = Math.round(img.height * scale);
  const data = new Uint8Array(width * height);
  for (let y = 0; y < height; y++)
    for (let x = 0; x < width; x++) data[y * width + x] = sample(img, (x + 0.5) / scale - 0.5, (y + 0.5) / scale - 0.5);
  return { image: { width, height, data }, scale };
}

function sample(img: Gray, x: number, y: number): number {
  if (x < 0 || y < 0 || x > img.width - 1 || y > img.height - 1) return 255;
  const x0 = Math.floor(x);
  const y0 = Math.floor(y);
  const x1 = Math.min(x0 + 1, img.width - 1);
  const y1 = Math.min(y0 + 1, img.height - 1);
  const fx = x - x0;
  const fy = y - y0;
  const d = img.data;
  const w = img.width;
  const top = d[y0 * w + x0] * (1 - fx) + d[y0 * w + x1] * fx;
  const bottom = d[y1 * w + x0] * (1 - fx) + d[y1 * w + x1] * fx;
  return top * (1 - fy) + bottom * fy;
}

/**
 * Schneidet ein Rechteck der Vorlage aus dem Foto und richtet es gerade
 * (Perspektive über die Homographie). `scale` Pixel pro Vorlagen-Einheit.
 * Bei starker Verkleinerung wird über mehrere Punkte gemittelt.
 */
export function warpRect(img: Gray, toImage: Mat3, rect: { x0: number; y0: number; x1: number; y1: number }, scale: number): Gray {
  const width = Math.max(1, Math.round((rect.x1 - rect.x0) * scale));
  const height = Math.max(1, Math.round((rect.y1 - rect.y0) * scale));
  const data = new Uint8Array(width * height);
  // Wie viele Bildpixel auf ein Zielpixel fallen
  const a = apply(toImage, { x: rect.x0, y: rect.y0 });
  const b = apply(toImage, { x: rect.x1, y: rect.y0 });
  const ratio = Math.hypot(b.x - a.x, b.y - a.y) / width;
  const n = ratio > 1.5 ? 2 : 1;
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      let sum = 0;
      for (let sy = 0; sy < n; sy++) {
        for (let sx = 0; sx < n; sx++) {
          const p = apply(toImage, { x: rect.x0 + (x + (sx + 0.5) / n) / scale, y: rect.y0 + (y + (sy + 0.5) / n) / scale });
          sum += sample(img, p.x - 0.5, p.y - 0.5);
        }
      }
      data[y * width + x] = sum / (n * n);
    }
  }
  return { width, height, data };
}

/**
 * Gleicht ungleichmässiges Licht aus: Der Hintergrund (hellster Wert in der
 * Umgebung, geglättet) wird herausgerechnet. Ergebnis: Papier ≈ 255, Tinte dunkel.
 */
export function flattenLight(img: Gray, block: number): Gray {
  const { width, height } = img;
  const bw = Math.ceil(width / block);
  const bh = Math.ceil(height / block);
  // Hellster Wert pro Block (95. Perzentil wäre robuster, Maximum reicht nach Glättung)
  const bg = new Float32Array(bw * bh);
  for (let by = 0; by < bh; by++) {
    for (let bx = 0; bx < bw; bx++) {
      let max = 0;
      for (let y = by * block; y < Math.min(height, (by + 1) * block); y++)
        for (let x = bx * block; x < Math.min(width, (bx + 1) * block); x++) max = Math.max(max, img.data[y * width + x]);
      bg[by * bw + bx] = max;
    }
  }
  // Blöcke ohne Papier (ganz in einer dicken Linie) mit Nachbarn auffüllen: 3×3-Maximum, dann 3×3-Mittel
  const grow = new Float32Array(bw * bh);
  const smooth = new Float32Array(bw * bh);
  const around = (src: Float32Array, dst: Float32Array, f: (vals: number[]) => number) => {
    for (let by = 0; by < bh; by++)
      for (let bx = 0; bx < bw; bx++) {
        const vals: number[] = [];
        for (let dy = -1; dy <= 1; dy++)
          for (let dx = -1; dx <= 1; dx++) {
            const x = bx + dx;
            const y = by + dy;
            if (x >= 0 && y >= 0 && x < bw && y < bh) vals.push(src[y * bw + x]);
          }
        dst[by * bw + bx] = f(vals);
      }
  };
  around(bg, grow, (v) => Math.max(...v));
  around(grow, smooth, (v) => v.reduce((s, x) => s + x, 0) / v.length);
  const data = new Uint8Array(width * height);
  for (let y = 0; y < height; y++) {
    const fy = Math.min(bh - 1, Math.max(0, (y + 0.5) / block - 0.5));
    const y0 = Math.floor(fy);
    const y1 = Math.min(bh - 1, y0 + 1);
    const ty = fy - y0;
    for (let x = 0; x < width; x++) {
      const fx = Math.min(bw - 1, Math.max(0, (x + 0.5) / block - 0.5));
      const x0 = Math.floor(fx);
      const x1 = Math.min(bw - 1, x0 + 1);
      const tx = fx - x0;
      const b =
        (smooth[y0 * bw + x0] * (1 - tx) + smooth[y0 * bw + x1] * tx) * (1 - ty) + (smooth[y1 * bw + x0] * (1 - tx) + smooth[y1 * bw + x1] * tx) * ty;
      data[y * width + x] = Math.min(255, Math.round((img.data[y * width + x] / Math.max(b, 24)) * 255));
    }
  }
  return { width, height, data };
}

/** Mittelwert über ein Quadrat mit Radius r (Summentabelle, unabhängig von r gleich schnell). */
export function boxBlur(img: Gray, r: number): Gray {
  const { width, height } = img;
  const sum = new Float64Array((width + 1) * (height + 1));
  for (let y = 0; y < height; y++) {
    let row = 0;
    for (let x = 0; x < width; x++) {
      row += img.data[y * width + x];
      sum[(y + 1) * (width + 1) + x + 1] = sum[y * (width + 1) + x + 1] + row;
    }
  }
  const data = new Uint8Array(width * height);
  for (let y = 0; y < height; y++) {
    const y0 = Math.max(0, y - r);
    const y1 = Math.min(height, y + r + 1);
    for (let x = 0; x < width; x++) {
      const x0 = Math.max(0, x - r);
      const x1 = Math.min(width, x + r + 1);
      const total = sum[y1 * (width + 1) + x1] - sum[y0 * (width + 1) + x1] - sum[y1 * (width + 1) + x0] + sum[y0 * (width + 1) + x0];
      data[y * width + x] = total / ((y1 - y0) * (x1 - x0));
    }
  }
  return { width, height, data };
}

/** Unscharfe Maske: Kanten verstärken, damit kleine, unscharfe Schrift lesbar wird. */
export function sharpen(img: Gray, r: number, amount: number): Gray {
  const blur = boxBlur(boxBlur(img, r), r);
  const data = new Uint8Array(img.data.length);
  for (let i = 0; i < data.length; i++) data[i] = Math.max(0, Math.min(255, Math.round(img.data[i] + amount * (img.data[i] - blur.data[i]))));
  return { width: img.width, height: img.height, data };
}

/** Schwellwert nach Otsu (Histogramm in zwei Klassen teilen). */
export function otsu(img: Gray): number {
  const hist = new Array(256).fill(0);
  for (const v of img.data) hist[v]++;
  const total = img.data.length;
  let sum = 0;
  for (let i = 0; i < 256; i++) sum += i * hist[i];
  let sumB = 0;
  let wB = 0;
  let best = 0;
  let threshold = 128;
  for (let t = 0; t < 256; t++) {
    wB += hist[t];
    if (!wB) continue;
    const wF = total - wB;
    if (!wF) break;
    sumB += t * hist[t];
    const mB = sumB / wB;
    const mF = (sum - sumB) / wF;
    const between = wB * wF * (mB - mF) ** 2;
    if (between > best) {
      best = between;
      threshold = t;
    }
  }
  return threshold;
}

/** 0 = Tinte, 255 = Papier. */
export function threshold(img: Gray, t: number): Gray {
  const data = new Uint8Array(img.data.length);
  for (let i = 0; i < data.length; i++) data[i] = img.data[i] <= t ? 0 : 255;
  return { width: img.width, height: img.height, data };
}

/** Anteil Tinte pro Zeile (im Bereich x0..x1) bzw. pro Spalte (y0..y1). */
export function rowInk(bin: Gray, x0 = 0, x1 = bin.width): number[] {
  const out: number[] = [];
  for (let y = 0; y < bin.height; y++) {
    let n = 0;
    for (let x = x0; x < x1; x++) if (!bin.data[y * bin.width + x]) n++;
    out.push(n / Math.max(1, x1 - x0));
  }
  return out;
}

export function colInk(bin: Gray, y0 = 0, y1 = bin.height): number[] {
  const out: number[] = [];
  for (let x = 0; x < bin.width; x++) {
    let n = 0;
    for (let y = y0; y < y1; y++) if (!bin.data[y * bin.width + x]) n++;
    out.push(n / Math.max(1, y1 - y0));
  }
  return out;
}

export function crop(img: Gray, x0: number, y0: number, x1: number, y1: number): Gray {
  x0 = Math.max(0, Math.floor(x0));
  y0 = Math.max(0, Math.floor(y0));
  x1 = Math.min(img.width, Math.ceil(x1));
  y1 = Math.min(img.height, Math.ceil(y1));
  const width = Math.max(1, x1 - x0);
  const height = Math.max(1, y1 - y0);
  const data = new Uint8Array(width * height).fill(255);
  for (let y = 0; y < height && y0 + y < img.height; y++) data.set(img.data.subarray((y0 + y) * img.width + x0, (y0 + y) * img.width + x0 + width), y * width);
  return { width, height, data };
}

export function pad(img: Gray, px: number): Gray {
  const width = img.width + 2 * px;
  const height = img.height + 2 * px;
  const data = new Uint8Array(width * height).fill(255);
  for (let y = 0; y < img.height; y++) data.set(img.data.subarray(y * img.width, (y + 1) * img.width), (y + px) * width + px);
  return { width, height, data };
}

export type Component = { x0: number; y0: number; x1: number; y1: number; pixels: number };

/** Zusammenhängende Tintenflächen (8er-Nachbarschaft) mit Kennzahl pro Pixel. */
export function components(bin: Gray): { comps: Component[]; labels: Int32Array } {
  const { width, height, data } = bin;
  const labels = new Int32Array(width * height).fill(-1);
  const comps: Component[] = [];
  const stack: number[] = [];
  for (let start = 0; start < data.length; start++) {
    if (data[start] || labels[start] >= 0) continue;
    const id = comps.length;
    const c: Component = { x0: width, y0: height, x1: 0, y1: 0, pixels: 0 };
    labels[start] = id;
    stack.push(start);
    while (stack.length) {
      const p = stack.pop()!;
      const x = p % width;
      const y = (p - x) / width;
      c.pixels++;
      if (x < c.x0) c.x0 = x;
      if (x > c.x1) c.x1 = x;
      if (y < c.y0) c.y0 = y;
      if (y > c.y1) c.y1 = y;
      for (let dy = -1; dy <= 1; dy++)
        for (let dx = -1; dx <= 1; dx++) {
          const nx = x + dx;
          const ny = y + dy;
          if (nx < 0 || ny < 0 || nx >= width || ny >= height) continue;
          const q = ny * width + nx;
          if (!data[q] && labels[q] < 0) {
            labels[q] = id;
            stack.push(q);
          }
        }
    }
    comps.push(c);
  }
  return { comps, labels };
}

/** Nur die Tintenflächen mit `keep[id]` bleiben. */
export function keepComponents(bin: Gray, labels: Int32Array, keep: boolean[]): Gray {
  const data = new Uint8Array(bin.data.length).fill(255);
  for (let i = 0; i < data.length; i++) if (labels[i] >= 0 && keep[labels[i]]) data[i] = 0;
  return { width: bin.width, height: bin.height, data };
}

/**
 * Entfernt gedruckte Linien: Pixel in waagrechten Läufen ab `minH` und
 * senkrechten Läufen ab `minV` Pixeln Länge. Schriftzeichen haben keine so
 * langen Läufe; leicht schräge Linien schon (dicke Linie, flacher Winkel).
 */
export function removeLines(bin: Gray, minH: number, minV: number): Gray {
  const { width, height } = bin;
  const src = bin.data;
  const data = new Uint8Array(src);
  for (let y = 0; y < height; y++) {
    let x = 0;
    while (x < width) {
      if (src[y * width + x]) {
        x++;
        continue;
      }
      const start = x;
      while (x < width && !src[y * width + x]) x++;
      if (x - start >= minH) data.fill(255, y * width + start, y * width + x);
    }
  }
  for (let x = 0; x < width; x++) {
    let y = 0;
    while (y < height) {
      if (src[y * width + x]) {
        y++;
        continue;
      }
      const start = y;
      while (y < height && !src[y * width + x]) y++;
      if (y - start >= minV) for (let k = start; k < y; k++) data[k * width + x] = 255;
    }
  }
  return { width, height, data };
}
