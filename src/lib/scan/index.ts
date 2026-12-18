import { randomUUID } from "node:crypto";
import { and, eq } from "drizzle-orm";
import { z } from "zod";
import { db, schema } from "@/lib/db";
import { encrypt } from "@/lib/crypto";
import { normalizeImage } from "@/lib/images";
import { getLimits, scansThisMonth } from "@/lib/limits";
import { rateLimit } from "@/lib/rate-limit";
import { storage, userPrefix } from "@/lib/storage";
import { MockProvider } from "./mock-provider";
import { OpenAiCompatibleProvider, openAiConfigFromEnv } from "./openai-provider";
import { ExtractionError, type ExtractionProvider, type ReceiptProvider } from "./provider";
import { cleanOcrFields, judgeOcr, OCR_FIELDS, type OcrFields, type OcrVerdict } from "./ocr";
import { reviewIssues, reviewValues } from "./review";
import { scanCostUsd } from "./cost";

export { ExtractionError } from "./provider";
export { scanCostUsd } from "./cost";

type Provider = ExtractionProvider & ReceiptProvider;
let provider: Provider | null | undefined;

export type AiMode = "openai" | "mock" | "none";

/** AI_PROVIDER = openai | mock | none. "none": nur Texterkennung im Browser, keine KI. */
export function aiMode(): AiMode {
  const v = process.env.AI_PROVIDER;
  return v === "openai" ? "openai" : v === "none" ? "none" : "mock";
}

/** The configured extraction provider, or null without AI (AI_PROVIDER=none). */
export function scanProvider(): Provider | null {
  if (provider === undefined) {
    const mode = aiMode();
    provider = mode === "openai" ? new OpenAiCompatibleProvider(openAiConfigFromEnv()) : mode === "mock" ? new MockProvider() : null;
  }
  return provider;
}

export function isMockScan() {
  return aiMode() === "mock";
}

export const MAX_SCAN_UPLOAD_BYTES = 10 * 1024 * 1024;
export const SCANS_PER_HOUR = 20;
const MAX_OCR_PAYLOAD_CHARS = 20_000;

export type ScanOutcome =
  | { ok: true; jobId: string }
  | { ok: false; error: "limit" | "rateLimited" | "invalidImage" | "notADocument" | "failed" | "aiUnavailable" };

export type ScanUser = { id: string; storeHolderData: boolean; keepScanImages: boolean };

/** Ergebnis der Texterkennung im Browser, wie es der Server annimmt. */
export type OcrPayload = OcrFields & { ms?: number; lang?: "deu" | "fra" | "ita" };

const ocrPayloadSchema = z.object({
  raw: z.record(z.string(), z.string().max(200)),
  confidence: z.record(z.string(), z.number().min(0).max(1)).default({}),
  ms: z.number().int().min(0).max(600_000).optional(),
  lang: z.enum(["deu", "fra", "ita"]).optional(),
});

/** Prüft das vom Browser gesendete OCR-Ergebnis. Unbekannte Felder (z. B. Halterdaten) werden verworfen. */
export function parseOcrPayload(input: unknown): OcrPayload | null {
  if (typeof input !== "string" || !input || input.length > MAX_OCR_PAYLOAD_CHARS) return null;
  let json: unknown;
  try {
    json = JSON.parse(input);
  } catch {
    return null;
  }
  const parsed = ocrPayloadSchema.safeParse(json);
  if (!parsed.success) return null;
  const known = new Set(OCR_FIELDS);
  const raw = Object.fromEntries(Object.entries(parsed.data.raw).filter(([nr]) => known.has(nr)));
  const confidence = Object.fromEntries(Object.entries(parsed.data.confidence).filter(([nr]) => nr in raw));
  return { raw, confidence, ms: parsed.data.ms, lang: parsed.data.lang };
}

export type ScanInput = { image: Buffer | null; ocr: OcrPayload | null };

export type NormalizedImage = { body: Buffer; contentType: string };

export async function normalizeScanImage(upload: Buffer): Promise<NormalizedImage | null> {
  try {
    return await normalizeImage(upload, { maxEdge: Number(process.env.AI_MAX_IMAGE_EDGE ?? 2048), format: "jpeg", quality: 88 });
  } catch {
    return null;
  }
}

