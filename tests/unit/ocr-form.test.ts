import { describe, expect, it } from "vitest";
import { alignTemplate, editDistance, matchAnchors, normalizeWord, type PageWord } from "@/lib/scan/form/align";
import { apply, fitAffine, fitHomography, fitSimilarity, invert, multiply, type Mat3 } from "@/lib/scan/form/geometry";
import { components, removeLines, warpRect, type Gray } from "@/lib/scan/form/image";
import { looksSideways, readVehiclePage, rotate, textLine, type OcrEngine } from "@/lib/scan/form/read";
import { ANCHORS, CELLS, ROWS, TEMPLATE_HEIGHT, TEMPLATE_WIDTH } from "@/lib/scan/form/template";
import { cellValue } from "@/lib/scan/form/values";

/**
 * Ohne echte Fotos: Die Vorlage wird mit Linien und Blöcken (statt Schrift)
 * gezeichnet und perspektivisch verzerrt; die Texterkennung ist ein Platzhalter,
 * der die Bezeichnungen an ihren Stellen meldet und die Werte der Reihe nach liefert.
 */

/** Vorlage -> Foto: gedreht, vergrössert, verschoben, leicht perspektivisch. */
function photoTransform(): Mat3 {
  const a = (3 * Math.PI) / 180;
  const s = 1.15;
  const affine: Mat3 = [s * Math.cos(a), -s * Math.sin(a), 120, s * Math.sin(a), s * Math.cos(a), 60, 0, 0, 1];
  const persp: Mat3 = [1, 0, 0, 0, 1, 0, 0.00004, 0.00002, 1];
  return multiply(persp, affine);
}

const blank = (width: number, height: number): Gray => ({ width, height, data: new Uint8Array(width * height).fill(255) });

function fillRect(img: Gray, x0: number, y0: number, x1: number, y1: number) {
  for (let y = Math.max(0, Math.round(y0)); y < Math.min(img.height, Math.round(y1)); y++)
    img.data.fill(0, y * img.width + Math.max(0, Math.round(x0)), y * img.width + Math.min(img.width, Math.round(x1)));
}

const M = 60; // weisser Rand um den Rahmen
const FILLED = ["15", "18", "19", "21", "23", "24", "25", "26", "27", "30", "32", "33", "36", "37", "38", "39", "55", "72", "76"];
const EMPTY = ["17", "31", "35", "78"]; // «**»

/** Vorlage im Massstab 1: Tabellenlinien, Blöcke als «Schrift», Sterne in leeren Feldern. */
function drawTemplate(): Gray {
  const img = blank(TEMPLATE_WIDTH + 2 * M, TEMPLATE_HEIGHT + 2 * M);
  const line = (x0: number, y0: number, x1: number, y1: number) => fillRect(img, x0 + M - 1.5, y0 + M - 1.5, x1 + M + 1.5, y1 + M + 1.5);
  for (const y of ROWS) line(0, y, TEMPLATE_WIDTH, y);
  line(0, 0, 0, TEMPLATE_HEIGHT);
  line(TEMPLATE_WIDTH, 0, TEMPLATE_WIDTH, TEMPLATE_HEIGHT);
  line(212, ROWS[1], 212, ROWS[14]);
  line(544.5, ROWS[7], 544.5, ROWS[14]);
  line(747.3, ROWS[7], 747.3, ROWS[14]);
  line(870.8, ROWS[2], 870.8, ROWS[3]);
  line(870.8, ROWS[5], 870.8, ROWS[6]);
  for (const nr of FILLED) {
    const c = CELLS[nr];
    const mid = (c.y0 + Math.min(c.y1, c.y0 + 86)) / 2;
    const glyphs = nr === "27" ? [0, 4] : [0, 1, 2, 3, 4];
    for (const g of glyphs) fillRect(img, c.x0 + 40 + g * 22 + M, mid - 14 + M, c.x0 + 40 + g * 22 + 15 + M, mid + 14 + M);
  }
  for (const nr of EMPTY) {
    const c = CELLS[nr];
    const mid = (c.y0 + c.y1) / 2;
    for (const g of [0, 1]) fillRect(img, c.x0 + 60 + g * 14 + M, mid - 12 + M, c.x0 + 60 + g * 14 + 9 + M, mid - 3 + M);
  }
  return img;
}

