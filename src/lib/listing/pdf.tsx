/**
 * PDF vehicle dossier in the style of a car listing (AutoScout24, mobile.de): photo,
 * title and price first, then a row of key facts, description, technical data,
 * consumption, history and contact. Built with @react-pdf/renderer (server only).
 */
import { Document, Font, Image, Page, Path, Polyline, Rect, StyleSheet, Svg, Text, View, renderToBuffer } from "@react-pdf/renderer";
import { getTranslations } from "next-intl/server";
import { brand } from "@/config/brand";
import { formatChf, formatDate, formatNumber } from "@/lib/utils";
import type { Dossier, ServiceHistoryItem } from "./dossier";
import { formatKm, formatPower, formatPrice, monthYear, serviceWork, techLabel, techValue, tireLines, urlLines } from "./format";

// Words are never hyphenated (vehicle names, Stammnummer).
Font.registerHyphenationCallback((word) => [word]);

const C = {
  brand: "#0a7565",
  brandDark: "#0d5d52",
  brandSoft: "#ecfdf8",
  brandLine: "#b9eedf",
  ink: "#0f1216",
  ink7: "#424a58",
  ink5: "#6b7587",
  line: "#dde1e7",
  soft: "#f5f6f8",
};

const s = StyleSheet.create({
  page: { paddingTop: 32, paddingBottom: 62, paddingHorizontal: 36, fontFamily: "Helvetica", fontSize: 9.5, color: C.ink, lineHeight: 1.35 },
  header: { flexDirection: "row", justifyContent: "space-between", alignItems: "center", paddingBottom: 9, borderBottomWidth: 1, borderBottomColor: C.line },
  brand: { fontFamily: "Helvetica-Bold", fontSize: 14, color: C.brand },
  eyebrow: { fontFamily: "Helvetica-Bold", fontSize: 7.5, letterSpacing: 1.2, color: C.ink5, textTransform: "uppercase" },
  muted: { fontSize: 8, color: C.ink5 },
  titleBlock: { marginTop: 14 },
  type: { fontSize: 9, color: C.ink5, marginBottom: 2 },
  title: { fontFamily: "Helvetica-Bold", fontSize: 22, lineHeight: 1.15 },
  subtitle: { fontSize: 10, color: C.ink7, marginTop: 4 },
  hero: { flexDirection: "row", marginTop: 14 },
  photo: { width: 316, height: 211, borderRadius: 8, objectFit: "cover" },
  side: { flex: 1, marginLeft: 14 },
  sideRow: { flexDirection: "row" },
  priceCard: { backgroundColor: C.brandSoft, borderRadius: 8, padding: 12, borderWidth: 1, borderColor: C.brandLine },
  price: { fontFamily: "Helvetica-Bold", fontSize: 20, color: C.brandDark, marginTop: 3 },
  card: { borderWidth: 1, borderColor: C.line, borderRadius: 8, padding: 10 },
  cardTitle: { fontFamily: "Helvetica-Bold", fontSize: 9.5, marginBottom: 3 },
  qrRow: { flexDirection: "row", alignItems: "center" },
  qr: { width: 64, height: 64, marginRight: 9 },
  facts: { flexDirection: "row", marginTop: 14, borderWidth: 1, borderColor: C.line, borderRadius: 8 },
  fact: { flex: 1, paddingVertical: 9, paddingHorizontal: 9 },
  factBorder: { borderRightWidth: 1, borderRightColor: C.line },
  factValue: { fontFamily: "Helvetica-Bold", fontSize: 10.5, marginTop: 5 },
  factLabel: { fontSize: 7.5, color: C.ink5, marginTop: 1 },
  section: { marginTop: 18 },
  h2: { fontFamily: "Helvetica-Bold", fontSize: 12, marginBottom: 7, paddingLeft: 7, borderLeftWidth: 3, borderLeftColor: C.brand },
  h3: { fontFamily: "Helvetica-Bold", fontSize: 9.5, marginTop: 10, marginBottom: 4 },
  paragraph: { marginBottom: 4, color: C.ink7 },
  columns: { flexDirection: "row" },
  col: { flex: 1 },
  colGap: { width: 20 },
  row: { flexDirection: "row", justifyContent: "space-between", paddingVertical: 4.5, borderBottomWidth: 0.75, borderBottomColor: C.line },
  label: { color: C.ink5, width: "50%", paddingRight: 6 },
  value: { fontFamily: "Helvetica-Bold", width: "50%", textAlign: "right" },
  tiles: { flexDirection: "row" },
  tile: { flex: 1, backgroundColor: C.soft, borderRadius: 8, padding: 10 },
  tileGap: { width: 10 },
  tileValue: { fontFamily: "Helvetica-Bold", fontSize: 13, marginBottom: 3 },
  mono: { fontFamily: "Courier", fontSize: 6.5, lineHeight: 1.35, color: C.ink5 },
  th: { flexDirection: "row", paddingVertical: 4, borderBottomWidth: 1, borderBottomColor: C.ink7 },
  thText: { fontFamily: "Helvetica-Bold", fontSize: 8, color: C.ink7 },
  tr: { flexDirection: "row", paddingVertical: 4, borderBottomWidth: 0.75, borderBottomColor: C.line },
  cDate: { width: 72 },
  cKm: { width: 72, textAlign: "right", paddingRight: 12 },
  cWork: { flex: 1 },
  cAmount: { width: 80, textAlign: "right" },
  check: { flexDirection: "row", alignItems: "center", paddingVertical: 2.5 },
  chips: { flexDirection: "row", flexWrap: "wrap", marginTop: 6 },
  chip: { fontSize: 8, color: C.ink7, backgroundColor: C.soft, borderRadius: 10, paddingVertical: 2.5, paddingHorizontal: 7, marginRight: 5, marginBottom: 5 },
  chartLabels: { flexDirection: "row", justifyContent: "space-between", marginTop: 3 },
  footer: { position: "absolute", bottom: 22, left: 36, right: 36, flexDirection: "row", justifyContent: "space-between", alignItems: "flex-end", borderTopWidth: 0.75, borderTopColor: C.line, paddingTop: 6 },
  footerText: { fontSize: 7, color: C.ink5, width: "82%", lineHeight: 1.4 },
});

