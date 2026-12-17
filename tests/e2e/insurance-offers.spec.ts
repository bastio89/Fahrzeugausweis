import { createHmac } from "node:crypto";
import { expect, test } from "@playwright/test";
import { registerAndVerify, sql } from "./helpers";

const ADMIN_EMAIL = (process.env.ADMIN_EMAILS ?? "admin@example.ch").split(",")[0].trim();
const cronHeaders = { authorization: `Bearer ${process.env.CRON_SECRET}` };

/** Postback secret of the mock partner, derived like src/lib/offers/signing.ts. */
function mockPostbackSecret() {
  const key = process.env.OFFERS_SIGNING_SECRET || process.env.BETTER_AUTH_SECRET!;
  return createHmac("sha256", key).update("offers:postback:mock").digest("base64url");
}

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

/** ISO date n days from today (UTC). */
function isoInDays(n: number) {
  const d = new Date();
  d.setUTCDate(d.getUTCDate() + n);
  return d.toISOString().slice(0, 10);
}

/** Renewal date so that, with 3 months notice, the last day to give notice is about 20 days ahead. */
function renewalForNoticeSoon() {
  const notice = isoInDays(20);
  const [y, m, d] = notice.split("-").map(Number);
  const day = Math.min(d, 28);
  const month = m + 3;
  const year = y + Math.floor((month - 1) / 12);
  const mm = ((month - 1) % 12) + 1;
  return `${year}-${String(mm).padStart(2, "0")}-${String(day).padStart(2, "0")}`;
}

async function enterInsurance(page: import("@playwright/test").Page, id: string) {
  await page.goto(`/de/app/vehicles/${id}/edit#insurance`);
  await page.locator("#insuranceCompany").fill("Muster Versicherung");
  await page.locator("#insuranceCoverage").selectOption("partial");
  await page.locator("#insuranceRenewalDate").fill(renewalForNoticeSoon());
  await page.locator("#insuranceNoticeMonths").fill("3");
  await page.getByRole("button", { name: "Speichern" }).click();
  await expect(page).toHaveURL(new RegExp(`/de/app/vehicles/${id}$`));
}

/** Parameters the mock partner received. */
async function partnerParams(popup: import("@playwright/test").Page) {
  await popup.waitForLoadState();
  expect(new URL(popup.url()).pathname).toBe("/api/offers/mock-partner");
  const entries = await popup.locator("[data-param]").evaluateAll((els) => els.map((e) => [e.getAttribute("data-param"), e.textContent]));
  return Object.fromEntries(entries) as Record<string, string>;
}

