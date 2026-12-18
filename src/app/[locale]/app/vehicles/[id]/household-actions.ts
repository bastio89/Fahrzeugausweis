"use server";

import { revalidatePath } from "next/cache";
import { getTranslations } from "next-intl/server";
import { redirect } from "@/i18n/navigation";
import { getSession } from "@/lib/session";
import { rateLimit } from "@/lib/rate-limit";
import { sendEmail } from "@/lib/email";
import { vehicleInviteEmail } from "@/lib/email/templates";
import { appUrl } from "@/lib/utils";
import { getVehicle, vehicleName } from "@/lib/vehicles/service";
import { createInvite, INVITE_DAYS, removeMember, revokeInvite, type InviteError } from "@/lib/vehicles/access";

export type InviteState = { ok?: true; email?: string; error?: InviteError | "rateLimited" | "notFound" };

function refresh(locale: string, vehicleId: string) {
  revalidatePath(`/${locale}/app/vehicles/${vehicleId}`);
}

/** The owner invites someone by email to use the vehicle together. */
export async function inviteMemberAction(_prev: InviteState, formData: FormData): Promise<InviteState> {
  const session = await getSession();
  if (!session) return { error: "notFound" };
  const locale = String(formData.get("locale") ?? "de");
  const vehicle = await getVehicle(session.user.id, String(formData.get("vehicleId") ?? ""));
  if (!vehicle) return { error: "notFound" };
  if (!(await rateLimit(`invite:${session.user.id}`, 20, 3600))) return { error: "rateLimited" };

  const result = await createInvite({ id: session.user.id, email: session.user.email }, vehicle, String(formData.get("email") ?? ""));
  if (!result.ok) return { error: result.error };
  const t = await getTranslations({ locale, namespace: "vehicle" });
  const mail = await vehicleInviteEmail({
    ownerName: session.user.name,
    vehicle: vehicleName(vehicle, t("unnamed")),
    email: result.email,
    url: appUrl(`/${locale}/app/invite/${result.token}`),
    days: INVITE_DAYS,
    locale,
  });
  await sendEmail({ to: result.email, ...mail });
  refresh(locale, vehicle.id);
  return { ok: true, email: result.email };
}

export async function revokeInviteAction(formData: FormData) {
  const session = await getSession();
  if (!session) return;
  await revokeInvite(session.user.id, String(formData.get("inviteId") ?? ""));
  refresh(String(formData.get("locale") ?? "de"), String(formData.get("vehicleId") ?? ""));
}

/** The owner removes a person from the vehicle. */
export async function removeMemberAction(formData: FormData) {
  const session = await getSession();
  if (!session) return;
  const vehicleId = String(formData.get("vehicleId") ?? "");
  await removeMember(session.user.id, vehicleId, String(formData.get("userId") ?? ""));
  refresh(String(formData.get("locale") ?? "de"), vehicleId);
}

/** A member stops using a shared vehicle. */
export async function leaveVehicleAction(formData: FormData) {
  const session = await getSession();
  if (!session) return;
  const locale = String(formData.get("locale") ?? "de");
  await removeMember(session.user.id, String(formData.get("vehicleId") ?? ""), session.user.id);
  revalidatePath(`/${locale}/app`, "layout");
  redirect({ href: "/app/vehicles", locale });
}