export type ScanPathInput = {
  hasOcr: boolean;
  ocrSufficient: boolean;
  /** OCR found at least one field */
  ocrUsable: boolean;
  storeHolderData: boolean;
  hasProvider: boolean;
  hasImage: boolean;
};

export type ScanPath =
  | { path: "ocr"; fallback?: "ai_unavailable" | "no_image" }
  | { path: "ai" }
  | { path: "error"; error: "notADocument" | "aiUnavailable" | "invalidImage" };

/** Who reads the document: the OCR result from the device, or the AI. */
export function chooseScanPath(i: ScanPathInput): ScanPath {
  if (i.hasOcr && i.ocrSufficient && !i.storeHolderData) return { path: "ocr" };
  if (i.hasProvider && i.hasImage) return { path: "ai" };
  if (i.hasOcr && i.ocrUsable) return { path: "ocr", fallback: i.hasProvider ? "no_image" : "ai_unavailable" };
  if (!i.hasProvider) return { path: "error", error: i.hasOcr ? "notADocument" : "aiUnavailable" };
  return { path: "error", error: "invalidImage" };
}

/**
 * Runs one scan. The browser reads the document first (OCR on the device);
 * the AI is only asked when that is not enough:
 *
 * 1. OCR result passes `judgeOcr` (the server checks again) and the user did not
 *    opt into storing holder data -> job from the OCR values, no AI call. The image
 *    is only stored if the user keeps scan images.
 * 2. Otherwise, with an image and an AI provider -> AI extraction as before.
 * 3. No AI (AI_PROVIDER=none), no image, or AI failure -> the OCR values with
 *    their gaps, to be completed in the review form.
 *
 * Quota and rate limit apply to every scan. Holder data is only requested from the
 * model if the user opted in, and then stored encrypted.
 */
export async function runScan(user: ScanUser, input: ScanInput): Promise<ScanOutcome> {
  const [{ limits }, used] = await Promise.all([getLimits(user.id), scansThisMonth(user.id)]);
  if (used >= limits.scansPerMonth) return { ok: false, error: "limit" };
  if (!(await rateLimit(`scan:${user.id}`, SCANS_PER_HOUR, 3600))) return { ok: false, error: "rateLimited" };

  const verdict = input.ocr ? judgeOcr(input.ocr) : null;
  const ocrUsable = !!input.ocr && !!verdict && verdict.fieldCount > 0;
  const p = scanProvider();
  const image = input.image ? await normalizeScanImage(input.image) : null;

  const route = chooseScanPath({
    hasOcr: !!input.ocr,
    ocrSufficient: !!verdict?.sufficient,
    ocrUsable,
    storeHolderData: user.storeHolderData,
    hasProvider: !!p,
    hasImage: !!image,
  });
  if (route.path === "error") return { ok: false, error: route.error };
  if (route.path === "ocr") return { ok: true, jobId: await saveOcrJob(user, input.ocr!, verdict!, image, route.fallback) };
  if (!p || !image) return { ok: false, error: "failed" }; // unreachable: route "ai" needs both

  const [job] = await db
    .insert(schema.scanJob)
    .values({ userId: user.id, provider: p.name, model: p.model, status: "processing" })
    .returning({ id: schema.scanJob.id });
  const imageKey = `${userPrefix(user.id)}scans/${job.id}.jpg`;
  await storage().put(imageKey, image.body, image.contentType);

  const started = Date.now();
  const fail = async (error: string, extra: Partial<typeof schema.scanJob.$inferInsert> = {}) => {
    await storage().delete(imageKey).catch(() => undefined);
    await db
      .update(schema.scanJob)
      .set({ status: "failed", error, imageKey: null, durationMs: Date.now() - started, updatedAt: new Date(), ...extra })
      .where(eq(schema.scanJob.id, job.id));
  };

  try {
    const run = await p.extract({ image: image.body, mimeType: image.contentType, includeHolder: user.storeHolderData });
    const usage = {
      inputTokens: run.usage.inputTokens,
      outputTokens: run.usage.outputTokens,
      costUsd: scanCostUsd(run.usage)?.toFixed(5) ?? null,
      model: run.model,
    };
    if (!run.result.isRegistrationDocument) {
      await fail("not_a_document", usage);
      return { ok: false, error: "notADocument" };
    }
    const raw = Object.fromEntries(Object.entries(run.result.fields).map(([nr, r]) => [nr, r.text]));
    const confidence = Object.fromEntries(Object.entries(run.result.fields).map(([nr, r]) => [nr, r.confidence]));
    const holder = run.result.holder && Object.values(run.result.holder).some(Boolean) ? run.result.holder : null;
    const result: ScanJobResult = {
      raw,
      values: reviewValues(raw),
      attempts: run.attempts,
      engine: "ai",
      ...(verdict ? { ocrReasons: verdict.reasons } : {}),
      ...(holder && user.storeHolderData ? { holderCiphertext: encrypt(JSON.stringify(holder)) } : {}),
    };
    await db
      .update(schema.scanJob)
      .set({
        status: "done",
        imageKey,
        result,
        confidence,
        issues: reviewIssues(raw),
        holderDetected: run.result.holderDataVisible,
        durationMs: Date.now() - started,
        updatedAt: new Date(),
        ...usage,
      })
      .where(eq(schema.scanJob.id, job.id));
    return { ok: true, jobId: job.id };
  } catch (err) {
    const message = err instanceof ExtractionError ? `${err.code}: ${err.message}` : "unexpected error";
    if (!(err instanceof ExtractionError)) console.error("[scan] unexpected error", err);
    await fail(message);
    if (input.ocr && verdict && ocrUsable) {
      return { ok: true, jobId: await saveOcrJob(user, input.ocr, verdict, image, "ai_failed") };
    }
    return { ok: false, error: "failed" };
  }
}

