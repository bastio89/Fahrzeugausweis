import { expect, test, type Page } from "@playwright/test";
import { registerAndVerify, sql } from "./helpers";

function iso(d: Date) {
  return new Intl.DateTimeFormat("en-CA", { timeZone: "Europe/Zurich" }).format(d);
}
const today = () => iso(new Date());
const plusDays = (n: number) => iso(new Date(Date.now() + n * 86_400_000));
const plusYears = (isoDate: string, n: number) => `${Number(isoDate.slice(0, 4)) + n}${isoDate.slice(4)}`;

async function createVehicle(page: Page, fields: Record<string, string>) {
  await page.goto("/de/app/vehicles/new");
  for (const [id, value] of Object.entries(fields)) await page.locator(`#${id}`).fill(value);
  await page.getByRole("button", { name: "Speichern" }).click();
  await expect(page.getByTestId("vehicle-name")).toBeVisible();
  return page.url().split("/").pop()!;
}

const item = (page: Page, title: string) => page.getByTestId("reminder").filter({ has: page.getByTestId("reminder-title").getByText(title, { exact: true }) });

test.describe("Erinnerungen", () => {
  test("anlegen, erledigen, wiederholen, bearbeiten und löschen", async ({ page }) => {
    const { email } = await registerAndVerify(page);
    await createVehicle(page, { nickname: "Familienauto", f_36: "15.03.2023" });

    await page.goto("/de/app/reminders");
    await expect(page.locator('[data-testid="reminder"][data-type="mfk"]')).toHaveCount(1);
    await expect(page.locator('[data-testid="reminder"][data-type="vignette"]')).toHaveCount(1);
    // The vignette reminder links to the official shop of the BAZG, in a new tab
    const shop = page.locator('[data-testid="reminder"][data-type="vignette"]').getByTestId("vignette-shop");
    await expect(shop).toHaveAttribute("href", "https://via.admin.ch/shop/");
    await expect(shop).toHaveAttribute("target", "_blank");

    // Custom reminder needs a title
    await page.getByTestId("new-reminder").locator("summary").click();
    await page.locator("#type").selectOption("custom");
    await page.locator("#dueDate").fill(plusDays(5));
    await page.getByRole("button", { name: "Speichern" }).click();
    await expect(page.getByText("Bitte gib einen Titel ein.")).toBeVisible();

    await page.locator("#title").fill("Ölwechsel");
    await page.locator("#vehicleId").selectOption({ label: "Familienauto" });
    await page.getByRole("button", { name: "Speichern" }).click();
    await expect(item(page, "Ölwechsel")).toHaveAttribute("data-state", "soon");
    await expect(item(page, "Ölwechsel")).toContainText("in 5 Tagen");

    // Dashboard shows it among the next due items
    await page.goto("/de/app");
    await expect(page.getByTestId("dashboard-reminders")).toContainText("Ölwechsel");
    await page.goto("/de/app/reminders");

    // One-off: done
    await item(page, "Ölwechsel").getByRole("button", { name: "Erledigt" }).click();
    await expect(item(page, "Ölwechsel")).toHaveAttribute("data-state", "done");

    // Yearly: moves to the next date and stays open
    const vignette = page.locator('[data-testid="reminder"][data-type="vignette"]');
    const [before] = await sql<{ due: string }[]>`
      select to_char(r.due_date, 'YYYY-MM-DD') as due from reminder r join "user" u on u.id = r.user_id
      where u.email = ${email} and r.type = 'vignette'`;
    await vignette.getByRole("button", { name: "Erledigt" }).click();
    await expect
      .poll(async () => {
        const [r] = await sql<{ due: string; status: string }[]>`
          select to_char(r.due_date, 'YYYY-MM-DD') as due, r.status from reminder r join "user" u on u.id = r.user_id
          where u.email = ${email} and r.type = 'vignette'`;
        return `${r.due}/${r.status}`;
      })
      .toBe(`${plusYears(before.due, 1)}/open`);

    // Edit reopens a done reminder (done ones sit in a collapsed section)
    await page.getByText(/^Erledigte anzeigen/).click();
    await item(page, "Ölwechsel").getByRole("link", { name: "Bearbeiten" }).click();
    await expect(page).toHaveURL(/\/de\/app\/reminders\/[0-9a-f-]{36}\/edit/);
    await page.locator("#title").fill("Ölwechsel 5W-30");
    await page.getByRole("button", { name: "Speichern" }).click();
    await expect(page).toHaveURL(/\/de\/app\/reminders$/);
    await expect(item(page, "Ölwechsel 5W-30")).toHaveAttribute("data-state", "soon");

    // Auto reminders cannot be deleted, own ones can
    await expect(page.locator('[data-testid="reminder"][data-type="mfk"]').getByRole("button", { name: "Löschen" })).toHaveCount(0);
    await item(page, "Ölwechsel 5W-30").getByRole("button", { name: "Löschen" }).click();
    await expect(item(page, "Ölwechsel 5W-30")).toHaveCount(0);
  });

  test("MFK bestanden aktualisiert das Fahrzeug; Standard-Erinnerungen anlegen", async ({ page }) => {
    const { email } = await registerAndVerify(page);
    const id = await createVehicle(page, { nickname: "Golf", f_36: "15.03.2019", f_39: "ZH 10.06.2024" });
    await page.goto(`/de/app/vehicles/${id}/reminders`);
    const mfk = page.locator('[data-testid="reminder"][data-type="mfk"]');
    await expect(mfk).toContainText("10.06.2027");

    await mfk.getByText("MFK bestanden").click();
    await mfk.locator('input[name="inspectionDate"]').fill(today());
    await mfk.getByRole("button", { name: "Speichern" }).click();
    await expect
      .poll(async () => {
        const [v] = await sql<{ last: string; due: string }[]>`
          select to_char(v.last_inspection_date, 'YYYY-MM-DD') as last, to_char(r.due_date, 'YYYY-MM-DD') as due
          from vehicle v join reminder r on r.vehicle_id = v.id and r.type = 'mfk' where v.id = ${id}`;
        return v ? `${v.last}/${v.due}` : "";
      })
      .toBe(`${today()}/${plusYears(today(), 2)}`);

    await page.getByRole("button", { name: "Vignette- und Reifenwechsel-Erinnerungen anlegen" }).click();
    await expect(page.locator('[data-testid="reminder"][data-type="tires"]')).toHaveCount(2);
    await expect(page.getByRole("button", { name: "Vignette- und Reifenwechsel-Erinnerungen anlegen" })).toHaveCount(0);
    const [{ n }] = await sql<{ n: number }[]>`
      select count(*)::int as n from reminder r join "user" u on u.id = r.user_id where u.email = ${email} and r.type = 'vignette'`;
    expect(n).toBe(1); // not duplicated
  });

  test("Cron versendet fällige Erinnerungen genau einmal", async ({ page, request }) => {
    expect((await request.get("/api/cron/reminders")).status()).toBe(401);
    expect((await request.get("/api/cron/reminders", { headers: { authorization: "Bearer falsch" } })).status()).toBe(401);

    const { email } = await registerAndVerify(page);
    const id = await createVehicle(page, { nickname: "Cron-Auto" });
    const [u] = await sql<{ id: string }[]>`select id from "user" where email = ${email}`;
    await sql`delete from reminder where user_id = ${u.id}`; // keep the digest independent of today's date
    await sql`insert into reminder (user_id, vehicle_id, type, title, due_date, lead_days) values (${u.id}, ${id}, 'custom', 'Test-Termin', ${plusDays(3)}, 7)`;
    await sql`insert into reminder (user_id, vehicle_id, type, title, due_date, lead_days) values (${u.id}, ${id}, 'custom', 'Später', ${plusDays(60)}, 7)`;

    const auth = { authorization: `Bearer ${process.env.CRON_SECRET}` };
    const res = await request.get("/api/cron/reminders", { headers: auth });
    expect(res.status()).toBe(200);
    expect((await res.json()).emails).toBeGreaterThanOrEqual(1);

    const mails = await sql<{ subject: string; text: string }[]>`
      select subject, text from email_outbox where "to" = ${email} and subject like 'Erinnerung%'`;
    expect(mails).toHaveLength(1);
    expect(mails[0].subject).toBe("Erinnerung: Test-Termin");
    expect(mails[0].text).toContain("(Cron-Auto)");
    expect(mails[0].text).not.toContain("Später");

    await request.get("/api/cron/reminders", { headers: auth });
    const [{ n }] = await sql<{ n: number }[]>`
      select count(*)::int as n from email_outbox where "to" = ${email} and subject like 'Erinnerung%'`;
    expect(n).toBe(1);
  });

  test("Push-Anmeldung speichert und entfernt das Gerät", async ({ page, request }) => {
    const sub = { endpoint: `https://push.example.test/${Date.now()}`, keys: { p256dh: "B".repeat(87), auth: "a".repeat(22) } };
    expect((await request.post("/api/push/subscribe", { data: sub })).status()).toBe(401);

    const { email } = await registerAndVerify(page);
    expect((await page.request.post("/api/push/subscribe", { data: { endpoint: "http://insecure.test/x", keys: sub.keys } })).status()).toBe(400);
    expect((await page.request.post("/api/push/subscribe", { data: sub })).status()).toBe(200);
    const rows = await sql<{ endpoint: string; push: boolean }[]>`
      select p.endpoint, u.push_reminders as push from push_subscription p join "user" u on u.id = p.user_id where u.email = ${email}`;
    expect(rows).toEqual([{ endpoint: sub.endpoint, push: true }]);

    expect((await page.request.delete("/api/push/subscribe", { data: { endpoint: sub.endpoint } })).status()).toBe(200);
    const [{ n }] = await sql<{ n: number }[]>`select count(*)::int as n from push_subscription where endpoint = ${sub.endpoint}`;
    expect(n).toBe(0);
  });

  test("Service Worker wird ohne Cache ausgeliefert", async ({ request }) => {
    const res = await request.get("/sw.js");
    expect(res.status()).toBe(200);
    expect(res.headers()["content-type"]).toContain("javascript");
    expect(res.headers()["cache-control"]).toContain("no-cache");
    expect(await res.text()).toContain("showNotification");
  });
});