test.describe("Partnerangebote: Platzierungen und Absprung", () => {
  test("Im Wechselfenster: Zwischenseite, Absprung ohne und mit Daten, Nicht jetzt", async ({ page }) => {
    const { email } = await registerAndVerify(page);
    const id = await createVehicle(page);

    // Outside of any data: the card asks for the insurance, no offer
    await expect(page.getByTestId("offer-box")).toHaveCount(0);
    await enterInsurance(page, id);

    // P1: highlighted, marked as partner offer with the commission disclosed
    const box = page.getByTestId("insurance-card").getByTestId("offer-box");
    await expect(box).toContainText("Partnerangebot");
    await expect(box).toContainText(/Noch \d+ Tage bis zum letzten Kündigungstag/);
    await expect(box).toContainText("Wir erhalten eine Provision, wenn du über diesen Link abschliesst.");

    // First click: hand-off page with the choice
    await box.getByTestId("offer-cta").click();
    await expect(page).toHaveURL(new RegExp(`/de/app/offers/${id}\\?placement=vehicle_card$`));
    const handoff = page.getByTestId("offer-handoff");
    await expect(handoff).toContainText("Weiter zu Muster-Vergleich");
    const fields = page.getByTestId("offer-prefill-fields");
    await expect(fields).toContainText("VW Golf 1.5 TSI");
    await expect(fields).toContainText("03.2021");
    await expect(fields).toContainText("1VB123");
    await expect(fields).not.toContainText("ZH");
    await expect(handoff).toContainText("Nie übergeben: Name, E-Mail, Kontrollschild, Stammnummer");

    // «Ohne Daten weiter»: the partner gets only the click id
    const [popup1] = await Promise.all([page.waitForEvent("popup"), page.getByTestId("offer-go-without-data").click()]);
    const p1 = await partnerParams(popup1);
    expect(Object.keys(p1).sort()).toEqual(["lang", "subid"]);
    const [click1] = await sql<{ id: string; data_shared: boolean; shared_fields: string[]; placement: string }[]>`
      select c.id, c.data_shared, c.shared_fields, c.placement from offer_click c join "user" u on u.id = c.user_id where u.email = ${email}`;
    expect(click1).toMatchObject({ id: p1.subid, data_shared: false, shared_fields: [], placement: "vehicle_card" });
    await popup1.close();

    // «Mit Fahrzeugdaten weiter» and remember: exactly the allowed fields, never plate or Stammnummer
    await page.getByLabel("Meine Wahl merken").check();
    const [popup2] = await Promise.all([page.waitForEvent("popup"), page.getByTestId("offer-go-with-data").click()]);
    const p2 = await partnerParams(popup2);
    expect(p2).toMatchObject({
      subid: p1.subid, // a second click within 30 minutes is the same click
      make_model: "VW Golf 1.5 TSI",
      first_registration: "2021-03",
      type_approval: "1VB123",
      power_kw: "110",
      current_insurer: "Muster Versicherung",
      coverage: "partial",
    });
    expect(JSON.stringify(p2)).not.toMatch(/Familienauto|erika|example\.ch/i);
    await popup2.close();
    const clicks = await sql<{ data_shared: boolean; shared_fields: string[] }[]>`
      select c.data_shared, c.shared_fields from offer_click c join "user" u on u.id = c.user_id where u.email = ${email}`;
    expect(clicks).toHaveLength(1);
    expect(clicks[0].data_shared).toBe(true);
    expect(clicks[0].shared_fields).toEqual(expect.arrayContaining(["makeModel", "firstRegistration", "typeApproval"]));
    expect((await consentOf(email)).sharing).toBe("always");

    // With a remembered choice the button goes straight to the partner, in a new tab
    await page.goto(`/de/app/vehicles/${id}`);
    const cta = page.getByTestId("insurance-card").getByTestId("offer-cta");
    await expect(cta).toHaveAttribute("target", "_blank");
    await expect(cta).toHaveAttribute("rel", "sponsored noopener");
    await expect(cta).toHaveAttribute("href", new RegExp(`^/api/offers/go\\?placement=vehicle_card&vehicle=${id}&locale=de$`));

    // «Hast du gewechselt?» after a click; «Nein» hides it
    const prompt = page.getByTestId("switch-prompt");
    await expect(prompt).toContainText("Hast du die Versicherung gewechselt?");
    await prompt.getByRole("button", { name: "Nein" }).click();
    await expect(page.getByTestId("switch-prompt")).toHaveCount(0);

    // P2 and P3 on the dashboard
    await page.goto("/de/app");
    await expect(page.getByTestId("dashboard-offer")).toContainText("Versicherung Familienauto");
    await expect(page.locator('[data-testid="reminder"][data-type="insurance"]').getByTestId("reminder-offer")).toBeVisible();

    // «Nicht jetzt»: gone until the next window, only the subtle link remains
    await page.getByTestId("dashboard-offer").getByRole("button", { name: "Nicht jetzt" }).click();
    await expect(page.getByTestId("dashboard-offer")).toHaveCount(0);
    await expect(page.getByTestId("reminder-offer")).toHaveCount(0);
    await page.goto(`/de/app/vehicles/${id}`);
    await expect(page.getByTestId("offer-box")).toHaveCount(0);
    await expect(page.getByTestId("offer-link")).toContainText("Prämien vergleichen");

    // Impressions are counted per day without a personal reference
    await expect
      .poll(async () => {
        const rows = await sql<{ placement: string }[]>`select placement from offer_impression_daily where partner_id = 'mock'`;
        return rows.map((r) => r.placement).sort();
      })
      .toEqual(expect.arrayContaining(["dashboard", "reminder", "vehicle_card"]));
  });

  test("Ohne Angebote in der App: keine Platzierung", async ({ page }) => {
    const { email } = await registerAndVerify(page);
    const id = await createVehicle(page);
    await enterInsurance(page, id);
    await expect(page.getByTestId("offer-box")).toBeVisible();

    await sql`update "user" set offers_in_app = false where email = ${email}`;
    await page.reload();
    await expect(page.getByTestId("offer-box")).toHaveCount(0);
    await expect(page.getByTestId("offer-link")).toHaveCount(0);
    await page.goto("/de/app");
    await expect(page.getByTestId("dashboard-offer")).toHaveCount(0);
    await expect(page.getByTestId("reminder-offer")).toHaveCount(0);
  });

  test("Weiterleitung: nur mit Login, nur eigene Fahrzeuge, ohne Wahl zur Zwischenseite", async ({ page, browser }) => {
    await registerAndVerify(page);
    const id = await createVehicle(page);

    // Without a signed choice and with «ask», the redirect goes to the hand-off page
    const res = await page.request.get(`/api/offers/go?vehicle=${id}&placement=reminder&locale=fr&share=1`, { maxRedirects: 0 });
    expect(res.status()).toBe(303);
    expect(res.headers().location).toMatch(new RegExp(`/fr/app/offers/${id}\\?placement=reminder$`));

    // A forged token is ignored
    const forged = await page.request.get(`/api/offers/go?vehicle=${id}&share=1&remember=1&token=abc`, { maxRedirects: 0 });
    expect(forged.headers().location).toMatch(/\/app\/offers\//);

    // Someone else's vehicle
    const other = await browser.newPage();
    await registerAndVerify(other);
    const foreign = await other.request.get(`/api/offers/go?vehicle=${id}`, { maxRedirects: 0 });
    expect(foreign.status()).toBe(404);
    await other.close();

    // Not logged in
    const anon = await browser.newContext();
    const anonRes = await anon.request.get(`http://localhost:${process.env.E2E_PORT ?? 3000}/api/offers/go?vehicle=${id}&locale=it`, { maxRedirects: 0 });
    expect(anonRes.status()).toBe(303);
    // after the login it continues on the hand-off page
    expect(anonRes.headers().location).toMatch(new RegExp(`/it/login\\?next=${encodeURIComponent(`/it/app/offers/${id}?placement=vehicle_card`)}$`));
    await anon.close();
  });
});

test.describe("Partnerangebote: Provisionen", () => {
  test("Postback, Admin-Auswertung, CSV, Export und Fristen", async ({ page, browser, request }) => {
    const { email } = await registerAndVerify(page);
    const id = await createVehicle(page);
    await enterInsurance(page, id);
    await page.getByTestId("insurance-card").getByTestId("offer-cta").click();
    const [partner] = await Promise.all([page.waitForEvent("popup"), page.getByTestId("offer-go-without-data").click()]);
    const { subid } = await partnerParams(partner);

    // The mock partner reports a sale to the real postback endpoint
    await partner.getByLabel("Status").selectOption("pending");
    await partner.getByRole("button", { name: "Postback senden" }).click();
    await expect(partner.locator("#notice")).toHaveText("Postback gesendet: neue Conversion.");
    await partner.close();
    const txid = `MOCK-${subid.slice(0, 8)}`;

    // Same transaction again: updated, not duplicated; «paid» is final
    const post = (params: Record<string, string>, secret = mockPostbackSecret()) =>
      request.post("/api/offers/postback/mock", { form: params, headers: { "x-postback-secret": secret } });
    expect((await (await post({ subid, txid, status: "approved", commission: "45.00" })).json()).created).toBe(false);
    await post({ subid, txid, status: "paid" });
    await post({ subid, txid, status: "pending" });
    const conv = await sql<{ status: string; commission_chf: string; click_id: string }[]>`
      select status, commission_chf, click_id from offer_conversion where partner_id = 'mock' and external_id = ${txid}`;
    expect(conv).toEqual([{ status: "paid", commission_chf: "45.00", click_id: subid }]);

    // Wrong secret, unknown network, invalid data
    expect((await post({ subid, txid: "X-1" }, "wrong")).status()).toBe(401);
    expect((await request.post("/api/offers/postback/generic", { form: { txid: "X-2" } })).status()).toBe(404);
    expect((await post({ txid: "" })).status()).toBe(400);
    // A sale without a known click is kept for the books
    const orphan = `ORPHAN-${subid.slice(0, 6)}`;
    expect((await request.get(`/api/offers/postback/mock?txid=${orphan}&subid=${crypto.randomUUID()}&secret=${encodeURIComponent(mockPostbackSecret())}&commission=10`)).ok()).toBe(true);
    const [o] = await sql<{ click_id: string | null }[]>`select click_id from offer_conversion where external_id = ${orphan}`;
    expect(o.click_id).toBeNull();

    // Data export of the person: the click, without values
    const exp = await (await page.request.get("/api/export")).json();
    expect(exp.offerClicks).toEqual([expect.objectContaining({ partner: "mock", placement: "vehicle_card", dataShared: false, sharedFields: [], vehicle: "Familienauto" })]);
    expect(exp.account.settings).toMatchObject({ offersInApp: true, offersEmail: false, offersDataSharing: "ask" });

    // Admin: statistics and CSV for the accounting
    await sql`delete from "user" where email = ${ADMIN_EMAIL}`;
    const admin = await browser.newPage();
    await registerAndVerify(admin, { email: ADMIN_EMAIL, name: "Ada Admin" });
    await admin.goto("/de/app/admin");
    const section = admin.getByTestId("admin-offers");
    await expect(section).toContainText("Partnerangebote (30 Tage)");
    await expect(section.getByTestId("admin-offers-table")).toContainText("Fahrzeugkarte");
    await expect(section.getByTestId("admin-offers-latest")).toContainText(/CHF.45\.00 · ausbezahlt/);
    await expect(admin.getByTestId("admin-system")).toContainText("Partnerangebote");
    const csv = await (await admin.request.get("/api/admin/offers")).text();
    expect(csv).toContain(`mock,${txid},sale,paid,45.00`);
    expect(csv).not.toContain(email);
    expect((await page.request.get("/api/admin/offers")).status()).toBe(404); // not for normal users
    await admin.close();

    // Daily reconciliation: the mock partner has no report interface
    const sync = await request.get("/api/cron/offers-sync", { headers: cronHeaders });
    expect(await sync.json()).toEqual({ partner: "mock", skipped: "no_report_api" });
    expect((await request.get("/api/cron/offers-sync")).status()).toBe(401);

    // After 13 months the click loses its link to the person; the commission stays
    await sql`update offer_click set created_at = now() - interval '14 months' where id = ${subid}`;
    const cleanup = await (await request.get("/api/cron/cleanup", { headers: cronHeaders })).json();
    expect(cleanup.offerClicksAnonymised).toBeGreaterThanOrEqual(1);
    const [click] = await sql<{ user_id: string | null; vehicle_id: string | null }[]>`select user_id, vehicle_id from offer_click where id = ${subid}`;
    expect(click).toEqual({ user_id: null, vehicle_id: null });
    const [kept] = await sql<{ n: number }[]>`select count(*)::int as n from offer_conversion where click_id = ${subid}`;
    expect(kept.n).toBe(1);
  });
});

test.describe("Partnerangebote: E-Mail", () => {
  const runReminders = (request: import("@playwright/test").APIRequestContext) => request.get("/api/cron/reminders", { headers: cronHeaders });

  test("Angebotsblock nur mit Einwilligung, Abmeldelink schaltet nur die Angebote ab", async ({ page, browser, request }) => {
    // With consent: the reminder e-mail carries the marked offer
    const { email } = await registerAndVerify(page, { offersEmail: true });
    const id = await createVehicle(page);
    await enterInsurance(page, id);
    const impressions = async () =>
      Number((await sql`select coalesce(sum(count), 0)::int as n from offer_impression_daily where partner_id = 'mock' and placement = 'email'`)[0].n);
    const before = await impressions();
    expect((await runReminders(request)).ok()).toBe(true);
    const [mail] = await sql<{ text: string; html: string }[]>`
      select text, html from email_outbox where "to" = ${email} and subject <> 'Bitte bestätige deine E-Mail-Adresse' order by created_at desc limit 1`;
    expect(mail.text).toContain("— Partnerangebot —");
    expect(mail.text).toContain("Bevor sich die Versicherung für Familienauto verlängert: Vergleiche die Prämien bei Muster-Vergleich.");
    expect(mail.text).toContain("Wir erhalten eine Provision, wenn du über diesen Link abschliesst.");
    const offerUrl = mail.text.match(/Prämien vergleichen: (\S+)/)![1];
    expect(offerUrl).toMatch(new RegExp(`/api/offers/go\\?vehicle=${id}&placement=email&locale=de$`));
    const unsubscribe = mail.text.match(/Keine Partnerangebote mehr per E-Mail: (\S+)/)![1];
    expect(mail.html).toContain("Partnerangebot");
    expect(mail.html).toContain(offerUrl.replaceAll("&", "&amp;"));
    expect(await impressions()).toBeGreaterThan(before);

    // The offer link from the e-mail, logged out: login first, then the hand-off page
    const anon = await browser.newContext();
    const res = await anon.request.get(offerUrl, { maxRedirects: 0 });
    expect(res.headers().location).toContain(`/de/login?next=${encodeURIComponent(`/de/app/offers/${id}?placement=email`)}`);
    await anon.close();

    // A tampered link changes nothing
    await page.goto(unsubscribe.replace(/s=[^&]+/, "s=falsch"));
    await expect(page.getByRole("heading", { level: 1 })).toHaveText("Link ungültig");
    expect((await consentOf(email)).offers_email).toBe(true);

    // The real link: only the offers are off, the reminders stay
    await page.context().clearCookies();
    await page.goto(unsubscribe);
    await expect(page).toHaveURL(/\/de\/offers\/unsubscribed$/);
    await expect(page.getByRole("heading", { level: 1 })).toHaveText("Abgemeldet");
    const after = await consentOf(email);
    expect(after).toMatchObject({ offers_email: false, consent_at: null, in_app: true });
    const [u] = await sql<{ email_reminders: boolean }[]>`select email_reminders from "user" where email = ${email}`;
    expect(u.email_reminders).toBe(true);
    const [log] = await sql<{ meta: { source: string; value: boolean } }[]>`
      select a.meta from audit_log a join "user" u on u.id = a.user_id
      where u.email = ${email} and a.action = 'offers.consent' order by a.created_at desc limit 1`;
    expect(log.meta).toEqual({ source: "unsubscribe", value: false });
  });

  test("Ohne Einwilligung kein Angebot in der E-Mail", async ({ page, request }) => {
    const { email } = await registerAndVerify(page);
    const id = await createVehicle(page);
    await enterInsurance(page, id);
    await runReminders(request);
    const [mail] = await sql<{ text: string; subject: string }[]>`
      select text, subject from email_outbox where "to" = ${email} and subject <> 'Bitte bestätige deine E-Mail-Adresse' order by created_at desc limit 1`;
    expect(mail.text).toContain("Letzter Tag für die Kündigung der Versicherung");
    expect(mail.text).not.toContain("Partnerangebot");
    expect(mail.text).not.toContain("/api/offers/");
  });
});
