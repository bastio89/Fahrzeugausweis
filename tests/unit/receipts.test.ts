import { describe, expect, it } from "vitest";
import { parseReceiptText } from "@/lib/receipts/parse";
import { fieldsToCheck, judgeReceipt, mergeReceipts, normalizeReceipt, receiptCorrections, receiptFormValues, EMPTY_RECEIPT } from "@/lib/receipts/fields";
import { parseReceiptPayload, receiptJsonSchema, toReceiptReading } from "@/lib/receipts/schema";

const TODAY = "2026-12-18";

const SHELL_DE = `SHELL
Tankstelle Zürich-Altstetten
Badenerstrasse 600
8048 Zürich
MWST-Nr. CHE-123.456.789 MWST
Datum: 12.12.2026 Zeit: 14:32
Säule 3 Bleifrei 95
45.23 l x 1.889 CHF/l
Total CHF 85.44
MWST 8.1% CHF 6.40
Bezahlt Maestro 85.44
Vielen Dank für Ihren Besuch`;

const MIGROL_FR = `Migrol Service
Route de Lausanne 12
1180 Rolle
Date 03/11/2026 08:15
Pompe 5 Diesel
Litres 52,10
Prix/l 1,959
TOTAL CHF 102,06
TVA 8,1% incl. 7,65
Carte VISA 102,06`;

const ENI_IT = `ENI
Via Cantonale 4
6900 Lugano
Data 28.10.26
Colonna 2 Benzina senza piombo 95
Litri 38.50 Prezzo/l 1.849
TOTALE CHF 71.19
IVA 8.1% 5.33`;

const GARAGE_DE = `Garage Muster AG
Hauptstrasse 1, 3000 Bern
Rechnung Nr. 2026-0123
Rechnungsdatum 05.12.2026
Zahlbar bis 04.01.2027
Fahrzeug BE 123456, Kilometerstand: 45'210 km
Service nach Herstellervorgabe 30'000 km
Arbeitszeit 2.5 h 312.50
Ersatzteile 137.95
Zwischentotal 450.45
Total exkl. MWST 450.45
MWST 8.1% 36.49
Total inkl. MWST CHF 486.94`;

const TIRES_FR = `Pneus Express SA
Facture 8812
Date: 20.11.2026
Changement de pneus hiver 4x 80.00
Montant total TTC CHF 1'085.40`;

const CHARGING = `IONITY
Ladevorgang abgeschlossen
Datum 01.12.2026
Energie 32.5 kWh
Preis/kWh 0.59
Total CHF 19.18`;

