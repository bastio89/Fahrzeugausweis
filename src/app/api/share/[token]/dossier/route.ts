import { NextResponse, type NextRequest } from "next/server";
import { sharedVehicle } from "@/lib/listing/service";
import { dossierPdfResponse, pickLocale } from "@/lib/listing/render";
import { rateLimit } from "@/lib/rate-limit";
import { clientIp } from "@/lib/request";

export const dynamic = "force-dynamic";

/** PDF dossier behind a share link, for anyone who has the link. */
export async function GET(request: NextRequest, ctx: RouteContext<"/api/share/[token]/dossier">) {
  const { token } = await ctx.params;
  if (!(await rateLimit(`share-pdf:${await clientIp()}`, 20, 3600))) return NextResponse.json({ error: "rate limit" }, { status: 429 });
  const shared = await sharedVehicle(token);
  if (!shared) return NextResponse.json({ error: "not found" }, { status: 404 });
  const res = await dossierPdfResponse(shared.vehicle, shared.listing, pickLocale(request.nextUrl.searchParams.get("locale")));
  res.headers.set("X-Robots-Tag", "noindex");
  return res;
}
