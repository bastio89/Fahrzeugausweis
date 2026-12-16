import { expect, test } from "@playwright/test";
import { registerAndVerify } from "./helpers";

/**
 * Direct upload to S3 via presigned URL. Needs a second app server with STORAGE_DRIVER=s3
 * against an S3-compatible endpoint (e.g. moto or MinIO); skipped otherwise.
 * S3_E2E_URL=http://localhost:3001 npx playwright test s3-upload
 */
const s3App = process.env.S3_E2E_URL;
test.skip(!s3App, "S3_E2E_URL not set");

const PDF = Buffer.from("%PDF-1.4\n1 0 obj<</Type/Catalog>>endobj\ntrailer<</Root 1 0 R>>\n%%EOF\n");

test("Dokument direkt in den Objektspeicher hochladen", async ({ page }) => {
  await registerAndVerify(page);
  await page.goto("/de/app/vehicles/new");
  await page.locator("#nickname").fill("S3-Auto");
  await page.getByRole("button", { name: "Speichern" }).click();
  await expect(page.getByTestId("vehicle-name")).toBeVisible();
  const vehicleId = page.url().split("/").pop()!;
  const api = page.request; // cookies are shared across ports on localhost

  const plan = await api.post(`${s3App}/api/documents/upload-url`, { data: { vehicleId, size: PDF.length, contentType: "application/pdf" } });
  expect(plan.status()).toBe(200);
  const { mode, url, key } = await plan.json();
  expect(mode).toBe("direct");
  expect(url).toContain("X-Amz-Signature=");
  expect(url).toMatch(/X-Amz-SignedHeaders=content-length%3Bcontent-type%3Bhost|X-Amz-SignedHeaders=content-length;content-type;host/);

  const put = await api.put(url, { data: PDF, headers: { "Content-Type": "application/pdf" } });
  expect(put.status()).toBe(200);

  const done = await api.post(`${s3App}/api/documents`, {
    data: { vehicleId, uploadKey: key, fileName: "Police.pdf", category: "insurance", title: "Police S3", documentDate: "" },
  });
  expect(done.status()).toBe(201);

  // The temporary upload is gone, the file is served via a short-lived signed URL
  const again = await api.post(`${s3App}/api/documents`, { data: { vehicleId, uploadKey: key, fileName: "x.pdf", category: "other" } });
  expect(again.status()).toBe(400);
  await page.goto(`${s3App}/de/app/vehicles/${vehicleId}/documents`);
  await expect(page.getByTestId("document-title")).toHaveText("Police S3");
  const href = await page.getByRole("link", { name: "Herunterladen" }).getAttribute("href");
  const file = await api.get(`${s3App}${href}`, { maxRedirects: 0 });
  expect(file.status()).toBe(302);
  expect(file.headers()["location"]).toContain("X-Amz-Signature=");
  const body = await api.get(file.headers()["location"]);
  expect(Buffer.from(await body.body()).subarray(0, 5).toString()).toBe("%PDF-");

  // A key from another user's area is refused
  const foreign = await api.post(`${s3App}/api/documents`, {
    data: { vehicleId, uploadKey: "uploads/someone-else/00000000-0000-0000-0000-000000000000", fileName: "x.pdf", category: "other" },
  });
  expect(foreign.status()).toBe(400);
});

test("Scheitert der Direkt-Upload (z. B. CORS), laufen kleine Dateien über die App", async ({ page }) => {
  await registerAndVerify(page);
  await page.goto(`${s3App}/de/app/vehicles/new`);
  await page.locator("#nickname").fill("CORS-Auto");
  await page.getByRole("button", { name: "Speichern" }).click();
  await expect(page.getByTestId("vehicle-name")).toBeVisible();
  const vehicleId = page.url().split("/").pop()!;

  // Block the direct PUT (as a missing CORS rule would). Depending on the build's CSP the
  // browser may already refuse it before the request reaches the network.
  await page.route(
    (url) => url.searchParams.has("X-Amz-Signature"),
    (route) => route.abort("failed"),
  );
  const warnings: string[] = [];
  page.on("console", (m) => m.type() === "warning" && warnings.push(m.text()));
  await page.goto(`${s3App}/de/app/vehicles/${vehicleId}/documents`);
  await page.getByTestId("document-file").setInputFiles({ name: "Fallback.pdf", mimeType: "application/pdf", buffer: PDF });
  await page.getByTestId("document-submit").click();
  await expect(page.getByTestId("document-title")).toHaveText("Fallback");
  expect(warnings.some((w) => w.includes("direct upload failed"))).toBe(true);
});