/** Saves a scan read on the device. The image is only stored if the user keeps scan images. */
async function saveOcrJob(
  user: ScanUser,
  ocr: OcrPayload,
  verdict: OcrVerdict,
  image: NormalizedImage | null,
  fallback?: ScanJobResult["fallback"],
): Promise<string> {
  const id = randomUUID();
  let imageKey: string | null = null;
  if (image && user.keepScanImages) {
    imageKey = `${userPrefix(user.id)}scans/${id}.jpg`;
    await storage().put(imageKey, image.body, image.contentType);
  }
  const raw = cleanOcrFields(ocr.raw);
  const confidence = Object.fromEntries(Object.entries(ocr.confidence).filter(([nr]) => nr in raw));
  const result: ScanJobResult = {
    raw,
    values: reviewValues(raw),
    attempts: 0,
    engine: "ocr",
    ocrReasons: verdict.reasons,
    ...(fallback ? { fallback } : {}),
  };
  await db.insert(schema.scanJob).values({
    id,
    userId: user.id,
    provider: "ocr",
    model: `tesseract-${ocr.lang ?? "deu"}`,
    status: "done",
    imageKey,
    result,
    confidence,
    issues: reviewIssues(raw),
    holderDetected: false,
    durationMs: ocr.ms ?? null,
  });
  return id;
}

export type ScanJobResult = {
  raw: Record<string, string | null>;
  values: Record<string, string>;
  attempts?: number;
  holderCiphertext?: string;
  /** "ocr": auf dem Gerät gelesen, "ai": KI. Ältere Aufträge haben kein Feld (= KI). */
  engine?: "ocr" | "ai";
  /** Warum die OCR nicht gereicht hat (leer = hat gereicht) */
  ocrReasons?: string[];
  /** OCR-Ergebnis, weil die KI nicht verfügbar war, kein Bild kam oder die KI fehlschlug */
  fallback?: "ai_unavailable" | "no_image" | "ai_failed";
};

export async function getScanJob(userId: string, id: string) {
  if (!/^[0-9a-f-]{36}$/i.test(id)) return null;
  const [job] = await db
    .select()
    .from(schema.scanJob)
    .where(and(eq(schema.scanJob.id, id), eq(schema.scanJob.userId, userId)))
    .limit(1);
  return job ?? null;
}
