"use client";

import { useState } from "react";
import { useTranslations } from "next-intl";
import { kwToPs, psToKw } from "@/lib/registration/normalize";
import { Field, Input } from "@/components/ui/form";

function fmt(n: number) {
  return Number.isFinite(n) ? String(Math.round(n * 10) / 10) : "";
}

export function KwPsConverter() {
  const t = useTranslations("kwps");
  const [kw, setKw] = useState("110");
  const [ps, setPs] = useState(fmt(kwToPs(110)));

  return (
    <div className="space-y-4 rounded-3xl border border-ink-200/70 bg-white shadow-soft p-6">
      <div className="grid gap-4 sm:grid-cols-2">
        <Field label={t("kw")} htmlFor="kw">
          <Input
            id="kw"
            inputMode="decimal"
            value={kw}
            onChange={(e) => {
              setKw(e.target.value);
              const n = Number(e.target.value.replace(",", "."));
              setPs(e.target.value && Number.isFinite(n) ? fmt(kwToPs(n)) : "");
            }}
          />
        </Field>
        <Field label={t("ps")} htmlFor="ps">
          <Input
            id="ps"
            inputMode="decimal"
            value={ps}
            onChange={(e) => {
              setPs(e.target.value);
              const n = Number(e.target.value.replace(",", "."));
              setKw(e.target.value && Number.isFinite(n) ? fmt(psToKw(n)) : "");
            }}
          />
        </Field>
      </div>
      <p className="text-sm text-ink-500">{t("formula")}</p>
    </div>
  );
}
