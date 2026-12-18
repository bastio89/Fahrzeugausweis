import { expect, test } from "@playwright/test";
import { logout, registerAndVerify, sql } from "./helpers";

test.describe("Sprache", () => {
  test("Globus-Menü im Header wechselt die Seite und merkt sich die Wahl ein Jahr", async ({ page, context }) => {
    await page.goto("/de/features?ref=test");
    const trigger = page.getByRole("button", { name: "Sprache: Deutsch" }).first();
    await trigger.click();
    await expect(trigger).toHaveAttribute("aria-expanded", "true");
    const list = page.getByRole("navigation", { name: "Sprache" });
    await expect(list.getByRole("link", { name: "Deutsch" })).toHaveAttribute("aria-current", "true");
    await expect(list.getByRole("link", { name: "Français" })).toHaveAttribute("hreflang", "fr");
    await expect(list.getByRole("link", { name: "Français" })).toHaveAttribute("href", "/fr/features");

    await page.keyboard.press("Escape");
    await expect(list).toBeHidden();

    await trigger.click();
    await list.getByRole("link", { name: "Français" }).click();
    await expect(page).toHaveURL(/\/fr\/features\?ref=test$/);
    await expect(page.locator("html")).toHaveAttribute("lang", "fr-CH");
    const cookie = (await context.cookies()).find((c) => c.name === "NEXT_LOCALE");
    expect(cookie?.value).toBe("fr");
    expect(cookie!.expires * 1000 - Date.now()).toBeGreaterThan(300 * 24 * 60 * 60 * 1000);
  });

  test("Footer öffnet dieselbe Liste", async ({ page }) => {
    await page.goto("/it");
    const trigger = page.locator("footer").getByRole("button", { name: "Lingua: Italiano" });
    await trigger.click();
    await page.getByRole("navigation", { name: "Lingua" }).getByRole("link", { name: "Deutsch" }).click();
    await expect(page).toHaveURL(/\/de$/);
  });

  test("In der App gilt die Sprache des Kontos, auch für Links und den nächsten Login", async ({ page }) => {
    const { email, password } = await registerAndVerify(page);
    const accountLocale = async () => (await sql<{ locale: string }[]>`select locale from "user" where email = ${email}`)[0]?.locale;

    // Account menu: language next to settings and logout
    await page.getByRole("button", { name: /^Konto:/ }).click();
    await page.getByRole("navigation", { name: "Sprache" }).getByRole("link", { name: "Français" }).click();
    await expect(page).toHaveURL(/\/fr\/app$/);
    await expect.poll(accountLocale).toBe("fr");

    // A link in another language keeps the page and its query, in the account's language
    await page.goto("/de/app/vehicles?view=list");
    await expect(page).toHaveURL(/\/fr\/app\/vehicles\?view=list$/);

    // Settings: applies on selection, no save button
    await page.goto("/fr/app/settings");
    await expect(page.getByRole("radio", { name: /Français/ })).toBeChecked();
    await page.locator("#language label", { hasText: "Italiano" }).click();
    await expect(page).toHaveURL(/\/it\/app\/settings$/);
    await expect.poll(accountLocale).toBe("it");
    await expect(page.getByRole("radio", { name: /Italiano/ })).toBeChecked();

    // A login started on a German page opens the app in the account's language
    await logout(page);
    await page.goto("/de/login");
    await page.locator("#login-email").fill(email);
    await page.locator("#login-password").fill(password);
    await page.locator('form button[type="submit"]').click();
    await expect(page).toHaveURL(/\/it\/app$/);
  });
});

test.describe("Sprach-Hinweis", () => {
  test.use({ locale: "fr-CH" });

  test("schlägt die Browsersprache vor, ohne umzuleiten", async ({ page }) => {
    await page.goto("/de/pricing");
    await expect(page).toHaveURL(/\/de\/pricing$/);
    const hint = page.getByRole("complementary", { name: "Veholio existe aussi en français." });
    await expect(hint).toBeVisible();
    await hint.getByRole("link", { name: "Passer au français" }).click();
    await expect(page).toHaveURL(/\/fr\/pricing$/);

    // A made choice is final
    await page.goto("/de/pricing");
    await page.waitForTimeout(1500);
    await expect(page.getByRole("complementary", { name: /existe aussi/ })).toHaveCount(0);
  });

  test("bleibt nach dem Schliessen weg", async ({ page }) => {
    await page.goto("/de/faq");
    await page.getByRole("complementary", { name: /existe aussi/ }).getByRole("button", { name: "Fermer" }).click();
    await page.reload();
    await page.waitForTimeout(1500);
    await expect(page.getByRole("complementary", { name: /existe aussi/ })).toHaveCount(0);
    await expect(page).toHaveURL(/\/de\/faq$/);
  });
});

test.describe("Englisch", () => {
  test.use({ locale: "en-GB" });

  test("ganze Website auf Englisch, mit Hinweis nur für Besucher ohne Landessprache", async ({ page }) => {
    await page.goto("/en");
    await expect(page.locator("html")).toHaveAttribute("lang", "en-CH");
    await expect(page.getByRole("heading", { level: 1 })).toContainText("Your vehicle registration");
    await expect(page.locator('link[rel="alternate"][hreflang="en"]')).toHaveAttribute("href", /\/en$/);

    await page.goto("/en/guide/field/18");
    await expect(page.getByRole("heading", { level: 1 })).toContainText("Vehicle ID number");

    // On a German page, an English-only browser is offered English
    await page.goto("/de/faq");
    const hint = page.getByRole("complementary", { name: "Veholio is also available in English." });
    await hint.getByRole("link", { name: "Switch to English" }).click();
    await expect(page).toHaveURL(/\/en\/faq$/);
    await expect(page.getByText("Does the app replace the registration document?")).toBeVisible();
  });
});

test.describe("Englisches Telefon, Deutsch als zweite Sprache", () => {
  test.use({ locale: "en-GB", extraHTTPHeaders: { "Accept-Language": "en-GB,de-CH;q=0.9" } });

  test("kein Hinweis, wenn die Seitensprache auch im Browser steht", async ({ page }) => {
    await page.addInitScript(() => {
      Object.defineProperty(navigator, "languages", { get: () => ["en-GB", "de-CH"] });
    });
    await page.goto("/de/pricing");
    await page.waitForTimeout(1500);
    await expect(page.getByRole("complementary", { name: /also available/ })).toHaveCount(0);
  });
});
