import { and, eq, inArray } from "drizzle-orm";
import { db, schema } from "@/lib/db";
import { appUrl, formatDate } from "@/lib/utils";
import { offersEnabled, offerWindowDays } from "./config";
import { offerState, type EligibilityVehicle } from "./eligibility";
import { activePartner } from "./partners";
import { sign } from "./signing";

/** Link in every offer e-mail; switches off only the partner offers, not the reminders. */
export function unsubscribeUrl(userId: string, locale: string) {
  const q = new URLSearchParams({ u: userId, s: sign("unsubscribe", userId), locale });
  return appUrl(`/api/offers/unsubscribe?${q}`);
}

type Candidate = { type: string; vehicle: (EligibilityVehicle & { id: string; name: string }) | null };

/**
 * The partner offer for the reminder e-mail (P4), or null. Only with the e-mail consent, a
 * confirmed address and an insurance notice reminder in this e-mail whose vehicle is in
 * the window. «Nicht jetzt» in the app also applies here.
 */
export async function emailOffer(
  user: { id: string; offersEmail: boolean; emailVerified: boolean },
  items: Candidate[],
  locale: string,
  today: string,
): Promise<{ vehicleId: string; vehicle: string; date: string; partner: string; partnerId: string; url: string; unsubscribeUrl: string } | null> {
  if (!offersEnabled() || !user.offersEmail || !user.emailVerified) return null;
  const partner = activePartner();
  if (!partner) return null;
  const vehicles = items.filter((i) => i.type === "insurance" && i.vehicle).map((i) => i.vehicle!);
  if (!vehicles.length) return null;
  const dismissed = await db
    .select({ vehicleId: schema.offerDismissal.vehicleId, until: schema.offerDismissal.until })
    .from(schema.offerDismissal)
    .where(
      and(
        eq(schema.offerDismissal.kind, "window"),
        inArray(
          schema.offerDismissal.vehicleId,
          vehicles.map((v) => v.id),
        ),
      ),
    );
  const until = new Map(dismissed.map((d) => [d.vehicleId, d.until]));
  for (const v of vehicles) {
    const state = offerState(v, { enabled: true, offersInApp: true, windowDays: offerWindowDays(), dismissedUntil: until.get(v.id) ?? null, today });
    if (state.kind !== "window") continue;
    const q = new URLSearchParams({ vehicle: v.id, placement: "email", locale });
    return {
      vehicleId: v.id,
      vehicle: v.name,
      date: formatDate(state.noticeDate, locale),
      partner: partner.name,
      partnerId: partner.id,
      url: appUrl(`/api/offers/go?${q}`),
      unsubscribeUrl: unsubscribeUrl(user.id, locale),
    };
  }
  return null;
}
