"use client";

import { useState } from "react";
import { Link } from "@/i18n/navigation";
import { cn } from "@/lib/utils";

export type SampleField = {
  nr: string;
  side: "holder" | "vehicle";
  label: string;
  short: string;
  value: string;
  unit?: string;
};

/** Wide fields span two columns in the vehicle grid. */
const WIDE = new Set(["01-06", "21", "23", "15", "39", "38", "19"]);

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
  const holder = fields.filter((f) => f.side === "holder");
  const vehicle = fields.filter((f) => f.side === "vehicle");

  const box = (f: SampleField) => {
    const active = f.nr === selected;
    const content = (
      <>
        <span
          className={cn(
            "absolute left-1.5 top-1 font-mono text-[10px] font-semibold",
            active ? "text-white/80" : "text-brand-700",
          )}
        >
          {f.nr}
        </span>
        <span className={cn("block whitespace-pre-line pt-3 font-mono text-[11px] leading-tight sm:text-xs", active ? "text-white" : "text-ink-800")}>
          {f.value}
          {f.unit && f.value !== "—" ? ` ${f.unit}` : ""}
        </span>
      </>
    );
    const cls = cn(
      "relative min-h-12 rounded-md border px-1.5 pb-1.5 text-left transition-colors",
      WIDE.has(f.nr) && "col-span-2",
      active ? "border-brand-700 bg-brand-700" : "border-ink-300/70 bg-white/70",
      interactive && !active && "hover:border-brand-500 hover:bg-brand-50",
    );
    return interactive ? (
      <button
        key={f.nr}
        type="button"
        className={cls}
        aria-pressed={active}
        aria-label={`${fieldLabel.replace("{nr}", f.nr)}: ${f.label}`}
        onClick={() => setSelected(f.nr)}
      >
        {content}
      </button>
    ) : (
      <div key={f.nr} className={cls}>
        {content}
      </div>
    );
  };

  return (
    <div className="space-y-4">
      <div className="relative overflow-hidden rounded-2xl border border-ink-300 bg-gradient-to-br from-emerald-50 via-white to-sky-50 p-3 shadow-sm sm:p-4">
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 flex items-center justify-center text-6xl font-black tracking-widest text-red-500/15 select-none sm:text-8xl"
          style={{ transform: "rotate(-18deg)" }}
        >
          {watermark}
        </div>
        <div className="relative grid gap-3 md:grid-cols-[1fr_1.6fr]">
          <section aria-label={holderTitle}>
            <h3 className="mb-2 text-[11px] font-semibold uppercase tracking-wide text-ink-500">{holderTitle}</h3>
            <div className="grid grid-cols-2 gap-1.5">{holder.map((f) => box({ ...f }))}</div>
          </section>
          <section aria-label={vehicleTitle}>
            <h3 className="mb-2 text-[11px] font-semibold uppercase tracking-wide text-ink-500">{vehicleTitle}</h3>
            <div className="grid grid-cols-4 gap-1.5">{vehicle.map((f) => box(f))}</div>
          </section>
        </div>
      </div>
      {interactive && (
        <div aria-live="polite" className="min-h-28 rounded-2xl border border-ink-200 bg-white p-5 shadow-sm">
          {current ? (
            <div className="space-y-2">
              <p className="text-xs font-semibold uppercase tracking-wide text-brand-700">
                {fieldLabel.replace("{nr}", current.nr)}
              </p>
              <h3 className="text-lg font-semibold text-ink-900">{current.label}</h3>
              <p className="text-ink-700">{current.short}</p>
              <Link href={`/guide/field/${current.nr}`} className="inline-block text-sm font-medium text-brand-700 hover:underline">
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
