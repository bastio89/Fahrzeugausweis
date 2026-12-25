import { describe, expect, it } from "vitest";
import { apply, fitHomography, invert, type Pt } from "@/lib/scan/form/geometry";
import { cropDocument, cropSize, refineQuad } from "@/lib/scan/frame/crop";
import { DETECT_PIXELS, detectDocument, orderQuad, quadRatio, type Quad, type Rgba } from "@/lib/scan/frame/detect";
import { brightnessOf, createGuide, HOLD_MS, MIN_SHARPNESS, sharpnessOf, type GuideInput } from "@/lib/scan/frame/guide";

type Rgb = [number, number, number];

function random(seed: number) {
  let s = seed;
  return () => {
    s ^= s << 13;
    s ^= s >>> 17;
    s ^= s << 5;
    return (s >>> 0) / 4294967296;
  };
}

/** Page coordinates 0..1000 × 0..1414: paper with the printed table and rows of "text", like the document. */
function paperAt(x: number, y: number): Rgb {
  const ink: Rgb = [70, 70, 62];
  const frame = x > 50 && x < 950 && y > 58 && y < 1356;
  const line = (v: number, at: number) => Math.abs(v - at) < 3;
  if (frame && (line(x, 53) || line(x, 947) || line(y, 61) || line(y, 1353) || line((y - 58) % 87, 3) || line(x, 250))) return ink;
  if (frame && x > 280 && x < 620 && (y - 58) % 87 > 30 && (y - 58) % 87 < 58 && Math.floor(x / 11) % 2) return ink;
  return [235, 234, 212];
}

/** The same page as a long till receipt: white, rows of text of different length, no lines. */
function receiptAt(x: number, y: number): Rgb {
  const row = Math.floor(y / 50);
  const end = 420 + ((row * 197) % 480);
  return y > 60 && y < 1350 && y % 50 < 24 && x > 90 && x < end && Math.floor(x / 24) % 3 ? [60, 60, 64] : [244, 243, 240];
}

const tables: Record<string, (x: number, y: number) => Rgb> = {
  dark: () => [44, 42, 46],
  wood: (x, y) => {
    const grain = 10 * Math.sin(y / 7 + 2 * Math.sin(x / 60));
    return [205 + grain, 170 + grain, 125 + grain];
  },
  planks: (x) => (x % 90 < 5 ? [70, 52, 36] : [140 + (Math.floor(x / 90) % 3) * 9, 106, 74]),
  grey: () => [176, 178, 182],
};

/** Photo of the page lying on a table, in perspective. */
function photo(opts: { table: string; quad?: Pt[]; paper?: typeof paperAt; width?: number; height?: number; light?: number; seed?: number }): Rgba {
  const { width = 200, height = 320, light = 1 } = opts;
  const rand = random(opts.seed ?? 9);
  const page = [
    { x: 0, y: 0 },
    { x: 1000, y: 0 },
    { x: 1000, y: 1414 },
    { x: 0, y: 1414 },
  ];
  const toPage = opts.quad && invert(fitHomography(page, opts.quad)!);
  const data = new Uint8ClampedArray(width * height * 4);
  const n = 3; // supersampling, like a real lens and a scaled-down picture
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const sum = [0, 0, 0];
      for (let k = 0; k < n * n; k++) {
        const p = { x: x + ((k % n) + 0.5) / n, y: y + (Math.floor(k / n) + 0.5) / n };
        const q = toPage ? apply(toPage, p) : { x: -1, y: -1 };
        const on = q.x >= 0 && q.y >= 0 && q.x < 1000 && q.y < 1414;
        const c = on ? (opts.paper ?? paperAt)(q.x, q.y) : tables[opts.table]((p.x * 200) / width, (p.y * 320) / height);
        for (let i = 0; i < 3; i++) sum[i] += c[i] / (n * n);
      }
      const fall = light * (0.85 + (0.3 * (x + y)) / (width + height)); // uneven light
      const noise = (rand() - 0.5) * 10;
      const o = (y * width + x) * 4;
      for (let i = 0; i < 3; i++) data[o + i] = sum[i] * fall + noise;
      data[o + 3] = 255;
    }
  }
  return { width, height, data };
}

/** Greatest distance between matching corners. */
const error = (a: readonly Pt[], b: readonly Pt[]) => Math.max(...a.map((p, i) => Math.hypot(p.x - b[i].x, p.y - b[i].y)));
const PAGE: Quad = [
  { x: 34, y: 62 },
  { x: 168, y: 54 },
  { x: 176, y: 246 },
  { x: 28, y: 240 },
];
const DIN = { ratio: Math.SQRT2 };

