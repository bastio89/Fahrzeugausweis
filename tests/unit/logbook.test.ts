import sharp from "sharp";
import { describe, expect, it, vi } from "vitest";
import { parseDecimal, parseKm } from "@/lib/numbers";
import { consumptionSegments, defaultFuelUnit, fuelStats, type FuelPoint } from "@/lib/fuel/consumption";
import { combineCosts, inYear, kmInYear, kmTracked, monthKeys, monthlyTotals, odometerConflict, perKm, readingSeries, totalsFor } from "@/lib/costs/summary";
import { parseCostForm, parseFuelForm, parseOdometerForm } from "@/lib/costs/validation";
import { isOwnUploadKey, prepareDocument, sniffDocumentType, uploadKey, DocumentError } from "@/lib/documents";
import { niceTicks } from "@/components/charts/scale";

vi.mock("@/lib/db", () => ({ db: {}, schema: {} }));

describe("number input", () => {
  it.each([
    ["1'234.50", 1234.5],
    ["1’234,5", 1234.5],
    ["1 234.50", 1234.5],
    ["CHF 80.-", 80],
    ["Fr. 12,90", 12.9],
    ["1.234,50", 1234.5],
    ["1,234.50", 1234.5],
    ["89.9", 89.9],
    ["0", 0],
  ])("parses %s", (input, expected) => expect(parseDecimal(input)).toBe(expected));
  it.each(["", "abc", "1.2.3x", "12e3", "--1"])("rejects %s", (input) => expect(parseDecimal(input)).toBeNull());
  it("parses kilometres", () => {
    expect(parseKm("123'456")).toBe(123456);
    expect(parseKm("123 456 km")).toBe(123456);
    expect(parseKm("123.456")).toBe(123456);
    expect(parseKm("12.5")).toBe(125); // separators are ignored for whole kilometres
    expect(parseKm("-5")).toBeNull();
    expect(parseKm("12345678")).toBeNull();
  });
});

const fill = (id: string, date: string, km: number, qty: number, chf: number, full = true, unit: FuelPoint["unit"] = "l"): FuelPoint => ({
  id,
  date,
  odometerKm: km,
  quantity: qty,
  totalChf: chf,
  fullTank: full,
  unit,
});

describe("fuel consumption (full-tank method)", () => {
  it("needs two full tanks and adds partial fills to the next full one", () => {
    const entries = [
      fill("a", "2026-01-02", 10_000, 40, 76), // first full tank: start
      fill("b", "2026-01-20", 10_400, 10, 19, false), // partial
      fill("c", "2026-02-01", 10_800, 38, 72), // full: 48 l on 800 km
      fill("d", "2026-02-20", 11_400, 36, 70),
    ];
    const segs = consumptionSegments(entries);
    expect(segs.map((s) => [s.id, s.km, s.quantity, Number(s.per100.toFixed(2))])).toEqual([
      ["c", 800, 48, 6],
      ["d", 600, 36, 6],
    ]);
    const [stats] = fuelStats(entries, segs);
    expect(stats.unit).toBe("l");
    expect(stats.avgPer100).toBeCloseTo((84 / 1400) * 100);
    expect(stats.lastPer100).toBeCloseTo(6);
    expect(stats.pricePerUnit).toBeCloseTo(237 / 124);
    expect(stats.costPer100Km).toBeCloseTo(((19 + 72 + 70) / 1400) * 100);
  });
  it("ignores fills before the first full tank and sorts by odometer", () => {
    const segs = consumptionSegments([fill("x", "2026-01-01", 900, 20, 40, false), fill("c", "2026-03-01", 2000, 50, 90), fill("a", "2026-02-01", 1000, 30, 60)]);
    expect(segs).toHaveLength(1);
    expect(segs[0]).toMatchObject({ id: "c", km: 1000, quantity: 50, per100: 5 });
  });
  it("keeps litres and kWh apart (plug-in hybrids)", () => {
    const segs = consumptionSegments([
      fill("l1", "2026-01-01", 1000, 30, 60),
      fill("e1", "2026-01-02", 1010, 10, 3, true, "kwh"),
      fill("e2", "2026-01-05", 1110, 18, 5, true, "kwh"),
      fill("l2", "2026-01-10", 1500, 20, 40),
    ]);
    expect(segs.map((s) => [s.id, s.unit, s.per100])).toEqual([
      ["e2", "kwh", 18],
      ["l2", "l", 4],
    ]);
  });
  it("suggests the unit from the fuel type", () => {
    expect(defaultFuelUnit("elektrisch")).toBe("kwh");
    expect(defaultFuelUnit("gas")).toBe("kg");
    expect(defaultFuelUnit("diesel")).toBe("l");
    expect(defaultFuelUnit(null)).toBe("l");
  });
});

