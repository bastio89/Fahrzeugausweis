import { NextResponse } from "next/server";
import { z } from "zod";
import { getSession } from "@/lib/session";
import { rateLimit } from "@/lib/rate-limit";
import { isSameOrigin } from "@/lib/request";
import { hasStorageFor } from "@/lib/limits";
import { storage } from "@/lib/storage";
import { getAccessibleVehicle } from "@/lib/vehicles/access";
import { DOCUMENT_TYPES, MAX_DOCUMENT_BYTES, uploadKey } from "@/lib/documents";

const bodySchema = z.object({
  vehicleId: z.uuid(),
  size: z.number().int().positive(),
  contentType: z.string(),
});

/**
 * Step 1 of an upload: returns a presigned URL for a direct upload to the object storage,
 * or mode "app" when files are sent to POST /api/documents instead (local storage).
 */
export async function POST(request: Request) {
  if (!isSameOrigin(request)) return NextResponse.json({ error: "forbidden" }, { status: 403 });
  const session = await getSession();
  if (!session) return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  const userId = session.user.id;
  const parsed = bodySchema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ error: "invalid" }, { status: 400 });
  const { vehicleId, size, contentType } = parsed.data;
  const vehicle = await getAccessibleVehicle(userId, vehicleId);
  if (!vehicle) return NextResponse.json({ error: "notFound" }, { status: 404 });
  if (size > MAX_DOCUMENT_BYTES) return NextResponse.json({ error: "tooLarge" }, { status: 413 });
  if (!(DOCUMENT_TYPES as readonly string[]).includes(contentType)) return NextResponse.json({ error: "wrongType" }, { status: 415 });
  if (!(await hasStorageFor(vehicle.userId, size))) return NextResponse.json({ error: "quotaExceeded" }, { status: 403 });
  if (!(await rateLimit(`doc-upload:${userId}`, 60, 3600))) return NextResponse.json({ error: "rateLimited" }, { status: 429 });

  const key = uploadKey(userId);
  const url = await storage().uploadUrl(key, { contentType, size });
  return NextResponse.json(url ? { mode: "direct", url, key } : { mode: "app" });
}
