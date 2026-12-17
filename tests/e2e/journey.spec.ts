import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { expect, test } from "@playwright/test";
import { generateSamples } from "../../scripts/generate-samples";
import { registerAndVerify, sql } from "./helpers";

/**
 * MVP "definition of done" as one flow: register → scan and review → MFK reminder by
 * email → upload a document → log a fuel-up → Plus subscription (billing mock mode).
 */
const dir = fs.mkdtempSync(path.join(os.tmpdir(), "journey-e2e-"));
const PDF = Buffer.from("%PDF-1.4\n1 0 obj<</Type/Catalog>>endobj\ntrailer<</Root 1 0 R>>\n%%EOF\n");

const isoIn = (days: number) => new Date(Date.now() + days * 86_400_000).toISOString().slice(0, 10);

test.beforeAll(async () => {
  await generateSamples(dir);
});

test("Gesamtablauf: Registrierung bis Plus-Abo", async ({ page, request }) => {
  // 1. Register and confirm the email address
  const { email } = await registerAndVerify(page);
  const [{ id: uid }] = await sql<{ id: string }[]>`select id from "user" where email = ${email}`;

  // 2. Scan the registration document, review and save
  await page.goto("/de/app/scan");
  await page.getByTestId("scan-file").setInputFiles(path.join(dir, "muster-a-clean.jpg"));
  await page.getByTestId("scan-analyze").click();
  // Read on the device first (OCR), the AI only if that is not enough
  await expect(page).toHaveURL(/\/de\/app\/scan\/[0-9a-f-]{36}$/, { timeout: 45_000 });
  await expect(page.locator("#f_18")).toHaveValue("123.456.789");
  await page.locator("#nickname").fill("Mein Auto");
  await page.getByTestId("scan-confirm").click();
  await expect(page).toHaveURL(/\/de\/app\/vehicles\/[0-9a-f-]{36}$/);
  await expect(page.getByTestId("vehicle-name")).toHaveText("Mein Auto");
  const vehicleId = page.url().split("/").pop()!;

  // 3. The MFK reminder was created automatically; when it is due, the cron sends an email
  const [mfk] = await sql<{ id: string }[]>`select id from reminder where vehicle_id = ${vehicleId} and type = 'mfk'`;
  expect(mfk).toBeTruthy();
  await sql`update reminder set due_date = ${isoIn(5)}, lead_days = 30, last_notified_at = null, notified_for_due_date = null where id = ${mfk.id}`;
  const cron = await request.get("/api/cron/reminders", { headers: { authorization: `Bearer ${process.env.CRON_SECRET}` } });
  expect(cron.status()).toBe(200);
  const mails = await sql<{ subject: string; text: string }[]>`
    select subject, text from email_outbox where "to" = ${email} and subject like '%Erinnerung%'`;
  // One email per user and run; depending on the date it also lists the vignette reminder.
  expect(mails).toHaveLength(1);
  expect(mails[0].text).toContain("MFK");
  expect(mails[0].text).toContain("Mein Auto");

  // 4. Upload a document
  await page.goto(`/de/app/vehicles/${vehicleId}/documents`);
  await page.getByTestId("document-file").setInputFiles({ name: "MFK-Bericht.pdf", mimeType: "application/pdf", buffer: PDF });
  await page.locator("#doc-category").selectOption("inspection");
  await page.getByTestId("document-submit").click();
  await expect(page.getByTestId("document-title")).toHaveText("MFK Bericht");

  // 5. Log a fuel-up
  await page.goto(`/de/app/vehicles/${vehicleId}/fuel`);
  const form = page.getByTestId("fuel-form");
  if (!(await form.isVisible())) await page.getByTestId("new-fuel").locator("summary").click();
  await form.locator("#odometerKm").fill("88'000");
  await form.locator("#quantity").fill("42.5");
  await form.locator("#totalChf").fill("80.30");
  await form.getByRole("button", { name: "Speichern" }).click();
  await expect(page.getByTestId("fuel-entry")).toHaveCount(1);

  // 6. Plus subscription (BILLING_MODE=mock; the Stripe flow is covered by billing-stripe.spec.ts)
  await page.goto("/de/app/settings#billing");
  await page.getByTestId("plan-plus").getByRole("button", { name: "Plus wählen" }).click();
  await expect(page.getByTestId("billing-notice")).toHaveText("Danke! Dein Abo ist aktiv.");
  await expect(page.getByTestId("billing-current")).toContainText("Plus");

  // Everything shows up on the dashboard
  await page.goto("/de/app");
  await expect(page.getByText("Mein Auto").first()).toBeVisible();
  await expect(page.getByTestId("dashboard-costs")).toContainText("80.30");
  const [{ docs, fuel, plan }] = await sql<{ docs: number; fuel: number; plan: string }[]>`
    select (select count(*)::int from document where user_id = ${uid}) as docs,
      (select count(*)::int from fuel_entry where user_id = ${uid}) as fuel,
      (select plan from subscription where user_id = ${uid}) as plan`;
  expect({ docs, fuel, plan }).toEqual({ docs: 1, fuel: 1, plan: "plus" });
});
