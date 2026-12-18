import { randomUUID } from "node:crypto";
import { promises as fs } from "node:fs";
import path from "node:path";
import { expect, test } from "@playwright/test";
import { registerAndVerify, sql } from "./helpers";

const storageRoot = path.resolve(process.env.LOCAL_STORAGE_DIR ?? ".data/storage");
const cronHeaders = { authorization: `Bearer ${process.env.CRON_SECRET}` };
const ADMIN_EMAIL = (process.env.ADMIN_EMAILS ?? "admin@example.ch").split(",")[0].trim();

async function writeObject(key: string, ageHours: number) {
  const file = path.join(storageRoot, key);
  await fs.mkdir(path.dirname(file), { recursive: true });
  await fs.writeFile(file, "x");
  await fs.writeFile(`${file}.meta`, JSON.stringify({ contentType: "image/jpeg" }));
  const t = new Date(Date.now() - ageHours * 3_600_000);
  await fs.utimes(file, t, t);
}

const exists = (key: string) =>
  fs.access(path.join(storageRoot, key)).then(
    () => true,
    () => false,
  );

test.describe("Betrieb", () => {
  test("Health-Check meldet App und Datenbank", async ({ request }) => {
    const res = await request.get("/api/health");
    expect(res.status()).toBe(200);
    expect(res.headers()["cache-control"]).toContain("no-store");
    const body = await res.json();
    expect(body).toMatchObject({ status: "ok", database: "ok" });
    expect(JSON.stringify(body)).not.toMatch(/secret|key|password/i);
  });

  test("Aufräum-Cron entfernt Abgelaufenes und lässt Aktuelles stehen", async ({ page, request }) => {
    expect((await request.get("/api/cron/cleanup")).status()).toBe(401);
    expect((await request.get("/api/cron/cleanup", { headers: { authorization: "Bearer falsch" } })).status()).toBe(401);

    const { email } = await registerAndVerify(page);
    const [{ id: uid }] = await sql<{ id: string }[]>`select id from "user" where email = ${email}`;

    // Unconfirmed scan from two days ago with image and holder data; a fresh one stays.
    const oldImage = `users/${uid}/scans/${randomUUID()}.jpg`;
    const newImage = `users/${uid}/scans/${randomUUID()}.jpg`;
    await writeObject(oldImage, 48);
    await writeObject(newImage, 1);
    const [oldJob] = await sql<{ id: string }[]>`
      insert into scan_job (user_id, status, provider, image_key, result, created_at)
      values (${uid}, 'done', 'mock', ${oldImage}, ${sql.json({ raw: { "18": "123.456.789" }, values: {}, holder: { name: "Erika Muster" } })}, now() - interval '2 days')
      returning id`;
    const [newJob] = await sql<{ id: string }[]>`
      insert into scan_job (user_id, status, provider, image_key, created_at)
      values (${uid}, 'done', 'mock', ${newImage}, now() - interval '1 hour') returning id`;

    // Direct uploads that were never turned into a document
    const staleUpload = `uploads/${uid}/${randomUUID()}`;
    const freshUpload = `uploads/${uid}/${randomUUID()}`;
    await writeObject(staleUpload, 30);
    await writeObject(freshUpload, 2);

    const [oldAudit] = await sql<{ id: string }[]>`
      insert into audit_log (user_id, action, ip, created_at) values (${uid}, 'e2e.old', '192.0.2.1', now() - interval '40 days') returning id`;
    const [newAudit] = await sql<{ id: string }[]>`
      insert into audit_log (user_id, action, ip) values (${uid}, 'e2e.new', '192.0.2.2') returning id`;
    const rlKey = `e2e:${randomUUID()}`;
    await sql`insert into app_rate_limit (key, count, window_start) values (${rlKey}, 3, now() - interval '3 days')`;

    const res = await request.get("/api/cron/cleanup", { headers: cronHeaders });
    expect(res.status()).toBe(200);
    const report = await res.json();
    expect(report.expiredScans).toBeGreaterThanOrEqual(1);
    expect(report.staleUploads).toBeGreaterThanOrEqual(1);

    const [o] = await sql<{ status: string; image_key: string | null; result: Record<string, unknown> }[]>`
      select status, image_key, result from scan_job where id = ${oldJob.id}`;
    expect(o.status).toBe("discarded");
    expect(o.image_key).toBeNull();
    expect(o.result).not.toHaveProperty("holder");
    expect(o.result).toHaveProperty("raw");
    expect(await exists(oldImage)).toBe(false);

    const [n] = await sql<{ status: string; image_key: string | null }[]>`select status, image_key from scan_job where id = ${newJob.id}`;
    expect(n).toEqual({ status: "done", image_key: newImage });
    expect(await exists(newImage)).toBe(true);

    expect(await exists(staleUpload)).toBe(false);
    expect(await exists(freshUpload)).toBe(true);

    expect((await sql`select ip from audit_log where id = ${oldAudit.id}`)[0].ip).toBeNull();
    expect((await sql`select ip from audit_log where id = ${newAudit.id}`)[0].ip).toBe("192.0.2.2");
    expect(await sql`select 1 from app_rate_limit where key = ${rlKey}`).toHaveLength(0);

    // Running it again changes nothing
    const again = await (await request.get("/api/cron/cleanup", { headers: cronHeaders })).json();
    expect(again.expiredScans).toBe(0);
  });

  test("Admin-Bereich nur für Admins", async ({ page, browser }) => {
    // Normal user: no link, page does not exist
    await registerAndVerify(page);
    await expect(page.getByRole("link", { name: "Admin" })).toHaveCount(0);
    const res = await page.goto("/de/app/admin");
    expect(res?.status()).toBe(404);

    // Admin (ADMIN_EMAILS)
    await sql`delete from "user" where email = ${ADMIN_EMAIL}`;
    const admin = await browser.newPage();
    await registerAndVerify(admin, { email: ADMIN_EMAIL, name: "Ada Admin" });
    const [{ id: adminId }] = await sql<{ id: string }[]>`select id from "user" where email = ${ADMIN_EMAIL}`;
    const marker = `Testanfrage ${randomUUID().slice(0, 8)}`;
    await sql`insert into contact_message (name, email, message) values ('Kim Kontakt', 'kim@example.ch', ${marker})`;
    const proMarker = `Pro-Anfrage ${randomUUID().slice(0, 8)}`;
    await sql`insert into contact_message (name, email, message, plan, priority) values ('Pia Pro', 'pia@example.ch', ${proMarker}, 'pro', true)`;
    await sql`insert into scan_job (user_id, status, provider, model, corrections, duration_ms)
      values (${adminId}, 'confirmed', 'mock', 'mock', ${sql.json(["18", "26"])}, 1200)`;

    await admin.getByRole("link", { name: "Admin" }).first().click();
    await expect(admin).toHaveURL(/\/de\/app\/admin$/);
    await expect(admin.getByRole("heading", { level: 1, name: "Admin" })).toBeVisible();
    await expect(admin.getByTestId("admin-users")).toContainText("Nutzer");
    await expect(admin.getByTestId("admin-scans")).toBeVisible();
    await expect(admin.getByTestId("admin-field-corrections")).toContainText("Feld 18");
    await expect(admin.getByTestId("admin-latest-users")).toContainText(ADMIN_EMAIL);
    await expect(admin.getByTestId("admin-messages")).toContainText(marker);
    const proItem = admin.getByTestId("admin-messages").locator("li", { hasText: proMarker });
    await expect(proItem).toContainText("Priorität");
    await expect(proItem).toContainText("Plan: pro");
    await expect(admin.getByTestId("admin-messages").locator("li", { hasText: marker })).not.toContainText("Priorität");
    const system = admin.getByTestId("admin-system");
    await expect(system).toContainText("Texterkennung");
    await expect(system).not.toContainText(process.env.CRON_SECRET!);
    await admin.close();
  });
});
