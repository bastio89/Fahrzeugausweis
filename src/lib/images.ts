import sharp from "sharp";

export const IMAGE_TYPES = ["image/jpeg", "image/png", "image/webp", "image/heic", "image/heif"];

/** Re-encodes an image (strips EXIF/GPS metadata, applies rotation, limits size). */
export async function normalizeImage(input: Buffer, opts: { maxEdge: number; format?: "webp" | "jpeg"; quality?: number }) {
  const pipeline = sharp(input, { failOn: "error", limitInputPixels: 80_000_000 })
    .rotate()
    .resize({ width: opts.maxEdge, height: opts.maxEdge, fit: "inside", withoutEnlargement: true });
  const format = opts.format ?? "webp";
  const body =
    format === "webp"
      ? await pipeline.webp({ quality: opts.quality ?? 82 }).toBuffer()
      : await pipeline.jpeg({ quality: opts.quality ?? 85, mozjpeg: true }).toBuffer();
  return { body, contentType: format === "webp" ? "image/webp" : "image/jpeg" };
}
