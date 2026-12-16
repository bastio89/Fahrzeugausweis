import { and, eq } from "drizzle-orm";
import { db, schema } from "@/lib/db";
import { encrypt } from "@/lib/crypto";
import { normalizeImage } from "@/lib/images";
import { getLimits, scansThisMonth } from "@/lib/limits";
import { rateLimit } from "@/lib/rate-limit";
import { storage, userPrefix } from "@/lib/storage";
import { MockProvider } from "./mock-provider";
import { OpenAiCompatibleProvider, openAiConfigFromEnv } from "./openai-provider";
import { ExtractionError, type ExtractionProvider } from "./provider";
import { reviewIssues, reviewValues } from "./review";
import { scanCostUsd } from "./cost";

export { ExtractionError } from "./provider";
export { scanCostUsd } from "./cost";

let provider: ExtractionProvider | undefined;

/** The configured extraction provider (AI_PROVIDER = openai | mock). */
export function scanProvider(): ExtractionProvider {
  if (!provider) {
    provider = process.env.AI_PROVIDER === "openai" ? new OpenAiCompatibleProvider(openAiConfigFromEnv()) : new MockProvider();
  }
  return provider;
}

export function isMockScan() {
  return process.env.AI_PROVIDER !== "openai";
}

export const MAX_SCAN_UPLOAD_BYTES = 10 * 1024 * 1024;
const SCANS_PER_HOUR = 20;

export type ScanOutcome =
  | { ok: true; jobId: string }
  | { ok: false; error: "limit" | "rateLimited" | "invalidImage" | "notADocument" | "failed" };

export type ScanUser = { id: string; storeHolderData: boolean };

/**
 * Runs one scan: quota and rate limit, image clean-up (EXIF/GPS removed, resized),
 * temporary storage of the image for the review, extraction, normalization.
 * Holder data is only requested from the model if the user opted in, and then
 * stored encrypted. The image is deleted on failure.
 */
export async function runScan(user: ScanUser, upload: Buffer): Promise<ScanOutcome> {
  const [{ limits }, used] = await Promise.all([getLimits(user.id), scansThisMonth(user.id)]);
  if (used >= limits.scansPerMonth) return { ok: false, error: "limit" };
  if (!(await rateLimit(`scan:${user.id}`, SCANS_PER_HOUR, 3600))) return { ok: false, error: "rateLimited" };

  let image: { body: Buffer; contentType: string };
  try {
    image = await normalizeImage(upload, {
      maxEdge: Number(process.env.AI_MAX_IMAGE_EDGE ?? 2048),
      format: "jpeg",
      quality: 88,
    });
  } catch {
    return { ok: false, error: "invalidImage" };
  }

  const p = scanProvider();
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
    await db
      .update(schema.scanJob)
      .set({
        status: "done",
        imageKey,
        result: {
          raw,
          values: reviewValues(raw),
          attempts: run.attempts,
          ...(holder && user.storeHolderData ? { holderCiphertext: encrypt(JSON.stringify(holder)) } : {}),
        },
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
    return { ok: false, error: "failed" };
  }
}

export type ScanJobResult = {
  raw: Record<string, string | null>;
  values: Record<string, string>;
  attempts?: number;
  holderCiphertext?: string;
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
