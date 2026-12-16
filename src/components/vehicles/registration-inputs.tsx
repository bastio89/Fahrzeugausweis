"use client";

import { useTranslations } from "next-intl";
import { AlertTriangle, CircleAlert } from "lucide-react";
import type { Issue } from "@/lib/registration/validation";
import { cn } from "@/lib/utils";
import { Input, Label } from "@/components/ui/form";
import type { FieldDef } from "./field-defs";

export const LOW_CONFIDENCE = 0.8;

export function RegistrationInputs({
  fields,
  values,
  issues = [],
  confidence,
  showAll = false,
}: {
  fields: FieldDef[];
  values: Record<string, string>;
  issues?: Issue[];
  confidence?: Record<string, number>;
  showAll?: boolean;
}) {
  const t = useTranslations("issues");
  const g = useTranslations("guide");

  const state = (nr: string) => {
    const own = issues.filter((i) => i.field === nr);
    const error = own.find((i) => i.level === "error");
    const warning = own.find((i) => i.level === "warning");
    const low = confidence && values[nr] && (confidence[nr] ?? 1) < LOW_CONFIDENCE;
    return { error, warning, low };
  };

  const visible = (f: FieldDef) => {
    const s = state(f.nr);
    return showAll || f.core || !!values[f.nr] || !!s.error || !!s.warning;
  };

  const render = (f: FieldDef) => {
    const s = state(f.nr);
    const id = `f_${f.nr}`;
    const message = s.error
      ? t(s.error.code)
      : s.warning
        ? t(s.warning.code)
        : s.low
          ? t("lowConfidence")
          : null;
    return (
      <div key={f.nr} data-field={f.nr} data-state={s.error ? "error" : s.warning || s.low ? "warning" : "ok"}>
        <Label htmlFor={id} className="flex items-baseline gap-2">
          <span className="font-mono text-xs text-brand-700">{f.nr}</span>
          <span>{f.label}</span>
          {f.unit && <span className="text-xs font-normal text-ink-400">({f.unit})</span>}
        </Label>
        <Input
          id={id}
          name={id}
          defaultValue={values[f.nr] ?? ""}
          placeholder={f.example ? `${g("example")}: ${f.example}` : undefined}
          aria-invalid={s.error ? true : undefined}
          aria-describedby={`${id}-hint`}
          autoComplete="off"
          spellCheck={false}
          className={cn(!s.error && (s.warning || s.low) && "border-amber-400 bg-amber-50/50")}
        />
        <p id={`${id}-hint`} className={cn("mt-1 flex items-start gap-1 text-xs", s.error ? "text-red-600" : message ? "text-amber-700" : "text-ink-500")}>
          {s.error && <CircleAlert className="mt-px h-3.5 w-3.5 shrink-0" aria-hidden="true" />}
          {!s.error && message && <AlertTriangle className="mt-px h-3.5 w-3.5 shrink-0" aria-hidden="true" />}
          {message ?? f.short}
        </p>
      </div>
    );
  };

  const shown = fields.filter(visible);
  const hidden = fields.filter((f) => !visible(f));
  return (
    <div className="space-y-4">
      <div className="grid gap-4 sm:grid-cols-2">{shown.map(render)}</div>
      {hidden.length > 0 && (
        <details className="rounded-xl border border-ink-200 p-4">
          <summary className="cursor-pointer text-sm font-medium text-ink-700">
            {g("allFields")} (+{hidden.length})
          </summary>
          <div className="mt-4 grid gap-4 sm:grid-cols-2">{hidden.map(render)}</div>
        </details>
      )}
    </div>
  );
}
