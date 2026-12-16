import { expect, test, type Page } from "@playwright/test";
import { firstLink, latestEmail, registerAndVerify, sql, uniqueEmail } from "./helpers";

/** Billing in mock mode (BILLING_MODE=mock): plans switch without payment. */

async function userId(email: string) {
  const [u] = await sql<{ id: string }[]>`select id from "user" where email = ${email}`;
  return u.id;
}

async function addVehicles(uid: string, names: string[]) {
  for (const n of names) await sql`insert into vehicle (user_id, nickname) values (${uid}, ${n})`;
}

async function openBilling(page: Page, query = "") {
  await page.goto(`/de/app/settings${query}#billing`);
  return page.locator("#billing");
}

test.describe("Abo im Testmodus", () => {
  test("Upgrade, Intervallwechsel, Planwechsel und Kündigung", async ({ page }) => {
    const { email } = await registerAndVerify(page);
    const uid = await userId(email);
    await addVehicles(uid, ["Auto 1", "Auto 2", "Auto 3"]);

    const billing = await openBilling(page);
    await expect(billing.getByTestId("billing-current")).toContainText("Gratis");
    await expect(billing.getByTestId("billing-usage")).toContainText("3 von 3");
    await expect(billing.getByText("Testmodus: Abos werden ohne Zahlung aktiviert.")).toBeVisible();
    await expect(billing.getByTestId("plan-free")).toContainText("Aktueller Plan");

    await page.goto("/de/app/vehicles/new");
    await expect(page.getByText("Du hast die maximale Anzahl Fahrzeuge für deinen Plan erreicht.")).toBeVisible();

    // Plus, monthly
    await openBilling(page);
    await page.getByRole("radio", { name: "Monatlich" }).click();
    await page.getByTestId("plan-plus").getByRole("button", { name: "Plus wählen" }).click();
    await expect(page).toHaveURL(/checkout=success/);
    await expect(page.getByTestId("billing-notice")).toHaveText("Danke! Dein Abo ist aktiv.");
    const current = page.getByTestId("billing-current");
    await expect(current).toContainText("Plus");
    await expect(current).toContainText("Monatlich");
    await expect(current).toContainText("Verlängert sich am");
    await expect(page.getByTestId("billing-usage")).toContainText("3 von 10");
    await expect(page.getByTestId("plan-plus")).toContainText("Aktueller Plan");
    const [row] = await sql<{ plan: string; interval: string; status: string }[]>`select plan, interval, status from subscription where user_id = ${uid}`;
    expect(row).toEqual({ plan: "plus", interval: "month", status: "active" });

    // A fourth vehicle is now possible
    await page.goto("/de/app/vehicles/new");
    await page.locator("#nickname").fill("Auto 4");
    await page.getByRole("button", { name: "Speichern" }).click();
    await expect(page.getByTestId("vehicle-name")).toHaveText("Auto 4");

    // Same plan, other interval
    await openBilling(page);
    await page.getByRole("radio", { name: "Jährlich" }).click();
    await page.getByTestId("plan-plus").getByRole("button", { name: "Auf jährlich wechseln" }).click();
    await expect(page.getByTestId("billing-current")).toContainText("Jährlich");
    expect((await sql`select interval from subscription where user_id = ${uid}`)[0].interval).toBe("year");

    // Plan change
    await page.getByTestId("plan-pro").getByRole("button", { name: "Pro wählen" }).click();
    await expect(page.getByTestId("billing-current")).toContainText("Pro");
    await expect(page.getByTestId("billing-usage")).toContainText("4 von 30");

    // Cancel (test mode ends immediately) → over the free limit, nothing is deleted
    page.once("dialog", (d) => d.accept());
    await page.getByRole("button", { name: "Abo beenden (Testmodus)" }).click();
    await expect(page).toHaveURL(/checkout=ended/);
    await expect(page.getByTestId("billing-notice")).toContainText("Du nutzt jetzt den Gratis-Plan.");
    await expect(page.getByTestId("billing-current")).toContainText("Gratis");
    await expect(page.getByTestId("billing-over-limit")).toContainText("Du hast 4 Fahrzeuge, dein Plan umfasst 3.");
    await page.goto("/de/app/vehicles");
    await expect(page.getByText("Auto 4")).toBeVisible();
    await page.goto("/de/app/vehicles/new");
    await expect(page.getByText("Du hast die maximale Anzahl Fahrzeuge für deinen Plan erreicht.")).toBeVisible();

    const audit = await sql`select count(*)::int as n from audit_log where user_id = ${uid} and action like 'billing.%'`;
    expect(audit[0].n).toBeGreaterThan(0);
  });

  test("Preisseite → Registrierung → Abo-Bereich mit gewähltem Plan", async ({ page }) => {
    await page.goto("/de/pricing");
    await page.getByRole("radio", { name: "Monatlich" }).click();
    await page.getByTestId("plan-pro").getByRole("link", { name: "Pro wählen" }).click();
    await expect(page).toHaveURL(/\/de\/register\?plan=pro&interval=month/);

    const email = uniqueEmail("plan");
    await page.locator("#reg-name").fill("Paula Pro");
    await page.locator("#reg-email").fill(email);
    await page.locator("#reg-password").fill("sicheres-Passwort-123");
    await page.locator("#reg-confirm").fill("sicheres-Passwort-123");
    await page.locator('input[name="terms"]').check();
    await page.locator('form button[type="submit"]').click();
    await expect(page).toHaveURL(/\/de\/verify-email/);
    await page.goto(firstLink((await latestEmail(email)).text));

    await expect(page).toHaveURL(/\/de\/app\/settings\?upgrade=pro&interval=month/);
    const pro = page.getByTestId("plan-pro");
    await expect(pro).toContainText("Empfohlen");
    await expect(page.getByTestId("plan-plus")).not.toContainText("Empfohlen");
    await expect(page.getByRole("radio", { name: "Monatlich" })).toHaveAttribute("aria-checked", "true");
    await expect(pro.getByRole("button", { name: "Pro wählen" })).toBeVisible();
  });

  test("Webhook im Testmodus aus, Hinweise im Abo-Bereich", async ({ page, request }) => {
    // Webhook is disabled in mock mode
    const hook = await request.post("/api/stripe/webhook", { data: "{}" });
    expect(hook.status()).toBe(404);

    await registerAndVerify(page);
    const billing = await openBilling(page, "?checkout=error");
    await expect(billing.getByTestId("billing-notice")).toContainText("Es wurde nichts belastet.");
    // Unknown notice values are ignored
    await openBilling(page, "?checkout=<script>");
    await expect(page.getByTestId("billing-notice")).toHaveCount(0);
  });
});
