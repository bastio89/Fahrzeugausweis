/**
 * Erzeugt fiktive, deutlich als «MUSTER» markierte Fahrzeugausweis-Bilder mit
 * erfundenen Daten für Tests und das Eval-Skript. Kein amtliches Layout, kein
 * Wappen, keine echten Personen- oder Fahrzeugdaten.
 *
 *   npm run samples:generate        -> eval/samples/*.jpg + eval/samples/cases.json
 */
import fs from "node:fs/promises";
import path from "node:path";
import sharp, { type Sharp } from "sharp";
import { REGISTRATION_FIELDS } from "../src/lib/registration/fields";

export type SampleCase = {
  id: string;
  file: string;
  variant: string;
  expected: Record<string, string>;
  holderVisible: boolean;
};

const OUT_DIR = path.join(process.cwd(), "eval", "samples");
const W = 1600;
const H = 1050;
const FONT = "DejaVu Sans, Arial, Helvetica, sans-serif";
const MONO = "DejaVu Sans Mono, Courier New, monospace";

/** Invented vehicles. Case "a" uses the example values of the field catalogue. */
const VEHICLES: Record<string, Record<string, string>> = {
  a: Object.fromEntries(REGISTRATION_FIELDS.filter((f) => f.side === "vehicle" && f.example).map((f) => [f.nr, f.example!])),
  b: {
    "15": "BE 45678", "18": "987.654.321", "19": "Motorrad", "21": "Fantasia M 700", "23": "JYARN00E0PA012345",
    "24": "1MA123", "26": "rot", "27": "2", "30": "190", "32": "160", "33": "350", "36": "01.07.2021",
    "37": "689", "38": "BE 14.07.2021", "72": "EURO 5", "76": "35", "78": "0.184",
  },
  c: {
    "15": "TI 98765", "18": "555.123.456", "19": "Personenwagen", "21": "Elettra E5 Long Range", "23": "XMU5E5ABCPF012345",
    "24": "IVI", "25": "Limousine", "26": "weiss", "27": "5 / 2", "30": "1850", "31": "1000", "32": "420",
    "33": "2270", "35": "3270", "36": "20.11.2022", "38": "TI 01.12.2022", "76": "239",
  },
  d: {
    "15": "GE 1234", "17": "Werkstattwagen", "18": "111.222.333", "19": "Lieferwagen", "21": "Cargo Van 2.0 dCi",
    "23": "VF1MA000064012345", "24": "2KA456", "25": "Kastenwagen", "26": "blanc", "27": "3 / 3", "30": "2100",
    "31": "2500", "32": "1400", "33": "3500", "35": "6000", "36": "05.04.2016", "37": "1997",
    "38": "GE 18.09.2020", "39": "GE 22.08.2023", "55": "150", "72": "EURO 6B", "76": "96",
  },
  e: {
    "15": "AG 333444", "18": "12.345.678", "19": "Personenwagen", "21": "Classic 1.6 Kombi", "23": "WF0AXXGCDA1234567",
    "24": "1FA789", "25": "Kombi", "26": "blau", "27": "5 / 2", "30": "1180", "31": "1200", "32": "520",
    "33": "1700", "35": "2900", "36": "22.08.2004", "37": "1596", "38": "AG 30.01.2019", "39": "AG 15.02.2022",
    "72": "EURO 4", "76": "74", "78": "0.063",
  },
};

const HOLDER: Record<string, string> = {
  "01-06": "MUSTER ANNA|Musterweg 1|8000 Zürich",
  "07": "01.01.1980",
  "08": "CH",
  "09": "MUSTER-VERSICHERUNG",
};

const esc = (s: string) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");

function watermark(width: number) {
  return `<text x="${width / 2}" y="${H / 2 + 60}" font-family="${FONT}" font-size="300" font-weight="900"
    fill="#dc2626" fill-opacity="0.13" text-anchor="middle" transform="rotate(-18 ${width / 2} ${H / 2})">MUSTER</text>`;
}

function header(x: number, width: number, title: string) {
  return `
  <rect x="${x}" y="0" width="${width}" height="92" fill="#0f766e" fill-opacity="0.12"/>
  <text x="${x + 40}" y="44" font-family="${FONT}" font-size="30" font-weight="700" fill="#134e4a">MUSTER · ${esc(title)}</text>
  <text x="${x + 40}" y="76" font-family="${FONT}" font-size="20" fill="#7f1d1d">Fantasie-Beispiel für Tests – kein amtliches Dokument · Exemple fictif · Esempio fittizio</text>`;
}

function cell(x: number, y: number, w: number, nr: string, label: string, value: string) {
  const lines = value ? value.split("|") : [""];
  return `
  <rect x="${x}" y="${y}" width="${w}" height="${lines.length > 1 ? 150 : 96}" fill="#ffffff" fill-opacity="0.6" stroke="#94a3b8" stroke-width="1.5" rx="6"/>
  <text x="${x + 12}" y="${y + 26}" font-family="${FONT}" font-size="18" font-weight="700" fill="#0f766e">${esc(nr)}</text>
  <text x="${x + (nr.length > 2 ? 92 : 62)}" y="${y + 26}" font-family="${FONT}" font-size="17" fill="#475569">${esc(label)}</text>
  ${lines
    .map(
      (l, i) =>
        `<text x="${x + 14}" y="${y + 68 + i * 34}" font-family="${MONO}" font-size="30" font-weight="700" fill="#0f172a">${esc(l)}</text>`,
    )
    .join("")}`;
}

