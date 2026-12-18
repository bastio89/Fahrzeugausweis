import { expect, test, type Page } from "@playwright/test";
import { registerAndVerify, sql } from "./helpers";

async function setPlan(email: string, plan: "free" | "plus") {
  const [u] = await sql<{ id: string }[]>`select id from "user" where email = ${email}`;
  await sql`insert into subscription (user_id, plan, status, interval) values (${u.id}, ${plan}, 'active', 'month')
    on conflict (user_id) do update set plan = ${plan}, status = 'active'`;
}

/** Path of the share link shown on the owner's page (APP_URL may differ from the test server). */
async function sharePath(page: Page) {
  const value = await page.getByRole("textbox", { name: "Teilen-Link" }).inputValue();
  return new URL(value).pathname;
}

test.describe("Verkaufsdossier", () => {
  test("Vorschau, Teilen-Link mit QR-Code, Optionen, neuer Link und Löschen", async ({ page, browser }) => {
    page.on("dialog", (d) => d.accept());
    const { email } = await registerAndVerify(page);
    await page.goto("/de/app/vehicles/new");
    await page.locator("#nickname").fill("Verkaufsauto");
    await page.getByRole("button", { name: "Speichern" }).click();
    await expect(page.getByTestId("vehicle-name")).toHaveText("Verkaufsauto");
    const id = page.url().split("/").pop()!;
    await sql`update vehicle set make_model = 'VW Golf 1.5 TSI', first_registration = '2020-03-14', displacement_ccm = 1498,
      power_kw = 110, fuel_type = 'benzin', plate_canton = 'ZH', plate_number = '987654', stammnummer = '123.456.789',
      vin = 'WVWZZZAUZLW000001', last_inspection_date = '2024-04-02', last_inspection_canton = 'ZH',
      raw_fields = '{"14": "178"}'::jsonb where id = ${id}`;
    const [v] = await sql<{ user_id: string }[]>`select user_id from vehicle where id = ${id}`;
    await sql`insert into service_entry (user_id, vehicle_id, kind, date, odometer_km, workshop, work)
      values (${v.user_id}, ${id}, 'service', '2026-05-02', 80000, 'Garage Muster AG', 'Ölwechsel und Bremsflüssigkeit')`;

    // Free plan: preview and upsell, no link
    await page.goto(`/de/app/vehicles/${id}`);
    await page.getByRole("link", { name: "Dossier", exact: true }).click();
    await expect(page).toHaveURL(new RegExp(`/de/app/vehicles/${id}/dossier$`));
    await expect(page.getByTestId("dossier-upsell")).toBeVisible();
    await expect(page.getByTestId("dossier-options")).toHaveCount(0);
    const preview = page.getByTestId("dossier");
    await expect(page.getByTestId("dossier-title")).toHaveText("VW Golf 1.5 TSI");
    await expect(preview).toContainText("Ölwechsel und Bremsflüssigkeit");
    await expect(preview).toContainText(/80.000 km/);
    await expect(preview).not.toContainText("987654");
    await expect(preview).not.toContainText("123.456.789");
    await expect(page.getByTestId("dossier-178")).toBeVisible();

    // Plus: create a link with a note
    await setPlan(email, "plus");
    await page.reload();
    await page.locator("#dossier-note").fill("Preis CHF 14'500\nProbefahrt nach Absprache");
    await page.getByTestId("dossier-submit").click();
    await expect(page.getByTestId("dossier-link")).toBeVisible();
    await expect(page.getByTestId("dossier-link-status")).toContainText("noch nicht aufgerufen");
    await expect(page.getByTestId("dossier-qr").locator("svg")).toBeVisible();
    const first = await sharePath(page);
    expect(first).toMatch(/^\/de\/share\/[A-Za-z0-9_-]{43}$/);

    // A buyer without an account
    const buyerContext = await browser.newContext();
    const buyer = await buyerContext.newPage();
    await buyer.goto(first);
    const shared = buyer.getByTestId("dossier");
    await expect(buyer.getByTestId("dossier-title")).toHaveText("VW Golf 1.5 TSI");
    await expect(buyer.getByTestId("dossier-note")).toContainText("Preis CHF 14'500");
    await expect(shared).toContainText("Garage Muster AG");
    await expect(shared).not.toContainText("987654");
    await expect(shared).not.toContainText("Verkaufsauto");
    await expect(shared).not.toContainText("123.456.789");
    await expect(shared).not.toContainText("178");
    await expect(buyer.locator('meta[name="robots"]')).toHaveAttribute("content", /noindex/);
    // Other language
    await buyer.getByRole("link", { name: "English" }).click();
    await expect(buyer.getByRole("heading", { name: "Registration document data" })).toBeVisible();

    // Owner sees the views; showing identifiers keeps the address
    await page.reload();
    await expect(page.getByTestId("dossier-link-status")).toContainText("2 Mal aufgerufen");
    await page.getByLabel("Stammnummer und Fahrgestellnummer zeigen").check();
    await page.getByTestId("dossier-submit").click();
    await expect(page.getByTestId("dossier-field-18")).toContainText("123.456.789");
    expect(await sharePath(page)).toBe(first);
    await buyer.goto(first);
    await expect(buyer.getByTestId("dossier-field-23")).toContainText("WVWZZZAUZLW000001");

    // New address: the old one stops working, the options stay
    await page.getByRole("button", { name: "Neuen Link erstellen" }).click();
    await expect.poll(() => sharePath(page)).not.toBe(first);
    const second = await sharePath(page);
    await buyer.goto(first);
    await expect(buyer.getByTestId("dossier-inactive")).toBeVisible();
    await buyer.goto(second);
    await expect(buyer.getByTestId("dossier-note")).toContainText("Probefahrt nach Absprache");
    await expect(buyer.getByTestId("dossier-field-18")).toBeVisible();

    // Without the plan the link stops working; deleting removes it
    await setPlan(email, "free");
    await buyer.goto(second);
    await expect(buyer.getByTestId("dossier-inactive")).toBeVisible();
    await setPlan(email, "plus");
    await page.reload();
    await page.getByTestId("dossier-delete").click();
    await expect(page.getByTestId("dossier-link")).toHaveCount(0);
    await buyer.goto(second);
    await expect(buyer.getByTestId("dossier-inactive")).toBeVisible();
    await buyerContext.close();
  });
});
