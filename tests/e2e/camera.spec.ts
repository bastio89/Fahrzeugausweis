import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { devices, expect, test, type Page } from "@playwright/test";
import { CAMERA, fakeCamera, scene, writeVideo } from "./fake-camera";
import { registerAndVerify, sql } from "./helpers";

/** Live camera: finds the document, gives hints, takes the photo and keeps only the document. */

const video = path.join(fs.mkdtempSync(path.join(os.tmpdir(), "camera-e2e-")), "camera.mjpeg");
let ausweis: Buffer;
let receipt: Buffer;

test.use({
  ...devices["Pixel 7"],
  // The slimmed-down headless shell has no camera support, the full browser does
  channel: "chromium",
  launchOptions: fakeCamera(video),
});

test.beforeAll(async ({ browser }) => {
  // The sample on the guide page has the layout of the real document
  const guide = await browser.newPage({ viewport: { width: 1280, height: 1000 }, deviceScaleFactor: 2, isMobile: false });
  await guide.goto("/de/guide");
  ausweis = await guide.getByRole("region", { name: "Rechte Seite: Fahrzeug" }).screenshot();
  await guide.setContent(`<!doctype html><meta charset="utf-8"><body style="margin:0;background:#fff">
    <pre id="r" style="display:inline-block;margin:0;padding:28px 32px;font:22px/1.4 'DejaVu Sans Mono',monospace;color:#111">SHELL
Tankstelle Musterwil
Datum: 02.11.2026  Zeit: 14:32
45.23 l x 1.889 CHF/l
Total CHF 85.44
MWST 8.1%  CHF 6.40
Vielen Dank</pre></body>`);
  receipt = await guide.locator("#r").screenshot();
  await guide.close();
});

async function openCamera(page: Page) {
  await page.getByRole("button", { name: "Foto aufnehmen" }).click();
  await expect(page.getByTestId("document-camera")).toBeVisible();
}

/** Width and height of the picture in the preview, and the colour of a pixel (0..1 of width and height). */
async function pictureIn(page: Page, testId: string) {
  return page.getByTestId(testId).evaluate(async (img: HTMLImageElement) => {
    await img.decode();
    const canvas = Object.assign(document.createElement("canvas"), { width: img.naturalWidth, height: img.naturalHeight });
    const ctx = canvas.getContext("2d")!;
    ctx.drawImage(img, 0, 0);
    // How yellow the rim is: the wooden table is, the paper is not
    const rim: number[] = [];
    for (let k = 1; k < 20; k++) {
      for (const [x, y] of [[k / 20, 0.006], [k / 20, 0.994], [0.008, k / 20], [0.992, k / 20]]) {
        const [r, , b] = ctx.getImageData(Math.floor(x * canvas.width), Math.floor(y * canvas.height), 1, 1).data;
        rim.push(r - b);
      }
    }
    return { width: canvas.width, height: canvas.height, rim: Math.max(...rim) };
  });
}

