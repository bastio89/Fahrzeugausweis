import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import sharp from "sharp";
import { expect, test, type Page } from "@playwright/test";
import { generateSamples } from "../../scripts/generate-samples";
import { registerAndVerify, sql } from "./helpers";

const dir = fs.mkdtempSync(path.join(os.tmpdir(), "scan-e2e-"));
const sample = (name: string) => path.join(dir, name);
const storageFile = (key: string) => path.join(process.cwd(), ".data", "storage", key);

test.beforeAll(async ({ browser }) => {
  await generateSamples(dir);
  await sharp({ create: { width: 200, height: 200, channels: 3, background: "#888" } }).jpeg().toFile(sample("tiny.jpg"));
  // The on-device OCR reads the layout of the real document. The sample on the guide page
  // follows it, so a "photo" of it (screenshot, as JPEG like from a phone camera) is read.
  const page = await browser.newPage({ viewport: { width: 1280, height: 1000 }, deviceScaleFactor: 2 });
  await page.goto("/de/guide");
  const shot = await page.getByRole("region", { name: "Rechte Seite: Fahrzeug" }).screenshot();
  await sharp(shot).jpeg({ quality: 85 }).toFile(sample("guide-vehicle.jpg"));
  await page.close();
});

async function userId(email: string) {
  const [u] = await sql<{ id: string }[]>`select id from "user" where email = ${email}`;
  return u.id;
}

/** Makes the on-device OCR fail (files not loadable), so the photo goes to the (mock) AI. */
async function blockDeviceOcr(page: Page) {
  await page.route("**/ocr/**", (route) => route.abort());
}

async function uploadAndAnalyze(page: Page, file: string) {
  await page.goto("/de/app/scan");
  await page.getByTestId("scan-file").setInputFiles(sample(file));
  await expect(page.getByTestId("scan-preview")).toBeVisible();
  await page.getByTestId("scan-analyze").click();
}

async function latestJob(uid: string) {
  const [job] = await sql<{ id: string; status: string; image_key: string | null; corrections: string[] | null; error: string | null }[]>`
    select id, status, image_key, corrections, error from scan_job where user_id = ${uid} order by created_at desc limit 1`;
  return job;
}

async function latestJobDetails(uid: string) {
  const [job] = await sql<{ id: string; provider: string; model: string | null; image_key: string | null; result: Record<string, unknown> }[]>`
    select id, provider, model, image_key, result from scan_job where user_id = ${uid} order by created_at desc limit 1`;
  return job;
}

