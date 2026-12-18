import { expect, test } from "@playwright/test";
import { registerAndVerify, sql } from "./helpers";

test.describe("Motorfahrzeugsteuer", () => {
  test("Rechner: Zürich, Genf, Übersicht für Tessin und Vorbelegung über die Adresse", async ({ page }) => {
    await page.goto("/de/tools/vehicle-tax");
    const result = page.getByTestId("tax-result");
    await expect(page.locator("#tax-canton")).toHaveValue("ZH");
    await expect(result).toHaveAttribute("data-status", "missing");
    await expect(page.getByTestId("tax-missing")).toContainText("Hubraum (Feld 37)");

    // VW Tiguan TDI (TCS 2026): 1968 cm³, 2160 kg -> CHF 338 in Zurich
    await page.locator("#tax-displacementCcm").fill("1968");
    await page.locator("#tax-grossWeightKg").fill("2160");
    await expect(result).toHaveAttribute("data-status", "ok");
    await expect(page.getByTestId("tax-amount")).toHaveText(/338/);
    await expect(page.getByTestId("tax-note-needEfficiency")).toBeVisible();

    // Label A, 120 g CO2/km, registered this tax year: 80 % rebate
    const year = new Date().getFullYear();
    await page.locator("#tax-co2").fill("120");
    await page.locator("#tax-efficiency").selectOption("A");
    await page.locator("#tax-first").fill(String(year));
    await expect(page.getByTestId("tax-amount")).toHaveText(/68/);
    await expect(page.getByTestId("tax-breakdown")).toContainText("Rabatt Energieeffizienz");

    // Geneva: 120 + 120 g × 0.25
    await page.locator("#tax-canton").selectOption("GE");
    await expect(page.locator("#tax-displacementCcm")).toHaveCount(0);
    await expect(page.getByTestId("tax-amount")).toHaveText(/150/);

    // Ticino is described, not calculated
    await page.locator("#tax-canton").selectOption("TI");
    await expect(result).toHaveAttribute("data-status", "unsupported");
    await expect(page.getByTestId("tax-guide")).toContainText("Tessin besteuert Personenwagen nach Leergewicht und Leistung.");

    // The canton list links into the calculator
    await page.getByTestId("tax-cantons").getByRole("link", { name: /Bern/ }).click();
    await expect(page).toHaveURL(/canton=BE/);
    await expect(page.locator("#tax-canton")).toHaveValue("BE");

    // Prefilled from the address: Tesla Model Y in Aargau -> CHF 411
    await page.goto("/de/tools/vehicle-tax?canton=AG&drive=electric&kg=2543&kw=338");
    await expect(page.getByTestId("tax-amount")).toHaveText(/411/);
    await expect(page.getByTestId("tax-breakdown")).toContainText("auf Leistungsanteil");
  });

  test("Fahrzeugseite: Steuerkarte und Hinweis auf Code 178", async ({ page }) => {
    const { email } = await registerAndVerify(page);
    const [u] = await sql<{ id: string }[]>`select id from "user" where email = ${email}`;
    const [v] = await sql<{ id: string }[]>`
      insert into vehicle (user_id, vehicle_type, plate_canton, plate_number, make_model, fuel_type, displacement_ccm, gross_weight_kg, power_kw, first_registration, raw_fields)
      values (${u.id}, 'pw', 'ZH', '178178', 'VW Tiguan 2.0 TDI', 'diesel', 1968, 2160, 110, '2020-03-01', ${sql.json({ "14": "178 Halterwechsel verboten" })})
      returning id`;
    await page.goto(`/de/app/vehicles/${v.id}`);
    await expect(page.getByTestId("tax-card-amount")).toHaveText(/rund CHF.?338 pro Jahr/);
    await expect(page.getByTestId("code-178")).toContainText("Halterwechsel verboten");

    await page.getByTestId("tax-card-link").click();
    await expect(page).toHaveURL(/tools\/vehicle-tax\?canton=ZH&drive=combustion&ccm=1968&kg=2160&kw=110&first=2020/);
    await expect(page.getByTestId("tax-amount")).toHaveText(/338/);

    await page.goto("/de/guide/field/14");
    await expect(page.getByTestId("code-178-guide")).toContainText("Code 178: Halterwechsel verboten");
  });
});