test.describe("Kamera mit Dokumenterkennung", () => {
  test("führt zum Ausweis, löst selbst aus und übernimmt nur das Dokument", async ({ page, context }) => {
    await context.grantPermissions(["camera"]);
    writeVideo(video, [
      { picture: await scene({ image: ausweis, fill: 0.42 }), seconds: 4 },
      { picture: await scene({ image: ausweis, fill: 0.72 }), seconds: 8 },
    ]);
    await registerAndVerify(page);
    await page.goto("/de/app/scan");
    await openCamera(page);
    await expect(page.getByTestId("camera-hint")).toHaveText("Näher ran");
    await expect(page.getByTestId("camera-hint")).toHaveText("Perfekt, ruhig halten", { timeout: 15_000 });
    // Nobody presses the shutter
    await expect(page.getByTestId("document-camera")).toBeHidden({ timeout: 15_000 });

    await expect(page.getByTestId("scan-preview")).toBeVisible();
    const picture = await pictureIn(page, "scan-preview");
    expect(picture.height / picture.width).toBeCloseTo(1.415, 1);
    expect(picture.width).toBeLessThan(CAMERA.width * 0.85); // the table around it is gone
    expect(picture.rim).toBeLessThan(45);

    // The device reads the right values from the cropped photo. Whether it is also sure enough to do
    // without the AI depends on a confidence threshold: that is what scan.spec.ts is about.
    await page.evaluate(() => {
      const send = window.fetch;
      window.fetch = (input, init) => {
        if (init?.body instanceof FormData) for (const [, v] of init.body) if (typeof v === "string" && v.includes('"raw"')) document.body.dataset.read = v;
        return send(input, init);
      };
    });
    await page.getByTestId("scan-analyze").click();
    await expect(page).toHaveURL(/\/de\/app\/scan\/[0-9a-f-]{36}$/, { timeout: 50_000 });
    const read = JSON.parse((await page.locator("body").getAttribute("data-read")) ?? "{}");
    expect(read.raw).toMatchObject({ "15": "ZH 123456", "18": "123.456.789", "21": "VW Golf", "23": "WVWZZZ1KZAW000000" });
  });

  test("ohne Dokument: Hinweis, und der Auslöser nimmt das ganze Bild", async ({ page, context }) => {
    await context.grantPermissions(["camera"]);
    writeVideo(video, [{ picture: await scene(), seconds: 3 }]);
    await registerAndVerify(page);
    await page.goto("/de/app/scan");
    await openCamera(page);
    await expect(page.getByTestId("camera-hint")).toHaveText("Ganzen Ausweis ins Bild nehmen");
    await page.waitForTimeout(1500);
    await expect(page.getByTestId("document-camera")).toHaveAttribute("data-phase", "live"); // nothing to release on

    await page.getByTestId("camera-shutter").click();
    await expect(page.getByTestId("scan-preview")).toBeVisible();
    const view = page.viewportSize()!;
    const picture = await pictureIn(page, "scan-preview");
    expect(picture.height / picture.width).toBeCloseTo(view.height / view.width, 1);

    // Closing gives the camera back
    await page.getByRole("button", { name: "Anderes Foto" }).click();
    await openCamera(page);
    await page.getByRole("button", { name: "Kamera schliessen" }).click();
    await expect(page.getByTestId("document-camera")).toBeHidden();
    await expect(page.getByRole("button", { name: "Foto aufnehmen" })).toBeVisible();
  });

  test("zu nah dran: Hinweis statt halbem Ausweis", async ({ page, context }) => {
    await context.grantPermissions(["camera"]);
    writeVideo(video, [{ picture: await scene({ image: ausweis, fill: 0.81 }), seconds: 3 }]);
    await registerAndVerify(page);
    await page.goto("/de/app/scan");
    await openCamera(page);
    await expect(page.getByTestId("camera-hint")).toHaveText("Etwas weiter weg");
    await page.waitForTimeout(2500);
    await expect(page.getByTestId("document-camera")).toHaveAttribute("data-phase", "live");
  });

  test("Beleg: Ausschnitt bestätigen oder nochmals aufnehmen, bevor er zählt", async ({ page, context }) => {
    await context.grantPermissions(["camera"]);
    writeVideo(video, [{ picture: await scene({ image: receipt, fill: 0.74, angle: -4 }), seconds: 3 }]);
    const { email } = await registerAndVerify(page);
    const [user] = await sql<{ id: string }[]>`select id from "user" where email = ${email}`;
    await sql`insert into subscription (user_id, plan, status, interval) values (${user.id}, 'plus', 'active', 'year')
      on conflict (user_id) do update set plan = excluded.plan, status = 'active'`;
    const [vehicle] = await sql<{ id: string }[]>`
      insert into vehicle (user_id, nickname, vehicle_type, fuel_type) values (${user.id}, 'Alltagsauto', 'pw', 'benzin') returning id`;
    await page.goto(`/de/app/vehicles/${vehicle.id}/receipt?from=fuel`);
    await page.getByRole("button", { name: "Beleg fotografieren" }).click();

    await expect(page.getByTestId("camera-use")).toBeVisible({ timeout: 15_000 });
    await expect(page.getByTestId("camera-hint")).toHaveText("Hintergrund entfernt");
    const size = await page.getByTestId("camera-result").evaluate((c: HTMLCanvasElement) => [c.width, c.height]);
    expect(size[0]).toBeLessThan(CAMERA.width * 0.92);
    const { width, height } = await page.evaluate(() => ({ width: document.documentElement.scrollWidth, height: innerHeight }));
    expect(width).toBeLessThanOrEqual(page.viewportSize()!.width);
    expect(height).toBeGreaterThan(0);

    await page.getByRole("button", { name: "Nochmals" }).click();
    await expect(page.getByTestId("camera-shutter")).toBeVisible();
    await expect(page.getByTestId("camera-use")).toBeVisible({ timeout: 15_000 });
    const [{ n }] = await sql<{ n: number }[]>`select count(*)::int as n from scan_job where user_id = ${user.id}`;
    expect(n).toBe(0);

    await page.getByTestId("camera-use").click();
    await expect(page.getByTestId("receipt-review")).toBeVisible({ timeout: 45_000 });
    await expect(page.getByTestId("receipt-engine")).toHaveAttribute("data-engine", "ocr");
  });

  test("Zugriff verweigert: weiter mit der Kamera-App", async ({ page }) => {
    writeVideo(video, [{ picture: await scene(), seconds: 1 }]);
    await registerAndVerify(page);
    await page.goto("/de/app/scan");
    // Headless Chromium leaves the question open instead of asking; a "no" looks like this
    await page.evaluate(() => {
      navigator.mediaDevices.getUserMedia = () => Promise.reject(new DOMException("denied", "NotAllowedError"));
    });
    await openCamera(page);
    await expect(page.getByTestId("camera-error")).toContainText("Die Kamera ist für diese Website gesperrt.");
    const chooser = page.waitForEvent("filechooser");
    await page.getByRole("button", { name: "Kamera-App öffnen" }).click();
    await (await chooser).setFiles({ name: "foto.jpg", mimeType: "image/jpeg", buffer: await scene() });
    await expect(page.getByTestId("scan-preview")).toBeVisible();
  });
});
