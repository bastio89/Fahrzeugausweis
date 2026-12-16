"use server";

import { revalidatePath } from "next/cache";
import { getSession } from "@/lib/session";
import { deleteDocument, getDocument, updateDocument } from "@/lib/documents";
import { documentMetaSchema } from "@/lib/documents/meta";

function refresh(formData: FormData) {
  revalidatePath(`/${String(formData.get("locale") ?? "de")}/app`, "layout");
}

export async function updateDocumentAction(formData: FormData) {
  const session = await getSession();
  if (!session) return;
  const doc = await getDocument(session.user.id, String(formData.get("id") ?? ""));
  if (!doc) return;
  const parsed = documentMetaSchema.safeParse({
    vehicleId: doc.vehicleId,
    category: formData.get("category"),
    title: formData.get("title") ?? "",
    documentDate: formData.get("documentDate") ?? "",
  });
  if (!parsed.success) return;
  await updateDocument(session.user.id, doc.id, {
    category: parsed.data.category,
    title: parsed.data.title || doc.fileName,
    documentDate: parsed.data.documentDate,
  });
  refresh(formData);
}

export async function deleteDocumentAction(formData: FormData) {
  const session = await getSession();
  if (!session) return;
  await deleteDocument(session.user.id, String(formData.get("id") ?? ""));
  refresh(formData);
}
