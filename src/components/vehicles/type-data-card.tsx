import { getTranslations } from "next-intl/server";
import { Database } from "lucide-react";
import type { Range, TypeData } from "@/lib/type-data/astra";
import { loadTypeDataOnce } from "@/lib/type-data/service";
import { kwToPs } from "@/lib/registration/normalize";
import { formatDate, formatNumber } from "@/lib/utils";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";

const ASTRA_OPEN_DATA = "https://opendata.astra.admin.ch/ivzod/";

type Row = { key: string; value: string };

/** Placeholder while the type data loads (first visit asks ASTRA, later visits read the cache). */
export function TypeDataSkeleton() {
  return (
    <Card aria-hidden="true">
      <CardContent className="space-y-3">
        <div className="h-5 w-48 animate-pulse rounded-full bg-ink-100" />
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
          {Array.from({ length: 6 }, (_, i) => (
            <div key={i} className="h-10 animate-pulse rounded-2xl bg-ink-50" />
          ))}
        </div>
      </CardContent>
    </Card>
  );
}

/** Technical data of the vehicle type from ASTRA's open type approval data (field 24). */
export async function TypeDataCard({ typeApproval, locale }: { typeApproval: string | null; locale: string }) {
  const result = await loadTypeDataOnce(typeApproval, locale);
  if (result.status === "none") return null;
  const t = await getTranslations("typeData");

  const header = (
    <CardHeader>
      <CardTitle className="flex items-center gap-2">
        <Database className="h-5 w-5 text-brand-700" aria-hidden="true" />
        {t("title")}
      </CardTitle>
      {result.status === "ok" && (
        <p className="text-sm text-ink-500" data-testid="type-data-subtitle">
          {[
            [result.data.make, result.data.commercialName].filter(Boolean).join(" "),
            t("approval", { number: result.number }),
            result.data.approvedOn && t("approvedOn", { date: formatDate(result.data.approvedOn, locale) }),
          ]
            .filter(Boolean)
            .join(" · ")}
        </p>
      )}
    </CardHeader>
  );

  if (result.status !== "ok") {
    return (
      <Card data-testid="type-data" data-status={result.status}>
        {header}
        <CardContent>
          <p className="text-sm text-ink-600">{result.status === "missing" ? t("missing", { number: result.number }) : t("error")}</p>
        </CardContent>
      </Card>
    );
  }

  const d: TypeData = result.data;
  const n = (v: number, digits = 0) => formatNumber(v, locale, Number.isInteger(v) ? 0 : digits);
  const range = (r: Range | null, unit: string, digits = 0) =>
    r ? `${r.min === r.max ? n(r.min, digits) : `${n(r.min, digits)}–${n(r.max, digits)}`} ${unit}`.trim() : null;
  const single = (v: number | null, unit: string) => (v ? `${n(v, 1)} ${unit}` : null);
  const rows = (list: Array<[string, string | null]>): Row[] =>
    list.filter((r): r is [string, string] => Boolean(r[1])).map(([key, value]) => ({ key, value }));

  const engine = rows([
    ["displacement", single(d.engineCcm, "cm³")],
    [
      "power",
      d.powerKw
        ? `${t("powerValue", { kw: n(d.powerKw, 1), ps: n(kwToPs(d.powerKw)) })}${d.powerRpm ? ` ${t("atRpm", { rpm: n(d.powerRpm) })}` : ""}`
        : null,
    ],
    ["torque", d.torqueNm ? `${n(d.torqueNm, 1)} Nm${d.torqueRpm ? ` ${t("atRpm", { rpm: n(d.torqueRpm) })}` : ""}` : null],
    ["cylinders", d.cylinders ? n(d.cylinders) : null],
    ["maxSpeed", range(d.maxSpeed, "km/h")],
    ["drive", d.drive ? t(`drive.${d.drive}`) : null],
  ]);
  const c = d.consumption;
  const consumption = c
    ? rows([
        ["fuel", range(c.fuel, "l/100 km", 1)],
        ["electric", range(c.electric, "kWh/100 km", 1)],
        ["co2", range(c.co2, "g/km")],
        ["range", range(c.range, "km")],
      ])
    : [];
  const weights = rows([
    [d.massKind === "running" ? "massRunning" : "massEmpty", range(d.mass, "kg")],
    ["maxLaden", range(d.maxLaden, "kg")],
    ["towBraked", single(d.towBraked, "kg")],
    ["towUnbraked", single(d.towUnbraked, "kg")],
    ["couplingLoad", single(d.couplingLoad, "kg")],
    ["roofLoad", single(d.roofLoad, "kg")],
  ]);
  const dimensions = rows([
    ["length", range(d.length, "mm")],
    ["width", range(d.width, "mm")],
    ["height", range(d.height, "mm")],
    ["wheelbase", range(d.wheelbase, "mm")],
    ["seats", range(d.seats, "")],
    ["doors", d.doors],
    ["category", d.category],
  ]);

  const groups = [
    { key: "engine", rows: engine },
    { key: "consumption", rows: consumption, cycle: c?.cycle },
    { key: "weights", rows: weights },
    { key: "dimensions", rows: dimensions },
  ].filter((g) => g.rows.length > 0);

  return (
    <Card data-testid="type-data" data-status="ok">
      {header}
      <CardContent className="space-y-5">
        {groups.map((g) => (
          <section key={g.key} data-testid={`type-data-${g.key}`}>
            <h3 className="text-xs font-semibold tracking-wide text-ink-500 uppercase">
              {g.key === "consumption" ? t("groups.consumption", { cycle: t(`cycle.${g.cycle}`) }) : t(`groups.${g.key}`)}
            </h3>
            <dl className="mt-2 grid grid-cols-2 gap-x-4 gap-y-3 sm:grid-cols-3">
              {g.rows.map((r) => (
                <div key={r.key} data-testid={`type-data-${r.key}`}>
                  <dt className="text-xs text-ink-500">{t(`labels.${r.key}`)}</dt>
                  <dd className="mt-0.5 text-sm font-medium tabular-nums text-ink-900">{r.value}</dd>
                </div>
              ))}
            </dl>
          </section>
        ))}

        {d.tires.length > 0 && (
          <section data-testid="type-data-tires">
            <h3 className="text-xs font-semibold tracking-wide text-ink-500 uppercase">{t("groups.tires")}</h3>
            <ul className="mt-2 grid gap-1.5 sm:grid-cols-2">
              {d.tires.map((tire, i) => (
                <li key={i} className="rounded-2xl bg-ink-50 px-3 py-2 text-sm">
                  <span className="font-medium text-ink-900">{tire.tire}</span>
                  {tire.rim && <span className="block text-xs text-ink-500">{t("rim", { rim: tire.rim })}</span>}
                </li>
              ))}
            </ul>
            <p className="mt-2 text-xs text-ink-500">{t("tiresHint")}</p>
          </section>
        )}

        <div className="space-y-1 border-t border-ink-100 pt-4 text-xs text-ink-500">
          <p>{t("note")}</p>
          <p data-testid="type-data-source">
            {t.rich("source", {
              date: formatDate(result.fetchedAt, locale),
              link: (chunks) => (
                <a href={ASTRA_OPEN_DATA} target="_blank" rel="noopener noreferrer" className="underline hover:text-ink-700">
                  {chunks}
                </a>
              ),
            })}
          </p>
        </div>
      </CardContent>
    </Card>
  );
}
