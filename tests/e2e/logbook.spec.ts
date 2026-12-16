import sharp from "sharp";
import { expect, test, type Page } from "@playwright/test";
import { registerAndVerify, sql } from "./helpers";

const iso = (d: Date) => new Intl.DateTimeFormat("en-CA", { timeZone: "Europe/Zurich" }).format(d);
const daysAgo = (n: number) => iso(new Date(Date.now() - n * 86_400_000));

async function createVehicle(page: Page, nickname: string) {
  await page.goto("/de/app/vehicles/new");
  await page.locator("#nickname").fill(nickname);
  await page.getByRole("button", { name: "Speichern" }).click();
  await expect(page.getByTestId("vehicle-name")).toHaveText(nickname);
  return page.url().split("/").pop()!;
}

const PDF = Buffer.from(
  "%PDF-1.4\n1 0 obj<</Type/Catalog/Pages 2 0 R>>endobj 2 0 obj<</Type/Pages/Kids[3 0 R]/Count 1>>endobj 3 0 obj<</Type/Page/MediaBox[0 0 200 200]/Parent 2 0 R>>endobj\ntrailer<</Root 1 0 R>>\n%%EOF\n",
);

test.describe("Dokumente", () => {
  test("hochladen, filtern, bearbeiten, öffnen und löschen", async ({ page, browser }) => {
    page.on("dialog", (d) => d.accept());
    const { email } = await registerAndVerify(page);
    const id = await createVehicle(page, "Dokuauto");
    await page.goto(`/de/app/vehicles/${id}/documents`);
    await expect(page.getByText("Noch keine Dokumente.")).toBeVisible();

    // PDF
    await page.getByTestId("document-file").setInputFiles({ name: "Police_2027.pdf", mimeType: "application/pdf", buffer: PDF });
    await expect(page.locator("#doc-title")).toHaveValue("Police 2027");
    await page.locator("#doc-category").selectOption("insurance");
    await page.locator("#doc-date").fill("2026-11-30");
    await page.getByTestId("document-submit").click();
    await expect(page.getByTestId("document")).toHaveCount(1);
    await expect(page.getByTestId("document-title")).toHaveText("Police 2027");

    // Photo with EXIF/GPS data
    const photo = await sharp({ create: { width: 400, height: 300, channels: 3, background: "#ccc" } })
      .jpeg()
      .withExif({ IFD0: { Make: "Geheimkamera" }, IFD3: { GPSLatitudeRef: "N", GPSLatitude: "47/1 22/1 0/1" } })
      .toBuffer();
    await page.getByTestId("document-file").setInputFiles({ name: "rechnung.jpg", mimeType: "image/jpeg", buffer: photo });
    await page.locator("#doc-category").selectOption("invoice");
    await page.getByTestId("document-submit").click();
    await expect(page.getByTestId("document")).toHaveCount(2);

    const rows = await sql<{ id: string; file_key: string; mime_type: string; category: string; document_date: string | null }[]>`
      select d.id, d.file_key, d.mime_type, d.category, to_char(d.document_date, 'YYYY-MM-DD') as document_date
      from document d join "user" u on u.id = d.user_id where u.email = ${email} order by d.created_at`;
    expect(rows.map((r) => [r.mime_type, r.category, r.document_date])).toEqual([
      ["application/pdf", "insurance", "2026-11-30"],
      ["image/jpeg", "invoice", null],
    ]);

    // Served to the owner; photo without metadata
    const pdfRes = await page.request.get(`/api/files/${rows[0].file_key}`);
    expect(pdfRes.status()).toBe(200);
    expect(pdfRes.headers()["content-type"]).toBe("application/pdf");
    expect(pdfRes.headers()["content-disposition"]).toContain("Police_2027.pdf");
    const img = await page.request.get(`/api/files/${rows[1].file_key}`);
    expect(Buffer.from(await img.body()).includes(Buffer.from("Geheimkamera"))).toBe(false);
    expect(img.headers()["content-security-policy"]).toContain("sandbox");

    // Not for others
    const other = await browser.newContext();
    const otherPage = await other.newPage();
    await registerAndVerify(otherPage);
    expect((await otherPage.request.get(`/api/files/${rows[0].file_key}`)).status()).toBe(404);
    const foreign = await otherPage.request.post("/api/documents", {
      multipart: { vehicleId: id, category: "other", file: { name: "x.pdf", mimeType: "application/pdf", buffer: PDF } },
    });
    expect(foreign.status()).toBe(404);
    await other.close();

    // Filter and edit
    await page.getByRole("link", { name: /^Rechnung/ }).click();
    await expect(page.getByTestId("document")).toHaveCount(1);
    await page.getByTestId("document").getByText("Bearbeiten").click();
    await page.getByTestId("document").getByLabel("Titel").fill("Werkstattrechnung Bremsen");
    await page.getByTestId("document").getByRole("button", { name: "Speichern" }).click();
    await expect(page.getByTestId("document-title")).toHaveText("Werkstattrechnung Bremsen");

    // Delete removes the file as well
    await page.getByTestId("document").getByRole("button", { name: "Löschen" }).click();
    await expect(page.getByText("Werkstattrechnung Bremsen")).toHaveCount(0);
    expect((await page.request.get(`/api/files/${rows[1].file_key}`)).status()).toBe(404);
  });

  test("falscher Inhalt und volles Kontingent werden abgelehnt", async ({ page }) => {
    const { email } = await registerAndVerify(page);
    const id = await createVehicle(page, "Limitauto");
    await page.goto(`/de/app/vehicles/${id}/documents`);

    // A text file renamed to .pdf
    await page.getByTestId("document-file").setInputFiles({ name: "fake.pdf", mimeType: "application/pdf", buffer: Buffer.from("<script>alert(1)</script>") });
    await page.getByTestId("document-submit").click();
    await expect(page.getByTestId("upload-error")).toContainText("Erlaubt sind PDF, JPG, PNG und WebP.");

    // Wrong type is caught before uploading
    await page.getByRole("button", { name: "Abbrechen" }).click();
    await page.getByTestId("document-file").setInputFiles({ name: "notes.txt", mimeType: "text/plain", buffer: Buffer.from("hallo") });
    await expect(page.getByTestId("upload-error")).toBeVisible();

    // Free plan: 200 MB
    const [u] = await sql<{ id: string }[]>`select id from "user" where email = ${email}`;
    await sql`insert into document (user_id, vehicle_id, category, title, file_key, file_name, mime_type, size_bytes)
              values (${u.id}, ${id}, 'other', 'Platzhalter', ${`users/${u.id}/placeholder.pdf`}, 'p.pdf', 'application/pdf', ${200 * 1024 * 1024 - 100})`;
    await page.reload();
    await page.getByTestId("document-file").setInputFiles({ name: "police.pdf", mimeType: "application/pdf", buffer: PDF });
    await page.getByTestId("document-submit").click();
    await expect(page.getByTestId("upload-error")).toContainText("Speicherplatz reicht nicht");
    await expect(page.getByRole("link", { name: "Upgrade" })).toBeVisible();
  });
});

