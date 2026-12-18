import { expect, test, type Page } from "@playwright/test";
import { registerAndVerify, sql } from "./helpers";

const iso = (d: Date) => new Intl.DateTimeFormat("en-CA", { timeZone: "Europe/Zurich" }).format(d);
const daysAgo = (n: number) => iso(new Date(Date.now() - n * 86_400_000));
const inDays = (n: number) => iso(new Date(Date.now() + n * 86_400_000));

async function createVehicle(page: Page, nickname: string) {
  await page.goto("/de/app/vehicles/new");
  await page.locator("#nickname").fill(nickname);
  await page.getByRole("button", { name: "Speichern" }).click();
  await expect(page.getByTestId("vehicle-name")).toHaveText(nickname);
  return page.url().split("/").pop()!;
}

test.describe("Servicebuch und Reifen", () => {
  test("Service mit Betrag erscheint in den Kosten, nächster Service als Erinnerung", async ({ page }) => {
    page.on("dialog", (d) => d.accept());
    const { email } = await registerAndVerify(page);
    const id = await createVehicle(page, "Serviceauto");
    await page.goto(`/de/app/vehicles/${id}`);
    await page.getByRole("link", { name: "Service", exact: true }).click();
    await expect(page).toHaveURL(new RegExp(`/de/app/vehicles/${id}/service$`));

    const form = page.getByTestId("service-form");
    await form.locator("#kind").selectOption("service");
    await form.locator("#date").fill(daysAgo(10));
    await form.locator("#odometerKm").fill("84'500");
    await form.locator("#amount").fill("640.50");
    await form.locator("#workshop").fill("Garage Muster AG");
    await form.locator("#work").fill("Ölwechsel und Bremsflüssigkeit");
    await form.locator("#nextDate").fill(inDays(365));
    await form.getByRole("button", { name: "Speichern" }).click();

    const entry = page.getByTestId("service-entry");
    await expect(entry).toHaveCount(1);
    await expect(entry).toContainText("Service · Garage Muster AG");
    await expect(entry).toContainText(/84.500 km/);
    await expect(entry).toContainText("Ölwechsel und Bremsflüssigkeit");
    await expect(page.getByTestId("last-service")).toContainText(/84.500 km/);

    // The amount is a cost entry; the mileage counts as a reading
    await page.goto(`/de/app/vehicles/${id}/costs`);
    await expect(page.getByTestId("cost-entry")).toContainText("Garage Muster AG · Ölwechsel und Bremsflüssigkeit");
    await expect(page.getByTestId("cost-entry")).toContainText("640.50");
    const [reminder] = await sql<{ n: number }[]>`
      select count(*)::int as n from reminder r join "user" u on u.id = r.user_id where u.email = ${email} and r.type = 'service' and r.status = 'open'`;
    expect(reminder.n).toBe(1);

    // A lower mileage before a later date is rejected
    await page.goto(`/de/app/vehicles/${id}/service`);
    await page.getByTestId("new-service").locator("summary").click();
    await form.locator("#date").fill(daysAgo(2));
    await form.locator("#odometerKm").fill("80000");
    await form.getByRole("button", { name: "Speichern" }).click();
    await expect(form.getByText("kleiner als bei einem früheren Eintrag")).toBeVisible();

    // Editing without amount removes the cost entry, deleting removes the entry
    await page.goto(`/de/app/vehicles/${id}/service`);
    await entry.getByRole("link", { name: "Bearbeiten" }).click();
    await page.locator("#amount").fill("");
    await page.getByRole("button", { name: "Speichern" }).click();
    await expect(entry).not.toContainText("CHF");
    const [costs] = await sql<{ n: number }[]>`
      select count(*)::int as n from cost_entry c join "user" u on u.id = c.user_id where u.email = ${email}`;
    expect(costs.n).toBe(0);
    await entry.getByRole("button", { name: "Löschen" }).click();
    await expect(page.getByTestId("service-entry")).toHaveCount(0);
  });

  test("Reifensätze: Warnungen, Wechsel mit Eintrag im Servicebuch", async ({ page }) => {
    page.on("dialog", (d) => d.accept());
    await registerAndVerify(page);
    const id = await createVehicle(page, "Reifenauto");
    await page.goto(`/de/app/vehicles/${id}/service`);

    const addTires = async (fields: Record<string, string>) => {
      await page.getByTestId("new-tire").locator("summary").click();
      const form = page.getByTestId("tire-form");
      for (const [k, v] of Object.entries(fields)) {
        if (k === "season") await form.locator("#season").selectOption(v);
        else await form.locator(`#${k}`).fill(v);
      }
      await form.getByRole("button", { name: "Speichern" }).click();
      await expect(page.getByTestId("tire-set").filter({ hasText: fields.label })).toBeVisible();
    };
    await addTires({ season: "winter", label: "Michelin Alpin 6", size: "205/55 r16 91h", dot: "0118", treadMm: "3.5", storage: "Garage Muster, Regal 12" });
    await addTires({ season: "summer", label: "Pirelli P7", dot: "2324", treadMm: "6" });

    const winter = page.getByTestId("tire-set").filter({ hasText: "Michelin Alpin 6" });
    await expect(winter).toContainText("205/55 R16 91H");
    await expect(winter).toContainText("Garage Muster, Regal 12");
    await expect(winter.getByTestId("tire-warning")).toHaveCount(2);
    await expect(winter).toContainText("ab 4 mm zu ersetzen");
    await expect(winter).toContainText("Ab 8 Jahren wird Ersatz empfohlen");

    // Fit the winter tyres
    await winter.locator("summary", { hasText: "Jetzt montiert" }).click();
    await winter.getByRole("button", { name: "Wechsel speichern" }).click();
    await expect(winter).toContainText("Montiert");
    await expect(page.getByTestId("mounted-tires")).toContainText("Winterreifen");
    await expect(page.getByTestId("service-entry")).toContainText("Michelin Alpin 6 montiert");

    // Then the summer tyres: only one set is fitted at a time
    const summer = page.getByTestId("tire-set").filter({ hasText: "Pirelli P7" });
    await summer.locator("summary", { hasText: "Jetzt montiert" }).click();
    await summer.getByRole("button", { name: "Wechsel speichern" }).click();
    await expect(summer).toContainText("Montiert");
    await expect(page.getByTestId("tire-set").filter({ hasText: "Michelin Alpin 6" })).toContainText("Eingelagert");
    await expect(page.getByTestId("service-entry")).toHaveCount(2);
  });
});
