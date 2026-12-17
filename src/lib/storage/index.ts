import { promises as fs } from "node:fs";
import path from "node:path";
import {
  DeleteObjectCommand,
  DeleteObjectsCommand,
  GetObjectCommand,
  ListObjectsV2Command,
  PutObjectCommand,
  S3Client,
} from "@aws-sdk/client-s3";
import { getSignedUrl } from "@aws-sdk/s3-request-presigner";

export type StoredObject = { body: Buffer; contentType: string };
export type ListedObject = { key: string; lastModified: Date };

export interface StorageDriver {
  put(key: string, body: Buffer, contentType: string): Promise<void>;
  get(key: string): Promise<StoredObject | null>;
  delete(key: string): Promise<void>;
  deletePrefix(prefix: string): Promise<void>;
  /** All objects below a prefix (for maintenance jobs, not for request paths). */
  list(prefix: string): AsyncIterable<ListedObject>;
  /** A short-lived URL for direct download, or null if files must be streamed through the app. */
  signedUrl(key: string, opts: { fileName?: string; inline?: boolean }): Promise<string | null>;
  /**
   * A short-lived URL the browser can PUT a file of exactly this size and type to, or null
   * if uploads must go through the app. Direct uploads avoid the 4.5 MB request limit on Vercel.
   */
  uploadUrl(key: string, opts: { contentType: string; size: number }): Promise<string | null>;
}

function assertSafeKey(key: string) {
  if (!/^[A-Za-z0-9/_.-]+$/.test(key) || key.includes("..") || key.startsWith("/")) {
    throw new Error(`Unsafe storage key: ${key}`);
  }
}

class LocalStorage implements StorageDriver {
  constructor(private root: string) {}
  private file(key: string) {
    assertSafeKey(key);
    return path.join(this.root, key);
  }
  async put(key: string, body: Buffer, contentType: string) {
    const f = this.file(key);
    await fs.mkdir(path.dirname(f), { recursive: true });
    await fs.writeFile(f, body);
    await fs.writeFile(`${f}.meta`, JSON.stringify({ contentType }));
  }
  async get(key: string) {
    const f = this.file(key);
    try {
      const [body, meta] = await Promise.all([fs.readFile(f), fs.readFile(`${f}.meta`, "utf8").catch(() => "{}")]);
      return { body, contentType: (JSON.parse(meta).contentType as string) ?? "application/octet-stream" };
    } catch {
      return null;
    }
  }
  async delete(key: string) {
    const f = this.file(key);
    await fs.rm(f, { force: true });
    await fs.rm(`${f}.meta`, { force: true });
  }
  async deletePrefix(prefix: string) {
    assertSafeKey(prefix);
    await fs.rm(path.join(this.root, prefix), { recursive: true, force: true });
  }
  async *list(prefix: string): AsyncIterable<ListedObject> {
    assertSafeKey(prefix);
    const dir = path.join(this.root, prefix);
    let entries;
    try {
      entries = await fs.readdir(dir, { recursive: true, withFileTypes: true });
    } catch {
      return;
    }
    for (const e of entries) {
      if (!e.isFile() || e.name.endsWith(".meta")) continue;
      const full = path.join(e.parentPath, e.name);
      const stat = await fs.stat(full);
      yield { key: path.relative(this.root, full).split(path.sep).join("/"), lastModified: stat.mtime };
    }
  }
  async signedUrl() {
    return null;
  }
  async uploadUrl() {
    return null;
  }
}

/**
 * Path-style URLs (endpoint/bucket/key) instead of bucket.endpoint/key. Supabase Storage
 * only answers path-style: its certificate does not cover bucket subdomains, so without
 * S3_FORCE_PATH_STYLE every upload failed. For a Supabase endpoint it is always on.
 */
export function pathStyleFor(flag: string | undefined, endpoint: string | undefined): boolean {
  try {
    if (endpoint && new URL(endpoint).hostname.endsWith(".supabase.co")) return true;
  } catch {
    // not a URL: fall back to the flag
  }
  return ["true", "1", "yes", "on"].includes(flag?.trim().toLowerCase() ?? "");
}

