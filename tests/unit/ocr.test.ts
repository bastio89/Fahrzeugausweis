import { describe, expect, it } from "vitest";
import {
  cleanOcrFields,
  extractFieldsFromWords,
  fallbackFromText,
  fixDigits,
  judgeOcr,
  readRegistrationFromOcr,
  type OcrWord,
} from "@/lib/scan/ocr";
import { chooseScanPath, parseOcrPayload } from "@/lib/scan";

/** Builds word boxes like the MUSTER layout: number + label on top, value below, 3 columns. */
function grid(cells: { nr: string; label: string; value: string; conf?: number }[], cols = 3): OcrWord[] {
  const words: OcrWord[] = [];
  const colW = 500;
  const word = (text: string, x: number, y: number, h: number, confidence = 92): OcrWord => ({
    text,
    confidence,
    bbox: { x0: x, y0: y, x1: x + Math.max(1, text.length) * h * 0.6, y1: y + h },
  });
  cells.forEach((c, i) => {
    const x = 40 + (i % cols) * (colW + 16);
    const y = 112 + Math.floor(i / cols) * 108;
    words.push(word(c.nr, x + 12, y + 10, 18));
    let lx = x + 62;
    for (const part of c.label.split(" ")) {
      words.push(word(part, lx, y + 10, 18));
      lx += part.length * 11 + 8;
    }
    let vx = x + 14;
    for (const part of c.value.split(" ").filter(Boolean)) {
      words.push(word(part, vx, y + 44, 28, c.conf ?? 92));
      vx += part.length * 18 + 18;
    }
  });
  return words;
}

const MUSTER_A: Record<string, string> = {
  "15": "ZH 123456",
  "17": "",
  "18": "123.456.789",
  "19": "Personenwagen",
  "21": "VW Golf",
  "23": "WVWZZZ1KZAW000000",
  "24": "3AA2 32",
  "25": "Limousine",
  "26": "grau",
  "27": "5 / 2",
  "30": "1350",
  "31": "1500",
  "32": "500",
  "33": "1850",
  "35": "3350",
  "36": "15.03.2019",
  "37": "1498",
  "38": "ZH 02.05.2023",
};

const cellsOf = (values: Record<string, string>) =>
  Object.entries(values).map(([nr, value]) => ({ nr, label: `Bezeichnung ${nr}`, value }));

describe("OCR field mapping", () => {
  it("maps values to field numbers in a grid", () => {
    const { raw, confidence } = extractFieldsFromWords(grid(cellsOf(MUSTER_A)));
    for (const [nr, v] of Object.entries(MUSTER_A)) {
      if (v) expect(raw[nr], nr).toBe(v);
    }
    expect(confidence["23"]).toBeCloseTo(0.92);
  });

  it("does not take the next row's label as value of an empty cell", () => {
    const { raw } = extractFieldsFromWords(grid(cellsOf(MUSTER_A)));
    expect(raw["17"]).toBeUndefined();
  });

  it("ignores box borders read as characters", () => {
    const words = grid(cellsOf({ "26": "grau", "31": "1500", "72": "EURO 6D" }));
    const n26 = words.find((w) => w.text === "26")!;
    n26.text = "(26";
    n26.bbox.x0 -= 30;
    n26.bbox.y0 -= 13;
    words.find((w) => w.text === "Bezeichnung")!.text = "_Bezeichnung";
    words.find((w) => w.text === "grau")!.text = "|grau";
    expect(extractFieldsFromWords(words).raw).toEqual({ "26": "grau", "31": "1500", "72": "EURO 6D" });
  });

  it("drops holder fields", () => {
    const { raw } = extractFieldsFromWords(
      grid([
        { nr: "07", label: "Geburtsdatum", value: "01.01.1980" },
        { nr: "08", label: "Heimatort", value: "CH" },
        { nr: "15", label: "Kontrollschild", value: "BE 45678" },
      ]),
    );
    expect(raw).toEqual({ "15": "BE 45678" });
  });

  it("returns nothing without recognisable labels", () => {
    expect(extractFieldsFromWords([]).raw).toEqual({});
    expect(
      extractFieldsFromWords([{ text: "Hallo", confidence: 90, bbox: { x0: 0, y0: 0, x1: 50, y1: 20 } }]).raw,
    ).toEqual({});
  });
});