/** Lucide icons (ISC licence), 24×24 stroke paths. */
const ICONS: Record<string, string[]> = {
  odometer: ["m12 14 4-4", "M3.34 19a10 10 0 1 1 17.32 0"],
  calendar: ["M8 2v4", "M16 2v4", "M3 10h18", "M5 4h14a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2z"],
  power: [
    "M15.914 4a1.5 1.5 0 0 0-2.474-1.561l-9 9A1.5 1.5 0 0 0 5.5 14h4.002a.5.5 0 0 1 .471.666L8.086 20a1.5 1.5 0 0 0 2.475 1.56l9-9A1.5 1.5 0 0 0 18.5 10h-3.997a.5.5 0 0 1-.472-.667z",
  ],
  fuel: ["M14 13h2a2 2 0 0 1 2 2v2a2 2 0 0 0 4 0v-6.998a2 2 0 0 0-.59-1.42L18 5", "M14 21V5a2 2 0 0 0-2-2H5a2 2 0 0 0-2 2v16", "M2 21h13", "M3 9h11"],
  mfk: [
    "M20 13c0 5-3.5 7.5-7.66 8.95a1 1 0 0 1-.67-.01C7.5 20.5 4 18 4 13V6a1 1 0 0 1 1-1c2 0 4.5-1.2 6.24-2.72a1.17 1.17 0 0 1 1.52 0C14.51 3.81 17 5 19 5a1 1 0 0 1 1 1z",
    "m9 12 2 2 4-4",
  ],
  check: ["M20 6 9 17l-5-5"],
};