function photo(toPhoto: Mat3): Gray {
  const corners = [
    { x: 0, y: 0 },
    { x: TEMPLATE_WIDTH, y: 0 },
    { x: 0, y: TEMPLATE_HEIGHT },
    { x: TEMPLATE_WIDTH, y: TEMPLATE_HEIGHT },
  ].map((p) => apply(toPhoto, p));
  const width = Math.ceil(Math.max(...corners.map((p) => p.x)) + 120);
  const height = Math.ceil(Math.max(...corners.map((p) => p.y)) + 120);
  // Foto -> Vorlagenbild (mit Rand)
  const toTemplateImage = multiply([1, 0, M, 0, 1, M, 0, 0, 1], invert(toPhoto)!);
  return warpRect(drawTemplate(), toTemplateImage, { x0: 0, y0: 0, x1: width, y1: height }, 1);
}

function anchorWords(toPhoto: Mat3): PageWord[] {
  const words = ANCHORS.map((a) => {
    const p = apply(toPhoto, a);
    const half = a.text.length * 5;
    return { text: a.text, bbox: { x0: p.x - half, y0: p.y - 9, x1: p.x + half, y1: p.y + 9 } };
  });
  // Werte und Zufallswörter, die nicht zur Vorlage gehören
  const junk = ["Personenwagen", "Fantasia", "Leergewicht", "Code", "Totale", "1845", "ZH", "Chargia"];
  junk.forEach((text, i) => words.push({ text, bbox: { x0: 100 + i * 97, y0: 300 + ((i * 271) % 900), x1: 160 + i * 97, y1: 318 + ((i * 271) % 900) } }));
  return words;
}

const VALUES: Record<string, string> = {
  "15": "BE 456 789",
  "18": "123.456.789",
  "19": "Personenwagen",
  "21": "Fantasia Kombi 2.0",
  "23": "XMU 5E5 ABC PF01 2345",
  "24": "1FA7 89",
  "25": "Stationswagen",
  "26": "blau-met.",
  "27": "5 2",
  "30": "**1845",
  "32": "**655",
  "33": "**2500",
  "36": "15.03.2019 ZH",
  "37": "2143",
  "38": "Musterwil, 02.05.2023",
  "39": "10.06.2024 / ZH",
  "55": "**75",
  "72": "B6b",
  "76": "150",
};

/** Platzhalter-OCR: Seite nur in der richtigen Lage, Zeilen in Feldreihenfolge (Zahlen-Schlüssel sind sortiert). */
function fakeEngine(toPhoto: Mat3, size: { width: number; height: number }) {
  const order = Object.keys(CELLS).filter((nr) => FILLED.includes(nr));
  const calls: string[] = [];
  const engine: OcrEngine = {
    async page(image) {
      const upright = image.width === size.width && image.height === size.height;
      return { words: upright ? anchorWords(toPhoto) : [{ text: "xyz", bbox: { x0: 1, y0: 1, x1: 9, y1: 9 } }], text: "" };
    },
    async line(_image, whitelist) {
      const nr = order[calls.length];
      calls.push(nr);
      expect(whitelist, nr).toBeTruthy();
      return { text: VALUES[nr], confidence: 91 };
    },
  };
  return { engine, calls };
}

describe("geometry", () => {
  const H = photoTransform();
  const pts = [
    { x: 0, y: 0 },
    { x: 1000, y: 0 },
    { x: 0, y: 1443 },
    { x: 1000, y: 1443 },
    { x: 400, y: 700 },
    { x: 650, y: 1200 },
  ];

  it("fits a homography from point pairs", () => {
    const fit = fitHomography(pts, pts.map((p) => apply(H, p)))!;
    for (const p of [{ x: 212, y: 345 }, { x: 990, y: 1400 }]) {
      const a = apply(fit, p);
      const b = apply(H, p);
      expect(Math.hypot(a.x - b.x, a.y - b.y)).toBeLessThan(0.01);
    }
  });

  it("fits similarity and affine maps and inverts them", () => {
    const A: Mat3 = [0.9, -0.2, 30, 0.25, 1.1, -12, 0, 0, 1];
    const affine = fitAffine(pts, pts.map((p) => apply(A, p)))!;
    expect(apply(affine, { x: 10, y: 20 }).x).toBeCloseTo(apply(A, { x: 10, y: 20 }).x, 6);
    const S: Mat3 = [0.8, -0.6, 5, 0.6, 0.8, 7, 0, 0, 1];
    const sim = fitSimilarity(pts.slice(0, 2), pts.slice(0, 2).map((p) => apply(S, p)))!;
    const back = apply(invert(sim)!, apply(S, { x: 123, y: 456 }));
    expect(back.x).toBeCloseTo(123, 6);
    expect(back.y).toBeCloseTo(456, 6);
  });
});