describe("OCR cleanup", () => {
  it("fixes letters that look like digits", () => {
    expect(fixDigits("I5.O3.2OI9")).toBe("15.03.2019");
    expect(fixDigits("1,350")).toBe("1.350");
  });

  it("cleans each field by its type", () => {
    expect(
      cleanOcrFields({
        "15": "zh I23 4S6",
        "18": "I23.4S6.789",
        "23": "wvw zzz1KZAWOOOOOO",
        "24": "3aa2 32",
        "27": "5/2",
        "36": "15 .03. 2019",
        "38": "02.O5.2023 ZH",
        "39": "ZH1O.06.2024",
        "21": "VW Golf",
        "07": "01.01.1980",
        "99": "x",
      }),
    ).toEqual({
      "15": "ZH 123456",
      "18": "123.456.789",
      "23": "WVWZZZ1KZAWOOOOOO",
      "24": "3AA2 32",
      "27": "5 / 2",
      "36": "15.03.2019",
      "38": "02.05.2023 ZH",
      "39": "ZH 10.06.2024",
      "21": "VW Golf",
    });
  });

  it("keeps cantons intact and repairs misread ones", () => {
    expect(
      cleanOcrFields({ "15": "TI 98765", "38": "TI 01.12.2022", "39": "T1 01.12.2022" }),
    ).toEqual({ "15": "TI 98765", "38": "TI 01.12.2022", "39": "TI 01.12.2022" });
    expect(cleanOcrFields({ "15": "T198765" })["15"]).toBe("TI 98765");
    expect(cleanOcrFields({ "15": "ZHI23456" })["15"]).toBe("ZH 123456");
    expect(cleanOcrFields({ "15": "A123" })["15"]).toBe("A 123");
    expect(cleanOcrFields({ "15": "5G 4711" })["15"]).toBe("SG 4711");
  });

  it("repairs dates without dots and slashes read as digits", () => {
    expect(cleanOcrFields({ "36": "20.112022", "38": "ZH 02052023", "27": "373", "30": "171" })).toEqual({
      "36": "20.11.2022",
      "38": "ZH 02.05.2023",
      "27": "3 / 3",
      "30": "171",
    });
    expect(cleanOcrFields({ "27": "12" })["27"]).toBe("12");
  });

  it("is idempotent", () => {
    const once = cleanOcrFields({ "15": "zh I23", "27": "5/2", "36": "I5.O3.2019", "23": "wvwzzz1kzaw000000" });
    expect(cleanOcrFields(once)).toEqual(once);
  });
});

describe("OCR full-text fallback", () => {
  it("finds a unique Stammnummer and VIN", () => {
    expect(fallbackFromText("Stammnr 123.456.789\nFahrgestell WVWZZZ1KZAWOOOOOO\n")).toEqual({
      "18": "123.456.789",
      "23": "WVWZZZ1KZAW000000",
    });
  });

  it("ignores ambiguous matches", () => {
    expect(fallbackFromText("123.456.789 und 987.654.321")).toEqual({});
  });

  it("fills missing key fields from the full text", () => {
    const values = { ...MUSTER_A };
    delete values["18"];
    const result = readRegistrationFromOcr(grid(cellsOf(values)), "… 123.456.789 …");
    expect(result.raw["18"]).toBe("123.456.789");
    expect(result.confidence["18"]).toBeLessThanOrEqual(0.7);
  });
});

