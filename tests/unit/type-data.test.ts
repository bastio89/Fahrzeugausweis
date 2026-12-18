import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { approvedTireSizes, parseTires, parseTypeData, pickRaw, rangeOf, tasGroups, tasNumber, tasUrl } from "@/lib/type-data/astra";
import { isValidTypeApproval } from "@/lib/registration/normalize";

// Trimmed copies of ASTRA's open type approval files (opendata.astra.admin.ch, TAS 4100-json-Files).
const fixture = (name: string) => JSON.parse(readFileSync(new URL(`../fixtures/astra/${name}.json`, import.meta.url), "utf8"));

describe("type approval numbers", () => {
  it("normalises the number from field 24", () => {
    expect(tasNumber("1AH8 31")).toBe("1AH831");
    expect(tasNumber("1ah831")).toBe("1AH831");
    expect(tasNumber("1VB4 12 M")).toBe("1VB412");
    expect(tasNumber("AXK1 25")).toBe("AXK125");
    expect(tasNumber("IVI")).toBeNull();
    expect(tasNumber("IVIX")).toBeNull();
    expect(tasNumber("1B3261")).toBeNull(); // 2nd generation: no JSON file
    expect(tasNumber("1234")).toBeNull();
    expect(tasNumber(null)).toBeNull();
    expect(tasNumber("")).toBeNull();
  });

  it("picks the vehicle group from the first character", () => {
    expect(tasGroups("1AH831")).toEqual(["MV"]);
    expect(tasGroups("AXK125")).toEqual(["MV"]);
    expect(tasGroups("6ZB702")).toEqual(["MB", "MV"]);
    expect(tasGroups("9ZA305")).toEqual(["TR"]);
    expect(tasUrl("MV", "1AH831")).toBe("https://opendata.astra.admin.ch/ivzod/4000-Typengenehmigungen_TAS/4100-json-Files/MV_1AH831.json");
  });

  it("accepts three-letter numbers on the registration document", () => {
    expect(isValidTypeApproval("AXK1 25")).toBe(true);
    expect(isValidTypeApproval("AXK125 M")).toBe(true);
    expect(isValidTypeApproval("ABCD EF")).toBe(false);
  });
});

describe("pickRaw", () => {
  it("keeps only the used keys and the gearbox values", () => {
    const raw = [
      {
        chTypeApprovalNumber: "1AB123",
        languageCode: "de",
        makeName: "TEST",
        mainBrakeType: "Scheiben",
        manufacturerNameAndAdresse: "Example AG",
        chVinPrefix: ["WVW..."],
        gearboxEmissions1: { primaryEmissionCo2Wltp: 150, approvalNumberExhaustEmission: "e1*2007/46" },
        gearboxEmissions2: { primaryEmissionCo2Wltp: null },
      },
      "garbage",
      { languageCode: "fr" },
    ];
    expect(pickRaw(raw)).toEqual([
      { chTypeApprovalNumber: "1AB123", languageCode: "de", makeName: "TEST", gearboxes: [{ primaryEmissionCo2Wltp: 150 }] },
    ]);
    expect(pickRaw(null)).toBeNull();
    expect(pickRaw([])).toBeNull();
  });
});

