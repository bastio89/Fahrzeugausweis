import path from "node:path";
import { expect, test, type Page } from "@playwright/test";
import { registerAndVerify, sql } from "./helpers";

/** Vehicle dossier (PDF) and share link: Plus/Pro only, owner decides what is visible. */

async function userId(email: string) {
  const [u] = await sql<{ id: string }[]>`select id from "user" where email = ${email}`;
  return u.id;
}

async function setPlan(uid: string, plan: "free" | "plus" | "pro") {
  await sql`
    insert into subscription (user_id, plan, status, interval) values (${uid}, ${plan}, 'active', 'year')
    on conflict (user_id) do update set plan = excluded.plan, status = 'active'`;
}

/** A used car with a few years of history. */
async function seedVehicle(uid: string) {
  const [v] = await sql<{ id: string }[]>`
    insert into vehicle (user_id, nickname, vehicle_type, fuel_type, plate_canton, plate_number, stammnummer, vehicle_category,
      make_model, vin, type_approval, body_type, color, seats_total, seats_front, curb_weight_kg, gross_weight_kg,
      first_registration, displacement_ccm, last_inspection_date, last_inspection_canton, emission_code, power_kw)
    values (${uid}, 'Familienauto', 'pw', 'benzin', 'ZH', '123456', '123.456.789', 'Personenwagen',
      'VW Golf 1.5 TSI', 'WVWZZZAUZLW000001', '1VB123', 'Limousine', 'grau', 5, 2, 1290, 1800,
      '2021-03-15', 1498, '2025-03-10', 'ZH', 'EURO 6d', 110)
    returning id`;
  const id = v.id;
  for (const [date, km] of [
    ["2022-03-01", 15200],
    ["2023-03-01", 31800],
    ["2024-03-01", 47100],
    ["2025-03-01", 61900],
    ["2026-06-01", 78400],
  ] as const) {
    await sql`insert into odometer_entry (user_id, vehicle_id, date, km) values (${uid}, ${id}, ${date}, ${km})`;
  }
  for (const [category, amount, date, km, note] of [
    ["service", "489.00", "2024-03-05", 47200, "Grosser Service, Bremsflüssigkeit"],
    ["tires", "860.00", "2025-10-20", 70100, "Winterreifen neu"],
    ["service", "312.50", "2026-03-12", 75600, "Ölwechsel und Inspektion"],
    ["insurance", "1240.00", "2026-01-01", null, null],
  ] as const) {
    await sql`insert into cost_entry (user_id, vehicle_id, category, amount_chf, date, odometer_km, note)
      values (${uid}, ${id}, ${category}, ${amount}, ${date}, ${km}, ${note})`;
  }
  for (const [date, qty, chf, km] of [
    ["2026-04-02", "45.0", "85.10", 76100],
    ["2026-04-28", "41.2", "78.90", 76780],
    ["2026-05-21", "43.5", "82.20", 77490],
  ] as const) {
    await sql`insert into fuel_entry (user_id, vehicle_id, date, quantity, unit, total_chf, odometer_km, full_tank)
      values (${uid}, ${id}, ${date}, ${qty}, 'l', ${chf}, ${km}, true)`;
  }
  await sql`insert into document (user_id, vehicle_id, category, title, file_key, file_name, mime_type, size_bytes, document_date)
    values (${uid}, ${id}, 'inspection', 'MFK-Bericht 2025', 'users/x/doc.pdf', 'mfk.pdf', 'application/pdf', 1000, '2025-03-10'),
           (${uid}, ${id}, 'insurance', 'Police 2026', 'users/x/police.pdf', 'police.pdf', 'application/pdf', 1000, '2026-01-01')`;
  return id;
}

async function shareToken(vehicleId: string) {
  const [r] = await sql<{ share_token: string | null; share_views: number }[]>`
    select share_token, share_views from vehicle_listing where vehicle_id = ${vehicleId}`;
  return r;
}

