import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { expect, test, type Page } from "@playwright/test";
import { generateSamples } from "../../scripts/generate-samples";
import { registerAndVerify, sql } from "./helpers";

/** Fails if the page is wider than the viewport (horizontal scrolling on phones). */
async function expectNoHorizontalOverflow(page: Page) {
  const { scrollWidth, clientWidth } = await page.evaluate(() => ({
    scrollWidth: document.documentElement.scrollWidth,
    clientWidth: document.documentElement.clientWidth,
  }));
  expect(scrollWidth, `${page.url()} overflows horizontally`).toBeLessThanOrEqual(clientWidth);
}

test.describe("Mobile Darstellung", () => {
  test("öffentliche Seiten laufen nicht seitlich über", async ({ page }) => {
    for (const path of [
      "/de",
      "/fr/features",
      "/it/pricing",
      "/de/faq",
      "/fr/guide",
      "/de/guide/field/18",
      "/de/tools/mfk",
      "/de/tools/kw-ps",
      "/de/tools/vehicle-tax",
      "/en/tools/vehicle-tax?canton=TI",
      "/de/contact",
      "/de/privacy",
      "/en",
      "/en/features",
      "/en/terms",
    ]) {
      await page.goto(path);
      await expectNoHorizontalOverflow(page);
    }
  });

  test("Menü öffnet sich als ganze Seite, auch nach dem Scrollen, und führt zur Seite", async ({ page }) => {
    const menuButton = page.getByRole("button", { name: "Menü" });
    const sheet = page.locator("#mobile-menu");
    for (const scroll of [0, 900]) {
      await page.goto("/de");
      await page.evaluate((y) => window.scrollTo(0, y), scroll);
      await menuButton.click();
      await expect(menuButton).toHaveAttribute("aria-expanded", "true");
      await expect(sheet).toBeVisible();
      // the sheet fills the screen below the bar (it once collapsed to a few pixels inside the header)
      const box = await sheet.boundingBox();
      const viewport = page.viewportSize();
      expect(box && viewport && box.height).toBeGreaterThan((viewport?.height ?? 0) * 0.7);
      await expect(sheet.getByRole("link", { name: "Kontakt" })).toBeInViewport();
      await menuButton.click();
      await expect(sheet).toBeHidden();
    }
    await menuButton.click();
    await sheet.getByRole("link", { name: "Preise" }).click();
    await expect(page).toHaveURL(/\/de\/pricing$/);
    await expect(sheet).toBeHidden();
  });

  test("Sprache: Globus im Header öffnet ein Sheet, in der App das Konto-Menü", async ({ page }) => {
    await page.goto("/de");
    await page.getByRole("button", { name: "Sprache: Deutsch" }).first().click();
    const sheet = page.getByRole("navigation", { name: "Sprache" });
    await expect(sheet.getByRole("link", { name: "Italiano" })).toBeInViewport();
    await sheet.getByRole("link", { name: "Italiano" }).click();
    await expect(page).toHaveURL(/\/it$/);
    await expectNoHorizontalOverflow(page);

    await registerAndVerify(page);
    await page.getByRole("button", { name: "Konto" }).click();
    const languages = page.getByRole("navigation", { name: "Sprache" });
    await expect(languages.getByRole("link", { name: "Deutsch" })).toHaveAttribute("aria-current", "true");
    await expect(page.getByRole("button", { name: "Abmelden" })).toBeInViewport();
  });

  test("App-Seiten laufen nicht seitlich über und haben eine Navigation unten", async ({ page }) => {
    await registerAndVerify(page);
    await expect(page.getByRole("navigation", { name: "App" }).last()).toBeVisible();
    await page.goto("/de/app/vehicles/new");
    await expectNoHorizontalOverflow(page);
    await page.locator("#nickname").fill("Familienauto");
    await page.locator("#f_15").fill("ZH 123456");
    await page.locator("#f_18").fill("123.456.789");
    await page.locator("#f_21").fill("Volkswagen Golf Variant 1.5 eTSI Life DSG");
    await page.locator("#f_23").fill("WVWZZZ1KZAW000000");
    await page.locator("#f_36").fill("15.03.2019");
    await page.getByRole("button", { name: "Speichern" }).click();
    await expect(page.getByTestId("vehicle-name")).toHaveText("Familienauto");
    const detail = page.url();
    const vehicleId = detail.split("/").pop()!;
    const [v] = await sql<{ user_id: string }[]>`select user_id from vehicle where id = ${vehicleId}`;
    const year = new Date().getFullYear();
    await sql`insert into cost_entry (user_id, vehicle_id, category, amount_chf, date, note) values
      (${v.user_id}, ${vehicleId}, 'financing', 4321.95, ${`${year}-01-15`}, 'Leasingrate mit einer sehr langen Notiz zur Kontrolle des Umbruchs'),
      (${v.user_id}, ${vehicleId}, 'insurance', 1180.40, ${`${year}-01-20`}, null)`;
    await sql`insert into fuel_entry (user_id, vehicle_id, date, quantity, unit, total_chf, odometer_km, full_tank) values
      (${v.user_id}, ${vehicleId}, ${`${year}-01-02`}, 40, 'l', 76, 100000, true),
      (${v.user_id}, ${vehicleId}, ${`${year}-01-25`}, 38.5, 'l', 73.15, 100650, true)`;
    for (const p of [detail, `${detail}/edit`, `${detail}/documents`, `${detail}/costs`, `${detail}/fuel`, `${detail}/service`, `${detail}/import`, `${detail}/dossier`, "/de/app/vehicles", "/de/app", "/de/app/settings", "/de/app/scan", "/de/app/reminders", `${detail}/reminders`]) {
      await page.goto(p);
      await expectNoHorizontalOverflow(page);
    }
    // Open the add form and the MFK "passed" form, which widen the list items
    await page.goto("/de/app/reminders");
    await page.getByTestId("new-reminder").locator("summary").click();
    await page.locator('[data-testid="reminder"][data-type="mfk"]').getByText("MFK bestanden").click();
    await expectNoHorizontalOverflow(page);
  });

  test("Fahrzeugkarten zeigen Marke und Modell ganz und ohne eigenes Foto kein Bild", async ({ page }) => {
    const { email } = await registerAndVerify(page);
    const models = ["Mercedes-Benz GLC 250d 4MATIC", "Mercedes-Benz EQE 350+ SUV"];
    const [u] = await sql<{ id: string }[]>`select id from "user" where email = ${email}`;
    for (const [i, makeModel] of models.entries()) {
      await sql`insert into vehicle (user_id, vehicle_type, plate_canton, plate_number, make_model)
        values (${u.id}, 'pw', 'AG', ${`36445${i}`}, ${makeModel})`;
    }
    for (const p of ["/de/app", "/de/app/vehicles"]) {
      await page.goto(p);
      const names = page.getByTestId("vehicle-card-name");
      await expect(names).toHaveText(models, { useInnerText: true });
      for (const name of await names.all()) {
        // Nothing clipped: no ellipsis, no text hidden to the side
        const clipped = await name.evaluate((el) => el.scrollWidth > el.clientWidth || getComputedStyle(el).textOverflow === "ellipsis");
        expect(clipped).toBe(false);
      }
      // No stock picture as long as the user has not added a photo
      await expect(page.getByTestId("vehicle-card").locator("img")).toHaveCount(0);
      await expectNoHorizontalOverflow(page);
    }
  });

  test("Scan-Ablauf läuft auf dem Handy nicht seitlich über", async ({ page }) => {
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), "scan-mobile-"));
    await generateSamples(dir);
    await registerAndVerify(page);
    await page.goto("/de/app/scan");
    await page.getByTestId("scan-file").setInputFiles(path.join(dir, "muster-c-clean.jpg"));
    await expect(page.getByTestId("scan-preview")).toBeVisible();
    await expectNoHorizontalOverflow(page);
    await page.getByTestId("scan-analyze").click();
    await expect(page.getByTestId("scan-status")).toBeVisible();
    await expectNoHorizontalOverflow(page);
    await expect(page.getByTestId("scan-image")).toBeVisible({ timeout: 45_000 });
    await expectNoHorizontalOverflow(page);
  });
});