test.describe("Kalender-Abo", () => {
  test("geheimer Link liefert die offenen Erinnerungen als ICS, ohne Kontrollschild", async ({ page, request }) => {
    await registerAndVerify(page);
    await createVehicle(page, { nickname: "Familienauto", f_36: "15.03.2023", f_15: "ZH 123456" });

    await page.goto("/de/app/reminders");
    const card = page.getByTestId("calendar-subscribe");
    await card.getByRole("button", { name: "Kalender-Link erstellen" }).click();
    const field = card.getByRole("textbox", { name: "Kalender-Link" });
    await expect(field).toHaveValue(/\/api\/calendar\/[A-Za-z0-9_-]{43}\.ics$/);
    await expect(card.getByRole("link", { name: "Apple Kalender" })).toHaveAttribute("href", /^webcal:\/\//);
    await expect(card.getByRole("link", { name: "Google Kalender" })).toHaveAttribute("href", /calendar\.google\.com.*cid=webcal/);
    const url = await field.inputValue();

    const res = await request.get(url);
    expect(res.status()).toBe(200);
    expect(res.headers()["content-type"]).toContain("text/calendar");
    const ics = await res.text();
    expect(ics).toContain("BEGIN:VCALENDAR");
    expect(ics).toMatch(/SUMMARY;LANGUAGE=de:Vignette \d{4} kaufen · Familienauto/);
    expect(ics).toContain("MFK voraussichtlich fällig · Familienauto");
    expect(ics).not.toContain("123456");

    // A new link replaces the old one
    page.once("dialog", (d) => d.accept());
    await card.getByRole("button", { name: "Neuen Link erstellen" }).click();
    await expect(field).not.toHaveValue(url);
    expect((await request.get(url)).status()).toBe(404);

    // Ending the subscription removes the link
    const second = await field.inputValue();
    page.once("dialog", (d) => d.accept());
    await card.getByRole("button", { name: "Kalender-Abo beenden" }).click();
    await expect(card.getByRole("button", { name: "Kalender-Link erstellen" })).toBeVisible();
    expect((await request.get(second)).status()).toBe(404);
  });
});
