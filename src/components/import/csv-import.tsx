"use client";

import { useMemo, useState, useTransition } from "react";
import { useLocale, useTranslations } from "next-intl";
import { FileSpreadsheet } from "lucide-react";
import { importEntriesAction, type ImportResult } from "@/app/[locale]/app/vehicles/[id]/import/actions";
import { IMPORT_FIELDS, MAX_IMPORT_BYTES, MAX_IMPORT_ROWS, buildRows, guessMapping, parseCsv, type ImportKind, type ImportMapping } from "@/lib/import/csv";
import { formatChf, formatDate, formatNumber } from "@/lib/utils";
import { Alert } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { Button, buttonClasses } from "@/components/ui/button";
import { Field, Select } from "@/components/ui/form";
import { Link } from "@/i18n/navigation";

const PREVIEW_ROWS = 50;

/** Excel on Windows still writes Windows-1252; everything else is UTF-8. */
async function readText(file: File): Promise<string> {
  const buf = await file.arrayBuffer();
  try {
    return new TextDecoder("utf-8", { fatal: true }).decode(buf);
  } catch {
    return new TextDecoder("windows-1252").decode(buf);
  }
}

export function CsvImport({ vehicleId }: { vehicleId: string }) {
  const t = useTranslations("import");
  const ct = useTranslations("costs");
  const locale = useLocale();
  const [file, setFile] = useState<{ name: string; text: string } | null>(null);
  const [fileError, setFileError] = useState<"tooLarge" | "empty" | null>(null);
  const [mapping, setMapping] = useState<ImportMapping | null>(null);
  const [kind, setKind] = useState<ImportKind>("auto");
  const [result, setResult] = useState<ImportResult | null>(null);
  const [pending, start] = useTransition();

  const table = useMemo(() => (file ? parseCsv(file.text) : []), [file]);
  const rows = useMemo(() => (mapping && table.length > 1 ? buildRows(table, mapping, kind) : []), [table, mapping, kind]);
  const headers = table[0] ?? [];
  const valid = rows.filter((r) => r.ok);
  const fuelCount = valid.filter((r) => r.kind === "fuel").length;
  const costCount = valid.length - fuelCount;
  const invalid = rows.length - valid.length;

  async function onFile(f: File | undefined) {
    setResult(null);
    setFileError(null);
    if (!f) return;
    if (f.size > MAX_IMPORT_BYTES) {
      setFile(null);
      setFileError("tooLarge");
      return;
    }
    const text = await readText(f);
    const parsed = parseCsv(text);
    if (parsed.length < 2) {
      setFile(null);
      setFileError("empty");
      return;
    }
    setFile({ name: f.name, text });
    setMapping(guessMapping(parsed[0]));
  }

  function submit() {
    if (!file || !mapping) return;
    start(async () => {
      const res = await importEntriesAction({ vehicleId, locale, csv: file.text, mapping, kind });
      setResult(res);
      if (res.ok) {
        setFile(null);
        setMapping(null);
      }
    });
  }

  return (
    <div className="space-y-6">
      <div className="rounded-3xl border border-ink-200/70 bg-white p-6 shadow-soft">
        <label className="flex cursor-pointer flex-col items-center gap-3 rounded-2xl border-2 border-dashed border-ink-200 px-6 py-8 text-center hover:border-brand-400 hover:bg-brand-50/40">
          <FileSpreadsheet className="h-8 w-8 text-brand-700" aria-hidden="true" />
          <span className="font-medium text-ink-900">{file ? file.name : t("choose")}</span>
          <span className="text-sm text-ink-500">{t("chooseHint", { rows: formatNumber(MAX_IMPORT_ROWS, locale) })}</span>
          <input type="file" accept=".csv,text/csv,text/plain" className="sr-only" onChange={(e) => onFile(e.target.files?.[0])} data-testid="import-file" />
        </label>
        {fileError && (
          <Alert tone="danger" className="mt-4">
            {t(`errors.${fileError}`)}
          </Alert>
        )}
      </div>

      {result && (
        <Alert tone={result.ok ? "success" : "danger"} data-testid="import-result">
          {result.ok ? (
            <>
              {t("done", { fuel: result.fuel, cost: result.cost })}
              {result.duplicates > 0 && ` ${t("doneDuplicates", { count: result.duplicates })}`}
              {result.invalid > 0 && ` ${t("doneInvalid", { count: result.invalid })}`}{" "}
              <Link href={`/app/vehicles/${vehicleId}/costs`} className="font-medium underline">
                {t("toCosts")}
              </Link>
            </>
          ) : (
            t(`errors.${result.error}`)
          )}
        </Alert>
      )}

      {file && mapping && (
        <>
          <section className="rounded-3xl border border-ink-200/70 bg-white p-6 shadow-soft" aria-labelledby="import-mapping">
            <h2 id="import-mapping" className="font-semibold text-ink-950">
              {t("mappingTitle")}
            </h2>
            <p className="mt-1 text-sm text-ink-600">{t("mappingIntro")}</p>
            <div className="mt-4 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
              <Field label={t("kind")} htmlFor="import-kind">
                <Select id="import-kind" value={kind} onChange={(e) => setKind(e.target.value as ImportKind)}>
                  {(["auto", "fuel", "cost"] as const).map((k) => (
                    <option key={k} value={k}>
                      {t(`kinds.${k}`)}
                    </option>
                  ))}
                </Select>
              </Field>
              {IMPORT_FIELDS.map((f) => (
                <Field key={f} label={t(`fields.${f}`)} htmlFor={`map-${f}`}>
                  <Select
                    id={`map-${f}`}
                    value={mapping[f] ?? ""}
                    onChange={(e) => setMapping({ ...mapping, [f]: e.target.value === "" ? null : Number(e.target.value) })}
                  >
                    <option value="">{t("notPresent")}</option>
                    {headers.map((h, i) => (
                      <option key={i} value={i}>
                        {h || t("column", { nr: i + 1 })}
                      </option>
                    ))}
                  </Select>
                </Field>
              ))}
            </div>
          </section>

          <section className="rounded-3xl border border-ink-200/70 bg-white p-6 shadow-soft" aria-labelledby="import-preview">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <h2 id="import-preview" className="font-semibold text-ink-950">
                {t("previewTitle")}
              </h2>
              <p className="text-sm text-ink-600" data-testid="import-summary">
                {t("summary", { fuel: fuelCount, cost: costCount, invalid })}
              </p>
            </div>
            <div className="mt-4 overflow-x-auto">
              <table className="w-full min-w-[40rem] text-left text-sm">
                <thead className="text-xs text-ink-500">
                  <tr className="border-b border-ink-100">
                    <th className="py-2 pr-3 font-medium">{t("line")}</th>
                    <th className="py-2 pr-3 font-medium">{t("fields.type")}</th>
                    <th className="py-2 pr-3 font-medium">{t("fields.date")}</th>
                    <th className="py-2 pr-3 text-right font-medium">{t("fields.amount")}</th>
                    <th className="py-2 pr-3 text-right font-medium">{t("fields.quantity")}</th>
                    <th className="py-2 pr-3 text-right font-medium">{t("fields.odometerKm")}</th>
                    <th className="py-2 font-medium">{t("status")}</th>
                  </tr>
                </thead>
                <tbody>
                  {rows.slice(0, PREVIEW_ROWS).map((r) => (
                    <tr key={r.line} className="border-b border-ink-100 last:border-0" data-testid="import-row" data-ok={r.ok}>
                      <td className="py-2 pr-3 tabular-nums text-ink-500">{r.line}</td>
                      <td className="py-2 pr-3">{r.ok && r.kind === "cost" ? ct(`categories.${r.data.category}`) : t(`kinds.${r.kind}`)}</td>
                      <td className="py-2 pr-3 tabular-nums">{r.ok ? formatDate(r.data.date, locale) : "–"}</td>
                      <td className="py-2 pr-3 text-right tabular-nums">{r.ok ? formatChf(r.kind === "fuel" ? r.data.totalChf : r.data.amountChf, locale) : "–"}</td>
                      <td className="py-2 pr-3 text-right tabular-nums">{r.ok && r.kind === "fuel" ? `${formatNumber(r.data.quantity, locale, 2)} ${r.data.unit === "kwh" ? "kWh" : "l"}` : ""}</td>
                      <td className="py-2 pr-3 text-right tabular-nums">{r.ok && r.data.odometerKm !== null ? formatNumber(r.data.odometerKm, locale) : ""}</td>
                      <td className="py-2">
                        {r.ok ? (
                          <Badge tone="success">{t("ok")}</Badge>
                        ) : (
                          <Badge tone="danger">{t("invalid", { fields: r.errors.map((e) => t(`fields.${e === "totalChf" ? "amount" : e}` as "fields.date")).join(", ") })}</Badge>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            {rows.length > PREVIEW_ROWS && <p className="mt-3 text-xs text-ink-500">{t("more", { count: rows.length - PREVIEW_ROWS })}</p>}
            <div className="mt-5 flex flex-wrap items-center gap-3">
              <Button type="button" onClick={submit} disabled={pending || valid.length === 0} data-testid="import-submit">
                {pending ? t("importing") : t("submit", { count: valid.length })}
              </Button>
              <Link href={`/app/vehicles/${vehicleId}/costs`} className={buttonClasses("ghost")}>
                {t("cancel")}
              </Link>
              <p className="text-xs text-ink-500">{t("duplicatesHint")}</p>
            </div>
          </section>
        </>
      )}
    </div>
  );
}