describe("parseTypeData", () => {
  it("reads a diesel car with WLTP values and towing data", () => {
    const d = parseTypeData(fixture("MV_1AH831"), "de")!;
    expect(d).toMatchObject({
      number: "1AH831",
      make: "AUDI",
      commercialName: "A6 All 55TDI qu",
      category: "M1",
      approvedOn: "2019-05-07",
      drive: "all",
      engineCcm: 2967,
      powerKw: 257,
      torqueNm: 700,
      cylinders: 6,
      maxSpeed: { min: 250, max: 250 },
      length: { min: 4951, max: 5063 },
      mass: { min: 2085, max: 2355 },
      massKind: "running",
      maxLaden: { min: 2695, max: 2695 },
      towBraked: 2100,
      couplingLoad: 95,
      roofLoad: 90,
      seats: { min: 5, max: 5 },
      doors: "4+1",
    });
    expect(d.consumption).toEqual({
      cycle: "wltp",
      fuel: { min: 7.3, max: 7.3 },
      co2: { min: 190, max: 190 },
      electric: null,
      range: null,
    });
    expect(d.tires[0]).toEqual({ tire: "235/55R18 100Y", rim: "8x18 ET39" });
    expect(d.tires[1]).toEqual({ tire: "235/50R19 103Y", rim: "8.5x19 ET40" });
    expect(d.tires).toHaveLength(6);
  });

  it("uses the French entry for French and keeps the drive code from German", () => {
    const d = parseTypeData(fixture("MV_1AH831"), "fr")!;
    expect(d.drive).toBe("all");
    expect(d.tires[0].rim).toBe("8x18 DP39");
    expect(parseTypeData(fixture("MV_1AH831"), "it")!.tires[0].rim).toBe("8x18 ET39");
  });

  it("reads an electric car in kWh/100 km", () => {
    const d = parseTypeData(fixture("MV_1ZA239"), "en")!;
    expect(d.engineCcm).toBeNull();
    expect(d.consumption).toMatchObject({ cycle: "wltp", fuel: null, co2: null, electric: { min: 20.5, max: 20.5 }, range: { min: 545, max: 545 } });
    expect(d.tires.map((t) => t.tire)).toEqual(["255/50R19 107V", "265/45R20 108W", "265/40R21 105V"]);
  });

  it("falls back to NEDC for older types", () => {
    const d = parseTypeData(fixture("MV_1SB601"), "de")!;
    expect(d.consumption).toMatchObject({ cycle: "nedc", fuel: { min: 7.6, max: 7.6 }, co2: { min: 203, max: 203 } });
    expect(d.drive).toBe("front");
  });

  it("reads motorcycles and trailers with their own field names", () => {
    const mb = parseTypeData(fixture("MB_6ZB702"), "de")!;
    expect(mb).toMatchObject({ category: "L3e-A2", powerKw: 33.8, maxSpeed: { min: 180, max: 180 }, mass: { min: 245, max: 245 }, massKind: "empty" });
    expect(mb.maxLaden).toEqual({ min: 320, max: 320 });
    expect(mb.tires[0]).toEqual({ tire: "v= 120/70ZR17", rim: "3.50x17" });
    expect(mb.tires.at(-1)).toEqual({ tire: "min.-Index: v= 39V / h= 50V", rim: null });

    const tr = parseTypeData(fixture("TR_9ZA305"), "de")!;
    expect(tr).toMatchObject({ category: "O2", powerKw: null, maxSpeed: { min: 80, max: 80 }, mass: { min: 800, max: 900 }, couplingLoad: 150 });
    expect(tr.consumption).toBeNull();
  });

  it("returns null for empty input", () => {
    expect(parseTypeData(null, "de")).toBeNull();
    expect(parseTypeData([{ languageCode: "de" }], "de")).toBeNull();
  });
});

describe("helpers", () => {
  it("builds ranges from set values only", () => {
    expect(rangeOf(null, 5, undefined, 3, 0, "7")).toEqual({ min: 3, max: 7 });
    expect(rangeOf(null, undefined)).toBeNull();
  });

  it("splits tyre lines", () => {
    expect(parseTires("175R14C;  4.50 - 5.50x14\n185R14C;  5.00 - 6.00x14")).toEqual([
      { tire: "175R14C", rim: "4.50 - 5.50x14" },
      { tire: "185R14C", rim: "5.00 - 6.00x14" },
    ]);
    expect(parseTires(null)).toEqual([]);
  });

  it("offers approved tyre sizes without rims, prefixes or index notes", () => {
    expect(approvedTireSizes(parseTypeData(fixture("MV_1AH831"), "de"))).toEqual([
      "235/55R18 100Y",
      "235/50R19 103Y",
      "245/45R20 103Y",
      "245/40R21 100Y",
      "245/45R20 103W M+S",
    ]);
    expect(approvedTireSizes(parseTypeData(fixture("MB_6ZB702"), "de"))).toEqual(["120/70ZR17", "180/55ZR17"]);
    expect(approvedTireSizes(parseTypeData(fixture("TR_9ZA305"), "de"))).toEqual(["175R14C", "185R14C", "195R14C"]);
    expect(approvedTireSizes(null)).toEqual([]);
  });
});
