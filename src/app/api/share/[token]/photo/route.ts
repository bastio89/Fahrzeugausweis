import { NextResponse } from "next/server";
import { sharedVehicle } from "@/lib/listing/service";
import { normalizeImage } from "@/lib/images";
import { storage } from "@/lib/storage";

export const dynamic = "force-dynamic";

/** Vehicle photo on the public page, only when the owner shows it. Re-encoded, no metadata. */
export async function GET(_request: Request, ctx: RouteContext<"/api/share/[token]/photo">) {
  const { token } = await ctx.params;
  const shared = await sharedVehicle(token);
  if (!shared || !shared.listing.showPhoto || !shared.vehicle.photoKey) return NextResponse.json({ error: "not found" }, { status: 404 });
  const obj = await storage().get(shared.vehicle.photoKey);
  if (!obj) return NextResponse.json({ error: "not found" }, { status: 404 });
  const { body, contentType } = await normalizeImage(obj.body, { maxEdge: 1600, format: "webp" });
  return new NextResponse(new Uint8Array(body), {
    headers: {
      "Content-Type": contentType,
      "Cache-Control": "private, max-age=300",
      "X-Content-Type-Options": "nosniff",
      "X-Robots-Tag": "noindex",
    },
  });
}
