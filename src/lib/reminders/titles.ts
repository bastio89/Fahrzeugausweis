import type { ReminderType } from "./schedule";

type Translate = (key: string, values?: Record<string, string | number>) => string;

export type TitleInput = {
  type: string;
  title: string | null;
  dueDate: string;
  vehicleNextInspectionDate?: string | null;
};

/**
 * Display title of a reminder. A title entered by the user always wins; otherwise
 * auto titles per type (namespace "reminder").
 */
export function reminderTitle(r: TitleInput, t: Translate): string {
  if (r.title) return r.title;
  const type = r.type as ReminderType;
  switch (type) {
    case "mfk":
      return r.vehicleNextInspectionDate ? t("autoTitles.mfkAufgebot") : t("autoTitles.mfk");
    case "vignette":
      return t("autoTitles.vignette", { year: Number(r.dueDate.slice(0, 4)) });
    case "insurance":
      return t("autoTitles.insurance");
    case "leasing":
      return t("autoTitles.leasing");
    case "tires":
      return Number(r.dueDate.slice(5, 7)) >= 7 ? t("autoTitles.tiresWinter") : t("autoTitles.tiresSummer");
    default:
      return t(`types.${type in TYPES ? type : "custom"}`);
  }
}

const TYPES = { mfk: 1, vignette: 1, insurance: 1, service: 1, tires: 1, leasing: 1, custom: 1 };
