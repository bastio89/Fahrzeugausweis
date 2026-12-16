/**
 * Browser-side image preparation before the upload:
 * - applies the EXIF orientation and re-encodes as JPEG, which drops all
 *   metadata (GPS position, camera, time)
 * - scales the long edge down (default 2048 px)
 * - optionally blacks out the left half (holder data) before anything leaves the device
 */
export type PreparedImage = { blob: Blob; width: number; height: number };

export class PrepareImageError extends Error {
  constructor(public code: "heicUnsupported" | "wrongType") {
    super(code);
  }
}

async function decode(file: File): Promise<ImageBitmap | HTMLImageElement> {
  if (typeof createImageBitmap === "function") {
    try {
      return await createImageBitmap(file, { imageOrientation: "from-image" });
    } catch {
      // fall through to <img>, e.g. Safari with HEIC
    }
  }
  const url = URL.createObjectURL(file);
  try {
    const img = new Image();
    img.decoding = "async";
    img.src = url;
    await img.decode();
    return img;
  } finally {
    URL.revokeObjectURL(url);
  }
}

export async function prepareImage(file: File, opts: { maxEdge?: number; maskLeft?: boolean } = {}): Promise<PreparedImage> {
  const maxEdge = opts.maxEdge ?? 2048;
  const isHeic = /heic|heif/i.test(file.type) || /\.(heic|heif)$/i.test(file.name);
  let source: ImageBitmap | HTMLImageElement;
  try {
    source = await decode(file);
  } catch {
    throw new PrepareImageError(isHeic ? "heicUnsupported" : "wrongType");
  }
  const srcW = "naturalWidth" in source ? source.naturalWidth : source.width;
  const srcH = "naturalHeight" in source ? source.naturalHeight : source.height;
  if (!srcW || !srcH) throw new PrepareImageError("wrongType");
  const scale = Math.min(1, maxEdge / Math.max(srcW, srcH));
  const width = Math.round(srcW * scale);
  const height = Math.round(srcH * scale);

  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new PrepareImageError("wrongType");
  ctx.imageSmoothingQuality = "high";
  ctx.drawImage(source, 0, 0, width, height);
  if ("close" in source) source.close();
  if (opts.maskLeft) {
    ctx.fillStyle = "#111827";
    ctx.fillRect(0, 0, Math.round(width / 2), height);
  }
  const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, "image/jpeg", 0.9));
  if (!blob) throw new PrepareImageError("wrongType");
  return { blob, width, height };
}
