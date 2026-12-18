import { describe, expect, it, vi } from "vitest";

vi.mock("@/lib/db", () => ({ db: {}, schema: {} }));
import { buildDossier, DEFAULT_LISTING, type DossierInput } from "@/lib/listing/dossier";
import { dossierFileName, urlLines } from "@/lib/listing/format";
import { isShareExpired, isShareToken, newShareToken, SHARE_LINK_DAYS, shareExpiresAt } from "@/lib/listing/service";
import { MAX_DESCRIPTION, parseListingForm, parsePrice } from "@/lib/listing/validation";
import type { Vehicle } from "@/lib/db/schema";

const vehicle = {
  id: "v1",
  userId: "u1",
  nickname: "Familienauto",
  vehicleType: "pw",
  fuelType: "benzin",
  photoKey: "users/u1/photo.webp",
  plateCanton: "ZH",
  plateNumber: "123456",
  stammnummer: "123.456.789",
  vehicleCategory: "Personenwagen",
  makeModel: "VW Golf 1.5 TSI",
  vin: "WVWZZZAUZLW000001",
  typeApproval: "1VB123",
  bodyType: "Limousine",
  color: "grau",
  seatsTotal: 5,
  seatsFront: 2,
  curbWeightKg: 1320,
  trailerLoadKg: null,
  payloadKg: 480,
  grossWeightKg: 1800,
  trainWeightKg: null,
  firstRegistration: "2021-03-15",
  displacementCcm: 1498,
  lastInspectionDate: null,
  lastInspectionCanton: null,
  nextInspectionDate: null,
  roofLoadKg: 0,
  emissionCode: "D2B",
  powerKw: "110.0",
  powerToWeight: null,
} as unknown as Vehicle;

function input(patch: Partial<DossierInput> = {}): DossierInput {
  return {
    vehicle,
    settings: DEFAULT_LISTING,
    costs: [
      { category: "service", amount: 480, date: "2026-04-02", odometerKm: 41200, note: "Grosser Service" },
      { category: "insurance", amount: 1180, date: "2026-01-05", odometerKm: null, note: null },
      { category: "tires", amount: 90, date: "2025-10-20", odometerKm: 38000, note: "Winterreifen montiert" },
    ],
    fuel: [
      { id: "f1", date: "2026-05-01", odometerKm: 42000, quantity: 40, unit: "l", totalChf: 72, fullTank: true },
      { id: "f2", date: "2026-05-20", odometerKm: 42600, quantity: 36, unit: "l", totalChf: 66, fullTank: true },
    ],
    readings: [
      { date: "2025-10-20", km: 38000 },
      { date: "2026-04-02", km: 41200 },
      { date: "2026-05-01", km: 42000 },
      { date: "2026-05-20", km: 42600 },
    ],
    documents: [
      { category: "inspection", title: "MFK-Bericht 2026", documentDate: "2026-03-10", createdAt: new Date("2026-03-11") },
      { category: "service", title: "Servicerechnung", documentDate: null, createdAt: new Date("2026-04-03T10:00:00Z") },
    ],
    hasPhoto: true,
    today: "2026-12-18",
    ...patch,
  };
}

