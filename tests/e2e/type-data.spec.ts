import { expect, test } from "@playwright/test";
import { registerAndVerify, sql } from "./helpers";

// The test server runs with TYPE_DATA_SOURCE=mock: every 3rd generation number returns the sample
// type (Audi A6 allroad, WLTP CO2 190 g/km), 1ZZ999 returns "no file". No request goes to ASTRA.
test.describe("Typendaten des ASTRA", () => {
  test("Technische Daten, CO2 für die Steuer, Reifengrössen und fehlende Nummer", async ({ page }) => {
    const { email } = await registerAndVerify(page);
    await page.goto("/de/app/vehicles/new");
    await page.locator("#nickname").fill("Typenauto");
    await page.getByRole("button", { name: "Speichern" }).click();
    await expect(page.getByTestId("vehicle-name")).toHaveText("Typenauto");
    const id = page.url().split("/").pop()!;
    await sql`delete from type_data_cache where number in ('1AH831', '1ZZ999')`;
    await sql`update vehicle set type_approval = '1AH8 31', vehicle_type = 'pw', plate_canton = 'VD', first_registration = '2022-05-01',
      fuel_type = 'diesel', displacement_ccm = 2967, power_kw = 257, gross_weight_kg = 2695, curb_weight_kg = 2085 where id = ${id}`;

    await page.goto(`/de/app/vehicles/${id}`);
    const card = page.getByTestId("type-data");
    await expect(card).toHaveAttribute("data-status", "ok");
    await expect(page.getByTestId("type-data-subtitle")).toContainText("AUDI A6 All 55TDI qu");
    await expect(page.getByTestId("type-data-subtitle")).toContainText("Typengenehmigung 1AH831");
    await expect(page.getByTestId("type-data-power")).toContainText("257 kW (349 PS)");
    await expect(page.getByTestId("type-data-drive")).toContainText("Allradantrieb");
    await expect(page.getByTestId("type-data-co2")).toContainText("190 g/km");
    await expect(page.getByTestId("type-data-towBraked")).toContainText(/2.100 kg/);
    await expect(page.getByTestId("type-data-roofLoad")).toContainText("90 kg");
    await expect(page.getByTestId("type-data-tires")).toContainText("235/55R18 100Y");
    await expect(page.getByTestId("type-data-source")).toContainText("Bundesamt für Strassen ASTRA");
    const [cached] = await sql<{ n: number }[]>`select count(*)::int as n from type_data_cache where number = '1AH831' and entries is not null`;
    expect(cached.n).toBe(1);

    // The tax card uses the type's CO2 value (Vaud charges a CO2 surcharge from 2021 on)
    await expect(page.getByTestId("tax-card-co2")).toContainText("190 g/km");
    await expect(page.getByTestId("tax-card-link")).toHaveAttribute("href", /co2=190/);

    // Tyre form suggests the approved sizes
    await page.goto(`/de/app/vehicles/${id}/service`);
    await page.getByTestId("new-tire").locator("summary").click();
    await expect(page.locator("#size")).toHaveAttribute("list", "tire-sizes");
    await expect(page.locator("#tire-sizes option").first()).toHaveAttribute("value", "235/55R18 100Y");
    await expect(page.getByTestId("tire-form")).toContainText("Zulässig laut Typengenehmigung: 235/55R18 100Y");

    // French (the app follows the account language)
    await sql`update "user" set locale = 'fr' where email = ${email}`;
    await page.goto(`/fr/app/vehicles/${id}`);
    await expect(page.getByTestId("type-data")).toContainText("Données techniques");
    await expect(page.getByTestId("type-data-towBraked")).toContainText("Charge remorquable freinée");

    // Unknown number
    await sql`update "user" set locale = 'de' where email = ${email}`;
    await sql`update vehicle set type_approval = '1ZZ9 99' where id = ${id}`;
    await page.goto(`/de/app/vehicles/${id}`);
    await expect(page.getByTestId("type-data")).toHaveAttribute("data-status", "missing");
    await expect(page.getByTestId("type-data")).toContainText("1ZZ999");
    await expect(page.getByTestId("tax-card-co2")).toHaveCount(0);

    // CoC vehicles (IVI) have no type data: no card
    await sql`update vehicle set type_approval = 'IVI' where id = ${id}`;
    await page.reload();
    await expect(page.getByTestId("registration-list")).toBeVisible();
    await expect(page.getByTestId("type-data")).toHaveCount(0);
  });
});
