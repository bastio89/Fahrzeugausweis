import path from "node:path";
import { expect, test } from "@playwright/test";
import { firstLink, latestEmail, registerAndVerify, sql, uniqueEmail } from "./helpers";

const PHOTO = path.join(__dirname, "../../public/icon-512.png");

async function setPlan(email: string, plan: "free" | "plus") {
  const [u] = await sql<{ id: string }[]>`select id from "user" where email = ${email}`;
  await sql`insert into subscription (user_id, plan, status, interval) values (${u.id}, ${plan}, 'active', 'month')
    on conflict (user_id) do update set plan = ${plan}, status = 'active'`;
  return u.id;
}

test.describe("Haushalt teilen", () => {
  test("Einladen, annehmen, gemeinsam erfassen, entfernen", async ({ page, browser }) => {
    page.on("dialog", (d) => d.accept());
    const { email: ownerEmail } = await registerAndVerify(page, { name: "Erika Muster" });
    const ownerId = await setPlan(ownerEmail, "free");
    const [v] = await sql<{ id: string }[]>`
      insert into vehicle (user_id, vehicle_type, plate_canton, plate_number, make_model, fuel_type)
      values (${ownerId}, 'pw', 'BE', '654321', 'Skoda Octavia', 'diesel') returning id`;
    const detail = `/de/app/vehicles/${v.id}`;

    // Free plan: upsell instead of the invite form
    await page.goto(detail);
    await expect(page.getByTestId("household-upsell")).toBeVisible();
    await expect(page.getByTestId("household-invite")).toHaveCount(0);

    // Plus: invite by email
    await setPlan(ownerEmail, "plus");
    await page.reload();
    const partnerEmail = uniqueEmail("partner");
    const invite = page.getByTestId("household-invite");
    await invite.locator("#household-email").fill(ownerEmail);
    await invite.getByRole("button", { name: "Einladen" }).click();
    await expect(page.getByTestId("household-invite-status")).toContainText("deine eigene Adresse");
    await invite.locator("#household-email").fill(partnerEmail.toUpperCase());
    await invite.getByRole("button", { name: "Einladen" }).click();
    await expect(page.getByTestId("household-invite-status")).toContainText(`Einladung an ${partnerEmail} verschickt.`);
    await expect(page.getByTestId("household-invitation")).toContainText(partnerEmail);
    await expect(page.getByTestId("household-card")).toContainText("1 von 3 Plätzen belegt");
    const mail = await latestEmail(partnerEmail, "teilt ein Fahrzeug");
    expect(mail.text).toContain("«Skoda Octavia»");
    const inviteUrl = new URL(firstLink(mail.text));
    expect(inviteUrl.pathname).toMatch(/^\/de\/app\/invite\/[A-Za-z0-9_-]{43}$/);

    // Someone else with the link cannot accept it
    const otherContext = await browser.newContext();
    const other = await otherContext.newPage();
    await registerAndVerify(other, { name: "Fremde Person" });
    await other.goto(inviteUrl.pathname);
    await expect(other.getByTestId("invite-problem")).toContainText(`Die Einladung gilt für ${partnerEmail}`);
    await expect(other.getByTestId("invite-accept")).toHaveCount(0);
    await otherContext.close();

    // The invited person signs up with that address and accepts
    const partnerContext = await browser.newContext();
    const partner = await partnerContext.newPage();
    partner.on("dialog", (d) => d.accept());
    await registerAndVerify(partner, { name: "Max Muster", email: partnerEmail });
    await partner.goto(inviteUrl.pathname);
    await expect(partner.getByTestId("invite-summary")).toHaveText("Erika Muster möchte «Skoda Octavia» mit dir teilen.");
    await partner.getByTestId("invite-accept").click();
    await expect(partner).toHaveURL(new RegExp(`${detail}$`));
    await expect(partner.getByTestId("shared-by")).toHaveText("Geteilt von Erika Muster");
    await expect(partner.getByRole("link", { name: "Dossier", exact: true })).toHaveCount(0);
    await expect(partner.getByRole("link", { name: "Bearbeiten" })).toHaveCount(0);
    await expect(partner.getByTestId("household-card")).toContainText("Erika Muster teilt dieses Fahrzeug mit dir");

    // The link works only once
    await partner.goto(inviteUrl.pathname);
    await expect(partner.getByTestId("invite-problem")).toContainText("abgelaufen oder wurde zurückgezogen");

    // Vehicle list: shared section
    await partner.goto("/de/app/vehicles");
    await expect(partner.getByTestId("shared-vehicles")).toContainText("Skoda Octavia");
    await expect(partner.getByTestId("shared-vehicles")).toContainText("Geteilt von Erika Muster");

    // Partner records a fill-up and reads a receipt whose photo goes to the owner's documents
    await partner.goto(`${detail}/fuel`);
    const fuelForm = partner.getByTestId("fuel-form");
    await fuelForm.locator("#date").fill("2026-12-01");
    await fuelForm.locator("#quantity").fill("45.5");
    await fuelForm.locator("#totalChf").fill("82.30");
    await fuelForm.locator("#odometerKm").fill("120500");
    await fuelForm.getByRole("button", { name: "Speichern" }).click();
    await expect.poll(async () => (await sql`select user_id from fuel_entry where vehicle_id = ${v.id}`).map((r) => r.user_id)).toEqual([ownerId]);

    // The partner has no plan of their own: on the shared vehicle the owner's Plus applies
    await partner.goto(`${detail}/costs`);
    await expect(partner.getByTestId("receipt-scan-link")).toBeVisible();
    await partner.goto(`${detail}/receipt?from=costs`);
    await expect(partner.getByTestId("receipt-upgrade")).toHaveCount(0);
    await partner.goto(`${detail}/service`);
    const serviceForm = partner.getByTestId("service-form");
    await serviceForm.getByTestId("doc-reader-input").setInputFiles(PHOTO);
    await expect(serviceForm.getByTestId("doc-reader-result")).toContainText("Das Foto liegt unter Dokumente.");
    // The reading counts towards the owner's scans
    expect((await sql`select user_id from scan_job where vehicle_id = ${v.id}`).map((r) => r.user_id)).toEqual([ownerId]);
    const [doc] = await sql<{ user_id: string; file_key: string }[]>`select user_id, file_key from document where vehicle_id = ${v.id}`;
    expect(doc.user_id).toBe(ownerId);
    expect((await partner.request.get(`/api/files/${doc.file_key}`, { maxRedirects: 0 })).status()).toBeLessThan(400);

    // Owner sees the partner's entry and can open the file; owner-only pages stay closed to the partner
    await page.goto(`${detail}/fuel`);
    await expect(page.getByRole("cell", { name: "45.50 l" })).toBeVisible();
    expect((await partner.request.get(`${detail}/edit`)).status()).toBe(404);
    expect((await partner.request.get(`${detail}/dossier`)).status()).toBe(404);

    // Owner downgrades: the partner loses access until the plan includes sharing again
    await setPlan(ownerEmail, "free");
    expect((await partner.request.get(detail)).status()).toBe(404);
    expect((await partner.request.get(`/api/files/${doc.file_key}`, { maxRedirects: 0 })).status()).toBe(404);
    await setPlan(ownerEmail, "plus");

    // Owner removes the partner
    await page.goto(detail);
    await expect(page.getByTestId("household-member")).toContainText("Max Muster");
    await page.getByTestId("household-member").getByRole("button", { name: "Entfernen" }).click();
    await expect(page.getByTestId("household-member")).toHaveCount(0);
    expect((await partner.request.get(detail)).status()).toBe(404);
    await partnerContext.close();
  });

  test("Mitbenutzer kann selbst austreten", async ({ page, browser }) => {
    page.on("dialog", (d) => d.accept());
    const { email: ownerEmail } = await registerAndVerify(page, { name: "Anna Halter" });
    const ownerId = await setPlan(ownerEmail, "plus");
    const [v] = await sql<{ id: string }[]>`
      insert into vehicle (user_id, vehicle_type, make_model) values (${ownerId}, 'pw', 'Fiat Panda') returning id`;
    const partnerContext = await browser.newContext();
    const partner = await partnerContext.newPage();
    partner.on("dialog", (d) => d.accept());
    const { email: partnerEmail } = await registerAndVerify(partner, { name: "Beat Mitfahrer" });
    const [p] = await sql<{ id: string }[]>`select id from "user" where email = ${partnerEmail}`;
    await sql`insert into vehicle_member (vehicle_id, user_id) values (${v.id}, ${p.id})`;

    await partner.goto("/de/app");
    await expect(partner.getByTestId("shared-vehicles")).toContainText("Fiat Panda");
    await partner.goto(`/de/app/vehicles/${v.id}`);
    await partner.getByTestId("household-leave").click();
    await expect(partner).toHaveURL(/\/de\/app\/vehicles$/);
    await expect(partner.getByTestId("shared-vehicles")).toHaveCount(0);
    await partnerContext.close();
  });
});
