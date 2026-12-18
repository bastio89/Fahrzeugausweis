import path from "node:path";
import sharp from "sharp";
import { expect, test, type Page } from "@playwright/test";
import { registerAndVerify, sql } from "./helpers";

// The mock reader answers with example values for any image with a long edge of 300 px or more.
const PHOTO = path.join(__dirname, "../../public/icon-512.png");

async function setup(page: Page, plan: "free" | "plus" = "plus") {
  const { email } = await registerAndVerify(page);
  const [u] = await sql<{ id: string }[]>`select id from "user" where email = ${email}`;
  if (plan !== "free") {
    await sql`insert into subscription (user_id, plan, status, interval) values (${u.id}, ${plan}, 'active', 'year')`;
  }
  const [v] = await sql<{ id: string }[]>`
    insert into vehicle (user_id, vehicle_type, plate_canton, plate_number, make_model, fuel_type)
    values (${u.id}, 'pw', 'ZH', '123456', 'VW Golf', 'benzin') returning id`;
  return { userId: u.id, vehicleId: v.id, detail: `/de/app/vehicles/${v.id}` };
}

test.describe("Fotos auslesen", () => {
  test("Rechnung füllt das Servicebuch; das Foto landet bei Bedarf unter Dokumente", async ({ page }) => {
    const { userId, vehicleId, detail } = await setup(page);

    // Costs and fuel log use the receipt scan instead (receipts.spec.ts)
    await page.goto(`${detail}/costs`);
    await expect(page.getByTestId("receipt-scan-link")).toBeVisible();
    await expect(page.getByTestId("cost-form").getByTestId("doc-reader-input")).toHaveCount(0);

    await page.goto(`${detail}/service`);
    const serviceForm = page.getByTestId("service-form");
    await serviceForm.getByTestId("doc-reader-input").setInputFiles(PHOTO);
    await expect(serviceForm.getByTestId("doc-reader-result")).toContainText("Werte übernommen");
    await expect(serviceForm.getByTestId("doc-reader-result")).toContainText("Das Foto liegt unter Dokumente.");
    await expect(serviceForm.locator("#workshop")).toHaveValue("Garage Muster AG");
    await expect(serviceForm.locator("#work")).toHaveValue("Jahresservice mit Ölwechsel");
    await expect(serviceForm.locator("#odometerKm")).toHaveValue("84500");
    await expect(serviceForm.locator("#amount")).toHaveValue("486.35");
    const docs = await sql<{ category: string; document_date: string }[]>`
      select category, to_char(document_date, 'YYYY-MM-DD') as document_date from document where vehicle_id = ${vehicleId}`;
    expect(docs).toEqual([{ category: "service", document_date: "2026-03-14" }]);

    // Every reading is logged and counts as a scan; "receipt" stays reserved for the receipt scan
    const reads = await sql<{ kind: string; status: string }[]>`select kind, status from scan_job where user_id = ${userId}`;
    expect(reads).toEqual([{ kind: "serviceInvoice", status: "done" }]);
  });

  test("Ohne Plus gibt es keinen Foto-Leser", async ({ page }) => {
    const { detail } = await setup(page, "free");
    await page.goto(`${detail}/service`);
    await expect(page.getByTestId("service-form")).toBeVisible();
    await expect(page.getByTestId("doc-reader-input")).toHaveCount(0);
    await page.goto(`${detail}/edit`);
    await expect(page.locator("#insuranceCompany")).toBeVisible();
    await expect(page.getByTestId("doc-reader-policy")).toHaveCount(0);
  });

  test("Police und MFK-Aufgebot füllen das Fahrzeugformular; ein zu kleines Bild ist kein Dokument", async ({ page }) => {
    const { detail } = await setup(page);
    await page.goto(`${detail}/edit`);

    const policy = page.getByTestId("doc-reader-policy");
    await policy.getByTestId("doc-reader-input").setInputFiles(PHOTO);
    await expect(policy.getByTestId("doc-reader-result")).toContainText("5 Werte übernommen");
    await expect(page.locator("#insuranceCompany")).toHaveValue("Muster Versicherung AG");
    await expect(page.locator("#insuranceCoverage")).toHaveValue("full");
    await expect(page.locator("#insuranceRenewalDate")).toHaveValue("2027-12-31");

    const notice = page.getByTestId("doc-reader-mfkNotice");
    const tiny = await sharp({ create: { width: 120, height: 80, channels: 3, background: "#ffffff" } }).png().toBuffer();
    await notice.getByTestId("doc-reader-input").setInputFiles({ name: "klein.png", mimeType: "image/png", buffer: tiny });
    await expect(notice.getByTestId("doc-reader-error")).toContainText("MFK-Aufgebot nicht erkannt.");
    await notice.getByTestId("doc-reader-input").setInputFiles(PHOTO);
    await expect(page.locator("#nextInspectionDate")).toHaveValue("2027-02-15");

    await page.getByRole("button", { name: "Speichern" }).click();
    await expect(page.getByTestId("vehicle-name")).toBeVisible();
    await expect(page.getByText("Muster Versicherung AG").first()).toBeVisible();
    await expect(page.getByText(/Nächste MFK: 15\.02\.2027/)).toBeVisible();
  });
});
