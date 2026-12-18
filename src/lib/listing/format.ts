import { getField, localized } from "@/lib/registration/fields";
import { kwToPs } from "@/lib/registration/normalize";
import { formatDate, formatNumber } from "@/lib/utils";
import type { DossierTire, ServiceHistoryItem, TechItem } from "./dossier";

/** Asking price as in Swiss listings: «CHF 18’900.–». */
export function formatPrice(chf: number, locale: string): string {
  return `CHF ${formatNumber(chf, locale)}.–`;
}

/** First registration as listings show it: «03.2021». */
export function monthYear(iso: string): string {
  return `${iso.slice(5, 7)}.${iso.slice(0, 4)}`;
}

export function formatKm(km: number, locale: string): string {
  return `${formatNumber(km, locale)} km`;
}

export function formatPower(kw: number, locale: string): string {
  return `${formatNumber(kw, locale, Number.isInteger(kw) ? 0 : 1)} kW (${kwToPs(kw)} PS)`;
}

/** Label of a Fahrzeugausweis field, same wording as in the app. */
export function techLabel(nr: string, locale: string): string {
  const f = getField(nr);
  return f ? localized(f.label, locale) : nr;
}

export function techValue(item: TechItem, locale: string, seats: (total: number, front: number) => string): string {
  switch (item.kind) {
    case "text":
      return item.value;
    case "date":
      return formatDate(item.value, locale);
    case "seats":
      return item.front ? seats(item.total, item.front) : String(item.total);
    case "number":
      if (item.unit === "kw") return formatPower(item.value, locale);
      if (item.unit === "kg") return `${formatNumber(item.value, locale)} kg`;
      if (item.unit === "ccm") return `${formatNumber(item.value, locale)} cm³`;
      if (item.unit === "kwPerKg") return `${formatNumber(item.value, locale, 3)} kW/kg`;
      return formatNumber(item.value, locale);
  }
}

/** File name for the PDF download, ASCII only. */
export function dossierFileName(title: string, prefix: string): string {
  const slug = title
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^A-Za-z0-9.]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 60);
  return `${prefix}${slug ? `-${slug}` : ""}.pdf`;
}

/** «veholio.ch/v/<32 chars>» as lines short enough for the QR card. */
export function urlLines(url: string): string[] {
  const m = url.match(/^(.*\/v\/)([A-Za-z0-9_-]+)$/);
  if (!m) return [url];
  const token = m[2];
  const half = Math.ceil(token.length / 2);
  return [m[1], token.slice(0, half), token.slice(half)];
}

/** Work column of the service history: the note, else the kind or category, then the workshop. */
export function serviceWork(x: ServiceHistoryItem, label: string): string {
  return [x.note || label, x.workshop].filter(Boolean).join(" · ");
}

type Tr = (key: string, values?: Record<string, string | number>) => string;

/** One tyre set: «Winterreifen · Michelin Alpin 6» and «205/55 R16 · DOT 2321 · Profil 6 mm (gemessen …) · montiert». */
export function tireLines(x: DossierTire, locale: string, t: Tr, season: string): { title: string; details: string } {
  const tread =
    x.treadMm === null
      ? null
      : x.treadMeasuredAt
        ? t("tread", { mm: formatNumber(x.treadMm, locale, 1), date: formatDate(x.treadMeasuredAt, locale) })
        : t("treadNoDate", { mm: formatNumber(x.treadMm, locale, 1) });
  return {
    title: [season, x.label].filter(Boolean).join(" · "),
    details: [x.size, x.dot ? t("dot", { dot: x.dot }) : null, tread, x.mounted ? t("mounted") : null].filter(Boolean).join(" · "),
  };
}
