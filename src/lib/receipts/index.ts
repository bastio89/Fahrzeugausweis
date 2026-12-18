import { randomUUID } from "node:crypto";
import { and, eq } from "drizzle-orm";
import { db, schema } from "@/lib/db";
import { getLimits, scansThisMonth } from "@/lib/limits";
import { rateLimit } from "@/lib/rate-limit";
import { todayIso } from "@/lib/utils";
import { chooseScanPath, ExtractionError, normalizeScanImage, scanCostUsd, scanProvider, SCANS_PER_HOUR } from "@/lib/scan";
import { judgeReceipt, mergeReceipts, type ReceiptConfidence, type ReceiptFields, type ReceiptKind } from "./fields";
import type { ReceiptOcrPayload } from "./schema";

export { parseReceiptPayload, type ReceiptOcrPayload } from "./schema";

/** Fallback reason, as for the registration scan */
export type ReceiptFallback = "ai_unavailable" | "no_image" | "ai_failed";

export type ReceiptJobResult = {
  engine: "ocr" | "ai";
  values: ReceiptFields;
  attempts?: number;
  /** Fields the device could not read (empty: the device was enough) */
  ocrReasons?: string[];
  fallback?: ReceiptFallback;
  kind?: ReceiptKind;
};

export type ReceiptScanResult = {
  jobId: string;
  engine: "ocr" | "ai";
  fields: ReceiptFields;
  confidence: ReceiptConfidence;
  fallback?: ReceiptFallback;
};

export type ReceiptOutcome =
  | ({ ok: true } & ReceiptScanResult)
  | { ok: false; error: "notAllowed" | "limit" | "rateLimited" | "invalidImage" | "notAReceipt" | "failed" | "aiUnavailable" };

/**
 * Reads one receipt. Like the registration scan, the device reads first:
 *
 * 1. The device result is enough (kind, date, total, quantity for fuel) -> no AI call.
 * 2. Otherwise, with an image and an AI provider -> the AI reads the image; gaps are
 *    filled from the device result. The image is not stored.
 * 3. No AI, no image or AI failure -> the device result with its gaps.
 *
 * Counts towards the monthly scans and shares their hourly limit. Plus and Pro only.
 */
export async function runReceiptScan(
  userId: string,
  vehicleId: string,
  input: { image: Buffer | null; ocr: ReceiptOcrPayload | null },
  now = new Date(),
): Promise<ReceiptOutcome> {
  const [{ limits }, used] = await Promise.all([getLimits(userId), scansThisMonth(userId)]);
  if (!limits.receiptScan) return { ok: false, error: "notAllowed" };
  if (used >= limits.scansPerMonth) return { ok: false, error: "limit" };
  if (!(await rateLimit(`scan:${userId}`, SCANS_PER_HOUR, 3600))) return { ok: false, error: "rateLimited" };

  const today = todayIso(now);
  const device = input.ocr ? { fields: input.ocr.fields, confidence: input.ocr.confidence } : null;
  const verdict = device ? judgeReceipt(device.fields, device.confidence) : null;
  const p = scanProvider();
  const image = input.image ? await normalizeScanImage(input.image) : null;
  const route = chooseScanPath({
    hasOcr: !!device,
    ocrSufficient: !!verdict?.sufficient,
    ocrUsable: !!verdict && verdict.fieldCount > 0,
    storeHolderData: false,
    hasProvider: !!p,
    hasImage: !!image,
  });
  if (route.path === "error") return { ok: false, error: route.error === "notADocument" ? "notAReceipt" : route.error };

  const saveDeviceJob = async (fallback?: ReceiptFallback): Promise<ReceiptOutcome> => {
    const id = randomUUID();
    const result: ReceiptJobResult = { engine: "ocr", values: device!.fields, ocrReasons: verdict!.missing, ...(fallback ? { fallback } : {}) };
    await db.insert(schema.scanJob).values({
      id,
      userId,
      vehicleId,
      kind: "receipt",
      provider: "ocr",
      model: `tesseract-${input.ocr?.lang ?? "deu"}`,
      status: "done",
      result,
      confidence: device!.confidence as Record<string, number>,
      durationMs: input.ocr?.ms ?? null,
    });
    return { ok: true, jobId: id, engine: "ocr", fields: device!.fields, confidence: device!.confidence, ...(fallback ? { fallback } : {}) };
  };

  if (route.path === "ocr") return saveDeviceJob(route.fallback);
  if (!p || !image) return { ok: false, error: "failed" }; // unreachable: route "ai" needs both

  const [job] = await db
    .insert(schema.scanJob)
    .values({ userId, vehicleId, kind: "receipt", provider: p.name, model: p.model, status: "processing" })
    .returning({ id: schema.scanJob.id });
  const started = Date.now();
  try {
    const run = await p.readReceipt({ image: image.body, mimeType: image.contentType, today });
    const usage = {
      inputTokens: run.usage.inputTokens,
      outputTokens: run.usage.outputTokens,
      costUsd: scanCostUsd(run.usage)?.toFixed(5) ?? null,
      model: run.model,
      durationMs: Date.now() - started,
      updatedAt: new Date(),
    };
    if (!run.result.isReceipt) {
      await db.update(schema.scanJob).set({ status: "failed", error: "not_a_receipt", ...usage }).where(eq(schema.scanJob.id, job.id));
      return { ok: false, error: "notAReceipt" };
    }
    const merged = mergeReceipts({ fields: run.result.fields, confidence: run.result.confidence }, device);
    const result: ReceiptJobResult = { engine: "ai", values: merged.fields, attempts: run.attempts, ...(verdict ? { ocrReasons: verdict.missing } : {}) };
    await db
      .update(schema.scanJob)
      .set({ status: "done", result, confidence: merged.confidence as Record<string, number>, ...usage })
      .where(eq(schema.scanJob.id, job.id));
    return { ok: true, jobId: job.id, engine: "ai", fields: merged.fields, confidence: merged.confidence };
  } catch (err) {
    const message = err instanceof ExtractionError ? `${err.code}: ${err.message}` : "unexpected error";
    if (!(err instanceof ExtractionError)) console.error("[receipt] unexpected error", err);
    await db
      .update(schema.scanJob)
      .set({ status: "failed", error: message, durationMs: Date.now() - started, updatedAt: new Date() })
      .where(eq(schema.scanJob.id, job.id));
    if (device && verdict && verdict.fieldCount > 0) return saveDeviceJob("ai_failed");
    return { ok: false, error: "failed" };
  }
}

export async function getReceiptJob(userId: string, id: string) {
  if (!/^[0-9a-f-]{36}$/i.test(id)) return null;
  const [job] = await db
    .select()
    .from(schema.scanJob)
    .where(and(eq(schema.scanJob.id, id), eq(schema.scanJob.userId, userId), eq(schema.scanJob.kind, "receipt")))
    .limit(1);
  return job ?? null;
}

/** The entry was saved: remember what the user corrected (quality statistics). */
export async function confirmReceiptJob(jobId: string, vehicleId: string, kind: ReceiptKind, corrections: string[]) {
  const [job] = await db.select({ result: schema.scanJob.result }).from(schema.scanJob).where(eq(schema.scanJob.id, jobId)).limit(1);
  await db
    .update(schema.scanJob)
    .set({
      status: "confirmed",
      vehicleId,
      corrections,
      result: { ...(job?.result ?? {}), kind },
      updatedAt: new Date(),
    })
    .where(and(eq(schema.scanJob.id, jobId), eq(schema.scanJob.status, "done")));
}
