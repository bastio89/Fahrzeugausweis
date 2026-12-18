import { getTranslations } from "next-intl/server";
import { brand } from "@/config/brand";
import type { Dossier } from "@/lib/dossier/build";
import { getField, localized } from "@/lib/registration/fields";
import { kwToPs } from "@/lib/registration/normalize";
import { formatDate, formatNumber } from "@/lib/utils";
import { Badge } from "@/components/ui/badge";
import { MfkBadge } from "@/components/vehicles/mfk-badge";

type Props = {
  dossier: Dossier;
  locale: string;
  note?: string | null;
  photoUrl?: string | null;
  /** QR code (SVG markup generated on the server from the share address). */
  qrSvg?: string | null;
  shareUrl?: string | null;
  generatedOn: string;
};

function Section({ title, children, testId }: { title: string; children: React.ReactNode; testId?: string }) {
  return (
    <section className="break-inside-avoid-page space-y-3" data-testid={testId}>
      <h2 className="text-lg font-semibold tracking-[-0.015em] text-ink-950">{title}</h2>
      {children}
    </section>
  );
}

/** The sale dossier itself: the same for the owner's preview, the shared page and the printout. */
export async function DossierView({ dossier, locale, note, photoUrl, qrSvg, shareUrl, generatedOn }: Props) {
  const t = await getTranslations({ locale, namespace: "dossier" });
  const v = await getTranslations({ locale, namespace: "vehicle" });
  const ft = await getTranslations({ locale, namespace: "fuelTypes" });
  const st = await getTranslations({ locale, namespace: "service" });

  const power = dossier.powerKw
    ? v("powerValue", { kw: formatNumber(dossier.powerKw, locale, 0), ps: formatNumber(kwToPs(dossier.powerKw), locale, 0) })
    : null;
  const lastInspection = dossier.lastInspection.date
    ? [formatDate(dossier.lastInspection.date, locale), dossier.lastInspection.canton].filter(Boolean).join(", ")
    : null;

  const facts = [
    {
      label: v("lastOdometer"),
      value: dossier.odometer ? `${formatNumber(dossier.odometer.km, locale)} km` : null,
      hint: dossier.odometer ? t("odometerAsOf", { date: formatDate(dossier.odometer.date, locale) }) : null,
      testId: "dossier-km",
    },
    { label: v("firstRegistration"), value: dossier.firstRegistration ? formatDate(dossier.firstRegistration, locale) : null },
    { label: v("power"), value: power },
    { label: v("fuelType"), value: dossier.fuelType ? ft(dossier.fuelType) : null },
    { label: t("lastInspection"), value: lastInspection },
  ];

  const fieldValue = (nr: string, text: string) => {
    if (nr === "36") return formatDate(dossier.firstRegistration, locale);
    if (nr === "39") return lastInspection ?? text;
    if (nr === "76") return power ?? text;
    const unit = getField(nr)?.unit;
    return unit ? `${text} ${unit}` : text;
  };

  return (
    <article className="space-y-8 text-ink-900" data-testid="dossier">
      <header className="flex flex-col gap-5 sm:flex-row sm:items-start sm:justify-between">
        <div className="min-w-0 space-y-2">
          <p className="text-eyebrow font-semibold tracking-wide text-brand-700 uppercase">{t("eyebrow")}</p>
          <h1 className="text-[1.75rem] leading-tight font-bold tracking-[-0.025em] break-words text-ink-950 sm:text-[2.25rem]" data-testid="dossier-title">
            {dossier.makeModel || t("unnamed")}
          </h1>
          <MfkBadge result={dossier.nextMfk} locale={locale} />
        </div>
        {photoUrl && (
          // eslint-disable-next-line @next/next/no-img-element -- served by our own route, size unknown
          <img
            src={photoUrl}
            alt={t("photoAlt", { name: dossier.makeModel || t("unnamed") })}
            className="aspect-[4/3] w-full rounded-2xl object-cover sm:w-64"
            data-testid="dossier-photo"
          />
        )}
      </header>

      <dl className="grid grid-cols-2 gap-x-6 gap-y-4 rounded-2xl bg-ink-50 p-5 sm:grid-cols-3 print:bg-transparent print:p-0">
        {facts.map((f) => (
          <div key={f.label} data-testid={f.testId}>
            <dt className="text-xs text-ink-500">{f.label}</dt>
            <dd className="mt-0.5 text-[1.0625rem] font-semibold tracking-[-0.015em] text-ink-950">{f.value ?? "–"}</dd>
            {f.hint && <dd className="text-xs text-ink-500">{f.hint}</dd>}
          </div>
        ))}
      </dl>

      {note && (
        <Section title={t("noteTitle")} testId="dossier-note">
          <p className="rounded-2xl border border-ink-200 px-4 py-3 text-sm leading-relaxed whitespace-pre-line">{note}</p>
        </Section>
      )}

      <Section title={t("registrationTitle")} testId="dossier-fields">
        <dl className="divide-y divide-ink-100">
          {dossier.fields.map((f) => {
            const field = getField(f.nr);
            return (
              <div key={f.nr} className="flex items-start gap-3 py-2 text-sm" data-testid={`dossier-field-${f.nr}`}>
                <span className="inline-flex h-6 w-8 shrink-0 items-center justify-center rounded-lg bg-brand-50 font-mono text-[11px] font-semibold text-brand-800 ring-1 ring-brand-700/10 ring-inset">
                  {f.nr}
                </span>
                <div className="min-w-0 flex-1 pt-0.5 sm:flex sm:items-baseline sm:gap-3 print:flex print:items-baseline print:gap-3">
                  <dt className="text-ink-600 sm:w-52 sm:shrink-0 print:w-52 print:shrink-0">{field ? localized(field.label, locale) : f.nr}</dt>
                  <dd className="min-w-0 font-medium break-words sm:flex-1">{fieldValue(f.nr, f.value)}</dd>
                </div>
              </div>
            );
          })}
        </dl>
      </Section>

      <Section title={t("serviceTitle", { count: dossier.services.length })} testId="dossier-services">
        {dossier.services.length === 0 ? (
          <p className="text-sm text-ink-500">{t("serviceEmpty")}</p>
        ) : (
          <ol className="divide-y divide-ink-100">
            {dossier.services.map((s, i) => (
              <li key={i} className="grid grid-cols-[6.5rem_minmax(0,1fr)] gap-x-4 py-2.5 text-sm" data-testid="dossier-service">
                <div>
                  <p className="font-medium tabular-nums">{formatDate(s.date, locale)}</p>
                  {s.odometerKm !== null && <p className="text-xs text-ink-500 tabular-nums">{formatNumber(s.odometerKm, locale)} km</p>}
                </div>
                <div className="min-w-0">
                  <p className="font-medium">
                    {st(`kinds.${s.kind}` as "kinds.service")}
                    {s.workshop && <span className="font-normal text-ink-500"> · {s.workshop}</span>}
                  </p>
                  {s.work && <p className="mt-0.5 break-words text-ink-700">{s.work}</p>}
                </div>
              </li>
            ))}
          </ol>
        )}
      </Section>

      {dossier.tires.length > 0 && (
        <Section title={st("tiresTitle")} testId="dossier-tires">
          <ul className="grid gap-3 sm:grid-cols-2">
            {dossier.tires.map((tire, i) => (
              <li key={i} className="rounded-2xl border border-ink-200 px-4 py-3 text-sm">
                <p className="flex flex-wrap items-center gap-2 font-medium">
                  {st(`seasons.${tire.season}` as "seasons.summer")}
                  {tire.mounted && <Badge tone="brand">{t("mounted")}</Badge>}
                </p>
                <p className="mt-1 text-ink-700">{[tire.label, tire.size].filter(Boolean).join(" · ") || "–"}</p>
                <p className="mt-1 text-xs text-ink-500">
                  {[
                    tire.dot && `DOT ${tire.dot}`,
                    tire.treadMm &&
                      t("tread", {
                        mm: formatNumber(tire.treadMm, locale, 1),
                        date: tire.treadMeasuredAt ? formatDate(tire.treadMeasuredAt, locale) : "–",
                      }),
                  ]
                    .filter(Boolean)
                    .join(" · ")}
                </p>
              </li>
            ))}
          </ul>
        </Section>
      )}

      <footer className="flex flex-col gap-4 border-t border-ink-200 pt-5 text-xs text-ink-500 sm:flex-row sm:items-end sm:justify-between">
        <div className="max-w-prose space-y-1">
          <p>{t("generated", { date: formatDate(generatedOn, locale), brand: brand.name })}</p>
          <p>{t("disclaimer")}</p>
        </div>
        {qrSvg && shareUrl && (
          <figure className="flex shrink-0 items-center gap-3" data-testid="dossier-qr">
            <span
              className="block h-24 w-24 [&>svg]:h-full [&>svg]:w-full"
              role="img"
              aria-label={t("qrLabel")}
              dangerouslySetInnerHTML={{ __html: qrSvg }}
            />
            <figcaption className="max-w-40 break-all">
              {t("qrCaption")}
              <br />
              <span className="text-ink-700">{shareUrl.replace(/^https?:\/\//, "")}</span>
            </figcaption>
          </figure>
        )}
      </footer>
    </article>
  );
}
