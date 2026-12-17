import { and, desc, eq } from "drizzle-orm";
import { db, schema } from "@/lib/db";
import type { AppUser } from "@/lib/session";
import { addDays, todayIso } from "@/lib/utils";
import { isDataSharingMode, offersEnabled, offerWindowDays, type DataSharingMode } from "./config";
import { offerState, showSwitchPrompt, SWITCH_PROMPT_DAYS, type EligibilityVehicle, type OfferPlacement, type OfferState } from "./eligibility";
import { activePartner, supportsPrefill, type Partner } from "./partners";
import { sign } from "./signing";

export type OfferContext = {
  partner: Partner;
  userId: string;
  offersInApp: boolean;
  sharing: DataSharingMode;
  windowDays: number;
  today: string;
  /** vehicleId → «Nicht jetzt» until (end of the window it was given in) */
  dismissedUntil: Map<string, string>;
};

/** Everything the placements need, or null when offers are off or no partner is set. */
export async function loadOfferContext(user: Pick<AppUser, "id" | "offersInApp" | "offersDataSharing">): Promise<OfferContext | null> {
  if (!offersEnabled()) return null;
  const partner = activePartner();
  if (!partner) return null;
  const rows = user.offersInApp
    ? await db
        .select({ vehicleId: schema.offerDismissal.vehicleId, until: schema.offerDismissal.until })
        .from(schema.offerDismissal)
        .where(and(eq(schema.offerDismissal.userId, user.id), eq(schema.offerDismissal.kind, "window")))
    : [];
  return {
    partner,
    userId: user.id,
    offersInApp: user.offersInApp,
    sharing: isDataSharingMode(user.offersDataSharing) ? user.offersDataSharing : "ask",
    windowDays: offerWindowDays(),
    today: todayIso(),
    dismissedUntil: new Map(rows.map((r) => [r.vehicleId, r.until])),
  };
}

export function vehicleOffer(ctx: OfferContext | null, v: EligibilityVehicle & { id: string }): OfferState {
  if (!ctx) return { kind: "none" };
  return offerState(v, {
    enabled: true,
    offersInApp: ctx.offersInApp,
    windowDays: ctx.windowDays,
    dismissedUntil: ctx.dismissedUntil.get(v.id) ?? null,
    today: ctx.today,
  });
}

export type OfferLink = { href: string; direct: boolean; partnerId: string; partnerName: string };

/**
 * Where an offer button leads. With «ask» (the default) the hand-off page asks about
 * prefilling; with a remembered choice the button goes straight to the redirect.
 */
export function offerLink(ctx: OfferContext, vehicleId: string, placement: OfferPlacement, locale: string): OfferLink {
  const q = new URLSearchParams({ placement });
  const partner = { partnerId: ctx.partner.id, partnerName: ctx.partner.name };
  if (ctx.sharing === "ask") return { href: `/app/offers/${vehicleId}?${q}`, direct: false, ...partner };
  q.set("vehicle", vehicleId);
  q.set("locale", locale);
  return { href: `/api/offers/go?${q}`, direct: true, ...partner };
}

/** Signed link of the hand-off page: only these may set the share choice and remember it. */
export function handoffLink(userId: string, vehicleId: string, placement: OfferPlacement, locale: string, share: boolean) {
  const q = new URLSearchParams({ vehicle: vehicleId, placement, locale, share: share ? "1" : "0" });
  q.set("token", handoffToken(userId, vehicleId));
  return `/api/offers/go?${q}`;
}

export function handoffToken(userId: string, vehicleId: string) {
  return sign("handoff", `${userId}:${vehicleId}`);
}

export function canPrefill(ctx: Pick<OfferContext, "partner">) {
  return supportsPrefill(ctx.partner);
}

/** «Nicht jetzt»: hides the highlighted offer until the end of the current window. */
export async function dismissOffer(userId: string, vehicleId: string, until: string) {
  await db
    .insert(schema.offerDismissal)
    .values({ userId, vehicleId, kind: "window", until })
    .onConflictDoUpdate({
      target: [schema.offerDismissal.vehicleId, schema.offerDismissal.kind],
      set: { until, createdAt: new Date() },
    });
}

/** «Hast du die Versicherung gewechselt?» within 30 days after the latest click. */
export async function switchPromptVisible(userId: string, vehicleId: string, today = todayIso()): Promise<boolean> {
  if (!offersEnabled()) return false;
  const [click] = await db
    .select({ createdAt: schema.offerClick.createdAt })
    .from(schema.offerClick)
    .where(and(eq(schema.offerClick.userId, userId), eq(schema.offerClick.vehicleId, vehicleId)))
    .orderBy(desc(schema.offerClick.createdAt))
    .limit(1);
  if (!click) return false;
  const [answer] = await db
    .select({ createdAt: schema.offerDismissal.createdAt })
    .from(schema.offerDismissal)
    .where(and(eq(schema.offerDismissal.vehicleId, vehicleId), eq(schema.offerDismissal.kind, "switch_prompt")))
    .limit(1);
  return showSwitchPrompt(todayIso(click.createdAt), Boolean(answer && answer.createdAt >= click.createdAt), today);
}

export async function answerSwitchPrompt(userId: string, vehicleId: string) {
  const until = addDays(todayIso(), SWITCH_PROMPT_DAYS);
  await db
    .insert(schema.offerDismissal)
    .values({ userId, vehicleId, kind: "switch_prompt", until })
    .onConflictDoUpdate({
      target: [schema.offerDismissal.vehicleId, schema.offerDismissal.kind],
      set: { until, createdAt: new Date() },
    });
}

type WindowState = Extract<OfferState, { kind: "window" }>;

/** Vehicles currently in their window (not «Nicht jetzt»), with the offer link per vehicle. */
export function windowOffers(
  ctx: OfferContext | null,
  vehicles: (EligibilityVehicle & { id: string })[],
  placement: OfferPlacement,
  locale: string,
): Map<string, { state: WindowState; link: OfferLink }> {
  const out = new Map<string, { state: WindowState; link: OfferLink }>();
  if (!ctx) return out;
  for (const v of vehicles) {
    const state = vehicleOffer(ctx, v);
    if (state.kind === "window") out.set(v.id, { state, link: offerLink(ctx, v.id, placement, locale) });
  }
  return out;
}