describe("detectDocument", () => {
  for (const table of Object.keys(tables)) {
    it(`finds the page on a table (${table}), not the printed frame inside it`, () => {
      const found = detectDocument(photo({ table, quad: PAGE }), DIN);
      expect(found?.cut).toBe(false);
      expect(error(found!.quad, PAGE)).toBeLessThan(3);
    });

    it(`finds nothing on an empty table (${table})`, () => {
      for (const seed of [3, 4, 5]) expect(detectDocument(photo({ table, seed }), DIN)).toBeNull();
    });
  }

  it("finds the open document lying across", () => {
    const quad: Quad = [
      { x: 12, y: 110 },
      { x: 186, y: 104 },
      { x: 190, y: 226 },
      { x: 10, y: 230 },
    ];
    // The page is drawn across: what counts here is the outline
    const found = detectDocument(photo({ table: "dark", quad }), DIN);
    expect(error(found!.quad, quad)).toBeLessThan(3);
  });

  it("still works in dim light", () => {
    const found = detectDocument(photo({ table: "wood", quad: PAGE, light: 0.4 }), DIN);
    expect(error(found!.quad, PAGE)).toBeLessThan(3);
  });

  it("notices a page that runs over the edge of the picture", () => {
    const found = detectDocument(
      photo({ table: "dark", quad: [{ x: -40, y: 60 }, { x: 150, y: 55 }, { x: 156, y: 330 }, { x: -46, y: 335 }] }),
      DIN,
    );
    expect(found?.cut).toBe(true);
  });

  it("skips shapes that cannot be the document, unless any shape is fine", () => {
    const strip: Quad = [
      { x: 70, y: 30 },
      { x: 130, y: 30 },
      { x: 132, y: 290 },
      { x: 68, y: 290 },
    ];
    const receipt = photo({ table: "dark", quad: strip, paper: receiptAt });
    expect(detectDocument(receipt, DIN)).toBeNull();
    expect(error(detectDocument(receipt)!.quad, strip)).toBeLessThan(3);
  });

  it("finds a receipt on every table", () => {
    const strip: Quad = [
      { x: 52, y: 26 },
      { x: 140, y: 34 },
      { x: 136, y: 292 },
      { x: 44, y: 286 },
    ];
    for (const table of Object.keys(tables)) {
      expect(error(detectDocument(photo({ table, quad: strip, paper: receiptAt }))!.quad, strip), table).toBeLessThan(3);
    }
  });

  it("copes with pictures that are too small", () => {
    expect(detectDocument({ width: 8, height: 8, data: new Uint8ClampedArray(256) })).toBeNull();
  });

  it("is tested at the size the camera uses", () => {
    expect(200 * 320).toBe(DETECT_PIXELS);
  });
});

describe("quads", () => {
  it("orders corners clockwise from the top left", () => {
    const [a, b, c, d] = PAGE;
    for (const mixed of [[c, d, a, b], [d, c, b, a], [b, a, d, c]]) expect(orderQuad(mixed)).toEqual(PAGE);
  });

  it("measures long to short side", () => {
    expect(quadRatio(PAGE)).toBeCloseTo(1.31, 1);
  });
});

describe("cropping", () => {
  const big: Quad = PAGE.map((p) => ({ x: p.x * 4, y: p.y * 4 })) as Quad;
  const picture = photo({ table: "wood", quad: big, width: 800, height: 1280 });

  it("moves rough corners onto the edge of the page", () => {
    const rough = big.map((p, i) => ({ x: p.x + [7, -6, 5, -8][i], y: p.y + [-6, 7, -7, 6][i] })) as Quad;
    expect(error(refineQuad(picture, rough, 12), big)).toBeLessThan(1.5);
  });

  it("leaves the corners alone where there is no edge", () => {
    const flat = photo({ table: "dark", width: 400, height: 400 });
    const quad: Quad = [{ x: 100, y: 100 }, { x: 300, y: 100 }, { x: 300, y: 300 }, { x: 100, y: 300 }];
    expect(error(refineQuad(flat, quad, 12), quad)).toBeLessThan(1);
  });

  it("returns only the page, straightened", () => {
    const page = cropDocument(picture, refineQuad(picture, big, 10), 2048)!;
    // Paper along all four sides, no wood (the table is far more yellow than the paper)
    const at = (x: number, y: number) => page.data.subarray((y * page.width + x) * 4, (y * page.width + x) * 4 + 3);
    for (let k = 1; k < 20; k++) {
      const x = Math.round((page.width * k) / 20);
      const y = Math.round((page.height * k) / 20);
      for (const [r, , b] of [at(x, 3), at(x, page.height - 4), at(3, y), at(page.width - 4, y)]) expect(r - b).toBeLessThan(45);
    }
    // The printed frame is straight: dark along the whole left line at 5.3 % of the width
    const column = Math.round(page.width * 0.053);
    let dark = 0;
    for (let y = Math.round(page.height * 0.06); y < page.height * 0.94; y++) {
      const near = [-2, -1, 0, 1, 2].map((d) => at(column + d, y)[0]);
      if (Math.min(...near) < 175) dark++;
    }
    expect(dark / (page.height * 0.88)).toBeGreaterThan(0.95);
  });

  it("keeps the resolution of the photo and respects the limit", () => {
    expect(cropSize(big, 2048).height).toBeLessThan(800);
    expect(Math.max(...Object.values(cropSize(big, 500)))).toBe(500);
  });
});

