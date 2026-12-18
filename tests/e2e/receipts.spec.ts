import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import sharp from "sharp";
import { expect, test, type Page } from "@playwright/test";
import { registerAndVerify, sql } from "./helpers";

/** Beleg-Scan: receipts become fuel and cost entries (Plus/Pro). */

const dir = fs.mkdtempSync(path.join(os.tmpdir(), "receipt-e2e-"));
const sample = (name: string) => path.join(dir, name);
const today = new Intl.DateTimeFormat("en-CA", { timeZone: "Europe/Zurich" }).format(new Date());
const todayCh = today.split("-").reverse().join(".");

test.beforeAll(async ({ browser }) => {
  // A printed fuel receipt, "photographed" as JPEG: the device reads it without AI.
  const page = await browser.newPage({ viewport: { width: 600, height: 900 }, deviceScaleFactor: 2 });
  await page.setContent(`<!doctype html><meta charset="utf-8"><body style="margin:0;background:#fff">
    <pre id="r" style="display:inline-block;margin:0;padding:28px 32px;font:22px/1.4 'DejaVu Sans Mono',monospace;color:#111">SHELL
Tankstelle Zürich-Altstetten
Badenerstrasse 600
8048 Zürich
Datum: ${todayCh}  Zeit: 14:32
Säule 3  Bleifrei 95
45.23 l x 1.889 CHF/l
Total CHF 85.44
MWST 8.1%  CHF 6.40
Bezahlt Maestro 85.44
Vielen Dank</pre></body>`);
  await sharp(await page.locator("#r").screenshot()).jpeg({ quality: 85 }).toFile(sample("fuel-receipt.jpg"));
  await page.close();
  // Without text the device reads nothing and the (mock) AI decides by the image size:
  // tall = fuel receipt, wide = garage invoice, tiny = no receipt.
  const blank = (width: number, height: number) => sharp({ create: { width, height, channels: 3, background: "#eeeeea" } }).jpeg();
  await blank(600, 1100).toFile(sample("tall.jpg"));
  await blank(1100, 760).toFile(sample("invoice.jpg"));
  await blank(200, 200).toFile(sample("tiny.jpg"));
});

async function userId(email: string) {
  const [u] = await sql<{ id: string }[]>`select id from "user" where email = ${email}`;
  return u.id;
}

async function setPlan(uid: string, plan: "free" | "plus" | "pro") {
  await sql`
    insert into subscription (user_id, plan, status, interval) values (${uid}, ${plan}, 'active', 'year')
    on conflict (user_id) do update set plan = excluded.plan, status = 'active'`;
}

async function seedVehicle(uid: string) {
  const [v] = await sql<{ id: string }[]>`
    insert into vehicle (user_id, nickname, vehicle_type, fuel_type, make_model) values (${uid}, 'Alltagsauto', 'pw', 'benzin', 'VW Golf')
    returning id`;
  await sql`insert into odometer_entry (user_id, vehicle_id, date, km) values (${uid}, ${v.id}, '2026-06-01', 78400)`;
  return v.id;
}

async function latestJob(uid: string) {
  const [job] = await sql<{ kind: string; status: string; provider: string; corrections: string[] | null; vehicle_id: string | null }[]>`
    select kind, status, provider, corrections, vehicle_id from scan_job where user_id = ${uid} order by created_at desc limit 1`;
  return job;
}

async function scan(page: Page, file: string) {
  await page.getByTestId("receipt-file").setInputFiles(sample(file));
}