class S3Storage implements StorageDriver {
  private client: S3Client;
  constructor(private bucket: string) {
    this.client = new S3Client({
      region: process.env.S3_REGION ?? "eu-central-2",
      endpoint: process.env.S3_ENDPOINT || undefined,
      forcePathStyle: pathStyleFor(process.env.S3_FORCE_PATH_STYLE, process.env.S3_ENDPOINT),
      credentials:
        process.env.S3_ACCESS_KEY_ID && process.env.S3_SECRET_ACCESS_KEY
          ? { accessKeyId: process.env.S3_ACCESS_KEY_ID, secretAccessKey: process.env.S3_SECRET_ACCESS_KEY }
          : undefined,
    });
  }
  async put(key: string, body: Buffer, contentType: string) {
    assertSafeKey(key);
    await this.client.send(new PutObjectCommand({ Bucket: this.bucket, Key: key, Body: body, ContentType: contentType }));
  }
  async get(key: string) {
    assertSafeKey(key);
    try {
      const res = await this.client.send(new GetObjectCommand({ Bucket: this.bucket, Key: key }));
      const bytes = await res.Body?.transformToByteArray();
      if (!bytes) return null;
      return { body: Buffer.from(bytes), contentType: res.ContentType ?? "application/octet-stream" };
    } catch (err) {
      if ((err as { name?: string }).name === "NoSuchKey") return null;
      throw err;
    }
  }
  async delete(key: string) {
    assertSafeKey(key);
    await this.client.send(new DeleteObjectCommand({ Bucket: this.bucket, Key: key }));
  }
  async deletePrefix(prefix: string) {
    assertSafeKey(prefix);
    let token: string | undefined;
    do {
      const list = await this.client.send(
        new ListObjectsV2Command({ Bucket: this.bucket, Prefix: prefix, ContinuationToken: token }),
      );
      const objects = (list.Contents ?? []).map((o) => ({ Key: o.Key! }));
      if (objects.length) {
        await this.client.send(new DeleteObjectsCommand({ Bucket: this.bucket, Delete: { Objects: objects } }));
      }
      token = list.IsTruncated ? list.NextContinuationToken : undefined;
    } while (token);
  }
  async *list(prefix: string): AsyncIterable<ListedObject> {
    assertSafeKey(prefix);
    let token: string | undefined;
    do {
      const list = await this.client.send(
        new ListObjectsV2Command({ Bucket: this.bucket, Prefix: prefix, ContinuationToken: token }),
      );
      for (const o of list.Contents ?? []) {
        if (o.Key) yield { key: o.Key, lastModified: o.LastModified ?? new Date(0) };
      }
      token = list.IsTruncated ? list.NextContinuationToken : undefined;
    } while (token);
  }
  async signedUrl(key: string, opts: { fileName?: string; inline?: boolean }) {
    assertSafeKey(key);
    const disposition = `${opts.inline ? "inline" : "attachment"}${
      opts.fileName ? `; filename*=UTF-8''${encodeURIComponent(opts.fileName)}` : ""
    }`;
    return getSignedUrl(
      this.client,
      new GetObjectCommand({ Bucket: this.bucket, Key: key, ResponseContentDisposition: disposition }),
      { expiresIn: 300 },
    );
  }
  async uploadUrl(key: string, opts: { contentType: string; size: number }) {
    assertSafeKey(key);
    return getSignedUrl(
      this.client,
      new PutObjectCommand({ Bucket: this.bucket, Key: key, ContentType: opts.contentType, ContentLength: opts.size }),
      { expiresIn: 600, signableHeaders: new Set(["content-type", "content-length"]) },
    );
  }
}

let driver: StorageDriver | undefined;

export function storage(): StorageDriver {
  if (!driver) {
    driver =
      process.env.STORAGE_DRIVER === "s3"
        ? new S3Storage(process.env.S3_BUCKET ?? "fahrzeugausweis")
        : new LocalStorage(path.resolve(/*turbopackIgnore: true*/ process.env.LOCAL_STORAGE_DIR ?? ".data/storage"));
  }
  return driver;
}

/**
 * Temporary objects of direct uploads live under one top-level prefix, so the cleanup cron
 * finds leftovers without listing every user's files.
 */
export const UPLOADS_PREFIX = "uploads/";

export function userPrefix(userId: string) {
  return `users/${userId}/`;
}

export function safeFileName(name: string) {
  const base = name.normalize("NFKD").replace(/[^\w.-]+/g, "_").replace(/_+/g, "_").slice(-80);
  return base || "file";
}
