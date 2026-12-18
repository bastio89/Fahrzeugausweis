"use server";

import { revalidatePath } from "next/cache";
import { getSession } from "@/lib/session";
import { getLimits } from "@/lib/limits";
import { getVehicle } from "@/lib/vehicles/service";
import { cleanNote } from "@/lib/dossier/build";
import { createOrResetShareLink, deleteShareLink, getShareLink, updateShareLink } from "@/lib/dossier/service";

/**
 * Sale dossier link: create, save options (same address, new expiry), replace the address
 * (old link and printed QR codes stop working) or delete it.
 */
export async function shareLinkAction(formData: FormData) {
  const session = await getSession();
  if (!session) return;
  const userId = session.user.id;
  const locale = String(formData.get("locale") ?? "de");
  const v = await getVehicle(userId, String(formData.get("vehicleId") ?? ""));
  if (!v) return;
  const op = String(formData.get("op") ?? "");

  if (op === "delete") {
    await deleteShareLink(userId, v.id);
  } else {
    const { limits } = await getLimits(userId);
    if (!limits.shareLinks) return;
    const options = {
      showIdentifiers: formData.get("showIdentifiers") === "on",
      showPhoto: formData.get("showPhoto") === "on" && !!v.photoKey,
      note: cleanNote(formData.get("note")),
    };
    const existing = await getShareLink(userId, v.id);
    if (op === "reset" && existing) {
      // A new address with the options the owner already chose
      const { showIdentifiers, showPhoto, note } = existing;
      await createOrResetShareLink(userId, v.id, { showIdentifiers, showPhoto: showPhoto && !!v.photoKey, note });
    } else if (op === "save" && existing) await updateShareLink(userId, v.id, options);
    else if (op === "create" || op === "reset" || op === "save") await createOrResetShareLink(userId, v.id, options);
  }
  revalidatePath(`/${locale}/app/vehicles/${v.id}/dossier`);
}