describe("OCR verdict", () => {
  const ok = readRegistrationFromOcr(grid(cellsOf(MUSTER_A)), "");

  it("accepts a complete, plausible result", () => {
    const v = judgeOcr(ok, "2026-01-01");
    expect(v.reasons).toEqual([]);
    expect(v.sufficient).toBe(true);
  });

  it("asks for AI when a key field is missing", () => {
    const raw = { ...ok.raw };
    delete raw["23"];
    expect(judgeOcr({ raw, confidence: ok.confidence }, "2026-01-01").reasons).toContain("missing:23");
  });

  it("asks for AI when a key field is unsure", () => {
    const v = judgeOcr({ raw: ok.raw, confidence: { ...ok.confidence, "18": 0.4 } }, "2026-01-01");
    expect(v.sufficient).toBe(false);
    expect(v.reasons).toContain("unsure:18");
  });

  it("asks for AI on plausibility errors and too few fields", () => {
    expect(judgeOcr({ raw: { ...ok.raw, "36": "15.03.2099" }, confidence: ok.confidence }, "2026-01-01").reasons).toContain(
      "error:36",
    );
    const few = Object.fromEntries(["15", "18", "21", "23", "36"].map((nr) => [nr, ok.raw[nr]]));
    expect(judgeOcr({ raw: few, confidence: {} }, "2026-01-01").reasons).toEqual(["tooFewFields"]);
  });

  it("rejects an invalid date", () => {
    expect(judgeOcr({ raw: { ...ok.raw, "36": "91.07.2021" }, confidence: ok.confidence }, "2026-01-01").reasons).toContain(
      "missing:36",
    );
  });
});

describe("scan path (server)", () => {
  const base = { hasOcr: true, ocrSufficient: true, ocrUsable: true, storeHolderData: false, hasProvider: true, hasImage: false };

  it("uses the OCR result without AI when it is sufficient", () => {
    expect(chooseScanPath(base)).toEqual({ path: "ocr" });
    expect(chooseScanPath({ ...base, hasImage: true })).toEqual({ path: "ocr" });
    expect(chooseScanPath({ ...base, hasProvider: false })).toEqual({ path: "ocr" });
  });

  it("asks the AI when OCR is not enough or holder data is wanted", () => {
    expect(chooseScanPath({ ...base, ocrSufficient: false, hasImage: true })).toEqual({ path: "ai" });
    expect(chooseScanPath({ ...base, storeHolderData: true, hasImage: true })).toEqual({ path: "ai" });
    expect(chooseScanPath({ ...base, hasOcr: false, ocrSufficient: false, ocrUsable: false, hasImage: true })).toEqual({ path: "ai" });
  });

  it("falls back to the OCR values to complete by hand", () => {
    expect(chooseScanPath({ ...base, ocrSufficient: false, hasProvider: false, hasImage: true })).toEqual({
      path: "ocr",
      fallback: "ai_unavailable",
    });
    expect(chooseScanPath({ ...base, ocrSufficient: false })).toEqual({ path: "ocr", fallback: "no_image" });
  });

  it("reports why nothing can be read", () => {
    const empty = { ...base, ocrSufficient: false, ocrUsable: false };
    expect(chooseScanPath({ ...empty, hasProvider: false, hasImage: true })).toEqual({ path: "error", error: "notADocument" });
    expect(chooseScanPath({ ...empty, hasOcr: false, hasProvider: false, hasImage: true })).toEqual({
      path: "error",
      error: "aiUnavailable",
    });
    expect(chooseScanPath(empty)).toEqual({ path: "error", error: "invalidImage" });
  });
});

describe("OCR payload from the browser", () => {
  it("accepts vehicle fields and drops everything else", () => {
    const p = parseOcrPayload(
      JSON.stringify({
        raw: { "18": "123.456.789", "07": "01.01.1980", "01-06": "Muster Anna", x: "y" },
        confidence: { "18": 0.9, "07": 0.9 },
        ms: 1234,
        lang: "fra",
      }),
    );
    expect(p).toEqual({ raw: { "18": "123.456.789" }, confidence: { "18": 0.9 }, ms: 1234, lang: "fra" });
  });

  it("rejects malformed or oversized input", () => {
    expect(parseOcrPayload(null)).toBeNull();
    expect(parseOcrPayload("{")).toBeNull();
    expect(parseOcrPayload(JSON.stringify({ raw: { "18": 5 } }))).toBeNull();
    expect(parseOcrPayload(JSON.stringify({ raw: { "18": "x".repeat(201) } }))).toBeNull();
    expect(parseOcrPayload(JSON.stringify({ raw: {}, confidence: { "18": 3 } }))).toBeNull();
    expect(parseOcrPayload("x".repeat(20_001))).toBeNull();
  });
});
