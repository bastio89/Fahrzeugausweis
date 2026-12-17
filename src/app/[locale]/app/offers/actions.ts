"use server";

import { refresh } from "next/cache";
import { redirect } from "@/i18n/navigation";
import { routing } from "@/i18n/routing";
import { getSession } from "@/lib/session";
import { getVehicle } from "@/lib/vehicles/service";
import { insuranceNoticeDate } from "@/lib/vehicles/insurance";
import { answerSwitchPrompt, dismissOffer } from "@/lib/offers/service";
import { todayIso } from "@/lib/utils";

async function ownedVehicle(formData: FormData) {
  const session = await getSession();
  if (!session) throw new Error("Unauthorized");
  const v = await getVehicle(session.user.id, String(formData.get("vehicleId") ?? ""));
  return v ? { userId: session.user.id, v } : null;
}

/** «Nicht jetzt»: hide the highlighted offer until the end of the current window. */
export async function dismissOfferAction(formData: FormData): Promise<void> {
  const owned = await ownedVehicle(formData);
  if (!owned) return;
  const until = insuranceNoticeDate(owned.v) ?? todayIso();
  await dismissOffer(owned.userId, owned.v.id, until);
  refresh();
}

/** «Hast du die Versicherung gewechselt?» – yes opens the insurance form, no hides the question. */
export async function answerSwitchAction(formData: FormData): Promise<void> {
  const owned = await ownedVehicle(formData);
  if (!owned) return;
  await answerSwitchPrompt(owned.userId, owned.v.id);
  if (formData.get("answer") === "yes") {
    const raw = String(formData.get("locale") ?? "");
    const locale = (routing.locales as readonly string[]).includes(raw) ? raw : routing.defaultLocale;
    redirect({ href: `/app/vehicles/${owned.v.id}/edit#insurance`, locale });
  }
  refresh();
}
