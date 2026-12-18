import { describe, expect, it } from "vitest";
import { parseDot, parseServiceForm, parseTireForm } from "@/lib/service/validation";
import { dotDate, tireAgeYears, tireWarnings } from "@/lib/service/tires";

const today = "2026-12-18";

describe("service book form", () => {
  it("accepts a minimal entry and a Swiss amount", () => {
    const r = parseServiceForm({ kind: "service", date: "2026-11-02", amount: "1'240.50", odometerKm: "84'500" }, today);
    expect(r).toEqual({
      ok: true,
      data: { kind: "service", date: "2026-11-02", odometerKm: 84500, workshop: null, work: null, amountChf: "1240.50", nextDate: null },
    });
  });

  it("rejects future dates, bad amounts and a next date in the past", () => {
    const r = parseServiceForm({ kind: "repair", date: "2027-01-01", amount: "abc", nextDate: "2026-01-01" }, today);
    expect(r.ok).toBe(false);
    if (!r.ok) expect(Object.keys(r.fieldErrors).sort()).toEqual(["amount", "date", "nextDate"]);
  });

  it("rejects an unknown kind", () => {
    expect(parseServiceForm({ kind: "x", date: today }, today).ok).toBe(false);
  });
});

describe("tyre form", () => {
  it("normalises size, DOT and tread, and dates the measurement", () => {
    const r = parseTireForm({ season: "winter", size: "205/55 r16 91h", dot: "23 21", treadMm: "5,46" }, today);
    expect(r.ok && r.data).toMatchObject({ season: "winter", size: "205/55 R16 91H", dot: "2321", treadMm: "5.5", treadMeasuredAt: today });
  });

  it("rejects week 54 and implausible tread", () => {
    expect(parseDot("5421")).toBeNull();
    const r = parseTireForm({ season: "summer", dot: "5421", treadMm: "25" }, today);
    expect(r.ok).toBe(false);
    if (!r.ok) expect(Object.keys(r.fieldErrors).sort()).toEqual(["dot", "treadMm"]);
  });
});

describe("tyre wear", () => {
  it("dates DOT codes by ISO week", () => {
    expect(dotDate("0121")).toBe("2021-01-04");
    expect(dotDate("2321")).toBe("2021-06-07");
    expect(dotDate("0126")).toBe("2025-12-29");
  });

  it("counts full years of age", () => {
    expect(tireAgeYears("2318", "2026-06-03")).toBe(7);
    expect(tireAgeYears("2318", "2026-06-05")).toBe(8);
    expect(tireAgeYears("5299", today)).toBeNull(); // 2099 lies in the future
  });

  it("warns below the legal and the recommended tread depth", () => {
    expect(tireWarnings({ season: "winter", treadMm: "1.5", dot: null }, today)).toEqual([{ kind: "treadLegal", tread: 1.5 }]);
    expect(tireWarnings({ season: "winter", treadMm: "3.8", dot: null }, today)).toEqual([{ kind: "treadLow", tread: 3.8, recommended: 4 }]);
    expect(tireWarnings({ season: "summer", treadMm: "3.8", dot: null }, today)).toEqual([]);
  });

  it("warns about old tyres", () => {
    expect(tireWarnings({ season: "summer", treadMm: null, dot: "0118" }, today)).toEqual([{ kind: "ageReplace", years: 8 }]);
    expect(tireWarnings({ season: "summer", treadMm: null, dot: "0120" }, today)).toEqual([{ kind: "ageCheck", years: 6 }]);
  });
});
