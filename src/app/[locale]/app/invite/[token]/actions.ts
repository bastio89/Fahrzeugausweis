"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "@/i18n/navigation";
import { getSession } from "@/lib/session";
import { acceptInvite } from "@/lib/vehicles/access";

export async function acceptInviteAction(formData: FormData) {
  const session = await getSession();
  if (!session) return;
  const locale = String(formData.get("locale") ?? "de");
  const token = String(formData.get("token") ?? "");
  const result = await acceptInvite({ id: session.user.id, email: session.user.email }, token);
  if (!result.ok) {
    // The page explains why (expired, other address, own vehicle, no more room).
    redirect({ href: `/app/invite/${token}?error=${result.error}`, locale });
    return;
  }
  revalidatePath(`/${locale}/app`, "layout");
  redirect({ href: `/app/vehicles/${result.vehicleId}`, locale });
}
