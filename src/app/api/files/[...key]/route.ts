import { NextResponse, type NextRequest } from "next/server";
import { eq } from "drizzle-orm";
import { db, schema } from "@/lib/db";
import { getSession } from "@/lib/session";
import { storage, userPrefix } from "@/lib/storage";
import { getAccessibleVehicle } from "@/lib/vehicles/access";

export const dynamic = "force-dynamic";

/**
 * A file of someone else's vehicle that is shared with the user (household): one of its
 * documents or its photo. Everything else outside the user's own prefix stays hidden.
 */
async function sharedWithUser(userId: string, key: string, documentVehicleId: string | null): Promise<boolean> {
  if (documentVehicleId) return (await getAccessibleVehicle(userId, documentVehicleId)) !== null;
  const [v] = await db.select({ id: schema.vehicle.id }).from(schema.vehicle).where(eq(schema.vehicle.photoKey, key)).limit(1);
  return v ? (await getAccessibleVehicle(userId, v.id)) !== null : false;
}

/** Serves a user's files: their own (key prefix users/{userId}/) and those of vehicles shared with them. */
export async function GET(request: NextRequest, ctx: RouteContext<"/api/files/[...key]">) {
  const session = await getSession();
  if (!session) return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  const { key: parts } = await ctx.params;
  const key = parts.map(decodeURIComponent).join("/");
  if (key.includes("..")) return NextResponse.json({ error: "not found" }, { status: 404 });

  // Original file name for documents
  const [doc] = await db
    .select({ fileName: schema.document.fileName, vehicleId: schema.document.vehicleId })
    .from(schema.document)
    .where(eq(schema.document.fileKey, key))
    .limit(1);
  if (!key.startsWith(userPrefix(session.user.id)) && !(await sharedWithUser(session.user.id, key, doc?.vehicleId ?? null))) {
    return NextResponse.json({ error: "not found" }, { status: 404 });
  }
  const inline = request.nextUrl.searchParams.get("download") !== "1";

  const signed = await storage().signedUrl(key, { fileName: doc?.fileName, inline });
  if (signed) return NextResponse.redirect(signed, { status: 302, headers: { "Cache-Control": "private, no-store" } });

  const obj = await storage().get(key);
  if (!obj) return NextResponse.json({ error: "not found" }, { status: 404 });
  const disposition = `${inline ? "inline" : "attachment"}${doc ? `; filename*=UTF-8''${encodeURIComponent(doc.fileName)}` : ""}`;
  const headers: Record<string, string> = {
    "Content-Type": obj.contentType,
    "Content-Disposition": disposition,
    "Cache-Control": "private, max-age=300",
    "X-Content-Type-Options": "nosniff",
  };
  // Browsers' PDF viewers refuse to render under a sandbox CSP. Uploads are checked by
  // content, so only PDFs and raster images are ever stored.
  if (obj.contentType !== "application/pdf") {
    headers["Content-Security-Policy"] = "default-src 'none'; img-src 'self'; style-src 'unsafe-inline'; sandbox";
  }
  return new NextResponse(new Uint8Array(obj.body), { headers });
}
