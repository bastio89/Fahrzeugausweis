import { NextResponse, type NextRequest } from "next/server";
import { routing } from "@/i18n/routing";
import { clientIp } from "@/lib/request";
import { rateLimit } from "@/lib/rate-limit";
import { setOffersEmailConsent } from "@/lib/offers/consent";
import { verify } from "@/lib/offers/signing";

export const dynamic = "force-dynamic";

/**
 * Unsubscribe link of the offer e-mails (docs/AFFILIATE.md 5.4): signed, no login needed,
 * changes only the e-mail consent for partner offers. Always works, also when the offers
 * are switched off.
 */
async function unsubscribe(request: NextRequest) {
  const q = request.nextUrl.searchParams;
  const userId = q.get("u") ?? "";
  const valid = verify("unsubscribe", userId, q.get("s"));
  if (valid && (await rateLimit(`offers-unsubscribe:${await clientIp()}`, 30, 60))) {
    await setOffersEmailConsent(userId, false, "unsubscribe");
  }
  return valid;
}

export async function GET(request: NextRequest) {
  const valid = await unsubscribe(request);
  const raw = request.nextUrl.searchParams.get("locale") ?? "";
  const locale = (routing.locales as readonly string[]).includes(raw) ? raw : routing.defaultLocale;
  const target = new URL(`/${locale}/offers/unsubscribed${valid ? "" : "?invalid=1"}`, request.url);
  return NextResponse.redirect(target, { status: 303, headers: { "Cache-Control": "no-store" } });
}

/** One-click variant (RFC 8058 style), e.g. for mail clients. */
export async function POST(request: NextRequest) {
  const valid = await unsubscribe(request);
  return NextResponse.json({ ok: valid }, { status: valid ? 200 : 400, headers: { "Cache-Control": "no-store" } });
}