describe("cost summary", () => {
  const costs = [
    { date: "2026-01-15", category: "insurance", amount: 890.4 },
    { date: "2026-03-02", category: "service", amount: 420.1 },
    { date: "2025-12-30", category: "service", amount: 100 },
  ];
  const fuel = [{ date: "2026-03-10", totalChf: 80.25 }];
  const items = combineCosts(costs, fuel);
  it("totals a year by category, fuel log included", () => {
    expect(totalsFor(items, inYear(2026))).toEqual({ total: 1390.75, byCategory: { insurance: 890.4, service: 420.1, fuel: 80.25 } });
    expect(totalsFor(items).total).toBe(1490.75);
  });
  it("sums per month", () => {
    expect(monthKeys("2026-02", 3)).toEqual(["2025-12", "2026-01", "2026-02"]);
    expect(monthlyTotals(items, monthKeys("2026-03", 4))).toEqual([
      { month: "2025-12", total: 100 },
      { month: "2026-01", total: 890.4 },
      { month: "2026-02", total: 0 },
      { month: "2026-03", total: 500.35 },
    ]);
  });
  it("derives kilometres per year from readings", () => {
    const readings = [
      { date: "2025-06-01", km: 40_000 },
      { date: "2025-12-20", km: 45_000 },
      { date: "2026-04-01", km: 48_000 },
      { date: "2026-09-01", km: 52_500 },
    ];
    expect(kmInYear(readings, 2026)).toBe(7_500);
    expect(kmInYear(readings, 2025)).toBe(5_000); // first reading of the year as start
    expect(kmInYear(readings, 2024)).toBeNull();
    expect(kmTracked(readings)).toBe(12_500);
    expect(perKm(1500, 7500)).toBeCloseTo(0.2);
    expect(perKm(1500, null)).toBeNull();
    expect(readingSeries([...readings, { date: "2026-04-01", km: 47_900 }])).toHaveLength(4);
  });
  it("detects odometer readings out of order", () => {
    const readings = [
      { date: "2026-01-01", km: 1000 },
      { date: "2026-03-01", km: 3000 },
    ];
    expect(odometerConflict(readings, "2026-02-01", 2000)).toBeNull();
    expect(odometerConflict(readings, "2026-02-01", 900)).toBe("lower");
    expect(odometerConflict(readings, "2026-02-01", 3500)).toBe("higher");
    expect(odometerConflict(readings, "2026-03-01", 2500)).toBeNull(); // same day not compared
  });
});

describe("form validation", () => {
  const today = "2026-12-16";
  it("validates cost entries", () => {
    expect(parseCostForm({ category: "service", amount: "1'250.5", date: "2026-12-01", odometerKm: "", note: " Ölwechsel " }, today)).toEqual({
      ok: true,
      data: { category: "service", amountChf: "1250.50", date: "2026-12-01", odometerKm: null, note: "Ölwechsel" },
    });
    const bad = parseCostForm({ category: "x", amount: "-3", date: "2026-02-30", odometerKm: "abc" }, today);
    expect(bad).toEqual({ ok: false, fieldErrors: { category: "required", amount: "range", date: "invalid", odometerKm: "invalid" } });
    expect(parseCostForm({ category: "tax", amount: "0", date: "2027-06-01" }, today)).toMatchObject({ ok: false, fieldErrors: { amount: "range" } });
    expect(parseCostForm({ category: "tax", amount: "300", date: "2028-06-01" }, today)).toMatchObject({ ok: false, fieldErrors: { date: "invalid" } });
  });
  it("validates fuel entries", () => {
    expect(parseFuelForm({ date: "2026-12-10", quantity: "42,5", unit: "l", totalChf: "80.75", odometerKm: "45'210", fullTank: "on" }, today)).toEqual({
      ok: true,
      data: { date: "2026-12-10", quantity: "42.50", unit: "l", totalChf: "80.75", odometerKm: 45210, fullTank: true, note: null },
    });
    expect(parseFuelForm({ date: "2026-12-20", quantity: "", unit: "gallon", totalChf: "x", odometerKm: "" }, today)).toEqual({
      ok: false,
      fieldErrors: { date: "invalid", quantity: "required", unit: "required", totalChf: "invalid", odometerKm: "required" },
    });
  });
  it("validates odometer readings", () => {
    expect(parseOdometerForm({ date: "2026-12-16", km: "50 000" }, today)).toEqual({ ok: true, data: { date: "2026-12-16", km: 50000 } });
    expect(parseOdometerForm({ date: "", km: "" }, today)).toEqual({ ok: false, fieldErrors: { date: "required", km: "required" } });
  });
});