describe("vehicle dossier", () => {
  it("shows the key facts of a listing", () => {
    const d = buildDossier(input());
    expect(d.title).toBe("VW Golf 1.5 TSI");
    expect(d.keyFacts).toEqual({
      odometerKm: 42600,
      firstRegistration: "2021-03-15",
      powerKw: 110,
      powerPs: 150,
      fuelType: "benzin",
      nextMfk: "2029-03-15", // first check 2026 is past: projected (5 + 3 years)
    });
    expect(d.photo).toBe(true);
  });

  it("hides plate, Stammnummer, VIN and costs by default", () => {
    const d = buildDossier(input());
    const nrs = d.technical.map((t) => t.nr);
    expect(nrs).not.toContain("15");
    expect(nrs).not.toContain("18");
    expect(nrs).not.toContain("23");
    expect(nrs).toEqual(["19", "21", "24", "25", "26", "27", "30", "32", "33", "36", "37", "72", "76"]);
    expect(d.plate).toBeNull();
    expect(d.costs).toBeNull();
    expect(d.history!.services.every((s) => s.amount === null)).toBe(true);
    expect(JSON.stringify(d)).not.toContain("WVWZZZ");
  });

  it("shows identifiers and costs only when switched on", () => {
    const d = buildDossier(input({ settings: { ...DEFAULT_LISTING, showPlate: true, showIdentifiers: true, showCosts: true } }));
    expect(d.technical.find((t) => t.nr === "15")).toEqual({ nr: "15", kind: "text", value: "ZH 123456" });
    expect(d.technical.find((t) => t.nr === "23")).toEqual({ nr: "23", kind: "text", value: "WVWZZZAUZLW000001" });
    expect(d.costs).toEqual({
      since: "2025-12-18",
      total: 1798, // tyres of October 2025 are older than 12 months
      byCategory: [
        { category: "insurance", total: 1180 },
        { category: "service", total: 480 },
        { category: "fuel", total: 138 },
      ],
      perKm: expect.closeTo(1888 / 4600, 5), // all costs over the tracked 4'600 km
    });
    expect(d.history!.services[0].amount).toBe(480);
  });

  it("lists the service history and only documents that prove it", () => {
    const d = buildDossier(
      input({
        documents: [
          ...input().documents,
          { category: "purchase", title: "Kaufvertrag", documentDate: "2021-03-01", createdAt: new Date() },
          { category: "damage", title: "Schadenmeldung", documentDate: "2024-01-01", createdAt: new Date() },
        ],
      }),
    );
    expect(d.history!.services.map((s) => [s.date, s.km, s.note])).toEqual([
      ["2026-04-02", 41200, "Grosser Service"],
      ["2025-10-20", 38000, "Winterreifen montiert"],
    ]);
    expect(d.history!.documents).toEqual([
      { category: "service", title: "Servicerechnung", date: "2026-04-03" },
      { category: "inspection", title: "MFK-Bericht 2026", date: "2026-03-10" },
    ]);
    expect(d.history!.nextMfk).toEqual({ date: "2029-03-15", source: "calculated" });
  });

  it("takes the service book first and lists a linked cost only once", () => {
    const d = buildDossier(
      input({
        settings: { ...DEFAULT_LISTING, showCosts: true },
        costs: [
          { id: "c1", category: "service", amount: 480, date: "2026-04-02", odometerKm: 41200, note: "Grosser Service" },
          { id: "c2", category: "tires", amount: 90, date: "2025-10-20", odometerKm: 38000, note: "Winterreifen montiert" },
        ],
        serviceEntries: [
          { kind: "service", date: "2026-04-02", odometerKm: null, workshop: "Garage Muster AG", work: "Service mit Ölwechsel", costEntryId: "c1" },
          { kind: "repair", date: "2026-06-11", odometerKm: 43100, workshop: " ", work: null, costEntryId: null },
        ],
        tires: [
          { season: "summer", label: "Michelin Pilot Sport 5", size: "225/45 R17", dot: "1224", treadMm: "6.5", treadMeasuredAt: "2026-04-02", mounted: false },
          { season: "winter", label: null, size: "205/55 R16", dot: null, treadMm: null, treadMeasuredAt: null, mounted: true },
        ],
      }),
    );
    expect(d.history!.services).toEqual([
      { date: "2026-06-11", km: 43100, source: "service", category: "repair", note: null, workshop: null, amount: null },
      // km from the linked cost, amount too (costs are switched on)
      { date: "2026-04-02", km: 41200, source: "service", category: "service", note: "Service mit Ölwechsel", workshop: "Garage Muster AG", amount: 480 },
      { date: "2025-10-20", km: 38000, source: "cost", category: "tires", note: "Winterreifen montiert", workshop: null, amount: 90 },
    ]);
    // Fitted set first; storage place and notes are never part of it
    expect(d.history!.tires.map((t) => [t.season, t.mounted, t.treadMm])).toEqual([
      ["winter", true, null],
      ["summer", false, 6.5],
    ]);
    expect(Object.keys(d.history!.tires[0]).sort()).toEqual(["dot", "label", "mounted", "season", "size", "treadMeasuredAt", "treadMm"]);
  });

  it("drops sections the owner switched off", () => {
    const d = buildDossier(
      input({ settings: { ...DEFAULT_LISTING, showPhoto: false, showHistory: false, showOdometer: false, showConsumption: false } }),
    );
    expect(d.photo).toBe(false);
    expect(d.history).toBeNull();
    expect(d.odometer).toBeNull();
    expect(d.keyFacts.odometerKm).toBeNull();
    expect(d.consumption).toBeNull();
  });

  it("computes the consumption from full-tank segments", () => {
    const d = buildDossier(input());
    expect(d.consumption).toHaveLength(1);
    expect(d.consumption![0].unit).toBe("l");
    expect(d.consumption![0].avgPer100).toBeCloseTo(6, 5);
    expect(d.odometer!.at(-1)).toEqual({ date: "2026-05-20", km: 42600 });
  });

  it("takes price, description and contact from the owner", () => {
    const d = buildDossier(
      input({ settings: { ...DEFAULT_LISTING, askingPriceChf: 18900, description: "  Gepflegt, Nichtraucher.  ", contactPhone: "079 123 45 67" } }),
    );
    expect(d.askingPriceChf).toBe(18900);
    expect(d.description).toBe("Gepflegt, Nichtraucher.");
    expect(d.contact).toEqual({ name: null, phone: "079 123 45 67", email: null });
    expect(buildDossier(input()).contact).toBeNull();
  });
});

