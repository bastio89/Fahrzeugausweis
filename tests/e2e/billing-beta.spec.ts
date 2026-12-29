import { expect, test } from "@playwright/test";
import { registerAndVerify, sql } from "./helpers";

/**
 * Beta mode (BILLING_MODE=beta): everyone has Plus for free, nothing is for sale. Needs a second
 * app server with BILLING_MODE=beta (see .github/workflows/ci.yml); skipped otherwise.
 * BETA_E2E_URL=http://localhost:3002 npx playwright test billing-beta
 */
const app = process.env.BETA_E2E_URL;
test.skip(!app, "BETA_E2E_URL not set");
test.use({ baseURL: app });

test("Beta: Plus für alle, ohne Kauf und ohne Testmodus", async ({ page, request }) => {
  const { email } = await registerAndVerify(page);
  const [{ id: uid }] = await sql<{ id: string }[]>`select id from "user" where email = ${email}`;
  for (const n of ["Auto 1", "Auto 2", "Auto 3"]) await sql`insert into vehicle (user_id, nickname) values (${uid}, ${n})`;

  await page.goto("/de/app");
  await expect(page.getByTestId("beta-note")).toContainText("du nutzt Plus gratis");
  await expect(page.getByTestId("beta-note").getByRole("link", { name: "Schreib uns" })).toHaveAttribute("href", "/de/contact");

  await page.goto("/de/app/settings#billing");
  const billing = page.locator("#billing");
  await expect(billing.getByTestId("billing-current")).toContainText("Plus");
  await expect(billing.getByTestId("billing-current")).toContainText("Gratis während der Beta.");
  await expect(billing.getByTestId("billing-usage")).toContainText("3 von 10");
  await expect(billing.getByText("Testmodus")).toHaveCount(0);
  await expect(billing.getByTestId("plan-plus")).toHaveCount(0);
  await expect(billing.getByTestId("billing-over-limit")).toHaveCount(0);

  // The limits of Plus apply, not only the label: a fourth vehicle and the receipt scan
  await page.goto("/de/app/vehicles/new");
  await page.locator("#nickname").fill("Auto 4");
  await page.getByRole("button", { name: "Speichern" }).click();
  await expect(page.getByTestId("vehicle-name")).toHaveText("Auto 4");
  const [{ id: vid }] = await sql<{ id: string }[]>`select id from vehicle where user_id = ${uid} and nickname = 'Auto 4'`;
  await page.goto(`/de/app/vehicles/${vid}/receipt`);
  await expect(page.getByRole("link", { name: "Plus ansehen" })).toHaveCount(0);

  // Nothing is stored as a subscription, so nothing is left over after the beta
  expect((await sql`select count(*)::int as n from subscription where user_id = ${uid} and plan <> 'free'`)[0].n).toBe(0);
  expect((await request.post("/api/stripe/webhook", { data: "{}" })).status()).toBe(404);
});
