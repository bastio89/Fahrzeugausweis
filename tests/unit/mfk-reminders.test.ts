import { describe, expect, it } from "vitest";
import { calculateNextMfk } from "@/lib/mfk";
import {
  advanceDueDate,
  dueState,
  nextInsuranceNoticeDate,
  nextTireChangeDate,
  nextVignetteDueDate,
  shouldNotify,
} from "@/lib/reminders/schedule";

describe("MFK", () => {
  it("uses the Aufgebot date when present", () => {
    expect(
      calculateNextMfk({ vehicleType: "pw", firstRegistration: "2019-03-15", lastInspectionDate: null, nextInspectionDate: "2025-01-10" }),
    ).toEqual({ source: "aufgebot", dueDate: "2025-01-10" });
  });

  it("first check 5 years after first registration", () => {
    expect(
      calculateNextMfk({ vehicleType: "pw", firstRegistration: "2019-03-15", lastInspectionDate: null }, "2023-01-01"),
    ).toEqual({
      source: "calculated",
      dueDate: "2024-03-15",
      basis: "firstRegistration",
    });
  });

  it("treats an inspection right at registration as initial approval", () => {
    const r = calculateNextMfk(
      { vehicleType: "pw", firstRegistration: "2019-03-15", lastInspectionDate: "2019-03-10" },
      "2023-01-01",
    );
    expect(r).toMatchObject({ dueDate: "2024-03-15" });
  });

  it("projects forward when the first check is already past and no check is known", () => {
    const input = { vehicleType: "pw", firstRegistration: "2019-03-15", lastInspectionDate: null };
    // 5 years -> 2024, +3 -> 2027
    expect(calculateNextMfk(input, "2026-12-16")).toEqual({ source: "calculated", dueDate: "2027-03-15", basis: "projected" });
    // +2 -> 2029
    expect(calculateNextMfk(input, "2027-03-16")).toMatchObject({ dueDate: "2029-03-15", basis: "projected" });
    // A known last inspection is never projected, even when overdue
    expect(
      calculateNextMfk({ ...input, lastInspectionDate: "2020-06-01", firstRegistration: "2010-01-01" }, "2026-12-16"),
    ).toMatchObject({ dueDate: "2022-06-01", basis: "lastInspection" });
  });

  it("second check 3 years after the first, then every 2 years", () => {
    expect(calculateNextMfk({ vehicleType: "pw", firstRegistration: "2019-03-15", lastInspectionDate: "2024-04-02" })).toMatchObject({
      dueDate: "2027-04-02",
    });
    expect(calculateNextMfk({ vehicleType: "pw", firstRegistration: "2010-03-15", lastInspectionDate: "2023-05-20" })).toMatchObject({
      dueDate: "2025-05-20",
    });
  });

  it("does not guess for unsupported vehicle types", () => {
    expect(calculateNextMfk({ vehicleType: "anhaenger", firstRegistration: "2019-03-15", lastInspectionDate: null })).toEqual({
      source: "unknown",
      reason: "unsupportedType",
    });
  });
});

describe("reminder schedule", () => {
  it("vignette due on 31 January", () => {
    expect(nextVignetteDueDate("2026-12-16")).toBe("2027-01-31");
    expect(nextVignetteDueDate("2027-01-15")).toBe("2027-01-31");
    expect(nextVignetteDueDate("2027-02-01")).toBe("2028-01-31");
  });

  it("tyre change von O bis O", () => {
    expect(nextTireChangeDate("2026-12-16")).toBe("2027-04-15");
    expect(nextTireChangeDate("2026-05-01")).toBe("2026-10-15");
  });

  it("insurance notice date rolls forward", () => {
    expect(nextInsuranceNoticeDate("2026-01-01", 3, "2026-12-16")).toBe("2027-10-01");
    expect(nextInsuranceNoticeDate("2027-12-31", 3, "2026-12-16")).toBe("2027-09-30");
  });

  it("advances repeating reminders", () => {
    expect(advanceDueDate("2027-01-31", "yearly")).toBe("2028-01-31");
    expect(advanceDueDate("2026-10-15", "semiannual")).toBe("2027-04-15");
    expect(advanceDueDate("2026-10-15", "none")).toBeNull();
  });

  it("notifies once inside the lead window", () => {
    const r = { status: "open", dueDate: "2027-01-31", leadDays: 45, notifiedForDueDate: null };
    expect(shouldNotify(r, "2026-12-10")).toBe(false);
    expect(shouldNotify(r, "2026-12-17")).toBe(true);
    expect(shouldNotify({ ...r, notifiedForDueDate: "2027-01-31" }, "2026-12-17")).toBe(false);
    expect(shouldNotify({ ...r, status: "done" }, "2026-12-17")).toBe(false);
  });

  it("computes due states", () => {
    expect(dueState("2026-12-01", "open", "2026-12-16")).toBe("overdue");
    expect(dueState("2027-01-05", "open", "2026-12-16")).toBe("soon");
    expect(dueState("2027-06-05", "open", "2026-12-16")).toBe("upcoming");
  });
});
