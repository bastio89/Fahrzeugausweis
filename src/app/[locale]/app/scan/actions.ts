"use server";

import { revalidatePath } from "next/cache";
import { eq } from "drizzle-orm";
import { getTranslations } from "next-intl/server";
import { redirect } from "@/i18n/navigation";
import { db, schema } from "@/lib/db";
import { getSession } from "@/lib/session";
import { audit } from "@/lib/audit";
import { canAddVehicle, hasStorageFor } from "@/lib/limits";
import { storage } from "@/lib/storage";
import { parseRawFields, validateRegistration, type Issue } from "@/lib/registration/validation";
import { readExtras, readRawFields } from "@/lib/vehicles/form";
import { createVehicle, getVehicle, updateVehicle, type VehicleExtras } from "@/lib/vehicles/service";
import { getScanJob, MAX_SCAN_UPLOAD_BYTES, parseOcrPayload, runScan, type ScanJobResult, type ScanOutcome } from "@/lib/scan";
import { correctedFields } from "@/lib/scan/review";

/** What stays in the scan record after confirm/discard: no holder data. */
function withoutSecrets(result: ScanJobResult): ScanJobResult {
  const rest = { ...result };
  delete rest.holderCiphertext;
  return rest;
}

async function currentUser() {
  const session = await getSession();
  if (!session) return null;
  const [user] = await db.select().from(schema.user).where(eq(schema.user.id, session.user.id)).limit(1);
  return user ?? null;
}

/**
 * Step 1: the browser sends what it read on the device (OCR) and, when needed, the
 * prepared image. The server decides whether the AI has to read the image.
 */
export async function analyzeScan(formData: FormData): Promise<ScanOutcome | { ok: false; error: "tooLarge" | "wrongType" }> {
  const user = await currentUser();
  if (!user) return { ok: false, error: "failed" };
  const file = formData.get("image");
  const hasImage = file instanceof File && file.size > 0;
  if (hasImage && file.size > MAX_SCAN_UPLOAD_BYTES) return { ok: false, error: "tooLarge" };
  if (hasImage && !file.type.startsWith("image/")) return { ok: false, error: "wrongType" };
  const ocr = parseOcrPayload(formData.get("ocr"));
  if (!hasImage && !ocr) return { ok: false, error: "invalidImage" };
  const outcome = await runScan(user, { image: hasImage ? Buffer.from(await file.arrayBuffer()) : null, ocr });
  if (outcome.ok) await audit({ userId: user.id, action: "scan.created", meta: { jobId: outcome.jobId } });
  return outcome;
}

export type ConfirmState = {
  error?: "invalid" | "limit" | "notFound";
  issues?: Issue[];
  values?: Record<string, string>;
  extras?: Record<string, string>;
};

/** Step 2: the user confirmed (and possibly corrected) the fields. */
export async function confirmScan(_prev: ConfirmState, formData: FormData): Promise<ConfirmState> {
  const user = await currentUser();
  if (!user) return { error: "notFound" };
  const locale = String(formData.get("locale") ?? "de");
  const job = await getScanJob(user.id, String(formData.get("jobId") ?? ""));
  if (!job || job.status !== "done") return { error: "notFound" };
  const result = (job.result ?? {}) as ScanJobResult;
  const target = String(formData.get("target") ?? "new");

  const values = readRawFields(formData);
  const { data, issues: parseIssues } = parseRawFields(values);
  const issues = [...parseIssues, ...validateRegistration(data)];
  const { raw: extrasRaw, parsed } = readExtras(formData);
  const needsExtras = target === "new";
  if ((needsExtras && !parsed.success) || issues.some((i) => i.level === "error")) {
    return { error: "invalid", issues, values, extras: extrasRaw };
  }

  const rawFields = Object.fromEntries(Object.entries(result.raw ?? {}).map(([k, v]) => [k, v ?? ""]));
  let vehicleId: string;
  if (target === "new") {
    if (!(await canAddVehicle(user.id))) return { error: "limit", issues, values, extras: extrasRaw };
    const v = await createVehicle(user.id, parsed.data as VehicleExtras, data, { kind: "scan", rawFields });
    vehicleId = v.id;
  } else {
    const existing = await getVehicle(user.id, target);
    if (!existing) return { error: "notFound" };
    await updateVehicle(user.id, existing.id, { registration: data, source: "scan", rawFields });
    vehicleId = existing.id;
  }

  // Holder data: only with the user's consent (setting), always encrypted.
  if (result.holderCiphertext && user.storeHolderData) {
    await db
      .insert(schema.holderData)
      .values({ vehicleId, ciphertext: result.holderCiphertext })
      .onConflictDoUpdate({
        target: schema.holderData.vehicleId,
        set: { ciphertext: result.holderCiphertext, updatedAt: new Date() },
      });
  }

  // Image: kept as a document only if the user chose so, otherwise deleted now.
  if (job.imageKey) {
    let kept = false;
    if (user.keepScanImages) {
      const file = await storage().get(job.imageKey);
      if (file && (await hasStorageFor(user.id, file.body.length))) {
        const t = await getTranslations({ locale, namespace: "scan" });
        await db.insert(schema.document).values({
          userId: user.id,
          vehicleId,
          category: "registration",
          title: t("documentTitle"),
          fileKey: job.imageKey,
          fileName: "fahrzeugausweis.jpg",
          mimeType: file.contentType,
          sizeBytes: file.body.length,
          documentDate: new Date().toISOString().slice(0, 10),
        });
        kept = true;
      }
    }
    if (!kept) await storage().delete(job.imageKey).catch(() => undefined);
  }

  const corrections = correctedFields(result.values ?? {}, values);
  await db
    .update(schema.scanJob)
    .set({
      status: "confirmed",
      vehicleId,
      imageKey: null,
      corrections,
      result: withoutSecrets(result),
      updatedAt: new Date(),
    })
    .where(eq(schema.scanJob.id, job.id));
  await audit({ userId: user.id, action: "scan.confirmed", meta: { jobId: job.id, corrections: corrections.length } });

  revalidatePath(`/${locale}/app`, "layout");
  redirect({ href: `/app/vehicles/${vehicleId}`, locale });
  return {};
}

/** Discards a scan: the image and any holder data are deleted immediately. */
export async function discardScan(formData: FormData) {
  const user = await currentUser();
  if (!user) return;
  const locale = String(formData.get("locale") ?? "de");
  const job = await getScanJob(user.id, String(formData.get("jobId") ?? ""));
  if (job && job.status === "done") {
    if (job.imageKey) await storage().delete(job.imageKey).catch(() => undefined);
    const result = (job.result ?? {}) as ScanJobResult;
    await db
      .update(schema.scanJob)
      .set({
        status: "discarded",
        imageKey: null,
        result: withoutSecrets(result),
        updatedAt: new Date(),
      })
      .where(eq(schema.scanJob.id, job.id));
  }
  redirect({ href: "/app/scan", locale });
}