function vehiclePage(values: Record<string, string>, x = 0) {
  const fields = REGISTRATION_FIELDS.filter((f) => f.side === "vehicle");
  const cols = 3;
  const colW = (W - 80 - (cols - 1) * 16) / cols;
  const cells = fields
    .map((f, i) => {
      const col = i % cols;
      const row = Math.floor(i / cols);
      return cell(x + 40 + col * (colW + 16), 112 + row * 108, colW, f.nr, f.label.de, values[f.nr] ?? "");
    })
    .join("");
  return `<rect x="${x}" y="0" width="${W}" height="${H}" fill="url(#paper)"/>${header(x, W, "Fahrzeugausweis – Fahrzeugdaten")}${cells}`;
}

function holderPage(x = 0) {
  const fields = REGISTRATION_FIELDS.filter((f) => f.side === "holder" && HOLDER[f.nr]);
  let y = 112;
  const cells = fields
    .map((f) => {
      const c = cell(x + 40, y, W - 80, f.nr, f.label.de, HOLDER[f.nr]);
      y += HOLDER[f.nr].includes("|") ? 166 : 112;
      return c;
    })
    .join("");
  return `<rect x="${x}" y="0" width="${W}" height="${H}" fill="url(#paper)"/>${header(x, W, "Fahrzeugausweis – Halter")}${cells}
  <line x1="${x + W}" y1="0" x2="${x + W}" y2="${H}" stroke="#64748b" stroke-width="3" stroke-dasharray="12 8"/>`;
}

function svg(width: number, body: string) {
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${H}" viewBox="0 0 ${width} ${H}">
  <defs>
    <linearGradient id="paper" x1="0" y1="0" x2="1" y2="1">
      <stop offset="0" stop-color="#ecfdf5"/><stop offset="0.5" stop-color="#f8fafc"/><stop offset="1" stop-color="#e0f2fe"/>
    </linearGradient>
  </defs>
  ${body}
  ${watermark(width)}
</svg>`;
}

type Variant = { name: string; apply: (img: Sharp, width: number) => Promise<Buffer> };

const glare = (width: number) =>
  Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${H}">
    <defs><radialGradient id="g"><stop offset="0" stop-color="#fff" stop-opacity="0.85"/><stop offset="1" stop-color="#fff" stop-opacity="0"/></radialGradient></defs>
    <ellipse cx="${width * 0.62}" cy="${H * 0.42}" rx="${width * 0.16}" ry="${H * 0.2}" fill="url(#g)"/></svg>`);

const VARIANTS: Variant[] = [
  { name: "clean", apply: (img) => img.jpeg({ quality: 90 }).toBuffer() },
  {
    name: "rotated",
    apply: async (img) => {
      const framed = await img.extend({ top: 80, bottom: 80, left: 80, right: 80, background: "#3f4652" }).toBuffer();
      return sharp(framed).rotate(4, { background: "#3f4652" }).jpeg({ quality: 88 }).toBuffer();
    },
  },
  { name: "blur", apply: (img) => img.blur(1.4).jpeg({ quality: 85 }).toBuffer() },
  { name: "dark", apply: (img) => img.modulate({ brightness: 0.55 }).jpeg({ quality: 82 }).toBuffer() },
  {
    name: "glare",
    apply: async (img, width) => img.composite([{ input: glare(width) }]).jpeg({ quality: 88 }).toBuffer(),
  },
];

export async function generateSamples(outDir = OUT_DIR): Promise<SampleCase[]> {
  await fs.mkdir(outDir, { recursive: true });
  const cases: SampleCase[] = [];
  for (const [id, values] of Object.entries(VEHICLES)) {
    const png = await sharp(Buffer.from(svg(W, vehiclePage(values)))).png().toBuffer();
    for (const v of VARIANTS) {
      const file = `muster-${id}-${v.name}.jpg`;
      await fs.writeFile(path.join(outDir, file), await v.apply(sharp(png), W));
      cases.push({ id, file, variant: v.name, expected: values, holderVisible: false });
    }
  }
  // Both pages side by side (holder data visible) – checks holder detection and masking
  const both = await sharp(Buffer.from(svg(2 * W, holderPage(0) + vehiclePage(VEHICLES.a, W))))
    .jpeg({ quality: 88 })
    .toBuffer();
  await fs.writeFile(path.join(outDir, "muster-a-both-pages.jpg"), both);
  cases.push({ id: "a", file: "muster-a-both-pages.jpg", variant: "both-pages", expected: VEHICLES.a, holderVisible: true });

  await fs.writeFile(path.join(outDir, "cases.json"), JSON.stringify({ cases }, null, 2));
  return cases;
}

if (process.argv[1] && path.resolve(process.argv[1]) === path.resolve(__filename)) {
  generateSamples().then((cases) => console.log(`${cases.length} Muster-Bilder in ${path.relative(process.cwd(), OUT_DIR)}/`));
}