describe("Beleg-Parser", () => {
  it("liest eine Tankquittung (DE)", () => {
    const { fields, confidence } = parseReceiptText(SHELL_DE, TODAY);
    expect(fields).toMatchObject({
      kind: "fuel",
      date: "2026-12-12",
      total: 85.44,
      currency: "CHF",
      quantity: 45.23,
      unit: "l",
      pricePerUnit: 1.889,
      vendor: "Shell",
      category: "fuel",
    });
    expect(confidence.total).toBeGreaterThanOrEqual(0.95);
    expect(judgeReceipt(fields, confidence).sufficient).toBe(true);
  });

  it("liest eine Tankquittung (FR) mit Komma", () => {
    const { fields } = parseReceiptText(MIGROL_FR, TODAY);
    expect(fields).toMatchObject({ kind: "fuel", date: "2026-11-03", total: 102.06, quantity: 52.1, unit: "l", pricePerUnit: 1.959, vendor: "Migrol" });
  });

  it("liest eine Tankquittung (IT) mit zweistelligem Jahr", () => {
    const { fields } = parseReceiptText(ENI_IT, TODAY);
    expect(fields).toMatchObject({ kind: "fuel", date: "2026-10-28", total: 71.19, quantity: 38.5, vendor: "Eni" });
  });

  it("liest eine Werkstattrechnung: Total inkl. MWST, nicht das Fälligkeitsdatum", () => {
    const { fields, confidence } = parseReceiptText(GARAGE_DE, TODAY);
    expect(fields).toMatchObject({
      kind: "cost",
      date: "2026-12-05",
      total: 486.94,
      category: "service",
      odometerKm: 45210,
      vendor: "Garage Muster AG",
      quantity: null,
    });
    expect(judgeReceipt(fields, confidence).sufficient).toBe(true);
  });

  it("erkennt Reifen und Tausendertrennzeichen", () => {
    const { fields } = parseReceiptText(TIRES_FR, TODAY);
    expect(fields).toMatchObject({ kind: "cost", date: "2026-11-20", total: 1085.4, category: "tires" });
  });

  it("liest einen Ladebeleg in kWh", () => {
    const { fields } = parseReceiptText(CHARGING, TODAY);
    expect(fields).toMatchObject({ kind: "fuel", quantity: 32.5, unit: "kwh", total: 19.18, vendor: "Ionity" });
  });

  it("rechnet die fehlende Menge aus Preis und Total", () => {
    const { fields, confidence } = parseReceiptText("Tankstelle\nDatum 10.12.2026\nDiesel Preis/l 1.950\nTotal CHF 97.50", TODAY);
    expect(fields.quantity).toBe(50);
    expect(confidence.quantity).toBeLessThan(0.8);
  });

  it("erkennt Liter, wenn das kleine l als 1, I oder | gelesen wird", () => {
    for (const misread of ["1", "I", "|"]) {
      const text = SHELL_DE.replace("45.23 l x 1.889 CHF/l", `45.23 ${misread} x 1.889 CHF/${misread}`);
      const r = parseReceiptText(text, TODAY);
      expect(r).toEqual(parseReceiptText(SHELL_DE, TODAY));
      expect(judgeReceipt(r.fields, r.confidence).sufficient).toBe(true);
    }
    const only = (line: string) => parseReceiptText(`Tankstelle\n${line}`, TODAY).fields;
    expect(only("45.23 1 x 1.89 CHF/1")).toMatchObject({ quantity: 45.23, unit: "l", pricePerUnit: 1.89 });
    expect(only("Diesel 1.959/1")).toMatchObject({ pricePerUnit: 1.959 });
  });

  it("hält Stückzahlen und MWST-Codes nicht für Liter", () => {
    const only = (line: string) => parseReceiptText(`Tankstelle\n${line}`, TODAY).fields;
    expect(only("Scheibenreiniger 25.00 1 x 25.00").quantity).toBeNull();
    expect(only("Total CHF 85.44 1")).toMatchObject({ total: 85.44, quantity: null });
    expect(only("Beleg 12.12.2026/1 Kasse 1").pricePerUnit).toBeNull();
  });

  it("verwirft Daten in der Zukunft und unsinnige Werte", () => {
    const { fields } = parseReceiptText("Datum 24.12.2027\nTotal CHF 50.00", TODAY);
    expect(fields.date).toBeNull();
    const verdict = judgeReceipt(fields, {});
    expect(verdict.sufficient).toBe(false);
    expect(verdict.missing).toEqual(expect.arrayContaining(["kind", "date"]));
  });

  it("markiert Belege in Euro", () => {
    const { fields, confidence } = parseReceiptText("ARAL\nDatum 01.12.2026\n40.00 l Super\nSumme EUR 72.40", TODAY);
    expect(fields.currency).toBe("EUR");
    expect(judgeReceipt(fields, confidence).sufficient).toBe(false);
  });

  it("liefert für unlesbaren Text nichts", () => {
    const { fields } = parseReceiptText("~~ ## ..\n\n", TODAY);
    expect(fields).toEqual(EMPTY_RECEIPT);
  });
});

