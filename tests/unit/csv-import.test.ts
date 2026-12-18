import { describe, expect, it } from "vitest";
import { buildRows, categoryFrom, entryKey, guessMapping, parseCsv, parseDateLoose } from "@/lib/import/csv";
import { toCsv } from "@/lib/csv";

const TODAY = "2026-12-18";

describe("CSV lesen", () => {
  it("erkennt Trennzeichen, Anführungszeichen, BOM und Zeilenumbrüche", () => {
    expect(parseCsv('\uFEFFa;b;c\r\n1;"x;y";"say ""hi"""\r\n\r\n2;;3')).toEqual([
      ["a", "b", "c"],
      ["1", "x;y", 'say "hi"'],
      ["2", "", "3"],
    ]);
    expect(parseCsv("a\tb\n1\t2\n")).toEqual([["a", "b"], ["1", "2"]]);
    expect(parseCsv('date,note\n2026-01-01,"zwei\nZeilen"')).toEqual([["date", "note"], ["2026-01-01", "zwei\nZeilen"]]);
  });

  it("liest Schweizer und ISO-Daten", () => {
    expect(parseDateLoose("14.03.2026")).toBe("2026-03-14");
    expect(parseDateLoose("1.3.26")).toBe("2026-03-01");
    expect(parseDateLoose("2026-03-14T10:00:00Z")).toBe("2026-03-14");
    expect(parseDateLoose("31.02.2026")).toBeNull();
    expect(parseDateLoose("gestern")).toBeNull();
  });

  it("ordnet Spalten nach Namen zu, auch auf Französisch und mit Einheit im Namen", () => {
    expect(guessMapping(["Datum", "Kilometerstand (km)", "Menge (l)", "Gesamtkosten", "Notiz"])).toMatchObject({
      date: 0,
      odometerKm: 1,
      quantity: 2,
      amount: 3,
      note: 4,
      category: null,
    });
    expect(guessMapping(["Date", "Catégorie", "Montant", "Kilométrage"])).toMatchObject({ date: 0, category: 1, amount: 2, odometerKm: 3 });
  });

  it("übersetzt Kategorien", () => {
    expect(categoryFrom("Versicherung")).toBe("insurance");
    expect(categoryFrom("Parkhaus Bahnhof")).toBe("parking");
    expect(categoryFrom("tires")).toBe("tires");
    expect(categoryFrom("Pneus hiver")).toBe("tires");
    expect(categoryFrom("Geschenk")).toBe("other");
  });
});

describe("Einträge bilden", () => {
  it("liest den eigenen Export wieder ein", () => {
    const csv = toCsv(
      [
        { type: "cost", vehicle: "Golf", date: "2026-01-20", category: "insurance", amount_chf: "1180.40", quantity: "", unit: "", odometer_km: null, note: "Police" },
        { type: "fuel", vehicle: "Golf", date: "2026-01-25", category: "fuel", amount_chf: "73.15", quantity: "38.50", unit: "l", odometer_km: 100650, note: null },
      ],
      ["type", "vehicle", "date", "category", "amount_chf", "quantity", "unit", "odometer_km", "note"],
    );
    const table = parseCsv(csv);
    const rows = buildRows(table, guessMapping(table[0]), "auto", TODAY);
    expect(rows).toEqual([
      { line: 2, kind: "cost", ok: true, data: { category: "insurance", amountChf: "1180.40", date: "2026-01-20", odometerKm: null, note: "Police" } },
      { line: 3, kind: "fuel", ok: true, data: { date: "2026-01-25", quantity: "38.50", unit: "l", totalChf: "73.15", odometerKm: 100650, fullTank: true, note: null } },
    ]);
  });

  it("Tankliste mit Semikolon, Apostroph und Komma; ohne Kilometer wird ein Tankbeleg zu Kosten", () => {
    const table = parseCsv("Datum;Kilometerstand;Menge;Gesamtkosten;Voll\n14.03.2026;84'500;42,5;80,75;nein\n20.03.2026;;30;55.20;\n21.03.2026;84900.0;0;10;");
    const rows = buildRows(table, guessMapping(table[0]), "auto", TODAY);
    expect(rows[0]).toEqual({ line: 2, kind: "fuel", ok: true, data: { date: "2026-03-14", quantity: "42.50", unit: "l", totalChf: "80.75", odometerKm: 84500, fullTank: false, note: null } });
    expect(rows[1]).toMatchObject({ kind: "cost", ok: true, data: { category: "fuel", amountChf: "55.20" } });
    expect(rows[2]).toEqual({ line: 4, kind: "fuel", ok: false, errors: ["quantity"] });
  });

  it("meldet fehlerhafte Zeilen, ohne die anderen zu verwerfen", () => {
    const table = parseCsv("date,amount,category\n2026-02-01,120,Parking\nkein Datum,50,Waschen\n2026-02-03,,Service");
    const rows = buildRows(table, guessMapping(table[0]), "cost", TODAY);
    expect(rows.map((r) => [r.ok, r.ok ? r.kind : r.errors])).toEqual([
      [true, "cost"],
      [false, ["date"]],
      [false, ["amount"]],
    ]);
  });

  it("erkennt bereits gespeicherte Einträge", () => {
    expect(entryKey({ kind: "fuel", date: "2026-01-25", amount: "73.1", km: 100650 })).toBe(entryKey({ kind: "fuel", date: "2026-01-25", amount: "73.10", km: 100650 }));
  });
});
