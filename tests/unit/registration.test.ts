import { describe, expect, it } from "vitest";
import {
  normalizeStammnummer,
  normalizeVin,
  parseCantonDate,
  parseDecimal,
  parseInteger,
  parsePlate,
  parseSeats,
  parseSwissDate,
  isValidTypeApproval,
  kwToPs,
} from "@/lib/registration/normalize";
import { parseRawFields, validateRegistration, toFieldTexts } from "@/lib/registration/validation";

describe("normalize", () => {
  it("parses plates", () => {
    expect(parsePlate("ZH 123456")).toEqual({ canton: "ZH", number: "123456" });
    expect(parsePlate("zh123 456")).toEqual({ canton: "ZH", number: "123456" });
    expect(parsePlate("XX 12")).toBeNull();
    expect(parsePlate("BE 1234567")).toBeNull();
  });

  it("parses Swiss dates", () => {
    expect(parseSwissDate("15.03.2019")).toBe("2019-03-15");
    expect(parseSwissDate("5.3.19", new Date("2026-12-16"))).toBe("2019-03-05");
    expect(parseSwissDate("01.01.85", new Date("2026-12-16"))).toBe("1985-01-01");
    expect(parseSwissDate("2019-03-15")).toBe("2019-03-15");
    expect(parseSwissDate("31.02.2020")).toBeNull();
    expect(parseSwissDate("")).toBeNull();
  });

  it("parses numbers", () => {
    expect(parseInteger("1'350 kg")).toBe(1350);
    expect(parseInteger("1 850")).toBe(1850);
    expect(parseInteger("1498 cm³")).toBe(1498);
    expect(parseDecimal("110,0 kW")).toBe(110);
    expect(parseDecimal("0.165")).toBe(0.165);
    expect(parseInteger("–")).toBeNull();
  });

  it("parses canton+date and seats", () => {
    expect(parseCantonDate("ZH 10.06.2024")).toEqual({ canton: "ZH", date: "2024-06-10" });
    expect(parseCantonDate("10.06.2024")).toEqual({ canton: null, date: "2024-06-10" });
    expect(parseSeats("5 / 2")).toEqual({ total: 5, front: 2 });
  });

  it("normalizes Stammnummer and VIN", () => {
    expect(normalizeStammnummer("123456789")).toBe("123.456.789");
    expect(normalizeStammnummer("123 456 789")).toBe("123.456.789");
    expect(normalizeVin("wvwzzz1kzaw00000o")).toEqual({ value: "WVWZZZ1KZAW000000", corrected: true });
    expect(normalizeVin("WVWZZZ1KZAW000000")).toEqual({ value: "WVWZZZ1KZAW000000", corrected: false });
  });

  it("checks type approvals", () => {
    expect(isValidTypeApproval("3AA2 32")).toBe(true);
    expect(isValidTypeApproval("3AA2 32 M")).toBe(true);
    expect(isValidTypeApproval("IVI")).toBe(true);
    expect(isValidTypeApproval("IVIX")).toBe(true);
    expect(isValidTypeApproval("HELLO WORLD")).toBe(false);
  });

  it("converts kW to PS", () => {
    expect(kwToPs(110)).toBe(150);
  });
});

describe("parseRawFields + validateRegistration", () => {
  const raw = {
    "15": "ZH 123456",
    "18": "123.456.789",
    "19": "Personenwagen",
    "21": "MUSTER Kompakt 1.5",
    "23": "WVWZZZ1KZAW000000",
    "24": "3AA2 32",
    "27": "5 / 2",
    "30": "1'350",
    "32": "500",
    "33": "1850",
    "36": "15.03.2019",
    "37": "1498",
    "38": "ZH 02.05.2023",
    "39": "ZH 10.06.2024",
    "76": "110",
  };

  it("parses a complete set without issues", () => {
    const { data, issues } = parseRawFields(raw);
    expect(issues).toEqual([]);
    expect(data.plateCanton).toBe("ZH");
    expect(data.firstRegistration).toBe("2019-03-15");
    expect(data.lastInspectionDate).toBe("2024-06-10");
    expect(validateRegistration(data, "2026-12-16")).toEqual([]);
  });

  it("flags implausible values", () => {
    const { data } = parseRawFields({ ...raw, "33": "1000", "36": "15.03.2030" });
    const codes = validateRegistration(data, "2026-12-16").map((i) => `${i.field}:${i.code}`);
    expect(codes).toContain("33:grossBelowCurb");
    expect(codes).toContain("36:dateInFuture");
  });

  it("round-trips through field texts", () => {
    const { data } = parseRawFields(raw);
    const again = parseRawFields(toFieldTexts(data)).data;
    expect(again).toEqual(data);
  });
});