describe("documents", () => {
  it("recognises the file type by content", () => {
    expect(sniffDocumentType(Buffer.from("%PDF-1.7\n..."))).toBe("application/pdf");
    expect(sniffDocumentType(Buffer.from([0xff, 0xd8, 0xff, 0xe0]))).toBe("image/jpeg");
    expect(sniffDocumentType(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]))).toBe("image/png");
    expect(sniffDocumentType(Buffer.from("RIFF\x00\x00\x00\x00WEBPVP8 ", "latin1"))).toBe("image/webp");
    expect(sniffDocumentType(Buffer.from("<svg onload=alert(1)>"))).toBeNull();
    expect(sniffDocumentType(Buffer.from("<html>"))).toBeNull();
  });
  it("removes metadata such as GPS from photos and keeps PDFs unchanged", async () => {
    const photo = await sharp({ create: { width: 64, height: 32, channels: 3, background: "#888" } })
      .jpeg()
      .withExif({ IFD0: { Make: "TestCam", Model: "Secret" }, IFD3: { GPSLatitudeRef: "N", GPSLatitude: "47/1 22/1 0/1" } })
      .toBuffer();
    expect((await sharp(photo).metadata()).exif).toBeDefined();
    const out = await prepareDocument(photo, "Quittung.JPG");
    expect(out.contentType).toBe("image/jpeg");
    expect(out.fileName).toBe("Quittung.JPG");
    expect((await sharp(out.body).metadata()).exif).toBeUndefined();
    expect(out.body.includes(Buffer.from("TestCam"))).toBe(false);

    const pdf = Buffer.from("%PDF-1.4\n% test\n");
    const p = await prepareDocument(pdf, "police");
    expect(p).toEqual({ body: pdf, contentType: "application/pdf", fileName: "police.pdf" });
  });
  it("rejects wrong types, renamed files and oversized files", async () => {
    await expect(prepareDocument(Buffer.from("<svg/>"), "bild.png")).rejects.toMatchObject({ code: "wrongType" });
    await expect(prepareDocument(Buffer.alloc(15 * 1024 * 1024 + 1), "gross.pdf")).rejects.toBeInstanceOf(DocumentError);
    await expect(prepareDocument(Buffer.from([0xff, 0xd8, 0xff, 0x00, 0x01]), "kaputt.jpg")).rejects.toMatchObject({ code: "invalidImage" });
  });
  it("only accepts upload keys of the user's own upload area", () => {
    const key = uploadKey("user1");
    expect(isOwnUploadKey("user1", key)).toBe(true);
    expect(isOwnUploadKey("user2", key)).toBe(false);
    expect(isOwnUploadKey("user1", "users/user1/vehicles/x/documents/a.pdf")).toBe(false);
    expect(key).toMatch(/^uploads\/user1\/[0-9a-f-]{36}$/);
    expect(isOwnUploadKey("user1", `${key}/../../user2/x`)).toBe(false);
    expect(isOwnUploadKey("user1", "uploads/user10/00000000-0000-0000-0000-000000000000")).toBe(false);
  });
});

describe("chart scale", () => {
  it("produces nice ticks", () => {
    expect(niceTicks(0, 870, 4)).toEqual([0, 250, 500, 750, 1000]);
    expect(niceTicks(5.6, 7.3, 4)).toEqual([5.5, 6, 6.5, 7, 7.5]);
    expect(niceTicks(0, 0, 4).length).toBeGreaterThan(1);
  });
});
