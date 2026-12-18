import { describe, expect, it } from "vitest";
import { buildDossier, cleanNote, isShareToken, linkExpiry, MAX_NOTE_LENGTH, SHARE_LINK_DAYS } from "@/lib/dossier/build";
import type { schema } from "@/lib/db";

type VehicleRow = typeof schema.vehicle.$inferSelect;

function vehicle(over: Partial<VehicleRow> = {}): VehicleRow {
  const now = new Date("2026-12-18T10:00:00Z");
  return {
    id: "00000000-0000-4000-8000-000000000001",
    userId: "u1",
    nickname: "Familienauto",
    vehicleType: "pw",
    fuelType: "benzin",
    photoKey: null,
    photoSizeBytes: 0,
    plateCanton: "ZH",
    plateNumber: "123456",
    specialUse: null,
    stammnummer: "123.456.789",
    vehicleCategory: "Personenwagen",
    makeModel: "VW Golf 1.5 TSI",
    vin: "WVWZZZAUZLW000001",
    typeApproval: "1VA123",
    bodyType: "Limousine",
    color: "grau",
    seatsTotal: 5,
    seatsFront: 2,
    curbWeightKg: 1320,
    trailerLoadKg: 1500,
    payloadKg: null,
    grossWeightKg: 1880,
    trainWeightKg: null,
    firstRegistration: "2020-03-14",
    displacementCcm: 1498,
    issueCanton: "ZH",
    issueDate: "2020-03-14",
    lastInspectionDate: "2024-04-02",
    lastInspectionCanton: "ZH",
    roofLoadKg: null,
    emissionCode: "EURO 6D",
    powerKw: "110.0",
    powerToWeight: null,
    registrationSource: "manual",
    registrationVerifiedAt: null,
    rawFields: { "14": "178 Halterwechsel verboten" },
    nextInspectionDate: null,
    insuranceRenewalDate: "2027-12-31",
    insuranceNoticeMonths: 3,
    leasingStartDate: null,
    leasingEndDate: null,
    leasingKmPerYear: null,
    leasingStartKm: null,
    leasingExcessChfPerKm: null,
    insuranceCompany: "Muster Versicherung",
    insuranceCoverage: "full",
    insurancePremiumChf: "1180.40",
    createdAt: now,
    updatedAt: now,
    ...over,
  };
}

const input = {
  odometer: { km: 84500, date: "2026-11-30" },
  services: [{ date: "2026-05-02", kind: "service", odometerKm: 80000, workshop: "Garage Muster AG", work: "Ölwechsel" }],
  tires: [
    { season: "winter", label: "Michelin Alpin 6", size: "205/55 R16", dot: "2321", treadMm: "5.5", treadMeasuredAt: "2026-10-20", mounted: true },
  ],
  today: "2026-12-18",
};

describe("sale dossier", () => {
  it("never contains the plate, holder, insurance or leasing data", () => {
    const d = buildDossier(vehicle(), input, { showIdentifiers: true });
    const json = JSON.stringify(d);
    for (const secret of ["123456", "Muster Versicherung", "1180", "2027-12-31", "Familienauto"]) {
      expect(json).not.toContain(secret);
    }
    expect(d.fields.map((f) => f.nr)).not.toContain("15");
  });

  it("hides Stammnummer and VIN unless the owner opts in", () => {
    const hidden = buildDossier(vehicle(), input, { showIdentifiers: false });
    expect(JSON.stringify(hidden)).not.toContain("123.456.789");
    expect(JSON.stringify(hidden)).not.toContain("WVWZZZ");
    const shown = buildDossier(vehicle(), input, { showIdentifiers: true });
    expect(shown.fields.find((f) => f.nr === "18")?.value).toBe("123.456.789");
    expect(shown.fields.find((f) => f.nr === "23")?.value).toBe("WVWZZZAUZLW000001");
  });

  it("keeps the registration fields in order and leaves out empty ones", () => {
    const d = buildDossier(vehicle({ color: null }), input, { showIdentifiers: false });
    const nrs = d.fields.map((f) => f.nr);
    expect(nrs[0]).toBe("21");
    expect(nrs).not.toContain("26");
    expect(d.fields.find((f) => f.nr === "37")?.value).toBe("1498");
    expect(d.fields.find((f) => f.nr === "39")?.value).toBe("ZH 02.04.2024");
    expect(d.powerKw).toBe(110);
  });

  it("copies only what the service book and tyres need, and flags code 178 for the owner", () => {
    const d = buildDossier(
      vehicle(),
      { ...input, services: [{ ...input.services[0], amountChf: 486.35 } as (typeof input.services)[number]] },
      { showIdentifiers: false },
    );
    expect(d.services[0]).toEqual(input.services[0]);
    expect(JSON.stringify(d)).not.toContain("486.35");
    expect(d.tires[0].mounted).toBe(true);
    expect(d.ownerChangeBan).toBe(true);
    expect(buildDossier(vehicle({ rawFields: null }), input, { showIdentifiers: false }).ownerChangeBan).toBe(false);
  });

  it("computes the next MFK from the vehicle", () => {
    const d = buildDossier(vehicle(), input, { showIdentifiers: false });
    expect(d.nextMfk).toMatchObject({ source: "calculated", basis: "lastInspection" });
    const aufgebot = buildDossier(vehicle({ nextInspectionDate: "2027-03-31" }), input, { showIdentifiers: false });
    expect(aufgebot.nextMfk).toEqual({ source: "aufgebot", dueDate: "2027-03-31" });
  });

  it("cleans the owner's note", () => {
    expect(cleanNote("  Preis CHF 14'500\r\nProbefahrt möglich  ")).toBe("Preis CHF 14'500\nProbefahrt möglich");
    expect(cleanNote("   ")).toBeNull();
    expect(cleanNote(null)).toBeNull();
    expect(cleanNote("x".repeat(MAX_NOTE_LENGTH + 50))).toHaveLength(MAX_NOTE_LENGTH);
  });

  it("checks token shape and expiry", () => {
    expect(isShareToken("A".repeat(43))).toBe(true);
    expect(isShareToken("A".repeat(42))).toBe(false);
    expect(isShareToken("../../etc/passwd")).toBe(false);
    const now = new Date("2026-12-18T10:00:00Z");
    expect(linkExpiry(now).getTime() - now.getTime()).toBe(SHARE_LINK_DAYS * 86_400_000);
  });
});
