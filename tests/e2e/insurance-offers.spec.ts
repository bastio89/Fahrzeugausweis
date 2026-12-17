import { expect, test } from "@playwright/test";
import { registerAndVerify, sql } from "./helpers";

/** Creates a vehicle by hand and returns its id (page ends on the vehicle overview). */
async function createVehicle(page: import("@playwright/test").Page, nickname = "Familienauto") {
  await page.goto("/de/app/vehicles/new");
  await page.locator("#nickname").fill(nickname);
  await page.locator("#f_21").fill("VW Golf 1.5 TSI");
  await page.locator("#f_24").fill("1VB123");
  await page.locator("#f_36").fill("15.03.2021");
  await page.locator("#f_76").fill("110");
  await page.getByRole("button", { name: "Speichern" }).click();
  await expect(page).toHaveURL(/\/de\/app\/vehicles\/[0-9a-f-]{36}$/);
  return page.url().split("/").pop()!;
}

test.describe("Versicherung", () => {
  test("Versicherung mit Deckung und Prämie erfassen", async ({ page }) => {
    const { email } = await registerAndVerify(page);
    const id = await createVehicle(page);

    // Without data the card asks for it
    await expect(page.getByTestId("insurance-card")).toContainText("Erfasse deine Versicherung");

    // A cost entry «Versicherung» is offered as the yearly premium
    const today = new Date().toISOString().slice(0, 10);
    await sql`insert into cost_entry (user_id, vehicle_id, category, amount_chf, date)
      select u.id, ${id}, 'insurance', 1180.40, ${today} from "user" u where u.email = ${email}`;

    await page.getByTestId("insurance-add").click();
    await expect(page).toHaveURL(new RegExp(`/de/app/vehicles/${id}/edit#insurance$`));
    await expect(page.getByText(/In den Kosten der letzten 12 Monate: CHF.1.180\.40/)).toBeVisible();

    await page.getByRole("button", { name: "Übernehmen" }).click();
    await expect(page.locator("#insurancePremiumChf")).toHaveValue("1180.40");

    await page.locator("#insuranceCompany").fill("Muster Versicherung");
    await page.locator("#insuranceCoverage").selectOption("partial");
    await page.locator("#insurancePremiumChf").fill("viel");
    await page.locator("#insuranceRenewalDate").fill("2027-01-01");
    await page.locator("#insuranceNoticeMonths").fill("3");
    await page.getByRole("button", { name: "Speichern" }).click();
    await expect(page.getByText("Bitte einen Betrag in CHF eingeben, z. B. 1'240.00.")).toBeVisible();
    await expect(page.locator("#insuranceCompany")).toHaveValue("Muster Versicherung"); // values kept

    await page.locator("#insurancePremiumChf").fill("1'240.50");
    await page.getByRole("button", { name: "Speichern" }).click();
    await expect(page).toHaveURL(new RegExp(`/de/app/vehicles/${id}$`));

    const card = page.getByTestId("insurance-card");
    await expect(card).toContainText("Muster Versicherung");
    await expect(card).toContainText("Teilkasko");
    await expect(card).toContainText(/1.240\.50 pro Jahr/);
    await expect(page.getByTestId("insurance-notice")).toContainText("Letzter Kündigungstag:");

    const [row] = await sql<{ coverage: string; premium: string; lead_days: number }[]>`
      select v.insurance_coverage as coverage, v.insurance_premium_chf as premium, r.lead_days
      from vehicle v join reminder r on r.vehicle_id = v.id and r.type = 'insurance' where v.id = ${id}`;
    expect(row).toEqual({ coverage: "partial", premium: "1240.50", lead_days: 30 });
  });
});