test.describe("Ausweis-Scan", () => {
  test("Texterkennung auf dem Gerät: ohne KI und ohne Bild-Upload", async ({ page }) => {
    const { email } = await registerAndVerify(page);
    const uid = await userId(email);
    const uploads: string[] = [];
    // A photo is >100 kB; the OCR result alone is a few kB.
    page.on("request", async (req) => {
      if (req.method() === "POST" && Number((await req.allHeaders())["content-length"] ?? 0) > 50_000) uploads.push(req.url());
    });

    await uploadAndAnalyze(page, "guide-vehicle.jpg");
    await expect(page).toHaveURL(/\/de\/app\/scan\/[0-9a-f-]{36}$/, { timeout: 45_000 });
    const job = await latestJobDetails(uid);
    expect(job.provider).toBe("ocr");
    expect(job.model).toBe("tesseract-deu");
    expect(job.image_key).toBeNull();
    expect(job.result.ocrReasons).toEqual([]);
    expect(uploads).toEqual([]);
    expect(fs.existsSync(path.join(process.cwd(), ".data", "storage", "users", uid, "scans"))).toBe(false);

    // Review: the local photo, values read on the device, notice without AI
    await expect(page.getByTestId("scan-image")).toHaveAttribute("data-source", "device");
    await expect(page.getByTestId("scan-engine-notice")).toContainText("auf deinem Gerät gelesen, ohne KI");
    await expect(page.getByText("Das Foto hat dein Gerät nicht verlassen.")).toBeVisible();
    await expect(page.locator("#f_15")).toHaveValue("ZH 123456");
    await expect(page.locator("#f_18")).toHaveValue("123.456.789");
    await expect(page.locator("#f_23")).toHaveValue("WVWZZZ1KZAW000000");
    await expect(page.locator("#f_36")).toHaveValue("15.03.2019");
    await expect(page.locator("#f_30")).toHaveValue("1350");
    await expect(page.locator("#f_33")).toHaveValue("1850");
    await expect(page.locator("#f_72")).toHaveValue("EURO 6D");
    await expect(page.locator("#f_17")).toHaveValue("");
    await page.locator("#nickname").fill("OCR-Auto");
    await page.getByTestId("scan-confirm").click();
    await expect(page).toHaveURL(/\/de\/app\/vehicles\/[0-9a-f-]{36}$/);
    await expect(page.getByTestId("registration-list")).toContainText("WVWZZZ1KZAW000000");

    // After a reload the photo is gone (never uploaded); the review page says so.
    await uploadAndAnalyze(page, "guide-vehicle.jpg");
    await expect(page).toHaveURL(/\/de\/app\/scan\/[0-9a-f-]{36}$/, { timeout: 45_000 });
    await page.reload();
    await expect(page.getByTestId("scan-image-missing")).toBeVisible();

    // With "keep scan images" the photo is uploaded and stored, still without AI.
    await sql`update "user" set keep_scan_images = true where id = ${uid}`;
    await uploadAndAnalyze(page, "guide-vehicle.jpg");
    await expect(page).toHaveURL(/\/de\/app\/scan\/[0-9a-f-]{36}$/, { timeout: 45_000 });
    const kept = await latestJobDetails(uid);
    expect(kept.provider).toBe("ocr");
    expect(kept.image_key).not.toBeNull();
    expect(fs.existsSync(storageFile(kept.image_key!))).toBe(true);
    await expect(page.getByTestId("scan-image")).toHaveAttribute("data-source", "server");
    expect(uploads).toHaveLength(1);
  });

  test("KI-Rückfall: scannen, prüfen, korrigieren und speichern im Datenschutz-Modus", async ({ page }) => {
    const { email } = await registerAndVerify(page);
    const uid = await userId(email);
    await blockDeviceOcr(page);
    await page.goto("/de/app/scan");
    await expect(page.getByText("Testmodus: Es ist kein KI-Anbieter konfiguriert")).toBeVisible();
    await expect(page.getByTestId("scan-usage")).toHaveText("0 von 10 Scans in diesem Monat genutzt");

    await uploadAndAnalyze(page, "muster-a-clean.jpg");
    await expect(page).toHaveURL(/\/de\/app\/scan\/[0-9a-f-]{36}$/, { timeout: 30_000 });
    await expect(page.getByTestId("scan-image")).toHaveAttribute("data-source", "server");
    await expect(page.getByTestId("scan-engine-notice")).toContainText("von einer KI gelesen");
    expect((await latestJobDetails(uid)).provider).toBe("mock");
    const job = await latestJob(uid);
    expect(job.status).toBe("done");
    expect(fs.existsSync(storageFile(job.image_key!))).toBe(true);

    // Review: normalized values, low-confidence highlighting, guessed vehicle type
    await expect(page.locator("#f_18")).toHaveValue("123.456.789");
    await expect(page.locator('[data-field="23"]')).toHaveAttribute("data-state", "warning");
    await expect(page.locator('[data-field="23"]')).toContainText("Unsicher erkannt");
    await expect(page.locator("#target")).toHaveValue("new");
    await expect(page.locator("#vehicleType")).toHaveValue("pw");
    await expect(page.getByTestId("holder-notice")).toHaveCount(0);

    await page.locator("#nickname").fill("Scan-Auto");
    await page.locator("#f_26").fill("silber");
    await page.getByTestId("scan-confirm").click();
    await expect(page).toHaveURL(/\/de\/app\/vehicles\/[0-9a-f-]{36}$/);
    await expect(page.getByTestId("vehicle-name")).toHaveText("Scan-Auto");
    await expect(page.getByText(/Quelle: Scan, geprüft am/)).toBeVisible();
    await expect(page.getByTestId("registration-list")).toContainText("silber");

    const done = await latestJob(uid);
    expect(done.status).toBe("confirmed");
    expect(done.corrections).toEqual(["26"]);
    expect(done.image_key).toBeNull();
    expect(fs.existsSync(storageFile(job.image_key!))).toBe(false); // image deleted
    const [{ n: docs }] = await sql<{ n: number }[]>`select count(*)::int as n from document where user_id = ${uid}`;
    const [{ n: holders }] = await sql<{ n: number }[]>`
      select count(*)::int as n from holder_data h join vehicle v on v.id = h.vehicle_id where v.user_id = ${uid}`;
    expect(docs).toBe(0);
    expect(holders).toBe(0);

    await page.goto("/de/app/scan");
    await expect(page.getByTestId("scan-usage")).toHaveText("1 von 10 Scans in diesem Monat genutzt");
  });

  test("Halterdaten verschlüsselt und Foto als Dokument nur mit Einstellung", async ({ page }) => {
    const { email } = await registerAndVerify(page);
    const uid = await userId(email);
    await sql`update "user" set store_holder_data = true, keep_scan_images = true where id = ${uid}`;

    // Holder data wanted: the AI reads the photo even if the OCR on the device would be enough.
    await uploadAndAnalyze(page, "muster-a-both-pages.jpg");
    await expect(page.getByTestId("holder-notice")).toContainText("verschlüsselt gespeichert");
    await expect(page.getByText("Das Foto wird gemäss deinen Einstellungen aufbewahrt.")).toBeVisible();
    await page.getByTestId("scan-confirm").click();
    await expect(page.getByTestId("vehicle-name")).toBeVisible();
    await expect(page.getByText("Halterdaten verschlüsselt gespeichert")).toBeVisible();

    const [holder] = await sql<{ ciphertext: string }[]>`
      select h.ciphertext from holder_data h join vehicle v on v.id = h.vehicle_id where v.user_id = ${uid}`;
    expect(holder.ciphertext.startsWith("v1.")).toBe(true);
    expect(holder.ciphertext).not.toContain("MUSTER");
    const [doc] = await sql<{ category: string; file_key: string }[]>`select category, file_key from document where user_id = ${uid}`;
    expect(doc.category).toBe("registration");
    expect(fs.existsSync(storageFile(doc.file_key))).toBe(true);
    const job = await latestJob(uid);
    const [row] = await sql<{ result: Record<string, unknown> }[]>`select result from scan_job where id = ${job.id}`;
    expect(row.result.holderCiphertext).toBeUndefined(); // not kept twice

    // Holder data can be deleted again
    await page.getByRole("button", { name: "Halterdaten löschen" }).click();
    await expect(page.getByText("Halterdaten verschlüsselt gespeichert")).toHaveCount(0);
  });

  test("Halterdaten werden ohne Einstellung weder gelesen noch gespeichert", async ({ page }) => {
    const { email } = await registerAndVerify(page);
    const uid = await userId(email);
    // Both pages, small print: the OCR on the device is not enough, the photo goes to the AI.
    await uploadAndAnalyze(page, "muster-a-both-pages.jpg");
    await expect(page.getByTestId("holder-notice")).toContainText("Sie werden nicht gespeichert.", { timeout: 30_000 });
    const job = await latestJobDetails(uid);
    expect(job.provider).toBe("mock");
    expect((job.result.ocrReasons as string[]).length).toBeGreaterThan(0);
    expect(job.result.holderCiphertext).toBeUndefined();
    expect(JSON.stringify(job.result)).not.toContain("MUSTER ANNA");
  });

  test("kein Ausweis erkannt, Verwerfen und Kontingent", async ({ page }) => {
    const { email } = await registerAndVerify(page);
    const uid = await userId(email);
    await blockDeviceOcr(page);

    await uploadAndAnalyze(page, "tiny.jpg");
    await expect(page.getByTestId("scan-error")).toContainText("kein Schweizer Fahrzeugausweis erkannt", { timeout: 30_000 });
    const failed = await latestJob(uid);
    expect(failed.status).toBe("failed");
    expect(failed.image_key).toBeNull();

    await uploadAndAnalyze(page, "muster-b-clean.jpg");
    await expect(page).toHaveURL(/\/de\/app\/scan\/[0-9a-f-]{36}$/, { timeout: 30_000 });
    const job = await latestJob(uid);
    await page.getByRole("button", { name: "Verwerfen" }).click();
    await expect(page).toHaveURL(/\/de\/app\/scan$/);
    const discarded = await latestJob(uid);
    expect(discarded.status).toBe("discarded");
    expect(fs.existsSync(storageFile(job.image_key!))).toBe(false);
    // The review page of a discarded scan is no longer usable
    await page.goto(`/de/app/scan/${job.id}`);
    await expect(page.getByText("Dieser Scan ist nicht mehr verfügbar.")).toBeVisible();

    // Monthly quota (free plan: 10). One discarded scan counts, add 9 more.
    for (let i = 0; i < 9; i++) await sql`insert into scan_job (user_id, provider, status) values (${uid}, 'mock', 'confirmed')`;
    await page.goto("/de/app/scan");
    await expect(page.getByText("Du hast dein monatliches Scan-Kontingent erreicht (10).")).toBeVisible();
    await expect(page.getByTestId("scan-file")).toHaveCount(0);
  });

  test("bestehendes Fahrzeug mit neuem Scan aktualisieren", async ({ page }) => {
    const { email } = await registerAndVerify(page);
    const uid = await userId(email);
    await blockDeviceOcr(page);
    await page.goto("/de/app/vehicles/new");
    await page.locator("#nickname").fill("Golf");
    await page.locator("#f_18").fill("123.456.789");
    await page.getByRole("button", { name: "Speichern" }).click();
    await expect(page.getByTestId("vehicle-name")).toHaveText("Golf");

    await page.getByRole("link", { name: "Ausweis neu scannen" }).click();
    await expect(page.getByText("Die erkannten Daten ersetzen die Ausweisdaten von «Golf».")).toBeVisible();
    await page.getByTestId("scan-file").setInputFiles(sample("muster-a-rotated.jpg"));
    await page.getByTestId("scan-analyze").click();
    await expect(page).toHaveURL(/\/de\/app\/scan\/[0-9a-f-]{36}\?vehicle=/, { timeout: 30_000 });
    await expect(page.locator("#target")).not.toHaveValue("new");
    await expect(page.locator("#nickname")).toHaveCount(0);
    await page.getByTestId("scan-confirm").click();
    await expect(page.getByTestId("vehicle-name")).toHaveText("Golf");
    await expect(page.getByTestId("registration-list")).toContainText("VW Golf");

    const vehicles = await sql<{ registration_source: string }[]>`select registration_source from vehicle where user_id = ${uid}`;
    expect(vehicles).toEqual([{ registration_source: "scan" }]);
  });
});