describe("finding the page", () => {
  it("compares words without accents and case", () => {
    expect(normalizeWord("Châssis")).toBe("chassis");
    expect(editDistance("vehichel", "vehiche!")).toBe(1);
  });

  it("recovers the position of the template from label words, ignoring junk", () => {
    const H = photoTransform();
    const al = alignTemplate(matchAnchors(anchorWords(H)))!;
    expect(al).not.toBeNull();
    expect(al.model).toBe("homography");
    for (const p of [{ x: 0, y: 0 }, { x: 1000, y: 1443 }, { x: 870, y: 260 }]) {
      const a = apply(al.toImage, p);
      const b = apply(H, p);
      expect(Math.hypot(a.x - b.x, a.y - b.y)).toBeLessThan(2);
    }
  });

  it("still aligns with misread and missing labels", () => {
    const H = photoTransform();
    const words = anchorWords(H)
      .filter((_, i) => i % 3 !== 0)
      .map((w, i) => (i % 4 === 0 ? { ...w, text: w.text.replace(/e/, "c") } : w));
    const al = alignTemplate(matchAnchors(words));
    expect(al).not.toBeNull();
    const a = apply(al!.toImage, { x: 500, y: 700 });
    const b = apply(H, { x: 500, y: 700 });
    expect(Math.hypot(a.x - b.x, a.y - b.y)).toBeLessThan(4);
  });

  it("gives up on other documents", () => {
    const words = ["Rechnung", "Total", "Datum", "Betrag", "Kunde", "Adresse"].map((text, i) => ({ text, bbox: { x0: i * 50, y0: i * 40, x1: i * 50 + 40, y1: i * 40 + 15 } }));
    expect(alignTemplate(matchAnchors(words))).toBeNull();
  });
});

describe("cell values", () => {
  it("treats ** as no entry and strips stars before numbers", () => {
    expect(cellValue("int", "**")).toBeNull();
    expect(cellValue("text", " * * ")).toBeNull();
    expect(cellValue("int", "**1845")).toEqual({ text: "1845", plausible: true });
    expect(cellValue("int", "**1'340")).toEqual({ text: "1340", plausible: true });
  });

  it("reads plates, VIN, Stammnummer and type approval", () => {
    expect(cellValue("plate", "BE 456 789")).toEqual({ text: "BE 456789", plausible: true });
    expect(cellValue("plate", "2H 12345")).toEqual({ text: "ZH 12345", plausible: true });
    expect(cellValue("vin", "XMU 5E5 ABC PF01 2345")).toEqual({ text: "XMU5E5ABCPF012345", plausible: true });
    expect(cellValue("vin", "XMU 5E55 ABC PF01 2345")?.plausible).toBe(false);
    expect(cellValue("stammnummer", "123.456.789")).toEqual({ text: "123.456.789", plausible: true });
    expect(cellValue("stammnummer", "I23 456 789")).toEqual({ text: "123.456.789", plausible: true });
    expect(cellValue("typeApproval", "1fa7 89")).toEqual({ text: "1FA7 89", plausible: true });
  });

  it("reads seats, dates and inspection", () => {
    expect(cellValue("seats", "5 2")?.text).toBe("5 / 2");
    expect(cellValue("seats", "52")?.text).toBe("5 / 2");
    expect(cellValue("seats", "5")?.text).toBe("5");
    expect(cellValue("date", "15.03.2019 ZH")).toEqual({ text: "15.03.2019", plausible: true });
    expect(cellValue("date", "15032019")).toEqual({ text: "15.03.2019", plausible: true });
    expect(cellValue("inspection", "10.06.2024 / ZH")).toEqual({ text: "ZH 10.06.2024", plausible: true });
    expect(cellValue("placeDate", "Musterwil, 02.05.2023")).toEqual({ text: "Musterwil, 02.05.2023", plausible: true });
  });

  it("repairs O in emission codes and keeps words", () => {
    expect(cellValue("emission", "BO1")?.text).toBe("B01");
    expect(cellValue("emission", "B6b")?.text).toBe("B6b");
    expect(cellValue("emission", "EURO 6D")?.text).toBe("EURO 6D");
    expect(cellValue("decimal", "0,076")?.text).toBe("0.076");
  });
});