async function fillListing(page: Page) {
  await page.locator("#askingPrice").fill("18'900");
  await page.locator("#description").fill("Gepflegt, nichtraucher.\nServiceheft lückenlos.");
  await page.locator("#contactName").fill("Erika Muster");
  await page.locator("#contactPhone").fill("079 123 45 67");
  await page.locator("#contactEmail").fill("erika@example.ch");
}

test.describe("Fahrzeugdossier und Teilen-Link", () => {
  test("Gratis-Plan: Hinweis statt Dossier, PDF gesperrt", async ({ page }) => {
    const { email } = await registerAndVerify(page);
    const vid = await seedVehicle(await userId(email));
    await page.goto(`/de/app/vehicles/${vid}/dossier`);
    await expect(page.getByTestId("dossier-upgrade")).toContainText("Ab Plus verfügbar");
    await expect(page.getByTestId("listing-form")).toHaveCount(0);
    const res = await page.request.get(`/api/vehicles/${vid}/dossier`);
    expect(res.status()).toBe(403);
  });

  test("Plus: Angaben, PDF, Link teilen, neu erzeugen, deaktivieren, Downgrade", async ({ page, browser }) => {
    await sql`delete from app_rate_limit where key like 'share-pdf:%'`;
    const { email } = await registerAndVerify(page);
    const uid = await userId(email);
    await setPlan(uid, "plus");
    const vid = await seedVehicle(uid);

    await page.goto(`/de/app/vehicles/${vid}`);
    await page.getByRole("link", { name: "Dossier" }).click();
    await expect(page).toHaveURL(new RegExp(`/de/app/vehicles/${vid}/dossier$`));

    // Validation
    await page.locator("#askingPrice").fill("viel");
    await page.getByRole("button", { name: "Speichern" }).click();
    await expect(page.getByText("Bitte einen Betrag in ganzen Franken eingeben")).toBeVisible();

    await fillListing(page);
    await page.getByRole("button", { name: "Speichern" }).click();
    await expect(page.getByText("Gespeichert.")).toBeVisible();
    const [saved] = await sql<{ asking_price_chf: number; contact_phone: string; show_identifiers: boolean }[]>`
      select asking_price_chf, contact_phone, show_identifiers from vehicle_listing where vehicle_id = ${vid}`;
    expect(saved).toEqual({ asking_price_chf: 18900, contact_phone: "079 123 45 67", show_identifiers: false });

    // PDF
    const pdf = await page.request.get(`/api/vehicles/${vid}/dossier?locale=de`);
    expect(pdf.status()).toBe(200);
    expect(pdf.headers()["content-type"]).toBe("application/pdf");
    expect(pdf.headers()["content-disposition"]).toContain('filename="Fahrzeugdossier-VW-Golf-1.5-TSI.pdf"');
    const body = await pdf.body();
    expect(body.subarray(0, 5).toString()).toBe("%PDF-");
    expect(body.length).toBeGreaterThan(5000);

    // Share link
    await page.getByRole("button", { name: "Link erstellen" }).click();
    await expect(page.getByTestId("share-url")).toHaveText(/\/v\/[A-Za-z0-9_-]{32}$/);
    const first = (await shareToken(vid)).share_token!;
    await expect(page.getByTestId("share-views")).toContainText("Noch nicht aufgerufen");

    // Owner view does not count
    await page.goto(`/de/v/${first}`);
    await expect(page.getByText("Das ist die Ansicht für Personen mit dem Link.")).toBeVisible();

    // Visitor without account; the locale-less link redirects
    const visitorContext = await browser.newContext({ locale: "de-CH" });
    const visitor = await visitorContext.newPage();
    await visitor.goto(`/v/${first}`);
    await expect(visitor).toHaveURL(new RegExp(`/de/v/${first}$`));
    await expect(visitor.getByRole("heading", { level: 1 })).toHaveText("VW Golf 1.5 TSI");
    await expect(visitor.getByTestId("shared-price")).toContainText(/CHF 18['’]900\.–/);
    await expect(visitor.getByTestId("shared-price")).toContainText("Erika Muster");
    await expect(visitor.getByRole("link", { name: /Anrufen/ })).toHaveAttribute("href", "tel:0791234567");
    await expect(visitor.getByText("Serviceheft lückenlos.")).toBeVisible();
    await expect(visitor.getByTestId("shared-technical")).toContainText(/1['’]498 cm³/);
    await expect(visitor.getByTestId("shared-history")).toContainText("Ölwechsel und Inspektion");
    await expect(visitor.getByTestId("shared-history")).toContainText("MFK-Bericht 2025");
    // Hidden by default: identifiers, plate, insurance documents, amounts
    const text = await visitor.locator("main").innerText();
    expect(text).not.toContain("WVWZZZAUZLW000001");
    expect(text).not.toContain("123.456.789");
    expect(text).not.toContain("123456");
    expect(text).not.toContain("Police 2026");
    expect(text).not.toContain("312.50");
    await expect(visitor.locator('meta[name="robots"]')).toHaveAttribute("content", /noindex/);
    await expect.poll(async () => (await shareToken(vid)).share_views).toBe(1);

    const sharedPdf = await visitor.request.get(`/api/share/${first}/dossier?locale=fr`);
    expect(sharedPdf.status()).toBe(200);
    expect(sharedPdf.headers()["content-disposition"]).toContain("Dossier-vehicule-");

    // Photo is served only when released and present
    expect((await visitor.request.get(`/api/share/${first}/photo`)).status()).toBe(404);
    await page.goto(`/de/app/vehicles/${vid}`);
    await page.locator('input[name="photo"]').setInputFiles(path.join(__dirname, "../../public/icon-512.png"));
    await expect(page.locator('img[src^="/api/files/users/"]').first()).toBeVisible();
    const photo = await visitor.request.get(`/api/share/${first}/photo`);
    expect(photo.status()).toBe(200);
    expect(photo.headers()["content-type"]).toBe("image/webp");

    // Release identifiers → visible
    await page.goto(`/de/app/vehicles/${vid}/dossier`);
    await expect(page.getByTestId("share-views")).toContainText("1 Aufruf");
    await page.getByLabel("Stammnummer und Fahrgestellnummer (VIN)").check();
    await page.getByRole("button", { name: "Speichern" }).click();
    await expect(page.getByText("Gespeichert.")).toBeVisible();
    await visitor.reload();
    await expect(visitor.getByTestId("shared-technical")).toContainText("WVWZZZAUZLW000001");

    // Rotate: old link dies
    page.once("dialog", (d) => d.accept());
    await page.getByRole("button", { name: "Neuen Link erzeugen" }).click();
    await expect.poll(async () => (await shareToken(vid)).share_token).not.toBe(first);
    const second = (await shareToken(vid)).share_token!;
    await visitor.goto(`/de/v/${first}`);
    await expect(visitor.getByRole("heading", { name: "Link nicht verfügbar" })).toBeVisible();
    expect((await visitor.request.get(`/api/share/${first}/dossier`)).status()).toBe(404);
    await visitor.goto(`/de/v/${second}`);
    await expect(visitor.getByTestId("shared-price")).toBeVisible();

    // Downgrade pauses the link, upgrade brings it back
    await setPlan(uid, "free");
    await visitor.reload();
    await expect(visitor.getByRole("heading", { name: "Link nicht verfügbar" })).toBeVisible();
    await page.reload();
    await expect(page.getByTestId("dossier-upgrade")).toContainText("Dein Link ist pausiert");
    await setPlan(uid, "pro");
    await visitor.reload();
    await expect(visitor.getByTestId("shared-price")).toBeVisible();

    // Disable
    await page.reload();
    page.once("dialog", (d) => d.accept());
    await page.getByRole("button", { name: "Link deaktivieren" }).click();
    await expect(page.getByRole("button", { name: "Link erstellen" })).toBeVisible();
    expect((await shareToken(vid)).share_token).toBeNull();
    await visitor.reload();
    await expect(visitor.getByRole("heading", { name: "Link nicht verfügbar" })).toBeVisible();

    const actions = await sql<{ action: string }[]>`select action from audit_log where user_id = ${uid} and action like 'share.%' order by created_at`;
    expect(actions.map((a) => a.action)).toEqual(["share.created", "share.rotated", "share.disabled"]);
    await visitorContext.close();
  });

  test("Servicebuch, Reifen und Code 178; der Link läuft nach 90 Tagen ab und lässt sich verlängern", async ({ page, browser }) => {
    const { email } = await registerAndVerify(page);
    const uid = await userId(email);
    await setPlan(uid, "plus");
    const vid = await seedVehicle(uid);
    await sql`update vehicle set raw_fields = '{"14": "178 Halterwechsel verboten"}'::jsonb where id = ${vid}`;
    // A service book entry linked to the 2026 cost appears once, with its workshop
    const [cost] = await sql<{ id: string }[]>`select id from cost_entry where vehicle_id = ${vid} and date = '2026-03-12'`;
    await sql`insert into service_entry (user_id, vehicle_id, kind, date, odometer_km, workshop, work, cost_entry_id)
      values (${uid}, ${vid}, 'service', '2026-03-12', 75600, 'Garage Muster AG', 'Ölwechsel und Inspektion', ${cost.id})`;
    await sql`insert into tire_set (user_id, vehicle_id, season, label, size, dot, tread_mm, tread_measured_at, storage, mounted)
      values (${uid}, ${vid}, 'winter', 'Michelin Alpin 6', '205/55 R16 91H', '3823', 6.5, '2025-10-20', 'Keller Garage Muster', true)`;

    await page.goto(`/de/app/vehicles/${vid}/dossier`);
    await expect(page.getByTestId("dossier-178")).toContainText("Code 178");
    await page.getByRole("button", { name: "Link erstellen" }).click();
    await expect(page.getByTestId("share-valid-until")).toContainText("Gültig bis");
    const token = (await shareToken(vid)).share_token!;

    const visitorContext = await browser.newContext();
    const visitor = await visitorContext.newPage();
    await visitor.goto(`/de/v/${token}`);
    const history = visitor.getByTestId("shared-history");
    await expect(history).toContainText("Ölwechsel und Inspektion · Garage Muster AG");
    await expect(history.getByText("Ölwechsel und Inspektion", { exact: false })).toHaveCount(1);
    await expect(visitor.getByTestId("shared-tires")).toContainText("Winterreifen · Michelin Alpin 6");
    await expect(visitor.getByTestId("shared-tires")).toContainText("DOT 3823");
    await expect(visitor.getByTestId("shared-tires")).toContainText("montiert");
    await expect(visitor.getByTestId("shared-tires")).not.toContainText("Keller");
    // Code 178 stays a hint for the seller
    await expect(visitor.getByTestId("shared-vehicle")).not.toContainText("Halterwechsel");

    // 91 days later the link no longer works, the PDF neither
    await sql`update vehicle_listing set share_created_at = now() - interval '91 days' where vehicle_id = ${vid}`;
    await visitor.reload();
    await expect(visitor.getByRole("heading", { name: "Link nicht verfügbar" })).toBeVisible();
    expect((await visitor.request.get(`/api/share/${token}/dossier`)).status()).toBe(404);
    await page.reload();
    await expect(page.getByTestId("share-expired")).toContainText("abgelaufen");

    // Extending keeps the same link and QR code
    await page.getByTestId("share-extend").click();
    await expect(page.getByTestId("share-valid-until")).toBeVisible();
    expect((await shareToken(vid)).share_token).toBe(token);
    await visitor.reload();
    await expect(visitor.getByTestId("shared-price")).toBeVisible();
    await visitorContext.close();
  });
});
