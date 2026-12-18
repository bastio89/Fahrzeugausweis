import path from "node:path";
import sharp from "sharp";
import { expect, test, type Page } from "@playwright/test";
import { registerAndVerify, sql } from "./helpers";

// The mock reader answers with example values for any image with a long edge of 300 px or more.
const PHOTO = path.join(__dirname, "../../public/icon-512.png");

async function setup(page: Page) {
  const { email } = await registerAndVerify(page);
  const [u] = await sql<{ id: string }[]>`select id from "user" where email = ${email}`;
  const [v] = await sql<{ id: string }[]>`
    insert into vehicle (user_id, vehicle_type, plate_canton, plate_number, make_model, fuel_type)
    values (${u.id}, 'pw', 'ZH', '123456', 'VW Golf', 'benzin') returning id`;
  return { userId: u.id, vehicleId: v.id, detail: `/de/app/vehicles/${v.id}` };
}

test.describe("Fotos auslesen", () => {
  test("Beleg füllt Kosten und Servicebuch, Tankquittung das Tankbuch; das Foto landet bei Bedarf unter Dokumente", async ({ page }) => {
    const { userId, vehicleId, detail } = await setup(page);

    // Costs: garage invoice, photo is kept
    await page.goto(`${detail}/costs`);
    const costForm = page.getByTestId("cost-form");
    await costForm.getByTestId("doc-reader-input").setInputFiles(PHOTO);
    await expect(costForm.getByTestId("doc-reader-result")).toContainText("5 Werte übernommen");
    await expect(costForm.getByTestId("doc-reader-result")).toContainText("Das Foto liegt unter Dokumente.");
    await expect(costForm.locator("#category")).toHaveValue("service");
    await expect(costForm.locator("#amount")).toHaveValue("486.35");
    await expect(costForm.locator("#date")).toHaveValue("2026-03-14");
    await expect(costForm.locator("#note")).toHaveValue("Garage Muster AG – Jahresservice mit Ölwechsel");
    await expect(costForm.locator("#amount")).toHaveAttribute("data-filled", "true");
    await costForm.getByRole("button", { name: "Speichern" }).click();
    await expect.poll(async () => (await sql`select amount_chf from cost_entry where vehicle_id = ${vehicleId}`).map((r) => r.amount_chf)).toEqual(["486.35"]);
    const docs = await sql<{ category: string; title: string; document_date: string }[]>`
      select category, title, to_char(document_date, 'YYYY-MM-DD') as document_date from document where vehicle_id = ${vehicleId}`;
    expect(docs).toEqual([{ category: "service", title: "Beleg – Garage Muster AG", document_date: "2026-03-14" }]);

    // Fuel log: fuel receipt, photo not kept; the controlled inputs update the price per litre
    await page.goto(`${detail}/fuel`);
    const fuelForm = page.getByTestId("fuel-form");
    await fuelForm.getByRole("checkbox", { name: "Foto unter Dokumente ablegen" }).uncheck();
    await fuelForm.getByTestId("doc-reader-input").setInputFiles(PHOTO);
    await expect(fuelForm.getByTestId("doc-reader-result")).toContainText("5 Werte übernommen");
    await expect(fuelForm.locator("#quantity")).toHaveValue("42.5");
    await expect(fuelForm.locator("#totalChf")).toHaveValue("80.75");
    await expect(fuelForm.getByText(/1\.90/)).toBeVisible();
    await fuelForm.locator("#odometerKm").fill("85000");
    await fuelForm.getByRole("button", { name: "Speichern" }).click();
    await expect.poll(async () => (await sql`select quantity, total_chf from fuel_entry where vehicle_id = ${vehicleId}`).length).toBe(1);
    expect((await sql`select id from document where vehicle_id = ${vehicleId}`).length).toBe(1);

    // Service book: same invoice
    await page.goto(`${detail}/service`);
    const serviceForm = page.getByTestId("service-form");
    await serviceForm.getByTestId("doc-reader-input").setInputFiles(PHOTO);
    await expect(serviceForm.locator("#workshop")).toHaveValue("Garage Muster AG");
    await expect(serviceForm.locator("#work")).toHaveValue("Jahresservice mit Ölwechsel");
    await expect(serviceForm.locator("#odometerKm")).toHaveValue("84500");

    // Every reading is logged and counts as a scan
    const reads = await sql<{ kind: string; status: string }[]>`
      select kind, status from scan_job where user_id = ${userId} order by created_at`;
    expect(reads).toEqual([
      { kind: "receipt", status: "done" },
      { kind: "receipt", status: "done" },
      { kind: "receipt", status: "done" },
    ]);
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
