import { describe, expect, it } from "vitest";
import { readExtras } from "@/lib/vehicles/form";
import { hasInsuranceData, insuranceNoticeDate } from "@/lib/vehicles/insurance";
import { DEFAULT_LEAD_DAYS } from "@/lib/reminders/schedule";

function form(values: Record<string, string>) {
  const fd = new FormData();
  fd.set("vehicleType", "pw");
  for (const [k, v] of Object.entries(values)) fd.set(k, v);
  return fd;
}

describe("insurance fields in the vehicle form", () => {
  it("parses Swiss amounts for the yearly premium", () => {
    for (const [input, expected] of [
      ["1'240.50", 1240.5],
      ["CHF 980.-", 980],
      ["1 240,35", 1240.35],
      ["899", 899],
    ] as const) {
      const { parsed } = readExtras(form({ insurancePremiumChf: input }));
      expect(parsed.success && parsed.data.insurancePremiumChf).toBe(expected);
    }
  });

  it("leaves empty fields empty", () => {
    const { parsed } = readExtras(form({}));
    expect(parsed.success).toBe(true);
    if (parsed.success) {
      expect(parsed.data.insurancePremiumChf).toBeNull();
      expect(parsed.data.insuranceCoverage).toBeNull();
    }
  });

  it("rejects text, negative and absurd premiums with the field name", () => {
    for (const input of ["abc", "-200", "250000"]) {
      const { parsed } = readExtras(form({ insurancePremiumChf: input }));
      expect(parsed.success).toBe(false);
      if (!parsed.success) expect(parsed.error.issues.map((i) => i.path[0])).toContain("insurancePremiumChf");
    }
  });

  it("accepts only the known coverages", () => {
    expect(readExtras(form({ insuranceCoverage: "full" })).parsed.success).toBe(true);
    expect(readExtras(form({ insuranceCoverage: "gold" })).parsed.success).toBe(false);
  });
});

describe("insurance notice date", () => {
  it("needs the policy end and a notice period", () => {
    expect(insuranceNoticeDate({ insuranceRenewalDate: null, insuranceNoticeMonths: 3 }, "2026-12-17")).toBeNull();
    expect(insuranceNoticeDate({ insuranceRenewalDate: "2027-01-01", insuranceNoticeMonths: 0 }, "2026-12-17")).toBeNull();
    expect(insuranceNoticeDate({ insuranceRenewalDate: "2027-01-01", insuranceNoticeMonths: 3 }, "2026-12-17")).toBe("2027-10-01");
    expect(insuranceNoticeDate({ insuranceRenewalDate: "2027-01-01", insuranceNoticeMonths: 3 }, "2026-09-15")).toBe("2026-10-01");
  });

  it("counts insurer or policy end as entered data", () => {
    expect(hasInsuranceData({ insuranceCompany: null, insuranceRenewalDate: null })).toBe(false);
    expect(hasInsuranceData({ insuranceCompany: "Muster", insuranceRenewalDate: null })).toBe(true);
    expect(hasInsuranceData({ insuranceCompany: null, insuranceRenewalDate: "2027-01-01" })).toBe(true);
  });

  it("reminds 30 days before the last day to give notice", () => {
    expect(DEFAULT_LEAD_DAYS.insurance).toBe(30);
  });
});
