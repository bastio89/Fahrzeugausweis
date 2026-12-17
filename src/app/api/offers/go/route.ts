import { NextResponse, type NextRequest } from "next/server";
import { eq } from "drizzle-orm";
import { routing, type Locale } from "@/i18n/routing";
import { db, schema } from "@/lib/db";
import { getSession } from "@/lib/session";
import { getVehicle } from "@/lib/vehicles/service";
import { rateLimit } from "@/lib/rate-limit";
import { audit } from "@/lib/audit";
import { isDataSharingMode, offersEnabled } from "@/lib/offers/config";
import { isOfferPlacement, type OfferPlacement } from "@/lib/offers/eligibility";
import { buildPrefill } from "@/lib/offers/handoff";
import { buildPartnerUrl } from "@/lib/offers/network";
import { activePartner, supportsPrefill } from "@/lib/offers/partners";
import { verify } from "@/lib/offers/signing";
import { recordClick } from "@/lib/offers/tracking";

export const dynamic = "force-dynamic";

const NO_STORE = { "Cache-Control": "no-store", "X-Robots-Tag": "noindex" };

function isLocale(v: unknown): v is Locale {
  return typeof v === "string" && (routing.locales as readonly string[]).includes(v);
}

/**
 * Stores the click and redirects to the partner (docs/AFFILIATE.md 5.1/5.4).
 *
 * The target comes only from the partner registry (no open redirect). Vehicle data is
 * handed over only with a choice made on the hand-off page (signed link) or a remembered
 * «always». Without a choice the request goes to the hand-off page.
 */
export async function GET(request: NextRequest) {
  if (!offersEnabled()) return new NextResponse("Not found", { status: 404, headers: NO_STORE });
  const partner = activePartner();
  if (!partner) return new NextResponse("Not found", { status: 404, headers: NO_STORE });

  const q = request.nextUrl.searchParams;
  const rawPlacement = q.get("placement");
  const placement: OfferPlacement = isOfferPlacement(rawPlacement) ? rawPlacement : "vehicle_card";
  const requested = q.get("locale");
  const back = (path: string, locale: string) => NextResponse.redirect(new URL(`/${locale}${path}`, request.url), { status: 303, headers: NO_STORE });

  const session = await getSession();
  if (!session) {
    // E-mail links: after the login, continue on the hand-off page of this vehicle.
    const l = isLocale(requested) ? requested : routing.defaultLocale;
    const vehicle = q.get("vehicle") ?? "";
    const next = /^[0-9a-f-]{36}$/i.test(vehicle) ? `?next=${encodeURIComponent(`/${l}/app/offers/${vehicle}?placement=${placement}`)}` : "";
    return back(`/login${next}`, l);
  }
  const [user] = await db
    .select({ id: schema.user.id, locale: schema.user.locale, sharing: schema.user.offersDataSharing })
    .from(schema.user)
    .where(eq(schema.user.id, session.user.id))
    .limit(1);
  if (!user) return back("/login", routing.defaultLocale);
  const locale: Locale = isLocale(requested) ? requested : isLocale(user.locale) ? user.locale : routing.defaultLocale;

  const vehicleId = q.get("vehicle") ?? "";
  const vehicle = await getVehicle(user.id, vehicleId);
  if (!vehicle) return new NextResponse("Not found", { status: 404, headers: NO_STORE });

  const sharing = isDataSharingMode(user.sharing) ? user.sharing : "ask";
  let share: boolean;
  if (verify("handoff", `${user.id}:${vehicle.id}`, q.get("token"))) {
    share = q.get("share") === "1";
    if (q.get("remember") === "1") {
      const value = share ? "always" : "never";
      await db.update(schema.user).set({ offersDataSharing: value, updatedAt: new Date() }).where(eq(schema.user.id, user.id));
      await audit({ userId: user.id, action: "offers.sharing", meta: { value } });
    }
  } else if (sharing === "ask") {
    return back(`/app/offers/${vehicle.id}?placement=${placement}`, locale);
  } else {
    share = sharing === "always";
  }
  if (!supportsPrefill(partner)) share = false;

  if (!(await rateLimit(`offers-go:${user.id}`, 30, 3600))) {
    return new NextResponse("Too many requests", { status: 429, headers: NO_STORE });
  }

  const { params, fields } = share ? buildPrefill(vehicle, partner.prefill) : { params: {}, fields: [] };
  const clickId = await recordClick({
    userId: user.id,
    vehicleId: vehicle.id,
    partnerId: partner.id,
    placement,
    locale,
    sharedFields: fields,
  });
  return NextResponse.redirect(buildPartnerUrl(partner, { clickId, locale, params }), { status: 302, headers: NO_STORE });
}
