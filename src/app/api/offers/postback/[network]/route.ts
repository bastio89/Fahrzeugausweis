import { NextResponse, type NextRequest } from "next/server";
import { clientIp } from "@/lib/request";
import { rateLimit } from "@/lib/rate-limit";
import { parseConversion, upsertConversion, verifyPostbackSecret } from "@/lib/offers/conversions";
import { activePartner, partnerById } from "@/lib/offers/partners";

export const dynamic = "force-dynamic";

const NO_STORE = { "Cache-Control": "no-store" };

/**
 * Conversion reported server-to-server by the network (docs/AFFILIATE.md 5.4). Networks
 * send GET or POST (form or JSON). Checked with the partner's shared secret
 * (header x-postback-secret or parameter secret); idempotent per transaction id.
 *
 * Postbacks are accepted while the partner is configured, also when the offers are
 * switched off: a sale from before must not get lost.
 */
async function handle(request: NextRequest, network: string, params: URLSearchParams) {
  const partnerId = params.get("partner")?.trim().toLowerCase() || activePartner()?.id;
  const partner = partnerId ? partnerById(partnerId) : null;
  if (!partner || partner.network !== network) return NextResponse.json({ error: "not_found" }, { status: 404, headers: NO_STORE });

  if (!(await rateLimit(`offers-postback:${await clientIp()}`, 300, 60))) {
    return NextResponse.json({ error: "rate_limited" }, { status: 429, headers: NO_STORE });
  }
  if (!verifyPostbackSecret(partner, request.headers.get("x-postback-secret") ?? params.get("secret"))) {
    return NextResponse.json({ error: "unauthorized" }, { status: 401, headers: NO_STORE });
  }
  const parsed = parseConversion(params);
  if (!parsed.ok) return NextResponse.json({ error: "invalid", field: parsed.error }, { status: 400, headers: NO_STORE });
  const result = await upsertConversion(partner.id, parsed.value);
  return NextResponse.json({ ok: true, created: result.created }, { headers: NO_STORE });
}

export async function GET(request: NextRequest, ctx: RouteContext<"/api/offers/postback/[network]">) {
  const { network } = await ctx.params;
  return handle(request, network, request.nextUrl.searchParams);
}

export async function POST(request: NextRequest, ctx: RouteContext<"/api/offers/postback/[network]">) {
  const { network } = await ctx.params;
  const params = new URLSearchParams(request.nextUrl.searchParams);
  const type = request.headers.get("content-type") ?? "";
  try {
    if (type.includes("application/json")) {
      const body = (await request.json()) as Record<string, unknown>;
      for (const [k, v] of Object.entries(body ?? {})) if (typeof v === "string" || typeof v === "number") params.set(k, String(v));
    } else if (type.includes("application/x-www-form-urlencoded") || type.includes("multipart/form-data")) {
      const form = await request.formData();
      for (const [k, v] of form.entries()) if (typeof v === "string") params.set(k, v);
    }
  } catch {
    return NextResponse.json({ error: "invalid_body" }, { status: 400, headers: NO_STORE });
  }
  return handle(request, network, params);
}
