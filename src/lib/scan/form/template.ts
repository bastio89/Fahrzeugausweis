/**
 * Vorlage der Fahrzeugseite des Schweizer Fahrzeugausweises (Seite 3, rechte
 * Hälfte des aufgeklappten Ausweises).
 *
 * Koordinaten in Vorlagen-Einheiten: Der äussere Rahmen der Tabelle ist
 * 1000 breit und 1443 hoch, Ursprung oben links. Vermessen an zwei echten
 * Ausweisen (Scan und Handyfoto), die bis auf wenige Einheiten übereinstimmen.
 *
 * - Anker: gedruckte Wörter der viersprachigen Feldbezeichnungen (Mitte des
 *   Wortes). Die Texterkennung findet sie im Foto; daraus ergibt sich die Lage
 *   der Vorlage im Bild.
 * - Zellen: wo der Wert eines Feldes steht. Wo ein Rand eine gedruckte Linie
 *   ist, wird er im Foto nachgeführt (`snap`).
 */
export type Anchor = { text: string; x: number; y: number };

export type CellKind =
  | "plate"
  | "text"
  | "vin"
  | "stammnummer"
  | "typeApproval"
  | "seats"
  | "int"
  | "decimal"
  | "date"
  | "placeDate"
  | "inspection"
  | "emission";

export type Cell = {
  x0: number;
  y0: number;
  x1: number;
  y1: number;
  kind: CellKind;
  /** Ränder, die eine gedruckte Linie sind und im Foto gesucht werden. */
  snap: { top: boolean; bottom: boolean; left: boolean; right: boolean };
};

export const TEMPLATE_WIDTH = 1000;
export const TEMPLATE_HEIGHT = 1443;

/** Obere Kanten der 16 Tabellenzeilen und die Unterkante des Rahmens. */
export const ROWS = [0, 85, 172, 258.5, 345, 432, 518, 605.5, 692.5, 778, 866, 951.5, 1038.5, 1125.5, 1211.5, 1299, 1443] as const;

/** Senkrechte Linien: Bezeichnung | Wert links, Mitte, Bezeichnung | Wert rechts, Code-Kästchen. */
const LEFT = 212;
const MID = 544.5;
const RIGHT = 747.3;
const CODE = 870.8;
const END = 1000;

const all = { top: true, bottom: true, left: true, right: true };
const row = (i: number) => ({ y0: ROWS[i], y1: ROWS[i + 1] });

export const CELLS: Record<string, Cell> = {
  "15": { x0: 165, x1: 720, ...row(0), kind: "plate", snap: { top: true, bottom: true, left: false, right: false } },
  "17": { x0: LEFT, x1: END, ...row(1), kind: "text", snap: all },
  "19": { x0: LEFT, x1: CODE, ...row(2), kind: "text", snap: all },
  "21": { x0: LEFT, x1: END, ...row(3), kind: "text", snap: all },
  "23": { x0: LEFT, x1: END, ...row(4), kind: "vin", snap: all },
  "25": { x0: LEFT, x1: CODE, ...row(5), kind: "text", snap: all },
  "26": { x0: LEFT, x1: END, ...row(6), kind: "text", snap: all },
  // Plätze: «5 { 2 vorne)»: Gesamtzahl, Klammer, davon vorne; rechts davon nur Bezeichnungen
  "27": { x0: LEFT, x1: 440, ...row(7), kind: "seats", snap: { top: true, bottom: true, left: true, right: false } },
  "30": { x0: RIGHT, x1: END, ...row(7), kind: "int", snap: all },
  "18": { x0: LEFT, x1: MID, ...row(8), kind: "stammnummer", snap: all },
  "32": { x0: RIGHT, x1: END, ...row(8), kind: "int", snap: all },
  "24": { x0: LEFT, x1: MID, ...row(9), kind: "typeApproval", snap: all },
  "33": { x0: RIGHT, x1: END, ...row(9), kind: "int", snap: all },
  "37": { x0: LEFT, x1: MID, ...row(10), kind: "int", snap: all },
  "35": { x0: RIGHT, x1: END, ...row(10), kind: "int", snap: all },
  "76": { x0: LEFT, x1: MID, ...row(11), kind: "decimal", snap: all },
  "31": { x0: RIGHT, x1: END, ...row(11), kind: "int", snap: all },
  "78": { x0: LEFT, x1: MID, ...row(12), kind: "decimal", snap: all },
  "55": { x0: RIGHT, x1: END, ...row(12), kind: "int", snap: all },
  "36": { x0: LEFT, x1: MID, ...row(13), kind: "date", snap: all },
  "72": { x0: RIGHT, x1: END, ...row(13), kind: "emission", snap: all },
  // Ort und Datum der Ausstellung; rechts davon steht bei neueren Ausweisen ein Strichcode
  "38": { x0: 35, x1: 590, ...row(14), kind: "placeDate", snap: { top: true, bottom: true, left: false, right: false } },
  // Letzte Prüfung «10.06.2024 / ZH»; rechts davon kann ein Stempel stehen
  "39": { x0: 175, x1: 560, y0: ROWS[15], y1: 1420, kind: "inspection", snap: { top: true, bottom: false, left: false, right: false } },
};

