"use client";

import { useState } from "react";
import { Link } from "@/i18n/navigation";
import { RegistrationPaper } from "./registration-paper";

export type SampleField = {
  nr: string;
  side: "holder" | "vehicle";
  label: string;
  short: string;
  value: string;
  unit?: string;
};

/** Sample registration document; in interactive mode every field can be selected and explained. */
export function SampleDocument({
  fields,
  watermark,
  holderTitle,
  vehicleTitle,
  fieldLabel,
  moreLabel,
  selectLabel,
  interactive = true,
  initial = "18",
}: {
  fields: SampleField[];
  watermark: string;
  holderTitle: string;
  vehicleTitle: string;
  /** e.g. "Feld {nr}" with {nr} placeholder */
  fieldLabel: string;
  moreLabel: string;
  selectLabel: string;
  interactive?: boolean;
  initial?: string;
}) {
  const [selected, setSelected] = useState<string | null>(interactive ? initial : null);
  const current = fields.find((f) => f.nr === selected);
  const values = Object.fromEntries(fields.map((f) => [f.nr, f.value === "—" ? "" : f.value]));

  return (
    <div className="space-y-4">
      <RegistrationPaper
        values={values}
        watermark={watermark}
        holderTitle={holderTitle}
        vehicleTitle={vehicleTitle}
        selected={selected}
        onSelect={interactive ? setSelected : undefined}
        fieldName={(nr) => `${fieldLabel.replace("{nr}", nr)}: ${fields.find((f) => f.nr === nr)?.label ?? ""}`}
      />
      {interactive && (
        <div aria-live="polite" className="min-h-28 rounded-3xl border border-ink-200/70 bg-white p-5 shadow-soft sm:p-6">
          {current ? (
            <div className="space-y-2">
              <p className="text-eyebrow text-brand-700">{fieldLabel.replace("{nr}", current.nr)}</p>
              <h3 className="text-lg font-semibold tracking-[-0.015em] text-ink-900">{current.label}</h3>
              <p className="text-ink-700">{current.short}</p>
              <Link href={`/guide/field/${current.nr}`} className="inline-block text-sm font-semibold text-brand-700 hover:underline">
                {moreLabel.replace("{nr}", current.nr)} →
              </Link>
            </div>
          ) : (
            <p className="text-ink-500">{selectLabel}</p>
          )}
        </div>
      )}
    </div>
  );
}
