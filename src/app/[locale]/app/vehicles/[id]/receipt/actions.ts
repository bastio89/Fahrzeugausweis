"use server";

import { getSession } from "@/lib/session";
import { audit } from "@/lib/audit";
import { getAccessibleVehicle } from "@/lib/vehicles/access";
import { parseReceiptPayload, runReceiptScan, type ReceiptOutcome } from "@/lib/receipts";
import { MAX_SCAN_UPLOAD_BYTES } from "@/lib/scan";
import { todayIso } from "@/lib/utils";

/**
 * The browser sends what it read on the device and, if that is not enough, the
 * prepared photo. The server decides whether the AI reads the photo.
 */
export async function analyzeReceipt(formData: FormData): Promise<ReceiptOutcome | { ok: false; error: "tooLarge" | "wrongType" }> {
  const session = await getSession();
  if (!session) return { ok: false, error: "failed" };
  const vehicle = await getAccessibleVehicle(session.user.id, String(formData.get("vehicleId") ?? ""));
  if (!vehicle) return { ok: false, error: "failed" };
  const file = formData.get("image");
  const hasImage = file instanceof File && file.size > 0;
  if (hasImage && file.size > MAX_SCAN_UPLOAD_BYTES) return { ok: false, error: "tooLarge" };
  if (hasImage && !file.type.startsWith("image/")) return { ok: false, error: "wrongType" };
  const ocr = parseReceiptPayload(formData.get("ocr"), todayIso());
  if (!hasImage && !ocr) return { ok: false, error: "invalidImage" };
  // The owner's plan and scan quota apply, also when a household member scans
  const outcome = await runReceiptScan(vehicle.userId, vehicle.id, { image: hasImage ? Buffer.from(await file.arrayBuffer()) : null, ocr });
  if (outcome.ok) await audit({ userId: session.user.id, action: "receipt.scanned", meta: { jobId: outcome.jobId, engine: outcome.engine } });
  return outcome;
}
