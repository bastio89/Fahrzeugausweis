import { describe, expect, it } from "vitest";
import { readExtras } from "@/lib/vehicles/form";
import { leasingBudget, type LeasingContract } from "@/lib/vehicles/leasing";

// 48 months, 15'000 km a year: 60'000 km in total.
const contract: LeasingContract = { startDate: "2025-01-15", endDate: "2029-01-14", kmPerYear: 15_000, startKm: 0, excessChfPerKm: 0.15 };

describe("leasing km budget", () => {
  it("counts whole contract months", () => {
    const b = leasingBudget(contract, null, "2026-01-15");
    expect(b.months).toBe(48);
    expect(b.contractKm).toBe(60_000);
    expect(b.status).toBe("noData");
  });

  it("projects the current pace to the end and prices the excess km", () => {
    const b = leasingBudget(contract, { km: 18_000, date: "2026-01-15" }, "2026-01-15");
    expect(b.drivenKm).toBe(18_000);
    expect(b.deltaToPlanKm).toBe(3_000); // plan after one year: 15'000
    expect(b.projectedKm).toBe(72_000);
    expect(b.projectedOverKm).toBe(12_000);
    expect(b.projectedExcessChf).toBe(1_800);
    expect(b.status).toBe("over");
    // 42'000 km left for the remaining ~36 months
    expect(b.maxKmPerMonth).toBe(1_167);
  });

  it("is on track below the plan and tight just under the contract", () => {
    expect(leasingBudget(contract, { km: 12_000, date: "2026-01-15" }, "2026-01-15").status).toBe("ok");
    const tight = leasingBudget(contract, { km: 14_600, date: "2026-01-15" }, "2026-01-15");
    expect(tight.projectedKm).toBe(58_400);
    expect(tight.status).toBe("tight");
    expect(tight.projectedExcessChf).toBeNull();
  });

  it("subtracts the odometer at handover and waits a month before projecting", () => {
    const used = { ...contract, startKm: 20_000 };
    const early = leasingBudget(used, { km: 21_200, date: "2025-02-01" }, "2025-02-01");
    expect(early.drivenKm).toBe(1_200);
    expect(early.projectedKm).toBeNull();
    expect(early.status).toBe("ok");
    // Readings from before the handover do not count.
    expect(leasingBudget(used, { km: 19_000, date: "2025-01-10" }, "2025-02-01").status).toBe("noData");
  });

  it("uses the final reading after the end of the lease", () => {
    const b = leasingBudget(contract, { km: 61_000, date: "2029-01-14" }, "2029-03-01");
    expect(b.ended).toBe(true);
    expect(b.projectedKm).toBe(61_000);
    expect(b.projectedOverKm).toBe(1_000);
    expect(b.maxKmPerMonth).toBeNull();
    expect(b.status).toBe("over");
  });
});

describe("leasing fields in the vehicle form", () => {
  const form = (values: Record<string, string>) => {
    const fd = new FormData();
    fd.set("vehicleType", "pw");
    for (const [k, v] of Object.entries(values)) fd.set(k, v);
    return fd;
  };

  it("parses Swiss numbers", () => {
    const { parsed } = readExtras(
      form({ leasingStartDate: "2025-01-15", leasingEndDate: "2029-01-14", leasingKmPerYear: "15'000", leasingStartKm: "12 500", leasingExcessChfPerKm: "0,15" }),
    );
    expect(parsed.success).toBe(true);
    if (parsed.success) {
      expect(parsed.data.leasingKmPerYear).toBe(15_000);
      expect(parsed.data.leasingStartKm).toBe(12_500);
      expect(parsed.data.leasingExcessChfPerKm).toBe(0.15);
    }
  });

  it("rejects a start after the end and a budget without dates", () => {
    const order = readExtras(form({ leasingStartDate: "2029-01-14", leasingEndDate: "2025-01-15" })).parsed;
    expect(!order.success && order.error.issues.map((i) => i.path[0])).toContain("leasingStartDate");
    const missing = readExtras(form({ leasingKmPerYear: "15000", leasingEndDate: "2029-01-14" })).parsed;
    expect(!missing.success && missing.error.issues.map((i) => i.path[0])).toContain("leasingStartDate");
  });

  it("rejects implausible values with the field name", () => {
    for (const [k, v] of [
      ["leasingKmPerYear", "500"],
      ["leasingKmPerYear", "15000.5"],
      ["leasingStartKm", "-1"],
      ["leasingExcessChfPerKm", "12"],
    ] as const) {
      const { parsed } = readExtras(form({ leasingStartDate: "2025-01-15", leasingEndDate: "2029-01-14", [k]: v }));
      expect(!parsed.success && parsed.error.issues.map((i) => i.path[0])).toContain(k);
    }
  });
});
