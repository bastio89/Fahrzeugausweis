import { randomUUID } from "node:crypto";
import sharp from "sharp";
import { and, desc, eq } from "drizzle-orm";
import { db, schema } from "@/lib/db";
import { hasStorageFor } from "@/lib/limits";
import { safeFileName, storage, UPLOADS_PREFIX, userPrefix } from "@/lib/storage";
import { DOCUMENT_CATEGORIES, type DocumentCategory } from "./categories";

export { DOCUMENT_CATEGORIES, type DocumentCategory };

export const MAX_DOCUMENT_BYTES = 15 * 1024 * 1024;
export const DOCUMENT_TYPES = ["application/pdf", "image/jpeg", "image/png", "image/webp"] as const;
export type DocumentType = (typeof DOCUMENT_TYPES)[number];

export function isDocumentCategory(v: unknown): v is DocumentCategory {
  return typeof v === "string" && (DOCUMENT_CATEGORIES as readonly string[]).includes(v);
}

/** File type from the content (magic bytes), never from the name or the browser's claim. */
export function sniffDocumentType(buf: Buffer): DocumentType | null {
  if (buf.length >= 5 && buf.subarray(0, 5).toString("latin1") === "%PDF-") return "application/pdf";
  if (buf.length >= 3 && buf[0] === 0xff && buf[1] === 0xd8 && buf[2] === 0xff) return "image/jpeg";
  if (buf.length >= 8 && buf.subarray(0, 8).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]))) return "image/png";
  if (buf.length >= 12 && buf.subarray(0, 4).toString("latin1") === "RIFF" && buf.subarray(8, 12).toString("latin1") === "WEBP") {
    return "image/webp";
  }
  return null;
}

const EXT: Record<DocumentType, string> = { "application/pdf": ".pdf", "image/jpeg": ".jpg", "image/png": ".png", "image/webp": ".webp" };

export class DocumentError extends Error {
  constructor(public code: "wrongType" | "tooLarge" | "quotaExceeded" | "invalidImage" | "notFound") {
    super(code);
  }
}

/**
 * Validates the content and removes metadata from images (EXIF, GPS position of the photo),
 * applying the camera rotation. PDFs are stored unchanged.
 */
export async function prepareDocument(buf: Buffer, fileName: string): Promise<{ body: Buffer; contentType: DocumentType; fileName: string }> {
  if (buf.length > MAX_DOCUMENT_BYTES) throw new DocumentError("tooLarge");
  const type = sniffDocumentType(buf);
  if (!type) throw new DocumentError("wrongType");
  const base = (fileName || "dokument").replace(/[\u0000-\u001f\\/]/g, "").trim().slice(0, 120) || "dokument";
  const name = base.toLowerCase().endsWith(EXT[type]) || (type === "image/jpeg" && /\.jpe?g$/i.test(base)) ? base : `${base.replace(/\.[a-z0-9]{1,5}$/i, "")}${EXT[type]}`;
  if (type === "application/pdf") return { body: buf, contentType: type, fileName: name };
  try {
    const img = sharp(buf, { failOn: "error", limitInputPixels: 80_000_000 })
      .rotate()
      .resize({ width: 5000, height: 5000, fit: "inside", withoutEnlargement: true });
    const body =
      type === "image/png"
        ? await img.png({ compressionLevel: 9 }).toBuffer()
        : type === "image/webp"
          ? await img.webp({ quality: 90 }).toBuffer()
          : await img.jpeg({ quality: 90, mozjpeg: true }).toBuffer();
    return { body, contentType: type, fileName: name };
  } catch {
    throw new DocumentError("invalidImage");
  }
}

export type DocumentMeta = { category: DocumentCategory; title: string; documentDate: string | null };

/** Stores a new document after validation and quota check. */
export async function storeDocument(userId: string, vehicleId: string, input: { buffer: Buffer; fileName: string } & DocumentMeta) {
  const prepared = await prepareDocument(input.buffer, input.fileName);
  if (!(await hasStorageFor(userId, prepared.body.length))) throw new DocumentError("quotaExceeded");
  const key = `${userPrefix(userId)}vehicles/${vehicleId}/documents/${randomUUID()}-${safeFileName(prepared.fileName)}`;
  await storage().put(key, prepared.body, prepared.contentType);
  try {
    const [doc] = await db
      .insert(schema.document)
      .values({
        userId,
        vehicleId,
        category: input.category,
        title: input.title || prepared.fileName,
        documentDate: input.documentDate,
        fileKey: key,
        fileName: prepared.fileName,
        mimeType: prepared.contentType,
        sizeBytes: prepared.body.length,
      })
      .returning();
    return doc;
  } catch (err) {
    await storage().delete(key).catch(() => undefined);
    throw err;
  }
}

/** Temporary key for a direct browser upload; only valid inside the user's own prefix. */
export function uploadKey(userId: string) {
  return `${UPLOADS_PREFIX}${userId}/${randomUUID()}`;
}

export function isOwnUploadKey(userId: string, key: string) {
  const prefix = `${UPLOADS_PREFIX}${userId}/`;
  return key.startsWith(prefix) && /^[0-9a-f-]{36}$/.test(key.slice(prefix.length));
}

export async function listDocuments(userId: string, vehicleId: string) {
  return db
    .select()
    .from(schema.document)
    .where(and(eq(schema.document.userId, userId), eq(schema.document.vehicleId, vehicleId)))
    .orderBy(desc(schema.document.createdAt));
}

export async function getDocument(userId: string, id: string) {
  const [doc] = await db
    .select()
    .from(schema.document)
    .where(and(eq(schema.document.id, id), eq(schema.document.userId, userId)))
    .limit(1);
  return doc ?? null;
}

/** A document by id, whoever owns it; callers check access to its vehicle. */
export async function getDocumentById(id: string) {
  if (!/^[0-9a-f-]{36}$/i.test(id)) return null;
  const [doc] = await db.select().from(schema.document).where(eq(schema.document.id, id)).limit(1);
  return doc ?? null;
}

export async function updateDocument(userId: string, id: string, meta: DocumentMeta) {
  await db
    .update(schema.document)
    .set(meta)
    .where(and(eq(schema.document.id, id), eq(schema.document.userId, userId)));
}

export async function deleteDocument(userId: string, id: string) {
  const doc = await getDocument(userId, id);
  if (!doc) return null;
  await db.delete(schema.document).where(eq(schema.document.id, doc.id));
  await storage().delete(doc.fileKey).catch(() => undefined);
  return doc;
}
