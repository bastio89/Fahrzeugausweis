/**
 * Führt durch die Aufnahme: Aus den Funden pro Kamerabild wird ein ruhiger
 * Hinweis («näher ran», «etwas weiter weg» …) und, sobald alles passt, der
 * Countdown zum automatischen Auslösen. Reine Logik mit übergebener Uhrzeit.
 */
import type { Pt } from "@/lib/scan/form/geometry";
import { sideLengths, type Detection, type Quad, type Rgba } from "./detect";

export type Hint = "search" | "closer" | "back" | "flat" | "light" | "hold";

/** Blatt füllt weniger als diesen Teil des Bildes (Breite oder Höhe): näher ran. Zweiter Wert: wieder gut. */
const NEAR_ENOUGH = [0.64, 0.69] as const;
/** Abstand der Ecken zum Bildrand, Anteil der kurzen Bildseite */
const EDGE_MARGIN = [0.006, 0.014] as const;
/** Gegenüberliegende Seiten verschieden lang: Handy schräg gehalten */
const TILT = [1.3, 1.24] as const;
/** Mittlere Helligkeit des Papiers, darunter wird die Schrift körnig */
const DARK = [55, 65] as const;
/** So lange muss alles passen, bis die Kamera auslöst */
export const HOLD_MS = 900;
/** `sharpnessOf` darunter: noch nicht auslösen, die Kamera stellt gerade scharf oder das Bild ist verwackelt */
export const MIN_SHARPNESS = 0.2;
/** So lange darf die Erkennung aussetzen, ohne dass der Rahmen verschwindet */
const LOST_MS = 450;
/** So lange muss ein neuer Hinweis gelten, bis er erscheint (kein Flackern) */
const SETTLE_MS = 260;
/** Bewegung der Ecken pro Bild, Anteil der Bilddiagonale, die noch als ruhig gilt */
const STEADY = 0.014;

export type GuideState = {
  hint: Hint;
  /** Ecken als Anteil von Breite und Höhe (0..1); null, solange nichts sicher gefunden ist */
  quad: Quad | null;
  /** 0..1 bis zum automatischen Auslösen */
  progress: number;
};

export type GuideInput = {
  detection: Detection | null;
  width: number;
  height: number;
  /** Helligkeit des Papiers, 0..255 (ohne Fund: des ganzen Bildes) */
  brightness: number;
};

const normalize = (q: Quad, w: number, h: number) => q.map((p) => ({ x: p.x / w, y: p.y / h })) as Quad;

/** Grösste Verschiebung einer Ecke, Anteil der Bilddiagonale. */
function travel(a: Quad, b: Quad, w: number, h: number): number {
  return Math.max(...a.map((p, i) => Math.hypot((p.x - b[i].x) * w, (p.y - b[i].y) * h))) / Math.hypot(w, h);
}

