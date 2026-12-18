import { randomUUID } from "node:crypto";
import { expect, test } from "@playwright/test";
import { registerAndVerify, sql } from "./helpers";

/** Priority support (Pro): requests sent while logged in with Pro are flagged. */

async function sendContact(page: import("@playwright/test").Page, message: string) {
  await page.locator("#c-message").fill(message);
  await page.getByRole("button", { name: "Nachricht senden" }).click();
  await expect(page.getByText("Danke! Wir melden uns so bald wie möglich.")).toBeVisible();
}

async function messageRow(message: string) {
  const [row] = await sql<{ name: string; email: string; plan: string | null; priority: boolean; user_id: string | null }[]>`
    select name, email, plan, priority, user_id from contact_message where message = ${message}`;
  return row;
}

async function supportMail(marker: string) {
  for (let i = 0; i < 40; i++) {
    const [row] = await sql<{ subject: string; text: string }[]>`
      select subject, text from email_outbox where text like ${`%${marker}%`} order by created_at desc limit 1`;
    if (row) return row;
    await new Promise((r) => setTimeout(r, 250));
  }
  throw new Error("no support mail");
}

test.describe("Priorisierter Support", () => {
  test("Pro-Anfragen sind markiert, Gratis und anonym nicht", async ({ page, browser }) => {
    await sql`delete from app_rate_limit where key like 'contact:%'`;
    const { email } = await registerAndVerify(page, { name: "Paula Pro" });
    const [{ id: uid }] = await sql<{ id: string }[]>`select id from "user" where email = ${email}`;

    // Free plan, logged in: prefilled, no priority
    await page.goto("/de/app/settings#support");
    await expect(page.locator("#support")).toContainText("Hilfe und Support");
    await expect(page.locator("#support")).not.toContainText("priorisierten Support");
    await page.locator("#support").getByRole("link", { name: "Kontakt aufnehmen" }).click();
    await expect(page).toHaveURL(/\/de\/contact$/);
    await expect(page.locator("#c-name")).toHaveValue("Paula Pro");
    await expect(page.locator("#c-email")).toHaveValue(email);
    await expect(page.getByTestId("contact-priority")).toHaveCount(0);
    const freeMsg = `Frage gratis ${randomUUID().slice(0, 8)}`;
    await sendContact(page, freeMsg);
    expect(await messageRow(freeMsg)).toMatchObject({ plan: "free", priority: false, user_id: uid });
    const freeMail = await supportMail(freeMsg);
    expect(freeMail.subject).toBe("Neue Kontaktanfrage von Paula Pro");
    expect(freeMail.text).toContain(`Gesendet mit Konto ${email}, Plan Gratis.`);

    // Pro
    await sql`insert into subscription (user_id, plan, status, interval) values (${uid}, 'pro', 'active', 'year')
      on conflict (user_id) do update set plan = 'pro', status = 'active'`;
    await page.goto("/de/app/settings");
    await expect(page.locator("#support")).toContainText("priorisierten Support");
    await page.goto("/de/contact");
    await expect(page.getByTestId("contact-priority")).toContainText("bevorzugt bearbeitet");
    const proMsg = `Frage pro ${randomUUID().slice(0, 8)}`;
    await sendContact(page, proMsg);
    expect(await messageRow(proMsg)).toMatchObject({ plan: "pro", priority: true, user_id: uid });
    const proMail = await supportMail(proMsg);
    expect(proMail.subject).toBe("[Priorität · Pro] Neue Kontaktanfrage von Paula Pro");

    // Anonymous
    const anon = await browser.newPage();
    await anon.goto("/de/contact");
    await expect(anon.locator("#c-name")).toHaveValue("");
    await anon.locator("#c-name").fill("Ann Onym");
    await anon.locator("#c-email").fill("ann@example.ch");
    const anonMsg = `Frage anonym ${randomUUID().slice(0, 8)}`;
    await sendContact(anon, anonMsg);
    expect(await messageRow(anonMsg)).toMatchObject({ plan: null, priority: false, user_id: null });
    expect((await supportMail(anonMsg)).text).toContain("Gesendet ohne Anmeldung.");
    await anon.close();
  });
});