test.describe("Kosten und Tankbuch", () => {
  test("Kosten erfassen, bearbeiten, löschen und auswerten", async ({ page }) => {
    page.on("dialog", (d) => d.accept());
    await registerAndVerify(page);
    const id = await createVehicle(page, "Kostenauto");
    await page.goto(`/de/app/vehicles/${id}/costs`);

    const form = page.getByTestId("cost-form");
    await form.locator("#amount").fill("abc");
    await form.getByRole("button", { name: "Speichern" }).click();
    await expect(form.getByText("Ungültige Eingabe.")).toBeVisible();

    await form.locator("#category").selectOption("insurance");
    await form.locator("#amount").fill("1'250.50");
    await form.locator("#date").fill(daysAgo(2));
    await form.locator("#odometerKm").fill("20'000");
    await form.getByRole("button", { name: "Speichern" }).click();
    await expect(page.getByTestId("cost-entry")).toHaveCount(1);
    await expect(page.getByTestId("cost-total")).toContainText(/1.250\.50/);

    // Odometer lower than an earlier reading
    await page.getByTestId("new-cost").locator("summary").click();
    await form.locator("#category").selectOption("service");
    await form.locator("#amount").fill("300");
    await form.locator("#date").fill(daysAgo(1));
    await form.locator("#odometerKm").fill("19000");
    await form.getByRole("button", { name: "Speichern" }).click();
    await expect(form.getByText("kleiner als bei einem früheren Eintrag")).toBeVisible();
    await form.locator("#odometerKm").fill("20500");
    await form.getByRole("button", { name: "Speichern" }).click();
    await expect(page.getByTestId("cost-entry")).toHaveCount(2);
    await expect(page.getByTestId("cost-total")).toContainText(/1.550\.50/);
    await expect(page.getByTestId("cost-per-km")).toContainText(/3\.10/); // 1550.50 / 500 km

    // Edit
    await page.getByTestId("cost-entry").filter({ hasText: "Service" }).getByRole("link", { name: "Bearbeiten" }).click();
    await expect(page.locator("#amount")).toHaveValue("300.00");
    await page.locator("#amount").fill("349.50");
    await page.getByRole("button", { name: "Speichern" }).click();
    await expect(page.getByTestId("cost-total")).toContainText(/1.600\.00/);

    // Chart, category bars and table view
    await expect(page.getByRole("img", { name: "Kosten pro Monat in CHF" })).toBeVisible();
    await expect(page.getByRole("list", { name: "Nach Kategorie" })).toContainText("Versicherung");

    // CSV export for this vehicle
    const csv = await page.request.get(`/api/export?format=csv&vehicle=${id}`);
    const text = await csv.text();
    expect(text).toContain("insurance");
    expect(text).toContain("1250.50");

    // Delete
    await page.getByTestId("cost-entry").filter({ hasText: "Service" }).getByRole("button", { name: "Löschen" }).click();
    await expect(page.getByTestId("cost-entry")).toHaveCount(1);
    await expect(page.getByTestId("cost-total")).toContainText(/1.250\.50/);
  });

  test("Tankbuch berechnet den Verbrauch; Kilometerstand und Dashboard", async ({ page }) => {
    page.on("dialog", (d) => d.accept());
    await registerAndVerify(page);
    const id = await createVehicle(page, "Tankauto");

    // Odometer from the overview
    await page.getByTestId("odometer-form").locator("#odo-km").fill("50000");
    await page.getByTestId("odometer-form").locator("#odo-date").fill(daysAgo(40));
    await page.getByTestId("odometer-form").getByRole("button").click();
    await expect(page.getByTestId("overview-km")).toHaveText(/50.000 km/);

    await page.goto(`/de/app/vehicles/${id}/fuel`);
    const fills = [
      { date: daysAgo(30), km: "50'100", qty: "40", chf: "76.00", full: true },
      { date: daysAgo(20), km: "50'500", qty: "12,5", chf: "24.10", full: false },
      { date: daysAgo(10), km: "50'900", qty: "35.5", chf: "68.30", full: true },
    ];
    for (const f of fills) {
      const form = page.getByTestId("fuel-form");
      if (!(await form.isVisible())) await page.getByTestId("new-fuel").locator("summary").click();
      await form.locator("#date").fill(f.date);
      await form.locator("#odometerKm").fill(f.km);
      await form.locator("#quantity").fill(f.qty);
      await form.locator("#totalChf").fill(f.chf);
      await expect(form.getByText(/pro l/)).toBeVisible();
      const box = form.locator('input[name="fullTank"]');
      if ((await box.isChecked()) !== f.full) await box.click();
      await form.getByRole("button", { name: "Speichern" }).click();
      await expect(page.getByTestId("fuel-entry")).toHaveCount(fills.indexOf(f) + 1);
    }
    // 48 l over 800 km = 6.0 l/100 km
    await expect(page.getByTestId("fuel-avg")).toContainText("6.0 l/100 km");
    await expect(page.getByTestId("fuel-consumption").first()).toHaveText("6.0 l/100 km");
    await expect(page.getByRole("img", { name: /Kilometerstand/ })).toBeVisible();

    // Odometer below an earlier fill
    await page.getByTestId("new-fuel").locator("summary").click();
    const form = page.getByTestId("fuel-form");
    await form.locator("#date").fill(daysAgo(1));
    await form.locator("#odometerKm").fill("50000");
    await form.locator("#quantity").fill("10");
    await form.locator("#totalChf").fill("20");
    await form.getByRole("button", { name: "Speichern" }).click();
    await expect(form.getByText("kleiner als bei einem früheren Eintrag")).toBeVisible();

    // Fuel log counts as costs
    await page.goto(`/de/app/vehicles/${id}/costs`);
    await expect(page.getByText(/3 Tankfüllungen/)).toBeVisible();
    const thisYear = fills.filter((f) => f.date.startsWith(new Date().getFullYear().toString()));
    if (thisYear.length === 3) await expect(page.getByTestId("cost-total")).toContainText("168.40");

    await page.goto("/de/app");
    await expect(page.getByTestId("dashboard-costs")).toBeVisible();
  });
});