/**
 * Anker: Wörter der Feldbezeichnungen mit ihrer Mitte in der Vorlage.
 * Wörter, die mehrfach vorkommen («Code», «Peso», «Chargia» …), stehen mehrfach;
 * die Ausrichtung wählt die passende Stelle.
 */
export const ANCHORS: Anchor[] = [
  // 15 Schild
  { text: "Schild", x: 56, y: 13 },
  { text: "Plaque", x: 60, y: 35 },
  { text: "Targa", x: 55, y: 55 },
  { text: "Numer", x: 59, y: 73 },
  // 17 Besondere Verwendung
  { text: "Verwendung", x: 124, y: 102 },
  { text: "Usage", x: 60, y: 121 },
  { text: "spécial", x: 120, y: 121 },
  { text: "speciale", x: 103, y: 140 },
  { text: "Diever", x: 59, y: 158 },
  { text: "spezial", x: 120, y: 158 },
  // 19 Art des Fahrzeugs
  { text: "Fahrzeugs", x: 138, y: 185 },
  { text: "Genre", x: 58, y: 206 },
  { text: "véhicule", x: 146, y: 203 },
  { text: "Genere", x: 63, y: 225 },
  { text: "veicolo", x: 147, y: 225 },
  { text: "Gener", x: 58, y: 245 },
  { text: "vehichel", x: 150, y: 244 },
  { text: "Code", x: 937, y: 185 },
  // 21 Marke und Typ
  { text: "Marke", x: 57, y: 271 },
  { text: "Marque", x: 69, y: 293 },
  { text: "type", x: 136, y: 293 },
  { text: "tipo", x: 119, y: 313 },
  // 23 Fahrgestellnummer
  { text: "Fahrgestell-Nr.", x: 91, y: 359 },
  { text: "Châssis", x: 71, y: 376 },
  { text: "Schassis", x: 69, y: 416 },
  // 25 Karosserie
  { text: "Karosserie", x: 76, y: 445 },
  { text: "Carrosserie", x: 79, y: 464 },
  { text: "Carrozzeria", x: 79, y: 485 },
  { text: "Carossaria", x: 76, y: 504 },
  { text: "Code", x: 943, y: 446 },
  // 26 Farbe
  { text: "Farbe", x: 56, y: 531 },
  { text: "Couleur", x: 63, y: 550 },
  { text: "Colore", x: 56, y: 569 },
  { text: "Colur", x: 53, y: 591 },
  // 27 Plätze
  { text: "Plätze", x: 53, y: 616 },
  { text: "Places", x: 52, y: 639 },
  { text: "Posti", x: 47, y: 656 },
  { text: "Plazs", x: 50, y: 678 },
  { text: "Totale", x: 171, y: 658 },
  { text: "vorne", x: 459, y: 622 },
  { text: "avant", x: 462, y: 641 },
  { text: "anteriori", x: 476, y: 663 },
  { text: "davant", x: 467, y: 680 },
  // 30 Leergewicht
  { text: "Leergewicht", x: 622, y: 623 },
  { text: "Poids", x: 597, y: 642 },
  { text: "vide", x: 656, y: 643 },
  { text: "Peso", x: 595, y: 662 },
  { text: "vuoto", x: 658, y: 663 },
  { text: "Paisa", x: 598, y: 681 },
  // 18 Stammnummer
  { text: "Stammnummer", x: 93, y: 707 },
  { text: "matricule", x: 94, y: 726 },
  { text: "matricola", x: 107, y: 745 },
  { text: "matricla", x: 118, y: 764 },
  // 32 Nutz-/Sattellast
  { text: "Nutz-/Sattellast", x: 637, y: 714 },
  { text: "Carico", x: 601, y: 749 },
  { text: "utile/sella", x: 673, y: 747 },
  { text: "Chargia", x: 606, y: 773 },
  { text: "utila/sella", x: 681, y: 769 },
  // 24 Typengenehmigung
  { text: "Approvazione", x: 86, y: 828 },
  { text: "Approvaziun", x: 82, y: 848 },
  // 33 Gesamtgewicht
  { text: "Gesamtgewicht", x: 637, y: 798 },
  { text: "Poids", x: 598, y: 817 },
  { text: "total", x: 642, y: 819 },
  { text: "Peso", x: 596, y: 835 },
  { text: "totale", x: 643, y: 836 },
  { text: "Paisa", x: 598, y: 855 },
  { text: "totala", x: 646, y: 856 },
  // 37 Hubraum
  { text: "Hubraum", x: 69, y: 874 },
  { text: "Cylindrée", x: 70, y: 894 },
  { text: "Cilindrata", x: 71, y: 913 },
  { text: "Cilindrada", x: 77, y: 934 },
  // 35 Gewicht des Zuges
  { text: "Gewicht", x: 607, y: 886 },
  { text: "Zuges", x: 702, y: 885 },
  { text: "l'ensemble", x: 681, y: 900 },
  { text: "Peso", x: 595, y: 921 },
  { text: "convoglio", x: 680, y: 918 },
  { text: "Paisa", x: 598, y: 941 },
  { text: "cumposiziun", x: 673, y: 945 },
  // 76 Leistung
  { text: "Leistung", x: 64, y: 965 },
  { text: "Puissance", x: 75, y: 984 },
  { text: "Potenza", x: 66, y: 1003 },
  { text: "Prestaziun", x: 76, y: 1023 },
  // 31 Anhängelast
  { text: "Anhängelast", x: 625, y: 970 },
  { text: "Poids", x: 598, y: 989 },
  { text: "remorquable", x: 670, y: 991 },
  { text: "Carico", x: 605, y: 1010 },
  { text: "rimorchiato", x: 675, y: 1009 },
  { text: "Chargia", x: 610, y: 1028 },
  { text: "annexa", x: 670, y: 1030 },
  // 78 Leistungsgewicht
  { text: "Leergewicht", x: 153, y: 1054 },
  { text: "vide", x: 185, y: 1071 },
  { text: "vuoto", x: 185, y: 1091 },
  { text: "Peso", x: 123, y: 1094 },
  { text: "kW/kg", x: 56, y: 1081 },
  // 55 Dachlast
  { text: "Dachlast", x: 610, y: 1054 },
  { text: "Charge", x: 604, y: 1076 },
  { text: "toit", x: 697, y: 1075 },
  { text: "Carico", x: 601, y: 1093 },
  { text: "tetto", x: 674, y: 1094 },
  { text: "Chargia", x: 606, y: 1114 },
  { text: "tetg", x: 696, y: 1116 },
  // 36 Erste Inverkehrsetzung
  { text: "Inverkehrsetzung", x: 106, y: 1137 },
  { text: "mise", x: 74, y: 1158 },
  { text: "circulation", x: 160, y: 1154 },
  { text: "messa", x: 82, y: 1178 },
  { text: "circolazione", x: 165, y: 1174 },
  { text: "entrada", x: 77, y: 1193 },
  { text: "circulaziun", x: 171, y: 1193 },
  // 72 Emissionscode
  { text: "Emissionscode", x: 633, y: 1140 },
  { text: "Code", x: 595, y: 1159 },
  { text: "émissions", x: 659, y: 1159 },
  { text: "Codice", x: 609, y: 1177 },
  { text: "emissioni", x: 669, y: 1180 },
  { text: "Code", x: 600, y: 1197 },
  { text: "d'emissiuns", x: 670, y: 1199 },
  // 39 Prüfungen
  { text: "Prüfungen", x: 76, y: 1309 },
  { text: "Expertises", x: 77, y: 1333 },
  { text: "Perizie", x: 61, y: 1351 },
  { text: "Examinaziuns", x: 90, y: 1371 },
];
