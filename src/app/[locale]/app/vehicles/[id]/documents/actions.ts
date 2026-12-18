"use server";

import { revalidatePath } from "next/cache";
import { getSession } from "@/lib/session";
import { deleteDocument, getDocumentById, updateDocument } from "@/lib/documents";
import { documentMetaSchema } from "@/lib/documents/meta";
import { getAccessibleVehicle } from "@/lib/vehicles/access";

function refresh(formData: FormData) {
  revalidatePath(`/${String(formData.get("locale") ?? "de")}/app`, "layout");
}

/** The document if its vehicle is the user's or shared with them. */
async function accessibleDocument(userId: string, id: string) {
  const doc = await getDocumentById(id);
  if (!doc?.vehicleId || !(await getAccessibleVehicle(userId, doc.vehicleId))) return null;
  return doc;
}

export async function updateDocumentAction(formData: FormData) {
  const session = await getSession();
  if (!session) return;
  const doc = await accessibleDocument(session.user.id, String(formData.get("id") ?? ""));
  if (!doc) return;
  const parsed = documentMetaSchema.safeParse({
    vehicleId: doc.vehicleId,
    category: formData.get("category"),
    title: formData.get("title") ?? "",
    documentDate: formData.get("documentDate") ?? "",
  });
  if (!parsed.success) return;
  await updateDocument(doc.userId, doc.id, {
    category: parsed.data.category,
    title: parsed.data.title || doc.fileName,
    documentDate: parsed.data.documentDate,
  });
  refresh(formData);
}

export async function deleteDocumentAction(formData: FormData) {
  const session = await getSession();
  if (!session) return;
  const doc = await accessibleDocument(session.user.id, String(formData.get("id") ?? ""));
  if (!doc) return;
  await deleteDocument(doc.userId, doc.id);
  refresh(formData);
}