export function createGuide() {
  let shown: Quad | null = null;
  /** Letzter Fund, der noch nicht zum angezeigten Blatt passt: gilt erst, wenn er sich wiederholt */
  let candidate: Quad | null = null;
  let average: Quad | null = null;
  let lastSeen = -Infinity;
  let holdSince: number | null = null;
  let hint: Hint = "search";
  let next: Hint = "search";
  let nextSince = -Infinity;

  /** Grenzwert mit Spielraum: Wer den Hinweis schon sieht, muss etwas mehr korrigieren. */
  const limit = (pair: readonly [number, number], active: boolean) => pair[active ? 1 : 0];

  function judge({ detection, width, height, brightness }: GuideInput, quad: Quad): Hint {
    const xs = quad.map((p) => p.x);
    const ys = quad.map((p) => p.y);
    const fill = Math.max(Math.max(...xs) - Math.min(...xs), Math.max(...ys) - Math.min(...ys));
    const short = Math.min(width, height);
    const margin = Math.min(...quad.map((p) => Math.min(p.x, 1 - p.x) * width), ...quad.map((p) => Math.min(p.y, 1 - p.y) * height)) / short;
    if (detection?.cut || margin < limit(EDGE_MARGIN, hint === "back")) return "back";
    if (fill < limit(NEAR_ENOUGH, hint === "closer")) return "closer";
    const [a, b, c, d] = sideLengths(quad.map((p) => ({ x: p.x * width, y: p.y * height })) as Quad);
    const tilt = Math.max(a / c, c / a, b / d, d / b);
    if (tilt > limit(TILT, hint === "flat")) return "flat";
    if (brightness < limit(DARK, hint === "light")) return "light";
    return "hold";
  }

  function settle(wanted: Hint, now: number) {
    if (wanted === hint) {
      next = wanted;
      return;
    }
    if (wanted !== next) {
      next = wanted;
      nextSince = now;
    }
    if (now - nextSince >= SETTLE_MS) hint = wanted;
  }

  return {
    update(input: GuideInput, now: number): GuideState {
      const { detection, width, height } = input;
      let fresh = false;
      if (detection) {
        const quad = normalize(detection.quad, width, height);
        const reference: Quad | null = shown ?? candidate;
        if (reference && travel(quad, reference, width, height) < 0.12) {
          shown = quad;
          candidate = null;
          fresh = true;
        } else if (candidate && travel(quad, candidate, width, height) < 0.12) {
          shown = quad;
          candidate = null;
          average = null;
          fresh = true;
        } else candidate = quad;
        if (fresh) lastSeen = now;
      }
      if (now - lastSeen > LOST_MS) {
        shown = null;
        average = null;
      }
      if (!shown) {
        holdSince = null;
        settle("search", now);
        return { hint, quad: null, progress: 0 };
      }

      if (fresh) {
        const wanted = judge(input, shown);
        const steady = average !== null && travel(shown, average, width, height) < STEADY;
        const base = average ?? shown;
        average = shown.map((p, i) => ({ x: base[i].x + (p.x - base[i].x) * 0.4, y: base[i].y + (p.y - base[i].y) * 0.4 })) as Quad;
        if (wanted === "hold" && steady) holdSince ??= now;
        else holdSince = null;
        settle(wanted, now);
      }
      const progress = holdSince === null ? 0 : Math.min(1, (now - holdSince) / HOLD_MS);
      return { hint, quad: shown, progress };
    },
    reset() {
      shown = candidate = average = null;
      lastSeen = nextSince = -Infinity;
      holdSince = null;
      hint = next = "search";
    },
  };
}

/** Mittlere Helligkeit im umschliessenden Rechteck des Blattes, ohne Fund im ganzen Bild. */
export function brightnessOf({ width, height, data }: Rgba, quad: readonly Pt[] | null): number {
  const xs = quad?.map((p) => p.x) ?? [0, width];
  const ys = quad?.map((p) => p.y) ?? [0, height];
  const x0 = Math.max(0, Math.floor(Math.min(...xs)));
  const x1 = Math.min(width, Math.ceil(Math.max(...xs)));
  const y0 = Math.max(0, Math.floor(Math.min(...ys)));
  const y1 = Math.min(height, Math.ceil(Math.max(...ys)));
  let sum = 0;
  let count = 0;
  for (let y = y0; y < y1; y += 3) {
    for (let x = x0; x < x1; x += 3) {
      const i = (y * width + x) * 4;
      sum += (data[i] * 77 + data[i + 1] * 150 + data[i + 2] * 29) >> 8;
      count++;
    }
  }
  return count ? sum / count : 0;
}

/**
 * Schärfe eines Ausschnitts in der Grösse des fertigen Bildes: stärkster
 * Helligkeitssprung zwischen Nachbarpixeln im Verhältnis zum Kontrast. Scharfe
 * Schrift springt in ein, zwei Pixeln von Schwarz auf Weiss (0.4 und mehr),
 * verwackelte nicht. Ohne Schrift im Ausschnitt lässt sich nichts sagen: 1.
 */
export function sharpnessOf({ width, height, data }: Rgba): number {
  const levels = new Uint32Array(256);
  const steps = new Uint32Array(256);
  const luma = (i: number) => (data[i] * 77 + data[i + 1] * 150 + data[i + 2] * 29) >> 8;
  for (let y = 0; y < height - 1; y++) {
    for (let x = 0; x < width - 1; x++) {
      const i = (y * width + x) * 4;
      const v = luma(i);
      levels[v]++;
      steps[Math.max(Math.abs(v - luma(i + 4)), Math.abs(v - luma(i + width * 4)))]++;
    }
  }
  const total = (width - 1) * (height - 1);
  const percentile = (hist: Uint32Array, share: number) => {
    let n = 0;
    for (let v = 0; v < 256; v++) if ((n += hist[v]) >= total * share) return v;
    return 255;
  };
  const contrast = percentile(levels, 0.95) - percentile(levels, 0.02);
  return contrast < 24 ? 1 : percentile(steps, 0.98) / contrast;
}