function Icon({ name, size = 14, color = C.brand }: { name: keyof typeof ICONS; size?: number; color?: string }) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24">
      {ICONS[name].map((d) => (
        <Path key={d} d={d} stroke={color} strokeWidth={2} fill="none" strokeLinecap="round" strokeLinejoin="round" />
      ))}
    </Svg>
  );
}

/**
 * The standard PDF fonts only cover Windows-1252. Accents are dropped from other
 * letters (ł → l), anything else (emoji) is left out instead of printing garbage.
 */
const WIN_ANSI_EXTRA = new Set("€‚ƒ„…†‡ˆ‰Š‹ŒŽ‘’“”•–—˜™š›œžŸ");
export function pdfSafe(text: string): string {
  let out = "";
  for (const ch of text) {
    const code = ch.codePointAt(0)!;
    if ((code >= 0x20 && code <= 0x7e) || (code >= 0xa0 && code <= 0xff) || code === 0x0a || WIN_ANSI_EXTRA.has(ch)) {
      out += ch;
      continue;
    }
    const base = ch.normalize("NFD").replace(/[\u0300-\u036f]/g, "");
    if (base && [...base].every((c) => c.codePointAt(0)! <= 0xff)) out += base;
  }
  return out;
}

function Row({ label, value }: { label: string; value: string }) {
  return (
    <View style={s.row} wrap={false}>
      <Text style={s.label}>{pdfSafe(label)}</Text>
      <Text style={s.value}>{pdfSafe(value)}</Text>
    </View>
  );
}

function Section({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <View style={s.section}>
      <Text style={s.h2} minPresenceAhead={60}>
        {title}
      </Text>
      {children}
    </View>
  );
}

function OdometerChart({ points, locale }: { points: { date: string; km: number }[]; locale: string }) {
  const width = 523;
  const height = 70;
  const t0 = Date.parse(points[0].date);
  const t1 = Date.parse(points[points.length - 1].date);
  const kms = points.map((p) => p.km);
  const min = Math.min(...kms);
  const max = Math.max(...kms);
  const x = (d: string) => (t1 === t0 ? width / 2 : 4 + ((Date.parse(d) - t0) / (t1 - t0)) * (width - 8));
  const y = (km: number) => (max === min ? height / 2 : height - 4 - ((km - min) / (max - min)) * (height - 8));
  const line = points.map((p) => `${x(p.date).toFixed(1)},${y(p.km).toFixed(1)}`).join(" ");
  return (
    <View>
      <Svg width={width} height={height}>
        <Rect x={0} y={0} width={width} height={height} rx={6} fill={C.soft} />
        <Polyline points={line} stroke={C.brand} strokeWidth={1.6} fill="none" strokeLinejoin="round" />
      </Svg>
      <View style={s.chartLabels}>
        <Text style={s.muted}>
          {formatDate(points[0].date, locale)} · {formatKm(min, locale)}
        </Text>
        <Text style={s.muted}>
          {formatDate(points[points.length - 1].date, locale)} · {formatKm(max, locale)}
        </Text>
      </View>
    </View>
  );
}

export type DossierPdfOptions = {
  locale: string;
  /** JPEG of the vehicle photo, already re-encoded. */
  photo: Buffer | null;
  /** QR code (PNG data URL) and short text of the public link. */
  share: { qr: string; url: string } | null;
  createdOn: string;
};

