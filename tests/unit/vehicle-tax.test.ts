import { describe, expect, it } from "vitest";
import { CALCULATED_CANTONS, computeVehicleTax, type TaxInput } from "@/lib/tax/compute";
import { TAX_BASIS } from "@/lib/tax/cantons";
import { SWISS_CANTONS } from "@/lib/registration/fields";

/**
 * Reference: TCS, «Steuern und Subventionen für Motorfahrzeuge in der Schweiz»,
 * Tabelle 3 (Stand Februar 2026) – the same six new cars (first registration
 * 2026, bonuses apply) in every canton.
 *
 * The table lists the system power of hybrids; the registration document (field 76)
 * holds the combustion engine's power, which the cantons tax: 130 kW for the
 * plug-in VW and 68 kW for the Toyota hybrid (the only values that reproduce the
 * table in VD, SG, AG and LU alike). Curb weights for GE's electric tariff are
 * chosen inside the bracket the table implies.
 */
const base = { firstRegistration: "2026-03-01", year: 2026 } as const;
const cars: Record<string, Omit<TaxInput, "canton" | "year">> = {
  tayronPhev: { ...base, drive: "plugin", displacementCcm: 1498, powerKw: 130, grossWeightKg: 2500, co2: 11, efficiency: "C" },
  teslaModelY: { ...base, drive: "electric", displacementCcm: 0, powerKw: 338, grossWeightKg: 2543, curbWeightKg: 2200, co2: 0, efficiency: "B" },
  tiguanTdi: { ...base, drive: "combustion", displacementCcm: 1968, powerKw: 110, grossWeightKg: 2160, co2: 139, efficiency: "E" },
  yarisHybrid: { ...base, drive: "hybrid", displacementCcm: 1490, powerKw: 68, grossWeightKg: 1690, co2: 101, efficiency: "C" },
  daciaSpring: { ...base, drive: "electric", displacementCcm: 0, powerKw: 48, grossWeightKg: 1315, curbWeightKg: 1000, co2: 0, efficiency: "A" },
  octaviaTsi: { ...base, drive: "combustion", displacementCcm: 1984, powerKw: 150, grossWeightKg: 2060, co2: 155, efficiency: "F" },
};

const expected: Record<(typeof CALCULATED_CANTONS)[number], number[]> = {
  //   Tayron  Tesla  Tiguan  Yaris  Dacia  Octavia
  ZH: [538, 0, 338, 238, 0, 338],
  BE: [535, 109, 475, 382, 61, 457],
  LU: [475, 130, 404, 290, 35, 438],
  SG: [620, 669, 533, 394, 150, 636],
  AG: [303, 411, 295, 213, 180, 326],
  VD: [66, 140, 210, 36, 22, 669],
  GE: [123, 720, 294, 145, 120, 314],
};

describe("cantonal vehicle tax matches the TCS comparison 2026", () => {
  for (const canton of CALCULATED_CANTONS) {
    it(canton, () => {
      const got = Object.values(cars).map((car) => {
        const r = computeVehicleTax({ ...car, canton, year: 2026 });
        return r.status === "ok" ? r.amount : r.status;
      });
      expect(got).toEqual(expected[canton]);
    });
  }
});

describe("vehicle tax rules", () => {
  const tiguan = { ...cars.tiguanTdi, year: 2026 };

  it("ends time-limited bonuses after the canton's period", () => {
    const tesla = { ...cars.teslaModelY, firstRegistration: "2021-05-01", year: 2026 };
    // BE: 60 % for the year of first registration and three more years – over in 2026.
    expect(computeVehicleTax({ ...tesla, canton: "BE" })).toMatchObject({ amount: 271 });
    // LU: 80 % for five years (2021–2025), the 20 % electric deduction stays.
    expect(computeVehicleTax({ ...tesla, canton: "LU" })).toMatchObject({ amount: 648 });
  });

  it("reports the inputs a canton needs", () => {
    expect(computeVehicleTax({ ...tiguan, canton: "ZH", displacementCcm: null })).toEqual({ status: "missing", missing: ["displacementCcm"] });
    expect(computeVehicleTax({ ...tiguan, canton: "GE", co2: null })).toEqual({ status: "missing", missing: ["co2"] });
    expect(computeVehicleTax({ ...tiguan, canton: "TI" })).toEqual({ status: "unsupported" });
  });

  it("explains what is left out", () => {
    const vd = computeVehicleTax({ ...tiguan, canton: "VD", co2: null });
    expect(vd).toMatchObject({ status: "ok", amount: 524, notes: ["vdCo2"] });
    const ge = computeVehicleTax({ ...tiguan, canton: "GE", firstRegistration: "2019-06-01" });
    expect(ge.status === "ok" && ge.notes).toContain("geCap");
    expect(computeVehicleTax({ ...cars.teslaModelY, year: 2026, canton: "ZH" })).toMatchObject({ amount: 0, notes: ["evExempt"] });
  });

  it("applies brackets above the tables", () => {
    // ZH: 11'001–12'000 ccm = 2758 + 300; 3'501–4'000 kg = 930 + 260
    expect(computeVehicleTax({ ...tiguan, canton: "ZH", displacementCcm: 11_500, grossWeightKg: 3_800 })).toMatchObject({ amount: 3_058 + 1_190 });
    // GE: above 300 g/km at 12 CHF per gram
    expect(computeVehicleTax({ ...tiguan, canton: "GE", co2: 320 })).toMatchObject({ amount: 120 + 3_840 });
  });

  it("knows the basis of all 26 cantons", () => {
    expect(Object.keys(TAX_BASIS).sort()).toEqual([...SWISS_CANTONS].sort());
  });
});
