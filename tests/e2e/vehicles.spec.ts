import path from "node:path";
import { expect, test } from "@playwright/test";
import { registerAndVerify, sql } from "./helpers";

test.describe("Digitale Garage", () => {
  test("Fahrzeug von Hand erfassen, prüfen, bearbeiten und löschen", async ({ page }) => {
    const { email } = await registerAndVerify(page);
    await page.goto("/de/app/vehicles/new");

    await page.locator("#nickname").fill("Familienauto");
    await page.locator("#f_15").fill("ZH 123456");
    await page.locator("#f_18").fill("123.45"); // invalid (5 digits)
    await page.locator("#f_21").fill("VW Golf");
    await page.locator("#f_36").fill("15.03.2019");
    await page.locator("#f_39").fill("ZH 10.06.2024");
    await page.locator("#f_76").fill("110");
    await page.getByRole("button", { name: "Speichern" }).click();

    await expect(page.getByText("Bitte prüfe die markierten Felder.")).toBeVisible();
    await expect(page.locator('[data-field="18"]')).toHaveAttribute("data-state", "error");
    await expect(page.locator("#f_21")).toHaveValue("VW Golf"); // values kept

    await page.locator("#f_18").fill("123.456.789");
    await page.getByRole("button", { name: "Speichern" }).click();
    await expect(page).toHaveURL(/\/de\/app\/vehicles\/[0-9a-f-]{36}$/);
    await expect(page.getByTestId("vehicle-name")).toHaveText("Familienauto");
    await expect(page.getByRole("img", { name: "ZH 123456" }).first()).toBeVisible();
    // Last periodic check 2024-06-10 (first after 5 years) -> next after 3 years
    await expect(page.getByText(/Nächste MFK: 10\.06\.2027/)).toBeVisible();
    await expect(page.getByText("110 kW (150 PS)").first()).toBeVisible();

    // Auto reminders were created: MFK + vignette
    const reminders = await sql<{ type: string }[]>`
      select r.type from reminder r join "user" u on u.id = r.user_id where u.email = ${email} order by r.type`;
    expect(reminders.map((r) => r.type)).toEqual(["mfk", "vignette"]);

    // Photo upload
    await page.locator('input[name="photo"]').setInputFiles(path.join(__dirname, "../../public/icon-512.png"));
    await expect(page.locator('img[src^="/api/files/users/"]').first()).toBeVisible();

    // Edit: set the date from the cantonal notice
    await page.getByRole("link", { name: "Bearbeiten" }).click();
    await page.locator("#nextInspectionDate").fill("2027-03-01");
    await page.getByRole("button", { name: "Speichern" }).click();
    await expect(page.getByText(/Nächste MFK: 01\.03\.2027/)).toBeVisible();
    await expect(page.getByText("laut Aufgebot", { exact: true })).toBeVisible();
    const [mfk] = await sql<{ due_date: string }[]>`
      select to_char(r.due_date, 'YYYY-MM-DD') as due_date from reminder r join "user" u on u.id = r.user_id
      where u.email = ${email} and r.type = 'mfk'`;
    expect(mfk.due_date).toBe("2027-03-01");

    // Delete
    await page.getByText("Fahrzeug löschen").click();
    await page.getByRole("button", { name: "Löschen" }).click();
    await expect(page).toHaveURL(/\/de\/app\/vehicles$/);
    await expect(page.getByText("Noch keine Fahrzeuge erfasst.")).toBeVisible();
  });

  test("Gratis-Plan erlaubt drei Fahrzeuge", async ({ page }) => {
    await registerAndVerify(page);
    for (let i = 1; i <= 3; i++) {
      await page.goto("/de/app/vehicles/new");
      await page.locator("#nickname").fill(`Auto ${i}`);
      await page.getByRole("button", { name: "Speichern" }).click();
      await expect(page.getByTestId("vehicle-name")).toHaveText(`Auto ${i}`);
    }
    await page.goto("/de/app/vehicles/new");
    await expect(page.getByText("Du hast die maximale Anzahl Fahrzeuge für deinen Plan erreicht.")).toBeVisible();
  });

  test("Fremde Fahrzeuge sind nicht erreichbar", async ({ page, browser }) => {
    await registerAndVerify(page);
    await page.goto("/de/app/vehicles/new");
    await page.locator("#nickname").fill("Privat");
    await page.getByRole("button", { name: "Speichern" }).click();
    await expect(page.getByTestId("vehicle-name")).toHaveText("Privat");
    const url = page.url();
    const photoUrl = "/api/files/users/someone-else/vehicles/x/photo.webp";

    const other = await browser.newPage();
    await registerAndVerify(other);
    const res = await other.goto(url);
    expect(res?.status()).toBe(404);
    const file = await other.request.get(photoUrl);
    expect(file.status()).toBe(404);
    await other.close();
  });
});