export async function renderDossierPdf(d: Dossier, opts: DossierPdfOptions): Promise<Buffer> {
  const { locale } = opts;
  const t = await getTranslations({ locale, namespace: "dossier" });
  const ft = await getTranslations({ locale, namespace: "fuelTypes" });
  const vt = await getTranslations({ locale, namespace: "vehicleTypes" });
  const docs = await getTranslations({ locale, namespace: "documents.categories" });
  const costCats = await getTranslations({ locale, namespace: "costs.categories" });
  const kinds = await getTranslations({ locale, namespace: "service.kinds" });
  const seasons = await getTranslations({ locale, namespace: "service.seasons" });
  const workLabel = (x: ServiceHistoryItem) => {
    const tr = x.source === "service" ? kinds : costCats;
    return serviceWork(x, tr.has(x.category) ? tr(x.category) : x.category);
  };

  const fuelLabel = (f: string | null) => (f && ft.has(f) ? ft(f) : null);
  const subtitle = [d.bodyType, d.color, fuelLabel(d.fuelType)].filter(Boolean).join(" · ");
  const seats = (total: number, front: number) => t("seats", { total, front });
  const half = Math.ceil(d.technical.length / 2);
  const techCols = [d.technical.slice(0, half), d.technical.slice(half)];

  const facts = [
    { icon: "odometer", label: t("odometer"), value: d.keyFacts.odometerKm !== null ? formatKm(d.keyFacts.odometerKm, locale) : "–" },
    { icon: "calendar", label: t("firstRegistration"), value: d.keyFacts.firstRegistration ? monthYear(d.keyFacts.firstRegistration) : "–" },
    { icon: "power", label: t("power"), value: d.keyFacts.powerKw ? formatPower(d.keyFacts.powerKw, locale) : "–" },
    { icon: "fuel", label: t("fuel"), value: fuelLabel(d.keyFacts.fuelType) ?? "–" },
    { icon: "mfk", label: t("nextMfk"), value: d.keyFacts.nextMfk ? monthYear(d.keyFacts.nextMfk) : "–" },
  ] as const;

  const priceCard = (
    <View style={s.priceCard} wrap={false}>
      <Text style={s.eyebrow}>{t("price")}</Text>
      <Text style={s.price}>{d.askingPriceChf !== null ? formatPrice(d.askingPriceChf, locale) : t("priceOnRequest")}</Text>
    </View>
  );
  const contactCard = d.contact && (
    <View style={s.card} wrap={false}>
      <Text style={s.cardTitle}>{t("contact")}</Text>
      {d.contact.name && <Text style={{ fontFamily: "Helvetica-Bold" }}>{pdfSafe(d.contact.name)}</Text>}
      {d.contact.phone && <Text>{pdfSafe(d.contact.phone)}</Text>}
      {d.contact.email && <Text>{pdfSafe(d.contact.email)}</Text>}
    </View>
  );
  const shareCard = opts.share && (
    <View style={[s.card, s.qrRow]} wrap={false}>
      {/* eslint-disable-next-line jsx-a11y/alt-text -- react-pdf Image has no alt */}
      <Image src={opts.share.qr} style={s.qr} />
      <View style={{ flex: 1 }}>
        <Text style={s.cardTitle}>{t("viewOnline")}</Text>
        <Text style={s.muted}>{t("scanQr")}</Text>
        {/* The token has no break points: host and path on their own lines, the token in two halves. */}
        <Text style={[s.mono, { marginTop: 4 }]}>{urlLines(opts.share.url).join("\n")}</Text>
      </View>
    </View>
  );
  const sideCards = [priceCard, contactCard, shareCard].filter(Boolean);

  const doc = (
    <Document title={pdfSafe(`${t("title")} – ${d.title}`)} author={brand.name} creator={brand.name} language={locale}>
      <Page size="A4" style={s.page}>
        <View style={s.header}>
          <Text style={s.brand}>{brand.name}</Text>
          <View style={{ alignItems: "flex-end" }}>
            <Text style={s.eyebrow}>{t("title")}</Text>
            <Text style={s.muted}>{t("createdOn", { date: formatDate(opts.createdOn, locale) })}</Text>
          </View>
        </View>

        <View style={s.titleBlock}>
          <Text style={s.type}>{vt.has(d.vehicleType) ? vt(d.vehicleType) : d.vehicleType}</Text>
          <Text style={s.title}>{pdfSafe(d.title || t("untitled"))}</Text>
          {subtitle && <Text style={s.subtitle}>{pdfSafe(subtitle)}</Text>}
        </View>

        {opts.photo ? (
          <View style={s.hero}>
            {/* eslint-disable-next-line jsx-a11y/alt-text -- react-pdf Image has no alt */}
            <Image src={{ data: opts.photo, format: "jpg" }} style={s.photo} />
            <View style={s.side}>
              {sideCards.map((c, i) => (
                <View key={i} style={i > 0 ? { marginTop: 10 } : undefined}>
                  {c}
                </View>
              ))}
            </View>
          </View>
        ) : (
          <View style={[s.hero, s.sideRow]}>
            {sideCards.map((c, i) => (
              <View key={i} style={{ flex: 1, marginLeft: i > 0 ? 10 : 0 }}>
                {c}
              </View>
            ))}
          </View>
        )}

        <View style={s.facts} wrap={false}>
          {facts.map((f, i) => (
            <View key={f.icon} style={[s.fact, i < facts.length - 1 ? s.factBorder : {}]}>
              <Icon name={f.icon} />
              <Text style={s.factValue}>{f.value}</Text>
              <Text style={s.factLabel}>{f.label}</Text>
            </View>
          ))}
        </View>

        {d.description && (
          <Section title={t("description")}>
            {pdfSafe(d.description)
              .split(/\n+/)
              .map((p, i) => (
                <Text key={i} style={s.paragraph}>
                  {p}
                </Text>
              ))}
          </Section>
        )}

        {d.technical.length > 0 && (
          <Section title={t("technical")}>
            <View style={s.columns}>
              {techCols.map((items, ci) => (
                <View key={ci} style={{ flexDirection: "row", flex: 1 }}>
                  {ci > 0 && <View style={s.colGap} />}
                  <View style={s.col}>
                    {items.map((item) => (
                      <Row key={item.nr} label={techLabel(item.nr, locale)} value={techValue(item, locale, seats)} />
                    ))}
                  </View>
                </View>
              ))}
            </View>
          </Section>
        )}

        {d.consumption && (
          <Section title={t("consumption")}>
            <View style={s.tiles} wrap={false}>
              {d.consumption.map((c, i) => (
                <View key={c.unit} style={{ flexDirection: "row", flex: 1 }}>
                  {i > 0 && <View style={s.tileGap} />}
                  <View style={s.tile}>
                    <Text style={s.tileValue}>{t(`per100.${c.unit}`, { value: formatNumber(c.avgPer100, locale, 1) })}</Text>
                    <Text style={s.muted}>{t("consumptionBasis", { count: c.entries })}</Text>
                    {c.costPer100Km !== null && (
                      <Text style={[s.muted, { marginTop: 4 }]}>{t("costPer100", { value: formatChf(c.costPer100Km, locale) })}</Text>
                    )}
                  </View>
                </View>
              ))}
            </View>
          </Section>
        )}

        {d.history && (
          <Section title={t("history")}>
            <View style={s.columns}>
              <View style={s.col}>
                <Row
                  label={t("lastInspection")}
                  value={
                    d.history.lastInspection
                      ? [formatDate(d.history.lastInspection.date, locale), d.history.lastInspection.canton].filter(Boolean).join(" · ")
                      : "–"
                  }
                />
              </View>
              <View style={s.colGap} />
              <View style={s.col}>
                <Row
                  label={t("nextInspection")}
                  value={
                    d.history.nextMfk
                      ? `${formatDate(d.history.nextMfk.date, locale)} ${t(d.history.nextMfk.source === "aufgebot" ? "fromAufgebot" : "calculated")}`
                      : "–"
                  }
                />
              </View>
            </View>

            <Text style={s.h3} minPresenceAhead={30}>
              {t("services")}
            </Text>
            {d.history.services.length ? (
              <View>
                <View style={s.th}>
                  <Text style={[s.thText, s.cDate]}>{t("date")}</Text>
                  <Text style={[s.thText, s.cKm]}>{t("km")}</Text>
                  <Text style={[s.thText, s.cWork]}>{t("work")}</Text>
                  {d.history.services.some((x) => x.amount !== null) && <Text style={[s.thText, s.cAmount]}>{t("amount")}</Text>}
                </View>
                {d.history.services.map((x, i) => (
                  <View key={i} style={s.tr} wrap={false}>
                    <Text style={s.cDate}>{formatDate(x.date, locale)}</Text>
                    <Text style={s.cKm}>{x.km !== null ? formatNumber(x.km, locale) : "–"}</Text>
                    <Text style={s.cWork}>{pdfSafe(workLabel(x))}</Text>
                    {x.amount !== null && <Text style={s.cAmount}>{formatChf(x.amount, locale)}</Text>}
                  </View>
                ))}
              </View>
            ) : (
              <Text style={s.muted}>{t("servicesEmpty")}</Text>
            )}

            {d.history.tires.length > 0 && (
              <View>
                <Text style={s.h3} minPresenceAhead={20}>
                  {t("tires")}
                </Text>
                {d.history.tires.map((x, i) => {
                  const line = tireLines(x, locale, t, seasons.has(x.season) ? seasons(x.season) : x.season);
                  return (
                    <View key={i} style={s.check} wrap={false}>
                      <Icon name="check" size={10} />
                      <Text style={{ marginLeft: 5 }}>{pdfSafe(line.details ? `${line.title} · ${line.details}` : line.title)}</Text>
                    </View>
                  );
                })}
              </View>
            )}

            {d.history.documents.length > 0 && (
              <View>
                <Text style={s.h3} minPresenceAhead={20}>
                  {t("documents")}
                </Text>
                {d.history.documents.map((x, i) => (
                  <View key={i} style={s.check} wrap={false}>
                    <Icon name="check" size={10} />
                    <Text style={{ marginLeft: 5 }}>
                      {pdfSafe(`${x.title} · ${docs.has(x.category) ? docs(x.category) : x.category} · ${formatDate(x.date, locale)}`)}
                    </Text>
                  </View>
                ))}
              </View>
            )}
          </Section>
        )}

        {d.odometer && (
          <Section title={t("odometerHistory")}>
            <View wrap={false}>
              {d.odometer.length > 1 && <OdometerChart points={d.odometer} locale={locale} />}
              <View style={s.chips}>
                {d.odometer.slice(-8).map((r) => (
                  <Text key={r.date} style={s.chip}>
                    {formatDate(r.date, locale)} · {formatKm(r.km, locale)}
                  </Text>
                ))}
              </View>
            </View>
          </Section>
        )}

        {d.costs && (
          <Section title={t("costs")}>
            <View style={s.columns} wrap={false}>
              <View style={s.col}>
                {d.costs.byCategory.map((c) => (
                  <Row key={c.category} label={costCats.has(c.category) ? costCats(c.category) : c.category} value={formatChf(c.total, locale)} />
                ))}
              </View>
              <View style={s.colGap} />
              <View style={s.col}>
                <Row label={t("costsTotal")} value={formatChf(d.costs.total, locale)} />
                {d.costs.perKm !== null && <Row label={t("costsPerKm")} value={formatChf(d.costs.perKm, locale)} />}
              </View>
            </View>
          </Section>
        )}

        <View style={s.footer} fixed>
          <Text style={s.footerText}>{t("disclaimer", { brand: brand.name, domain: brand.domain })}</Text>
          <Text style={s.muted} render={({ pageNumber, totalPages }) => t("page", { page: pageNumber, total: totalPages })} />
        </View>
      </Page>
    </Document>
  );
  return renderToBuffer(doc);
}
