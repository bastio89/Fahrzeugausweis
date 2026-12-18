import { NextResponse, type NextRequest } from "next/server";
import { sharedPhotoKey } from "@/lib/dossier/service";
import { storage } from "@/lib/storage";

export const dynamic = "force-dynamic";

/** The vehicle photo of a sale dossier, only while the link is valid and the owner shares the photo. */
export async function GET(_request: NextRequest, ctx: RouteContext<"/api/share/[token]/photo">) {
  const { token } = await ctx.params;
  const key = await sharedPhotoKey(token);
  if (!key) return NextResponse.json({ error: "not found" }, { status: 404 });

  const noStore = { "Cache-Control": "private, no-store", "Referrer-Policy": "no-referrer" };
  const signed = await storage().signedUrl(key, { inline: true });
  if (signed) return NextResponse.redirect(signed, { status: 302, headers: noStore });

  const obj = await storage().get(key);
  if (!obj) return NextResponse.json({ error: "not found" }, { status: 404 });
  return new NextResponse(new Uint8Array(obj.body), {
    headers: {
      ...noStore,
      "Content-Type": obj.contentType,
      "X-Content-Type-Options": "nosniff",
      "Content-Security-Policy": "default-src 'none'; sandbox",
    },
  });
}
