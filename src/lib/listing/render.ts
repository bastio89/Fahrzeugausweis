import QRCode from "qrcode";
import { getTranslations } from "next-intl/server";
import { locales, type Locale } from "@/i18n/routing";
import { normalizeImage } from "@/lib/images";
import { storage } from "@/lib/storage";
import { todayIso } from "@/lib/utils";
import type { Vehicle } from "@/lib/db/schema";
import { dossierFileName } from "./format";
import { renderDossierPdf } from "./pdf";
import { loadDossier, settingsOf, shareUrl, type ListingRow } from "./service";

export function pickLocale(value: string | null | undefined): Locale {
  return (locales as readonly string[]).includes(value ?? "") ? (value as Locale) : "de";
}

/** QR code of the public link, as PNG data URL (for the PDF and the download button). */
export function shareQr(token: string, width = 320): Promise<string> {
  return QRCode.toDataURL(shareUrl(token), { margin: 1, width, errorCorrectionLevel: "M", color: { dark: "#0f1216", light: "#ffffff" } });
}

async function photoJpeg(key: string | null): Promise<Buffer | null> {
  if (!key) return null;
  try {
    const obj = await storage().get(key);
    if (!obj) return null;
    return (await normalizeImage(obj.body, { maxEdge: 1400, format: "jpeg", quality: 82 })).body;
  } catch (err) {
    console.error("dossier photo failed", err);
    return null;
  }
}

/** The PDF as a download response. With an active share link the PDF carries its QR code. */
export async function dossierPdfResponse(vehicle: Vehicle, listing: ListingRow | null, locale: Locale): Promise<Response> {
  const settings = settingsOf(listing);
  const today = todayIso();
  const dossier = await loadDossier(vehicle, settings, today);
  const token = listing?.shareToken ?? null;
  const [photo, qr] = await Promise.all([dossier.photo ? photoJpeg(vehicle.photoKey) : null, token ? shareQr(token) : null]);
  const pdf = await renderDossierPdf(dossier, {
    locale,
    photo,
    share: token && qr ? { qr, url: shareUrl(token).replace(/^https?:\/\//, "") } : null,
    createdOn: today,
  });
  const t = await getTranslations({ locale, namespace: "dossier" });
  const name = dossierFileName(dossier.title, t("fileName"));
  return new Response(new Uint8Array(pdf), {
    headers: {
      "Content-Type": "application/pdf",
      "Content-Disposition": `attachment; filename="${name}"`,
      "Cache-Control": "private, no-store",
      "X-Content-Type-Options": "nosniff",
    },
  });
}
