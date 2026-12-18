import { expect, test } from "@playwright/test";
import { latestEmail, firstLink, logout, registerAndVerify, sql, totp, uniqueEmail } from "./helpers";

test.describe("Konto", () => {
  test("Registrierung, E-Mail-Bestätigung, Logout und Login", async ({ page }) => {
    const { email, password } = await registerAndVerify(page);
    await expect(page.getByRole("heading", { level: 1 })).toContainText("Erika Muster");

    await logout(page);

    await page.goto("/de/app");
    await expect(page).toHaveURL(/\/de\/login\?next=/);
    await page.locator("#login-email").fill(email);
    await page.locator("#login-password").fill("falsches-passwort-1");
    await page.locator('form button[type="submit"]').click();
    await expect(page.getByText("E-Mail oder Passwort ist falsch.")).toBeVisible();
    await page.locator("#login-password").fill(password);
    await page.locator('form button[type="submit"]').click();
    await expect(page).toHaveURL(/\/de\/app$/);
  });

  test("Unbestätigte E-Mail kann sich nicht anmelden", async ({ page }) => {
    const email = uniqueEmail();
    await page.goto("/fr/register");
    await page.locator("#reg-name").fill("Jean Exemple");
    await page.locator("#reg-email").fill(email);
    await page.locator("#reg-password").fill("motdepasse-sur-123");
    await page.locator("#reg-confirm").fill("motdepasse-sur-123");
    await page.locator('input[name="terms"]').check();
    await page.locator('form button[type="submit"]').click();
    await expect(page).toHaveURL(/\/fr\/verify-email/);
    const mail = await latestEmail(email);
    expect(mail.subject).toBe("Veuillez confirmer votre adresse e-mail");

    await page.goto("/fr/login");
    await page.locator("#login-email").fill(email);
    await page.locator("#login-password").fill("motdepasse-sur-123");
    await page.locator('form button[type="submit"]').click();
    await expect(page.getByText("Veuillez d'abord confirmer votre adresse e-mail")).toBeVisible();
  });

  test("Passwort zurücksetzen", async ({ page }) => {
    const { email } = await registerAndVerify(page);
    await logout(page);
    await page.goto("/de/forgot-password");
    await page.locator("#forgot-email").fill(email);
    await page.locator('form button[type="submit"]').click();
    await expect(page.getByText("Falls ein Konto mit dieser E-Mail existiert")).toBeVisible();
    const mail = await latestEmail(email, "Passwort");
    await page.goto(firstLink(mail.text));
    await expect(page).toHaveURL(/\/de\/reset-password\?token=/);
    await page.locator("#reset-password").fill("neues-Passwort-456");
    await page.locator("#reset-confirm").fill("neues-Passwort-456");
    await page.locator('form button[type="submit"]').click();
    await expect(page.getByText("Passwort geändert.")).toBeVisible();
    await page.goto("/de/login");
    await page.locator("#login-email").fill(email);
    await page.locator("#login-password").fill("neues-Passwort-456");
    await page.locator('form button[type="submit"]').click();
    await expect(page).toHaveURL(/\/de\/app$/);
  });

  test("Zwei-Faktor-Authentifizierung und Kontolöschung", async ({ page }) => {
    const { email, password } = await registerAndVerify(page);
    await page.goto("/de/app/settings");
    await page.getByRole("button", { name: "2FA aktivieren" }).click();
    await page.locator("#tf-pass").fill(password);
    await page.locator("form").filter({ has: page.locator("#tf-pass") }).getByRole("button", { name: "2FA aktivieren" }).click();
    const secret = (await page.getByTestId("totp-secret").textContent())!.trim();
    await page.locator("#tf-verify").fill(totp(secret));
    await page.getByRole("button", { name: "Code bestätigen" }).click();
    await expect(page.getByText("2FA ist aktiv.").first()).toBeVisible();

    await logout(page);
    await page.goto("/de/login");
    await page.locator("#login-email").fill(email);
    await page.locator("#login-password").fill(password);
    await page.locator('form button[type="submit"]').click();
    await expect(page).toHaveURL(/\/de\/two-factor/);
    await page.locator("#tf-code").fill(totp(secret));
    await page.locator('form button[type="submit"]').click();
    await expect(page).toHaveURL(/\/de\/app$/);

    // Export works
    const exportRes = await page.request.get("/api/export");
    expect(exportRes.status()).toBe(200);
    expect((await exportRes.json()).account.email).toBe(email);

    // Delete account
    await page.goto("/de/app/settings");
    await page.locator("#s-delete").fill("LÖSCHEN");
    await page.getByRole("button", { name: "Konto löschen" }).click();
    await expect(page).toHaveURL(/\/de\?deleted=1/);
    const rows = await sql`select id from "user" where email = ${email}`;
    expect(rows).toHaveLength(0);
    const mail = await latestEmail(email, "gelöscht");
    expect(mail.text).toContain("gelöscht");
  });

  test("Magic Link", async ({ page }) => {
    const { email } = await registerAndVerify(page);
    await logout(page);
    await page.goto("/it/login");
    await page.locator("#login-email").fill(email);
    await page.getByRole("button", { name: "Ricevi un link via e-mail" }).click();
    await expect(page.getByText("Ti abbiamo inviato un link di accesso")).toBeVisible();
    const mail = await latestEmail(email, "accesso");
    await page.goto(firstLink(mail.text));
    // The app opens in the account's language (registered in German), whatever page the login started on
    await expect(page).toHaveURL(/\/de\/app$/);
  });
});
