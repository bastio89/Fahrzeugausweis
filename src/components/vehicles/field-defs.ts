import { VEHICLE_FIELDS, localized } from "@/lib/registration/fields";

export type FieldDef = { nr: string; label: string; short: string; example?: string; unit?: string; core: boolean };

/** Serializable, localized vehicle field definitions for client components. */
export function vehicleFieldDefs(locale: string): FieldDef[] {
  return VEHICLE_FIELDS.map((f) => ({
    nr: f.nr,
    label: localized(f.label, locale),
    short: localized(f.short, locale),
    example: f.example,
    unit: f.unit,
    core: f.core,
  }));
}
