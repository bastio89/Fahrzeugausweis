import { NextResponse, type NextRequest } from "next/server";
import { getSession } from "@/lib/session";
import { getLimits } from "@/lib/limits";
import { getListing } from "@/lib/listing/service";
import { dossierPdfResponse, pickLocale } from "@/lib/listing/render";
import { rateLimit } from "@/lib/rate-limit";
import { getVehicle } from "@/lib/vehicles/service";

export const dynamic = "force-dynamic";

/** PDF vehicle dossier for the owner (Plus/Pro). */
export async function GET(request: NextRequest, ctx: RouteContext<"/api/vehicles/[id]/dossier">) {
  const session = await getSession();
  if (!session) return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  const { id } = await ctx.params;
  const vehicle = await getVehicle(session.user.id, id);
  if (!vehicle) return NextResponse.json({ error: "not found" }, { status: 404 });
  const { limits } = await getLimits(session.user.id);
  if (!limits.pdfExport) return NextResponse.json({ error: "plan" }, { status: 403 });
  if (!(await rateLimit(`dossier:${session.user.id}`, 30, 3600))) return NextResponse.json({ error: "rate limit" }, { status: 429 });
  return dossierPdfResponse(vehicle, await getListing(vehicle.id), pickLocale(request.nextUrl.searchParams.get("locale")));
}
