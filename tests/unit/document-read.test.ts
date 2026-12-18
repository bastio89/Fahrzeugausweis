import { describe, expect, it } from "vitest";
import { docJsonSchema, hasValues, toDocReadResult } from "@/lib/scan/documents";
import { formValuesFor } from "@/lib/scan/document-fill";
import { MOCK_READINGS } from "@/lib/scan/document-reader";

describe("Antworten der KI prüfen", () => {
  it("übernimmt gültige Werte und rundet Beträge", () => {
    const r = toDocReadResult("receipt", { isDocument: true, data: { ...MOCK_READINGS.invoice, totalChf: 486.349, vendor: "  Garage   Muster AG " } });
    expect(r.isDocument).toBe(true);
    expect(r.reading).toEqual({ kind: "receipt", data: { ...MOCK_READINGS.invoice, vendor: "Garage Muster AG", totalChf: 486.35 } });
  });

  it("setzt Unplausibles auf null statt die ganze Antwort zu verwerfen", () => {
    const r = toDocReadResult("receipt", {
      isDocument: true,
      data: { type: "fuel-ish", vendor: "", date: "2026-02-30", totalChf: -5, quantity: 42.5, unit: "gal", odometerKm: 12.5, description: null },
    });
    expect(r.reading.data).toEqual({ type: null, vendor: null, date: null, totalChf: null, quantity: 42.5, unit: null, odometerKm: null, description: null });
  });

  it("füllt fehlende Felder mit null und erkennt leere Antworten", () => {
    const r = toDocReadResult("policy", { isDocument: false, data: null });
    expect(r.reading.data).toEqual({ insurer: null, coverage: null, premiumChf: null, renewalDate: null, noticeMonths: null });
    expect(hasValues(r.reading)).toBe(false);
    expect(hasValues(toDocReadResult("mfkNotice", { isDocument: true, data: { deadlineDate: "2027-03-31" } }).reading)).toBe(true);
  });

  it("verwirft Antworten ohne isDocument", () => {
    expect(() => toDocReadResult("policy", { data: {} })).toThrow();
  });

  it("das JSON-Schema verlangt jedes Feld (strict)", () => {
    for (const kind of ["receipt", "policy", "mfkNotice"] as const) {
      const s = docJsonSchema(kind);
      const data = s.properties.data;
      expect(data.required).toEqual(Object.keys(data.properties));
      expect(data.additionalProperties).toBe(false);
    }
  });
});

describe("Werte ins Formular übernehmen", () => {
  const invoice = toDocReadResult("receipt", { isDocument: true, data: MOCK_READINGS.invoice }).reading;
  const fuel = toDocReadResult("receipt", { isDocument: true, data: MOCK_READINGS.fuel }).reading;

  it("Rechnung der Garage für Kosten und Servicebuch", () => {
    expect(formValuesFor("cost", invoice)).toEqual({
      category: "service",
      amount: "486.35",
      date: "2026-03-14",
      odometerKm: "84500",
      note: "Garage Muster AG – Jahresservice mit Ölwechsel",
    });
    expect(formValuesFor("service", invoice)).toEqual({
      kind: "service",
      date: "2026-03-14",
      odometerKm: "84500",
      amount: "486.35",
      workshop: "Garage Muster AG",
      work: "Jahresservice mit Ölwechsel",
    });
  });

  it("Tankquittung fürs Tankbuch; ohne Kilometer bleibt das Feld leer", () => {
    expect(formValuesFor("fuel", fuel)).toEqual({ date: "2026-03-14", quantity: "42.5", unit: "l", totalChf: "80.75", note: "Tankstelle Muster" });
    expect(formValuesFor("cost", fuel)).toMatchObject({ category: "fuel", amount: "80.75" });
  });

  it("Police und MFK-Aufgebot", () => {
    const policy = toDocReadResult("policy", { isDocument: true, data: MOCK_READINGS.policy }).reading;
    expect(formValuesFor("insurance", policy)).toEqual({
      insuranceCompany: "Muster Versicherung AG",
      insuranceCoverage: "full",
      insurancePremiumChf: "1180.40",
      insuranceRenewalDate: "2027-12-31",
      insuranceNoticeMonths: "3",
    });
    const notice = toDocReadResult("mfkNotice", { isDocument: true, data: MOCK_READINGS.mfkNotice }).reading;
    expect(formValuesFor("mfk", notice)).toEqual({ nextInspectionDate: "2027-02-15" });
    const deadlineOnly = toDocReadResult("mfkNotice", { isDocument: true, data: { deadlineDate: "2027-03-31" } }).reading;
    expect(formValuesFor("mfk", deadlineOnly)).toEqual({ nextInspectionDate: "2027-03-31" });
    // A reading of another kind fills nothing
    expect(formValuesFor("insurance", notice)).toEqual({});
  });
});