describe("guide", () => {
  const view = { width: 200, height: 320, brightness: 180 };
  /** A page in the middle of the picture, `fill` of the width wide. */
  const page = (fill: number, dx = 0): Quad => {
    const w = 200 * fill;
    const h = w * 1.41;
    const [x, y] = [(200 - w) / 2 + dx, (320 - h) / 2];
    return [{ x, y }, { x: x + w, y }, { x: x + w, y: y + h }, { x, y: y + h }];
  };
  const see = (quad: Quad | null, more: Partial<GuideInput> = {}, cut = false): GuideInput => ({
    ...view,
    detection: quad && { quad, cut, score: 0.9 },
    ...more,
  });
  /** Feeds the same picture every 100 ms and returns the last state. */
  function play(guide: ReturnType<typeof createGuide>, input: GuideInput | ((i: number) => GuideInput), from: number, ms: number) {
    let state = guide.update(typeof input === "function" ? input(0) : input, from);
    for (let i = 1; i * 100 <= ms; i++) state = guide.update(typeof input === "function" ? input(i) : input, from + i * 100);
    return state;
  }

  it("asks to come closer, then to hold still, then releases", () => {
    const guide = createGuide();
    expect(play(guide, see(null), 0, 500)).toEqual({ hint: "search", quad: null, progress: 0 });
    expect(play(guide, see(page(0.45)), 600, 600)).toMatchObject({ hint: "closer", progress: 0 });
    // Coming closer slowly, as a hand does
    play(guide, (i) => see(page(0.45 + i * 0.03)), 1300, 1100);
    const holding = play(guide, see(page(0.8)), 2500, 600);
    expect(holding.hint).toBe("hold");
    expect(holding.progress).toBeGreaterThan(0);
    expect(holding.progress).toBeLessThan(1);
    expect(play(guide, see(page(0.8)), 3200, HOLD_MS).progress).toBe(1);
  });

  it("names what is wrong", () => {
    const hintFor = (input: GuideInput) => play(createGuide(), input, 0, 800).hint;
    expect(hintFor(see(page(0.995)))).toBe("back");
    expect(hintFor(see(page(0.8), {}, true))).toBe("back");
    expect(hintFor(see(page(0.8), { brightness: 30 }))).toBe("light");
    const [a, b, c, d] = page(0.8);
    expect(hintFor(see([{ x: a.x + 25, y: a.y }, { x: b.x - 25, y: b.y }, c, d]))).toBe("flat");
  });

  it("starts over when the phone moves", () => {
    const guide = createGuide();
    expect(play(guide, see(page(0.75)), 0, 900).progress).toBeGreaterThan(0.3);
    expect(play(guide, (i) => see(page(0.75, i * 9 - 18)), 1000, 400).progress).toBe(0);
  });

  it("ignores a single false find and short gaps", () => {
    const guide = createGuide();
    expect(guide.update(see(page(0.8)), 0).quad).toBeNull(); // seen once: not shown yet
    play(guide, see(page(0.8)), 100, 600);
    expect(guide.update(see(null), 800).quad).not.toBeNull();
    const jump = guide.update(see(page(0.3, 50)), 900);
    expect(jump.quad![0].x).toBeCloseTo(0.1, 2);
    expect(play(guide, see(null), 1000, 800)).toMatchObject({ hint: "search", quad: null });
  });

  it("does not flicker at the limit between two hints", () => {
    const guide = createGuide();
    const hints = new Set<string>();
    play(guide, see(page(0.6)), 0, 800);
    for (let i = 0; i < 30; i++) hints.add(guide.update(see(page(i % 2 ? 0.63 : 0.66)), 900 + i * 100).hint);
    expect([...hints]).toEqual(["closer"]);
  });
});

describe("picture quality", () => {
  it("measures the brightness of the page, not of the table", () => {
    const picture = photo({ table: "dark", quad: PAGE });
    expect(brightnessOf(picture, PAGE)).toBeGreaterThan(brightnessOf(picture, null) + 30);
  });

  it("tells sharp print from blurred print", () => {
    const quad: Quad = [{ x: -300, y: -400 }, { x: 1300, y: -400 }, { x: 1300, y: 1862 }, { x: -300, y: 1862 }];
    const sharp = photo({ table: "dark", quad, width: 300, height: 300 });
    const blurred = new Uint8ClampedArray(sharp.data);
    for (let pass = 0; pass < 14; pass++) {
      const from = new Uint8ClampedArray(blurred);
      for (let i = 1204; i < from.length - 1204; i++) blurred[i] = (from[i - 4] + from[i + 4] + from[i - 1200] + from[i + 1200] + from[i]) / 5;
    }
    expect(sharpnessOf(sharp)).toBeGreaterThan(MIN_SHARPNESS);
    expect(sharpnessOf({ ...sharp, data: blurred })).toBeLessThan(MIN_SHARPNESS);
  });

  it("does not block when there is no print to judge", () => {
    expect(sharpnessOf({ width: 50, height: 50, data: new Uint8ClampedArray(10_000).fill(220) })).toBe(1);
  });
});