describe("cell images", () => {
  it("removes printed lines but keeps characters", () => {
    const img = blank(200, 60);
    fillRect(img, 0, 5, 200, 8); // Linie
    fillRect(img, 20, 20, 34, 48); // Zeichen
    const clean = removeLines(img, 45, 44);
    expect(components(clean).comps.map((c) => [c.x0, c.y0])).toEqual([[20, 20]]);
  });

  it("sees stars alone as an empty cell, and drops them before a number", () => {
    const stars = blank(200, 60);
    fillRect(stars, 20, 20, 30, 30);
    fillRect(stars, 34, 20, 44, 30);
    expect(textLine(stars, "int")).toBeNull();
    fillRect(stars, 60, 18, 74, 46);
    fillRect(stars, 80, 18, 94, 46);
    const kept = textLine(stars, "int")!;
    expect(kept.x0).toBe(60);
  });

  it("notices a photo taken sideways", () => {
    const H = photoTransform();
    const img = photo(H);
    expect(looksSideways(img)).toBe(false);
    expect(looksSideways(rotate(img, 1))).toBe(true);
  });
});

describe("reading the vehicle page", () => {
  it("reads every filled field and leaves ** fields empty", async () => {
    const H = photoTransform();
    const img = photo(H);
    const { engine, calls } = fakeEngine(H, img);
    const progress: number[] = [];
    const r = await readVehiclePage(img, engine, { onProgress: (f) => progress.push(f) });
    expect(r.alignment?.model).toBe("homography");
    expect(r.rotation).toBe(0);
    expect(calls).toEqual(Object.keys(CELLS).filter((nr) => FILLED.includes(nr)));
    expect(r.raw).toEqual({
      "15": "BE 456789",
      "18": "123.456.789",
      "19": "Personenwagen",
      "21": "Fantasia Kombi 2.0",
      "23": "XMU5E5ABCPF012345",
      "24": "1FA7 89",
      "25": "Stationswagen",
      "26": "blau-met.",
      "27": "5 / 2",
      "30": "1845",
      "32": "655",
      "33": "2500",
      "36": "15.03.2019",
      "37": "2143",
      "38": "Musterwil, 02.05.2023",
      "39": "ZH 10.06.2024",
      "55": "75",
      "72": "B6b",
      "76": "150",
    });
    for (const nr of EMPTY) expect(r.raw[nr], nr).toBeUndefined();
    expect(r.confidence["23"]).toBe(0.91);
    expect(progress.at(-1)).toBe(1);
  });

  it("finds a page photographed sideways", async () => {
    const H = photoTransform();
    const upright = photo(H);
    const sideways = rotate(upright, 3); // 90° gegen den Uhrzeigersinn; zurück mit einer Vierteldrehung
    const { engine } = fakeEngine(H, upright);
    const r = await readVehiclePage(sideways, engine);
    expect(r.rotation).toBe(90);
    expect(r.raw["23"]).toBe("XMU5E5ABCPF012345");
  });

  it("returns nothing when the page is not found", async () => {
    const engine: OcrEngine = {
      page: async () => ({ words: [], text: "Stammnummer 123.456.789" }),
      line: async () => ({ text: "x", confidence: 0 }),
    };
    const r = await readVehiclePage(blank(300, 400), engine);
    expect(r.alignment).toBeNull();
    expect(r.raw).toEqual({});
    expect(r.pageText).toContain("123.456.789");
  });
});