describe("listing form", () => {
  it("reads asking prices as typed in Switzerland", () => {
    expect(parsePrice("")).toBeNull();
    expect(parsePrice("18900")).toBe(18900);
    expect(parsePrice("18'900")).toBe(18900);
    expect(parsePrice("18’900.–")).toBe(18900);
    expect(parsePrice("18'900.-")).toBe(18900);
    expect(parsePrice("18900.50")).toBe("invalid");
    expect(parsePrice("-5")).toBe("invalid");
    expect(parsePrice("viel")).toBe("invalid");
    expect(parsePrice("20000000")).toBe("invalid");
  });

  it("validates and keeps only the visibility switches that are on", () => {
    const fd = new FormData();
    fd.set("askingPrice", "12'500");
    fd.set("description", "  Erste Hand\r\nServiceheft  ");
    fd.set("contactEmail", "erika@example.ch");
    fd.set("showPhoto", "on");
    fd.set("showIdentifiers", "on");
    const r = parseListingForm(fd);
    expect(r.ok).toBe(true);
    if (!r.ok) return;
    expect(r.settings).toMatchObject({
      askingPriceChf: 12500,
      description: "Erste Hand\nServiceheft",
      contactName: null,
      contactEmail: "erika@example.ch",
      showPhoto: true,
      showIdentifiers: true,
      showHistory: false,
      showCosts: false,
    });

    const bad = new FormData();
    bad.set("askingPrice", "abc");
    bad.set("contactEmail", "kein-mail");
    bad.set("description", "x".repeat(MAX_DESCRIPTION + 1));
    expect(parseListingForm(bad)).toEqual({ ok: false, errors: { price: true, email: true, description: true } });
  });

  it("splits the share URL for the QR card", () => {
    expect(urlLines("veholio.ch/v/abcdefghijklmnopqrstuvwxyz012345")).toEqual(["veholio.ch/v/", "abcdefghijklmnop", "qrstuvwxyz012345"]);
    expect(urlLines("veholio.ch/other")).toEqual(["veholio.ch/other"]);
    expect(dossierFileName("Škoda Octavia RS / 2.0", "Fahrzeugdossier")).toBe("Fahrzeugdossier-Skoda-Octavia-RS-2.0.pdf");
    expect(dossierFileName("", "Dossier-veicolo")).toBe("Dossier-veicolo.pdf");
  });

  it("lets a share link expire after 90 days", () => {
    const created = new Date("2026-01-01T10:00:00Z");
    expect(SHARE_LINK_DAYS).toBe(90);
    expect(shareExpiresAt(created)).toEqual(new Date("2026-04-01T10:00:00Z"));
    expect(isShareExpired(created, new Date("2026-04-01T09:59:59Z"))).toBe(false);
    expect(isShareExpired(created, new Date("2026-04-01T10:00:00Z"))).toBe(true);
    expect(isShareExpired(null)).toBe(true);
  });

  it("makes share tokens that pass the format check", () => {
    const token = newShareToken();
    expect(isShareToken(token)).toBe(true);
    expect(isShareToken("../../etc/passwd")).toBe(false);
    expect(isShareToken(token.slice(1))).toBe(false);
  });
});
