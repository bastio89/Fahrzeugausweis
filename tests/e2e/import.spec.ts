import { expect, test } from "@playwright/test";
import { registerAndVerify, sql } from "./helpers";

test("CSV-Import: Vorschau, Duplikate, fehlerhafte Zeilen und Excel-Kodierung", async ({ page }) => {
  const { email } = await registerAndVerify(page);
  const [u] = await sql<{ id: string }[]>`select id from "user" where email = ${email}`;
  const [v] = await sql<{ id: string }[]>`
    insert into vehicle (user_id, vehicle_type, plate_canton, plate_number, make_model, fuel_type)
    values (${u.id}, 'pw', 'BE', '654321', 'Skoda Octavia', 'benzin') returning id`;
  // Already stored: the same refuelling must not be imported twice
  await sql`insert into fuel_entry (user_id, vehicle_id, date, quantity, unit, total_chf, odometer_km, full_tank)
    values (${u.id}, ${v.id}, '2026-04-02', 40, 'l', 76, 85100, true)`;

  await page.goto(`/de/app/vehicles/${v.id}/costs`);
  await page.getByRole("link", { name: "CSV importieren" }).click();
  await expect(page).toHaveURL(/\/import$/);

  const csv = [
    "Datum;Kilometerstand;Menge;Gesamtkosten;Notiz",
    "14.03.2026;84'500;42,5;80,75;Shell",
    "02.04.2026;85'100;40;76.00;",
    "20.03.2026;;30;55.20;Ausland",
    "kein Datum;85000;10;20;",
  ].join("\r\n");
  await page.getByTestId("import-file").setInputFiles({ name: "tanken.csv", mimeType: "text/csv", buffer: Buffer.from(csv, "utf8") });
  await expect(page.locator("#map-odometerKm")).toHaveValue("1");
  await expect(page.getByTestId("import-summary")).toHaveText("2 Tankbuch, 1 Kosten, 1 fehlerhaft");
  await expect(page.locator('[data-testid="import-row"][data-ok="false"]')).toContainText("Prüfen: Datum");
  await page.getByTestId("import-submit").click();
  await expect(page.getByTestId("import-result")).toContainText(
    "Importiert: 1 im Tankbuch, 1 bei den Kosten. 1 schon vorhandene übersprungen. 1 fehlerhafte Zeilen übersprungen.",
  );
  const fuel = await sql<{ date: string; total_chf: string; odometer_km: number }[]>`
    select to_char(date, 'YYYY-MM-DD') as date, total_chf, odometer_km from fuel_entry where vehicle_id = ${v.id} order by date`;
  expect(fuel).toEqual([
    { date: "2026-03-14", total_chf: "80.75", odometer_km: 84500 },
    { date: "2026-04-02", total_chf: "76.00", odometer_km: 85100 },
  ]);

  // Excel on Windows writes Windows-1252
  const latin1 = Buffer.from("Datum,Betrag,Kategorie,Bemerkung\r\n05.05.2026,12.50,Parkgebühr,Zürich HB\r\n", "latin1");
  await page.getByTestId("import-file").setInputFiles({ name: "excel.csv", mimeType: "text/csv", buffer: latin1 });
  await expect(page.getByTestId("import-summary")).toHaveText("0 Tankbuch, 1 Kosten, 0 fehlerhaft");
  await expect(page.getByTestId("import-row")).toContainText("Parkieren");
  await page.getByTestId("import-submit").click();
  await expect(page.getByTestId("import-result")).toContainText("Importiert: 0 im Tankbuch, 1 bei den Kosten.");
  const costs = await sql<{ category: string; note: string }[]>`select category, note from cost_entry where vehicle_id = ${v.id} order by date`;
  expect(costs).toEqual([
    { category: "fuel", note: "Ausland" },
    { category: "parking", note: "Zürich HB" },
  ]);
});
