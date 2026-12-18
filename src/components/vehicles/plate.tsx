import localFont from "next/font/local";
import { cn } from "@/lib/utils";

/**
 * Barlow Semi Condensed SemiBold (SIL OFL 1.1, see fonts/OFL.txt), cut down to A–Z and 0–9.
 * It is close to the narrow grotesque on Swiss plates without being the official typeface.
 */
const plateFont = localFont({
  src: "./fonts/barlow-semi-condensed-600-plate.woff2",
  weight: "600",
  display: "swap",
  adjustFontFallback: false,
  fallback: ["Arial Narrow", "Arial", "sans-serif"],
});

// Advance widths of the font in units per em (1000), so the layout does not depend on the font having loaded
const ADVANCE: Record<string, number> = {
  A: 552, B: 542, C: 533, D: 545, E: 513, F: 489, G: 537, H: 557, I: 243, J: 512, K: 549, L: 493, M: 627,
  N: 588, O: 544, P: 526, Q: 521, R: 537, S: 513, T: 516, U: 557, V: 540, W: 771, X: 538, Y: 528, Z: 480,
  "0": 509, "1": 313, "2": 488, "3": 478, "4": 522, "5": 478, "6": 479, "7": 440, "8": 484, "9": 480,
};

// Geometry in plate millimetres: a Swiss front plate is 300 × 80 mm
const FONT_SIZE = 60;
const BASELINE = 61; // capital height is 0.7 em, so the letters sit centred on the plate
const CONDENSE = 0.88; // plate lettering is narrower than the font
const MAX_WIDTH = 262;
const GAP = 13;
const DOT = 3.6;

const textWidth = (s: string) => ([...s].reduce((n, c) => n + (ADVANCE[c] ?? 520), 0) * FONT_SIZE) / 1000;

/**
 * A licence plate drawn like a Swiss front plate: white, black rim, canton, dot, number.
 * Front plates carry no coats of arms, and we may not use them (Wappenschutzgesetz Art. 8).
 */
export function Plate({
  canton,
  number,
  className,
}: {
  canton: string | null | undefined;
  number: string | null | undefined;
  className?: string;
}) {
  const c = (canton ?? "").trim().toUpperCase();
  const n = (number ?? "").replace(/\s+/g, "").toUpperCase();
  if (!c && !n) return null;

  const wc = textWidth(c);
  const wn = textWidth(n);
  const dot = c && n ? 2 * GAP + 2 * DOT : 0;
  const scale = Math.min(CONDENSE, MAX_WIDTH / (wc + wn + dot));
  const start = 150 - ((wc + wn + dot) * scale) / 2;
  const numberX = start + (wc + dot) * scale;

  return (
    <svg
      viewBox="0 0 300 80"
      role="img"
      aria-label={[c, n].filter(Boolean).join(" ")}
      data-testid="plate"
      className={cn(plateFont.className, "inline-block h-[1.875rem] w-auto shrink-0 drop-shadow-[0_1px_0_rgb(15_18_22/0.08)]", className)}
      style={{ aspectRatio: "300 / 80" }}
    >
      <rect x="1" y="1" width="298" height="78" rx="9" fill="#fff" stroke="#c4cad3" strokeWidth="1" vectorEffect="non-scaling-stroke" />
      <rect x="6" y="6" width="288" height="68" rx="6" fill="none" stroke="#111418" strokeWidth="3.4" />
      <g fill="#111418" fontSize={FONT_SIZE} fontWeight="600">
        {c && (
          <text x={start} y={BASELINE} textLength={wc * scale} lengthAdjust="spacingAndGlyphs">
            {c}
          </text>
        )}
        {dot > 0 && <circle cx={start + (wc + GAP + DOT) * scale} cy={BASELINE - 21} r={DOT} />}
        {n && (
          <text x={numberX} y={BASELINE} textLength={wn * scale} lengthAdjust="spacingAndGlyphs">
            {n}
          </text>
        )}
      </g>
    </svg>
  );
}