describe("Beleg-Felder", () => {
  it("normalisiert KI-Antworten", () => {
    const f = normalizeReceipt(
      { kind: "fuel", date: "2026-02-30", total: "85.44", currency: "chf", quantity: 45.234, unit: "L", pricePerUnit: "1.889", vendor: "  Shell  ", category: "nope", odometerKm: 12.5 },
      TODAY,
    );
    expect(f).toEqual({ kind: "fuel", date: null, total: 85.44, currency: "CHF", quantity: 45.23, unit: "l", pricePerUnit: 1.889, vendor: "Shell", category: null, odometerKm: null });
  });

  it("füllt Lücken aus dem zweiten Ergebnis", () => {
    const a = { fields: { ...EMPTY_RECEIPT, kind: "fuel" as const, total: 80 }, confidence: { total: 0.9 } };
    const b = { fields: { ...EMPTY_RECEIPT, total: 70, date: "2026-12-01" }, confidence: { total: 0.5, date: 0.8 } };
    expect(mergeReceipts(a, b)).toEqual({ fields: { ...EMPTY_RECEIPT, kind: "fuel", total: 80, date: "2026-12-01" }, confidence: { total: 0.9, date: 0.8 } });
  });

  it("belegt die Formulare vor und zeigt zu prüfende Felder", () => {
    const { fields, confidence } = parseReceiptText(SHELL_DE, TODAY);
    const v = receiptFormValues(fields);
    expect(v.fuel).toMatchObject({ date: "2026-12-12", quantity: "45.23", unit: "l", totalChf: "85.44", note: "Shell" });
    expect(v.cost).toMatchObject({ category: "fuel", amount: "85.44" });
    expect(fieldsToCheck(fields, confidence, "fuel")).toEqual([]);
    expect(fieldsToCheck({ ...fields, date: null }, confidence, "fuel")).toEqual(["date"]);
  });

  it("zählt Korrekturen", () => {
    const { fields } = parseReceiptText(SHELL_DE, TODAY);
    expect(receiptCorrections(fields, { kind: "fuel", date: "2026-12-12", total: 85.44, quantity: 45.23, unit: "l" })).toEqual([]);
    expect(receiptCorrections(fields, { kind: "cost", date: "2026-12-11", total: 85.44, category: "fuel" })).toEqual(["kind", "date"]);
  });
});

describe("Beleg: KI-Antwort und Browser-Daten", () => {
  it("liest die KI-Antwort und bildet Ladebelege auf das Tankbuch ab", () => {
    const r = toReceiptReading(
      { isReceipt: "true", kind: "charging", date: "2026-12-01", total: "19.18", currency: "CHF", quantity: 32.5, unit: "kWh", pricePerUnit: 0.59, vendor: "Ionity", category: "other", odometerKm: null, confidence: { total: 97, date: 0.9 } },
      TODAY,
    );
    expect(r.isReceipt).toBe(true);
    expect(r.fields).toMatchObject({ kind: "fuel", unit: "kwh", total: 19.18, category: "fuel" });
    expect(r.confidence).toMatchObject({ total: 0.97, date: 0.9, kind: 0.9 });
    expect(toReceiptReading({ isReceipt: false, total: 12 }, TODAY)).toEqual({ isReceipt: false, fields: EMPTY_RECEIPT, confidence: {} });
    expect(() => toReceiptReading({ kind: "fuel" }, TODAY)).toThrow();
  });

  it("hat ein striktes JSON-Schema", () => {
    const schema = receiptJsonSchema();
    expect(schema.required).toEqual(Object.keys(schema.properties));
    expect(schema.additionalProperties).toBe(false);
  });

  it("nimmt vom Browser nur bekannte, plausible Werte an", () => {
    const payload = JSON.stringify({
      fields: { kind: "fuel", date: "2026-12-12", total: 85.44, quantity: "45.23", unit: "l", holder: "Erika Muster", vendor: "Shell" },
      confidence: { total: 0.95, holder: 1 },
      ms: 1200,
      lang: "deu",
    });
    const p = parseReceiptPayload(payload, TODAY);
    expect(p?.fields).toMatchObject({ kind: "fuel", total: 85.44, quantity: 45.23, vendor: "Shell" });
    expect(p?.fields).not.toHaveProperty("holder");
    expect(p?.confidence).toEqual({ total: 0.95 });
    expect(parseReceiptPayload("{nope", TODAY)).toBeNull();
    expect(parseReceiptPayload(JSON.stringify({ fields: { total: "x".repeat(300) } }), TODAY)).toBeNull();
    expect(parseReceiptPayload("x".repeat(6000), TODAY)).toBeNull();
  });
});
