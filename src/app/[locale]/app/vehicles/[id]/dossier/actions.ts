"use server";

import { refresh } from "next/cache";
import { audit } from "@/lib/audit";
import { getLimits } from "@/lib/limits";
import { extendShareLink, getListing, newShareToken, saveListing, setShareToken } from "@/lib/listing/service";
import { parseListingForm, type ListingFieldErrors } from "@/lib/listing/validation";
import { clientIp } from "@/lib/request";
import { getSession } from "@/lib/session";
import { getVehicle } from "@/lib/vehicles/service";

export type ListingFormState = { ok?: boolean; error?: "plan" | "notFound"; errors?: ListingFieldErrors; values?: Record<string, string> };

async function context(formData: FormData) {
  const session = await getSession();
  if (!session) return null;
  const vehicle = await getVehicle(session.user.id, String(formData.get("vehicleId") ?? ""));
  if (!vehicle) return null;
  const { limits } = await getLimits(session.user.id);
  return { userId: session.user.id, vehicle, limits };
}

const FORM_KEYS = ["askingPrice", "description", "contactName", "contactPhone", "contactEmail"];

export async function saveListingAction(_prev: ListingFormState, formData: FormData): Promise<ListingFormState> {
  const ctx = await context(formData);
  if (!ctx) return { error: "notFound" };
  if (!ctx.limits.pdfExport && !ctx.limits.shareLinks) return { error: "plan" };
  const parsed = parseListingForm(formData);
  if (!parsed.ok) {
    return { errors: parsed.errors, values: Object.fromEntries(FORM_KEYS.map((k) => [k, String(formData.get(k) ?? "")])) };
  }
  await saveListing(ctx.userId, ctx.vehicle.id, parsed.settings);
  refresh();
  return { ok: true };
}

/** Creates, replaces, extends or removes the share link (op = create | rotate | extend | disable). */
export async function shareLinkAction(formData: FormData): Promise<void> {
  const ctx = await context(formData);
  if (!ctx) return;
  const op = String(formData.get("op") ?? "");
  if (op === "disable") {
    await setShareToken(ctx.userId, ctx.vehicle.id, null);
    await audit({ userId: ctx.userId, action: "share.disabled", meta: { vehicleId: ctx.vehicle.id }, ip: await clientIp() });
  } else if (op === "extend") {
    if (!ctx.limits.shareLinks) return;
    await extendShareLink(ctx.vehicle.id);
    await audit({ userId: ctx.userId, action: "share.extended", meta: { vehicleId: ctx.vehicle.id }, ip: await clientIp() });
  } else if (op === "create" || op === "rotate") {
    if (!ctx.limits.shareLinks) return;
    const existing = await getListing(ctx.vehicle.id);
    if (op === "create" && existing?.shareToken) return; // double click
    await setShareToken(ctx.userId, ctx.vehicle.id, newShareToken());
    await audit({ userId: ctx.userId, action: op === "create" ? "share.created" : "share.rotated", meta: { vehicleId: ctx.vehicle.id }, ip: await clientIp() });
  }
  refresh();
}
