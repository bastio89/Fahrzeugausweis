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

type ConsentRow = { offers_email: boolean; consent_at: Date | null; asked_at: Date | null; in_app: boolean; sharing: string };

async function consentOf(email: string) {
  const [row] = await sql<ConsentRow[]>`
    select offers_email, offers_email_consent_at as consent_at, offers_email_asked_at as asked_at,
           offers_in_app as in_app, offers_data_sharing as sharing
    from "user" where email = ${email}`;
  return row;
}

test.describe("Partnerangebote: Einwilligung", () => {
  test("Checkbox bei der Registrierung ist freiwillig und nicht vorausgewählt", async ({ page }) => {
    await page.goto("/de/register");
    const box = page.locator('input[name="offersEmail"]');
    await expect(box).toBeVisible();
    await expect(box).not.toBeChecked();
    await expect(page.getByText(/Hinweise auf Partnerangebote erhalten/)).toBeVisible();

    // Registering works without it, and the choice is recorded as asked
    const { email } = await registerAndVerify(page);
    const row = await consentOf(email);
    expect(row.offers_email).toBe(false);
    expect(row.consent_at).toBeNull();
    expect(row.asked_at).not.toBeNull();
    expect(row).toMatchObject({ in_app: true, sharing: "ask" });
    await expect(page.getByTestId("offers-consent-prompt")).toHaveCount(0);

    // The generic update-user endpoint cannot switch the consent on
    const origin = new URL(page.url()).origin;
    const res = await page.request.post("/api/auth/update-user", {
      data: { offersEmail: true, name: "Erika Muster" },
      headers: { origin },
    });
    expect(res.ok(), `${res.status()} ${await res.text()}`).toBe(true);
    expect((await consentOf(email)).offers_email).toBe(false);
  });

  test("Einwilligung bei der Registrierung wird mit Zeitpunkt gespeichert", async ({ page }) => {
    const { email } = await registerAndVerify(page, { offersEmail: true });
    const row = await consentOf(email);
    expect(row.offers_email).toBe(true);
    expect(row.consent_at).not.toBeNull();

    const [mail] = await sql<{ text: string }[]>`
      select text from email_outbox where "to" = ${email} order by created_at asc limit 1`;
    expect(mail.text).toContain("Du hast zugestimmt, per E-Mail Hinweise auf Partnerangebote zu erhalten.");

    const [log] = await sql<{ meta: { source: string; value: boolean } }[]>`
      select a.meta from audit_log a join "user" u on u.id = a.user_id
      where u.email = ${email} and a.action = 'offers.consent'`;
    expect(log.meta).toEqual({ source: "register", value: true });
  });

  test("Einstellungen: Angebote, E-Mail und Datenweitergabe", async ({ page }) => {
    const { email } = await registerAndVerify(page, { offersEmail: true });
    await page.goto("/de/app/settings#offers");
    const form = page.getByTestId("offers-form");
    await expect(form).toContainText(/Eingewilligt am/);

    await form.getByLabel("Hinweise auf Partnerangebote per E-Mail").uncheck();
    await form.getByLabel("Angebote in der App anzeigen").uncheck();
    await form.getByLabel("Nie mitgeben").check();
    await form.getByRole("button", { name: "Speichern" }).click();
    await expect(form.getByText("Gespeichert")).toBeVisible();
    expect(await consentOf(email)).toMatchObject({ offers_email: false, consent_at: null, in_app: false, sharing: "never" });

    await page.reload();
    await expect(form.getByLabel("Hinweise auf Partnerangebote per E-Mail")).not.toBeChecked();
    await expect(form.getByLabel("Nie mitgeben")).toBeChecked();
    await form.getByLabel("Hinweise auf Partnerangebote per E-Mail").check();
    await form.getByRole("button", { name: "Speichern" }).click();
    await expect(form.getByText("Gespeichert")).toBeVisible();
    const row = await consentOf(email);
    expect(row.offers_email).toBe(true);
    expect(row.consent_at).not.toBeNull();
  });

  test("Bestehende Konten werden einmal gefragt", async ({ page }) => {
    const { email } = await registerAndVerify(page);
    await sql`update "user" set offers_email_asked_at = null where email = ${email}`;
    await page.goto("/de/app");
    const prompt = page.getByTestId("offers-consent-prompt");
    await expect(prompt).toContainText("Sollen wir dich vor deiner Kündigungsfrist erinnern?");
    await prompt.getByRole("button", { name: "Ja, gerne" }).click();
    await expect(prompt).toHaveCount(0);
    const row = await consentOf(email);
    expect(row.offers_email).toBe(true);
    expect(row.asked_at).not.toBeNull();

    await page.reload();
    await expect(page.getByTestId("offers-consent-prompt")).toHaveCount(0);
  });

  test("Seite «So finanzieren wir uns» ist öffentlich verlinkt", async ({ page }) => {
    await page.goto("/de");
    await page.getByRole("contentinfo").getByRole("link", { name: "So finanzieren wir uns" }).click();
    await expect(page).toHaveURL(/\/de\/how-we-earn$/);
    await expect(page.getByRole("heading", { level: 1 })).toHaveText("So finanzieren wir uns");
    await expect(page.getByText(/Name, E-Mail, Kontrollschild, Stammnummer/)).toBeVisible();
  });
});
