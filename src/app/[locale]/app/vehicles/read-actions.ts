"use server";

import { revalidatePath } from "next/cache";
import { getTranslations } from "next-intl/server";
import { getSession } from "@/lib/session";
import { getAccessibleVehicle } from "@/lib/vehicles/access";
import { DocumentError, storeDocument, type DocumentCategory } from "@/lib/documents";
import { isDocKind, type DocReading } from "@/lib/scan/documents";
import { MAX_DOC_PHOTO_BYTES, readVehicleDocument, type DocReadOutcome } from "@/lib/scan/read-document";

export type ReadDocumentState =
  | { ok: true; reading: DocReading; stored: boolean; storeError?: "quota" | "failed" }
  | { ok: false; error: Extract<DocReadOutcome, { ok: false }>["error"] | "tooLarge" };

const HINTS = ["service"] as const;

function documentCategory(r: DocReading): DocumentCategory {
  if (r.kind === "policy") return "insurance";
  if (r.kind === "mfkNotice") return "inspection";
  return r.data.type === "service" || r.data.type === "repair" || r.data.type === "tires" ? "service" : "invoice";
}

/** Reads a photo of a receipt, policy or MFK notice; optionally keeps it under the vehicle's documents. */
export async function readDocumentAction(formData: FormData): Promise<ReadDocumentState> {
  const session = await getSession();
  if (!session) return { ok: false, error: "failed" };
  const userId = session.user.id;
  const kind = formData.get("kind");
  const photo = formData.get("photo");
  if (!isDocKind(kind) || !(photo instanceof File) || photo.size === 0) return { ok: false, error: "invalidImage" };
  if (photo.size > MAX_DOC_PHOTO_BYTES) return { ok: false, error: "tooLarge" };
  const vehicleIdRaw = String(formData.get("vehicleId") ?? "");
  const vehicle = vehicleIdRaw ? await getAccessibleVehicle(userId, vehicleIdRaw) : null;
  if (vehicleIdRaw && !vehicle) return { ok: false, error: "failed" };
  const hintRaw = String(formData.get("hint") ?? "");
  const hint = (HINTS as readonly string[]).includes(hintRaw) ? (hintRaw as (typeof HINTS)[number]) : undefined;

  const buffer = Buffer.from(await photo.arrayBuffer());
  // On a shared vehicle the owner's plan and scan quota apply
  const outcome = await readVehicleDocument(vehicle?.userId ?? userId, vehicle?.id ?? null, { kind, photo: buffer, hint });
  if (!outcome.ok) return outcome;

  if (formData.get("keep") !== "1" || !vehicle) return { ok: true, reading: outcome.reading, stored: false };
  const locale = String(formData.get("locale") ?? "de");
  const t = await getTranslations({ locale, namespace: "docRead" });
  const r = outcome.reading;
  const vendor = r.kind === "receipt" ? r.data.vendor : r.kind === "policy" ? r.data.insurer : null;
  try {
    // On a shared vehicle the photo goes to the owner's documents
    await storeDocument(vehicle.userId, vehicle.id, {
      buffer,
      fileName: photo.name || `${kind}.jpg`,
      category: documentCategory(r),
      title: vendor ? `${t(`titles.${kind}`)} – ${vendor}` : t(`titles.${kind}`),
      documentDate: r.kind === "receipt" ? r.data.date : null,
    });
    revalidatePath(`/${locale}/app/vehicles/${vehicle.id}/documents`);
    return { ok: true, reading: r, stored: true };
  } catch (err) {
    if (!(err instanceof DocumentError)) console.error("[docread] storing the photo failed", err);
    return { ok: true, reading: r, stored: false, storeError: err instanceof DocumentError && err.code === "quotaExceeded" ? "quota" : "failed" };
  }
}
