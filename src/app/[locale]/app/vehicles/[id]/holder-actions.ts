"use server";

import { revalidatePath } from "next/cache";
import { eq } from "drizzle-orm";
import { db, schema } from "@/lib/db";
import { getSession } from "@/lib/session";
import { getVehicle } from "@/lib/vehicles/service";

export async function deleteHolderData(formData: FormData) {
  const session = await getSession();
  if (!session) return;
  const v = await getVehicle(session.user.id, String(formData.get("id")));
  if (!v) return;
  await db.delete(schema.holderData).where(eq(schema.holderData.vehicleId, v.id));
  revalidatePath(`/${String(formData.get("locale") ?? "de")}/app/vehicles/${v.id}`);
}
