import { db, schema } from "@/lib/db";
import { normalizeImage } from "@/lib/images";
import { getLimits, scansThisMonth } from "@/lib/limits";
import { rateLimit } from "@/lib/rate-limit";
import { aiMode } from "./ai-mode";
import { openAiConfigFromEnv } from "./openai-provider";
import { ExtractionError } from "./provider";
import { scanCostUsd } from "./cost";
import { MockDocumentReader, OpenAiDocumentReader, type DocReadInput, type DocumentReader } from "./document-reader";
import { hasValues, type DocKind, type DocReading } from "./documents";

let reader: DocumentReader | null | undefined;

/** The configured document reader, or null without AI (AI_PROVIDER=none). */
export function documentReader(): DocumentReader | null {
  if (reader === undefined) {
    const mode = aiMode();
    reader = mode === "openai" ? new OpenAiDocumentReader(openAiConfigFromEnv()) : mode === "mock" ? new MockDocumentReader() : null;
  }
  return reader;
}

export const MAX_DOC_PHOTO_BYTES = 10 * 1024 * 1024;
const READS_PER_HOUR = 30;

export type DocReadOutcome =
  | { ok: true; reading: DocReading }
  | { ok: false; error: "notAllowed" | "limit" | "rateLimited" | "invalidImage" | "notADocument" | "nothingFound" | "failed" | "aiUnavailable" };

/** Whether this user may read service invoices, policies and MFK notices: needs AI and, like the receipt scan, Plus or Pro. */
export async function canReadDocuments(userId: string): Promise<boolean> {
  if (!documentReader()) return false;
  const { limits } = await getLimits(userId);
  return limits.receiptScan;
}

/**
 * Reads a service invoice, policy or MFK notice (Plus and Pro, like the receipt scan).
 * Counts towards the monthly scan quota of the account (the owner's, on a shared vehicle); the photo itself is not
 * kept here (only if the user stores it as a document).
 */
export async function readVehicleDocument(
  userId: string,
  vehicleId: string | null,
  input: { kind: DocKind; photo: Buffer; hint?: DocReadInput["hint"] },
): Promise<DocReadOutcome> {
  const r = documentReader();
  if (!r) return { ok: false, error: "aiUnavailable" };
  const [{ limits }, used] = await Promise.all([getLimits(userId), scansThisMonth(userId)]);
  if (!limits.receiptScan) return { ok: false, error: "notAllowed" };
  if (used >= limits.scansPerMonth) return { ok: false, error: "limit" };
  if (!(await rateLimit(`docread:${userId}`, READS_PER_HOUR, 3600))) return { ok: false, error: "rateLimited" };

  let image: { body: Buffer; contentType: string };
  try {
    image = await normalizeImage(input.photo, { maxEdge: Number(process.env.AI_MAX_IMAGE_EDGE ?? 2048), format: "jpeg", quality: 85 });
  } catch {
    return { ok: false, error: "invalidImage" };
  }

  const started = Date.now();
  const log = (values: Partial<typeof schema.scanJob.$inferInsert>) =>
    db.insert(schema.scanJob).values({
      userId,
      vehicleId,
      // "receipt" is taken by the receipt scan (lib/receipts), which has its own statistics
      kind: input.kind === "receipt" ? "serviceInvoice" : input.kind,
      provider: r.name,
      model: r.model,
      durationMs: Date.now() - started,
      status: "failed",
      ...values,
    });

  try {
    const run = await r.read({ kind: input.kind, image: image.body, mimeType: image.contentType, hint: input.hint });
    const usage = {
      inputTokens: run.usage.inputTokens,
      outputTokens: run.usage.outputTokens,
      costUsd: scanCostUsd(run.usage)?.toFixed(5) ?? null,
      model: run.model,
    };
    if (!run.result.isDocument) {
      await log({ ...usage, error: "not_a_document" });
      return { ok: false, error: "notADocument" };
    }
    // A read counts once it returned something, even if the user then discards it.
    await log({ ...usage, status: "done", result: { reading: run.result.reading } });
    if (!hasValues(run.result.reading)) return { ok: false, error: "nothingFound" };
    return { ok: true, reading: run.result.reading };
  } catch (err) {
    if (!(err instanceof ExtractionError)) console.error("[docread] unexpected error", err);
    await log({ error: err instanceof ExtractionError ? `${err.code}: ${err.message}` : "unexpected error" });
    return { ok: false, error: "failed" };
  }
}
