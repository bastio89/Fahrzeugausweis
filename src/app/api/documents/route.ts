import { NextResponse } from "next/server";
import { getSession } from "@/lib/session";
import { rateLimit } from "@/lib/rate-limit";
import { isSameOrigin } from "@/lib/request";
import { storage } from "@/lib/storage";
import { getAccessibleVehicle } from "@/lib/vehicles/access";
import { DocumentError, MAX_DOCUMENT_BYTES, isOwnUploadKey, storeDocument } from "@/lib/documents";
import { documentMetaSchema } from "@/lib/documents/meta";

export const maxDuration = 60;

const STATUS: Record<DocumentError["code"], number> = { wrongType: 415, tooLarge: 413, quotaExceeded: 403, invalidImage: 400, notFound: 404 };

/**
 * Step 2 of an upload. Either multipart (field "file" plus metadata) or JSON with the
 * uploadKey of a direct upload. The content is checked here in both cases.
 */
export async function POST(request: Request) {
  if (!isSameOrigin(request)) return NextResponse.json({ error: "forbidden" }, { status: 403 });
  const session = await getSession();
  if (!session) return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  const userId = session.user.id;
  if (!(await rateLimit(`doc:${userId}`, 60, 3600))) return NextResponse.json({ error: "rateLimited" }, { status: 429 });

  const isMultipart = (request.headers.get("content-type") ?? "").startsWith("multipart/form-data");
  if (isMultipart && Number(request.headers.get("content-length") ?? 0) > MAX_DOCUMENT_BYTES + 512 * 1024) {
    return NextResponse.json({ error: "tooLarge" }, { status: 413 });
  }

  let fields: Record<string, unknown>;
  let buffer: Buffer | null = null;
  let fileName = "";
  let directKey: string | null = null;
  try {
    if (isMultipart) {
      const form = await request.formData();
      const file = form.get("file");
      if (!(file instanceof File) || file.size === 0) return NextResponse.json({ error: "invalid" }, { status: 400 });
      if (file.size > MAX_DOCUMENT_BYTES) return NextResponse.json({ error: "tooLarge" }, { status: 413 });
      buffer = Buffer.from(await file.arrayBuffer());
      fileName = file.name;
      fields = Object.fromEntries([...form.entries()].filter(([k]) => k !== "file"));
    } else {
      fields = ((await request.json()) as Record<string, unknown>) ?? {};
      fileName = String(fields.fileName ?? "");
      directKey = String(fields.uploadKey ?? "");
      if (!isOwnUploadKey(userId, directKey)) return NextResponse.json({ error: "invalid" }, { status: 400 });
    }
  } catch {
    return NextResponse.json({ error: "invalid" }, { status: 400 });
  }

  try {
    const meta = documentMetaSchema.safeParse(fields);
    if (!meta.success) return NextResponse.json({ error: "invalid" }, { status: 400 });
    // Owner or household member; the document belongs to the owner's account and quota
    const vehicle = await getAccessibleVehicle(userId, meta.data.vehicleId);
    if (!vehicle) return NextResponse.json({ error: "notFound" }, { status: 404 });
    if (directKey) {
      const obj = await storage().get(directKey);
      if (!obj) return NextResponse.json({ error: "invalid" }, { status: 400 });
      buffer = obj.body;
    }
    const doc = await storeDocument(vehicle.userId, vehicle.id, {
      buffer: buffer!,
      fileName,
      category: meta.data.category,
      title: meta.data.title,
      documentDate: meta.data.documentDate,
    });
    return NextResponse.json({ id: doc.id }, { status: 201 });
  } catch (err) {
    if (err instanceof DocumentError) return NextResponse.json({ error: err.code }, { status: STATUS[err.code] });
    throw err;
  } finally {
    if (directKey) await storage().delete(directKey).catch(() => undefined);
  }
}