test.describe("Beleg-Scan", () => {
  test("Gratis: Hinweis auf Plus statt Scanner", async ({ page }) => {
    const { email } = await registerAndVerify(page);
    const vid = await seedVehicle(await userId(email));
    await page.goto(`/de/app/vehicles/${vid}/costs`);
    await page.getByTestId("receipt-scan-link").click();
    await expect(page).toHaveURL(new RegExp(`/de/app/vehicles/${vid}/receipt\\?from=costs$`));
    await expect(page.getByTestId("receipt-upgrade")).toContainText("ab dem Plan Plus");
    await expect(page.getByTestId("receipt-file")).toHaveCount(0);
  });

  test("Tankquittung auf dem Gerät gelesen, ohne KI, mit Beleg bei den Dokumenten", async ({ page }) => {
    const { email } = await registerAndVerify(page);
    const uid = await userId(email);
    await setPlan(uid, "plus");
    const vid = await seedVehicle(uid);

    await page.goto(`/de/app/vehicles/${vid}/fuel`);
    await page.getByTestId("receipt-scan-link").click();
    await expect(page).toHaveURL(/\/receipt\?from=fuel$/);
    await expect(page.getByTestId("receipt-usage")).toContainText("0 von 50 Scans");

    // While reading, nothing big leaves the browser: only the values read on the device.
    const uploads: string[] = [];
    const watch = async (req: import("@playwright/test").Request) => {
      if (req.method() === "POST" && Number((await req.allHeaders())["content-length"] ?? 0) > 50_000) uploads.push(req.url());
    };
    page.on("request", watch);
    await scan(page, "fuel-receipt.jpg");
    await expect(page.getByTestId("receipt-review")).toBeVisible({ timeout: 60_000 });
    page.off("request", watch);
    expect(uploads).toEqual([]);
    await expect(page.getByTestId("receipt-engine")).toHaveAttribute("data-engine", "ocr");
    await expect(page.getByTestId("receipt-engine")).toContainText("Das Foto hat dein Gerät nicht verlassen.");
    await expect(page.getByTestId("receipt-kind-fuel")).toHaveAttribute("aria-pressed", "true");
    await expect(page.getByTestId("receipt-usage")).toContainText("1 von 50 Scans");

    const form = page.getByTestId("fuel-form");
    await expect(form.locator("#date")).toHaveValue(today);
    await expect(form.locator("#quantity")).toHaveValue("45.23");
    await expect(form.locator("#totalChf")).toHaveValue("85.44");
    await expect(form.locator("#note")).toHaveValue("Shell");
    await expect(form.getByText("bitte vom Tacho eintragen")).toBeVisible();
    await expect(page.getByTestId("receipt-keep")).toBeChecked();
    await form.locator("#odometerKm").fill("79'050");
    await form.getByRole("button", { name: "Speichern" }).click();

    await expect(page).toHaveURL(new RegExp(`/de/app/vehicles/${vid}/fuel$`));
    const link = page.getByTestId("fuel-receipt");
    await expect(link).toHaveCount(1);
    const file = await page.request.get((await link.getAttribute("href"))!);
    expect(file.status()).toBe(200);
    expect(file.headers()["content-type"]).toBe("image/jpeg");

    const [entry] = await sql<{ quantity: string; total_chf: string; odometer_km: number; note: string; document_id: string | null }[]>`
      select quantity, total_chf, odometer_km, note, document_id from fuel_entry where vehicle_id = ${vid}`;
    expect(entry).toMatchObject({ quantity: "45.23", total_chf: "85.44", odometer_km: 79050, note: "Shell" });
    const [doc] = await sql<{ title: string; category: string; document_date: string }[]>`
      select title, category, to_char(document_date, 'YYYY-MM-DD') as document_date from document where id = ${entry.document_id}`;
    expect(doc).toEqual({ title: "Tankquittung · Shell", category: "invoice", document_date: today });
    expect(await latestJob(uid)).toMatchObject({ kind: "receipt", status: "confirmed", provider: "ocr", corrections: [], vehicle_id: vid });

    // The receipt is among the vehicle's documents and counts as a scan.
    await page.goto(`/de/app/vehicles/${vid}/documents`);
    await expect(page.getByTestId("document")).toContainText("Tankquittung · Shell");
    await page.goto(`/de/app/vehicles/${vid}/receipt?from=fuel`);
    await expect(page.getByTestId("receipt-usage")).toContainText("1 von 50 Scans");
  });

  test("KI liest, wenn das Gerät nicht reicht: Rechnung und Wechsel der Art", async ({ page }) => {
    const { email } = await registerAndVerify(page);
    const uid = await userId(email);
    await setPlan(uid, "pro");
    const vid = await seedVehicle(uid);
    await page.goto(`/de/app/vehicles/${vid}/receipt?from=costs`);

    // No receipt on the photo
    await scan(page, "tiny.jpg");
    await expect(page.getByTestId("receipt-error")).toContainText("kein Beleg erkannt", { timeout: 60_000 });
    await expect(page.getByTestId("receipt-error").getByRole("link", { name: "Von Hand erfassen" })).toBeVisible();

    // Garage invoice: becomes a cost entry; the photo is not kept
    await scan(page, "invoice.jpg");
    await expect(page.getByTestId("receipt-review")).toBeVisible({ timeout: 60_000 });
    await expect(page.getByTestId("receipt-engine")).toHaveAttribute("data-engine", "ai");
    const cost = page.getByTestId("cost-form");
    await expect(cost.locator("#category")).toHaveValue("service");
    await expect(cost.locator("#amount")).toHaveValue("486.94");
    await expect(cost.locator("#date")).toHaveValue(today);
    await expect(cost.locator("#note")).toHaveValue("Garage Muster AG");
    await page.getByTestId("receipt-keep").uncheck();
    await cost.getByRole("button", { name: "Speichern" }).click();
    await expect(page).toHaveURL(new RegExp(`/de/app/vehicles/${vid}/costs$`));
    const entry = page.getByTestId("cost-entry").filter({ hasText: "Garage Muster AG" });
    await expect(entry).toContainText("486.94");
    await expect(page.getByTestId("cost-receipt")).toHaveCount(0);
    expect(await latestJob(uid)).toMatchObject({ status: "confirmed", provider: "mock", corrections: [] });
    const [docs] = await sql<{ n: number }[]>`select count(*)::int as n from document where vehicle_id = ${vid}`;
    expect(docs.n).toBe(0);

    // Fuel receipt saved as a cost instead (e.g. without odometer reading)
    await page.getByTestId("receipt-scan-link").click();
    await scan(page, "tall.jpg");
    await expect(page.getByTestId("receipt-review")).toBeVisible({ timeout: 60_000 });
    await expect(page.getByTestId("receipt-kind-fuel")).toHaveAttribute("aria-pressed", "true");
    await expect(page.getByTestId("fuel-form").getByText("Bitte prüfen")).toBeVisible(); // uncertain quantity
    await page.getByTestId("receipt-kind-cost").click();
    await expect(cost.locator("#category")).toHaveValue("fuel");
    await expect(cost.locator("#amount")).toHaveValue("79.62");
    await cost.getByRole("button", { name: "Speichern" }).click();
    await expect(page).toHaveURL(new RegExp(`/de/app/vehicles/${vid}/costs$`));
    await expect(page.getByTestId("cost-receipt")).toHaveCount(1);
    expect(await latestJob(uid)).toMatchObject({ status: "confirmed", corrections: ["kind"] });
  });
});
