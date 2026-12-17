import { cn } from "@/lib/utils";

/*
 * Faithful-looking replica of the Swiss vehicle registration document layout
 * (two pages, four-language labels, numbered fields, margin letters A–G).
 * Sample values only, marked as a sample, and no official emblems or stamps.
 * Sizes use container units, so the paper scales to any width.
 */

/** Printed field labels in German, French, Italian and Romansh. */
const L: Record<string, [string, string, string, string]> = {
  "15": ["Schild", "Plaque", "Targa", "Numer"],
  "17": ["Bes. Verwendung", "Usage spécial", "Uso speciale", "Diever spezial"],
  "19": ["Art des Fahrzeugs", "Genre de véhicule", "Genere di veicolo", "Gener dal vehichel"],
  "21": ["Marke und Typ", "Marque et type", "Marca e tipo", "Marca e tip"],
  "23": ["Fahrgestell-Nr.", "Châssis no", "Telaio n.", "Schassis nr."],
  "25": ["Karosserie", "Carrosserie", "Carrozzeria", "Carossaria"],
  "26": ["Farbe", "Couleur", "Colore", "Colur"],
  "27": ["Plätze: Total", "Places: Total", "Posti: Totale", "Plazs: Total"],
  "30": ["Leergewicht", "Poids à vide", "Peso a vuoto", "Paisa da vid"],
  "18": ["Stammnummer", "N° matricule", "N. di matricola", "Nr. da matricla"],
  "32": ["Nutz-/Sattellast", "Charge utile/sellette", "Carico utile/sella", "Chargia utila/sella"],
  "24": ["Typengenehmigung", "Réception par type", "Approvazione del tipo", "Approvaziun dal tip"],
  "33": ["Gesamtgewicht", "Poids total", "Peso totale", "Paisa totala"],
  "37": ["Hubraum", "Cylindrée", "Cilindrata", "Cilindrada"],
  "35": ["Gewicht des Zuges", "Poids de l'ensemble", "Peso del convoglio", "Paisa cumposiziun"],
  "76": ["Leistung", "Puissance", "Potenza", "Prestaziun"],
  "31": ["Anhängelast", "Poids remorquable", "Carico rimorchiato", "Chargia annexa"],
  "78": ["Leergewicht", "poids à vide", "peso a vuoto", "paisa da vid"],
  "55": ["Dachlast", "Charge sur le toit", "Carico sul tetto", "Chargia sin il tetg"],
  "36": ["1. Inverkehrsetzung", "1re mise en circulation", "1a messa in circolazione", "1. entrada en circulaziun"],
  "72": ["Emissionscode", "Code émissions", "Codice emissioni", "Code d'emissiuns"],
  "39": ["Prüfungen", "Expertises", "Perizie", "Examinaziuns"],
  "07": ["Geburtsdatum", "Date de naissance", "Data di nascita", "Data da nasch."],
  "08": ["Heimatstaat", "Pays d'origine", "Paese d'origine", "Stadi d'origin"],
  "09": ["Versicherung", "Assurance", "Assicurazione", "Assicuranza"],
};
const UNIT: Record<string, string> = { "30": "kg", "32": "kg", "33": "kg", "35": "kg", "31": "kg", "55": "kg", "37": "cm³", "76": "kW" };
const LETTER: Record<string, string> = { "15": "A", "36": "B", "21": "D", "23": "E", "33": "F", "30": "G" };
const CODE: Record<string, string> = { "19": "01", "25": "163" };

/** Light mottled paper (inline SVG noise; allowed by the CSP as a data: image). */
const PAPER = {
  backgroundColor: "#ebead2",
  backgroundImage: [
    "url(\"data:image/svg+xml;utf8,<svg xmlns='http://www.w3.org/2000/svg' width='220' height='220'><filter id='n'><feTurbulence type='fractalNoise' baseFrequency='.85' numOctaves='3' stitchTiles='stitch'/><feColorMatrix values='0 0 0 0 .35 0 0 0 0 .34 0 0 0 0 .22 0 0 0 .09 0'/></filter><rect width='100%' height='100%' filter='url(%23n)'/></svg>\")",
    "radial-gradient(120% 80% at 15% 10%, rgb(255 255 255 / 0.55), transparent 55%)",
    "radial-gradient(90% 70% at 85% 90%, rgb(150 145 95 / 0.12), transparent 60%)",
  ].join(","),
} as const;

export type PaperProps = {
  values: Record<string, string>;
  pages?: "vehicle" | "both";
  watermark: string;
  selected?: string | null;
  onSelect?: (nr: string) => void;
  /** Accessible name per field when interactive, e.g. "Feld 18: Stammnummer". */
  fieldName?: (nr: string) => string;
  holderTitle?: string;
  vehicleTitle?: string;
  className?: string;
};

export function RegistrationPaper({ pages = "both", className, ...rest }: PaperProps) {
  return (
    <div className={cn("grid gap-[1.2%]", pages === "both" ? "grid-cols-1 sm:grid-cols-2" : "grid-cols-1", className)}>
      {pages === "both" && <HolderPage {...rest} />}
      <VehiclePage {...rest} />
    </div>
  );
}

type Ctx = Omit<PaperProps, "pages" | "className">;

function Cell({ nr, ctx, className, children }: { nr: string; ctx: Ctx; className?: string; children: React.ReactNode }) {
  const active = ctx.selected === nr;
  const cls = cn(
    "relative flex min-w-0 text-left transition-colors",
    active && "bg-brand-500/18 shadow-[inset_0_0_0_0.35cqw_var(--color-brand-600)]",
    ctx.onSelect && !active && "hover:bg-brand-500/8",
    className,
  );
  if (!ctx.onSelect) return <div className={cls}>{children}</div>;
  return (
    <button type="button" className={cls} aria-pressed={active} aria-label={ctx.fieldName?.(nr)} onClick={() => ctx.onSelect?.(nr)}>
      {children}
    </button>
  );
}

function Labels({ nr, prefix }: { nr: string; prefix?: string }) {
  const l = L[nr];
  return (
    <span className="flex min-w-0 items-center gap-[0.8cqw]">
      <span className="w-[3cqw] shrink-0 text-[1.9cqw] text-[#2f2e27]">{nr}</span>
      {prefix && <span className="shrink-0 text-[1.5cqw] text-[#2f2e27]">{prefix}</span>}
      <span className={cn("min-w-0 leading-[1.08] tracking-[-0.01em] text-[#3a392f]", l?.some((x) => x.length > 21) ? "text-[1.15cqw]" : "text-[1.3cqw]")}>
        {l?.map((x) => (
          <span key={x} className="block truncate">
            {x}
          </span>
        ))}
      </span>
    </span>
  );
}

const value = "min-w-0 truncate text-[3.1cqw] leading-none text-[#141410] [font-family:Arial,Helvetica,sans-serif]";
const line = "border-[#4b4a3f]/55";

function Row({ children, className }: { children: React.ReactNode; className?: string }) {
  return <div className={cn("relative flex min-h-[7.4cqw] flex-1 border-b", line, className)}>{children}</div>;
}

function Full({ nr, ctx, extra, open }: { nr: string; ctx: Ctx; extra?: React.ReactNode; open?: boolean }) {
  return (
    <Row>
      <Cell nr={nr} ctx={ctx} className="flex-1 items-stretch">
        <span className={cn("flex w-[19.1cqw] shrink-0 items-center px-[0.8cqw]", !open && "border-r", line)}>
          <Labels nr={nr} />
        </span>
        <span className="flex min-w-0 flex-1 items-center px-[2.4cqw]">
          <span className={value}>{ctx.values[nr]}</span>
        </span>
        {CODE[nr] && (
          <span className={cn("flex w-[11.6cqw] shrink-0 flex-col items-center justify-center border-l", line)}>
            <span className="text-[1.45cqw] text-[#3a392f]">Code</span>
            <span className={cn(value, "mt-[0.6cqw] text-[2.8cqw]")}>{CODE[nr]}</span>
          </span>
        )}
        {extra}
      </Cell>
      {LETTER[nr] && <Margin letter={LETTER[nr]} />}
    </Row>
  );
}

function Half({ nr, ctx, right }: { nr: string; ctx: Ctx; right?: boolean }) {
  const v = ctx.values[nr];
  const seats = nr === "27" ? /^(\d+)\s*\/\s*(\d+)$/.exec(v ?? "") : null;
  return (
    <>
      <Cell nr={nr} ctx={ctx} className={cn("items-stretch", right ? "flex-1" : cn("w-[54.45%] border-r", line))}>
        <span className={cn("relative flex shrink-0 items-center border-r px-[0.8cqw]", right ? "w-[18.25cqw]" : "w-[19.1cqw]", line)}>
          <Labels nr={nr} prefix={nr === "78" ? "kW/kg" : undefined} />
          {UNIT[nr] && <span className="absolute right-[0.6cqw] bottom-[1cqw] text-[1.3cqw] text-[#3a392f]">{UNIT[nr]}</span>}
        </span>
        <span className={cn("flex min-w-0 flex-1 items-center px-[1.8cqw]", UNIT[nr] ? "justify-end" : "justify-start")}>
          {seats ? (
            <span className="flex items-center gap-[1.6cqw]">
              <span className={value}>{seats[1]}</span>
              <span className="text-[4.6cqw] leading-none font-extralight text-[#3a392f]">(</span>
              <span className={value}>{seats[2]}</span>
              <span className="text-[1.3cqw] leading-[1.08] text-[#3a392f]">
                vorne)
                <br />
                avant)
                <br />
                anteriori)
                <br />
                davant)
              </span>
            </span>
          ) : (
            <span className={value}>{v}</span>
          )}
        </span>
      </Cell>
      {right && LETTER[nr] && <Margin letter={LETTER[nr]} side="right" />}
    </>
  );
}

function Pair({ a, b, ctx }: { a: string; b: string; ctx: Ctx }) {
  return (
    <Row>
      <Half nr={a} ctx={ctx} />
      <Half nr={b} ctx={ctx} right />
      {LETTER[a] && <Margin letter={LETTER[a]} />}
    </Row>
  );
}

function Margin({ letter, side = "left" }: { letter: string; side?: "left" | "right" }) {
  return (
    <span
      aria-hidden="true"
      className={cn(
        "absolute top-1/2 -translate-y-1/2 text-[2.3cqw] font-bold text-[#23221c] [font-family:Arial,Helvetica,sans-serif]",
        side === "left" ? "-left-[4cqw]" : "-right-[4cqw]",
      )}
    >
      {letter}
    </span>
  );
}

function Sheet({ label, children }: { label?: string; children: React.ReactNode }) {
  return (
    <section
      aria-label={label}
      className="@container relative aspect-[1/1.415] overflow-hidden rounded-[0.6%/0.42%] shadow-[0_1px_2px_rgb(30_28_10/0.18),0_18px_40px_-18px_rgb(30_28_10/0.45)]"
      style={PAPER}
    >
      {children}
    </section>
  );
}

function Watermark({ text }: { text: string }) {
  return (
    <span
      aria-hidden="true"
      className="pointer-events-none absolute inset-0 flex items-center justify-center text-[17cqw] font-black tracking-[0.1em] text-red-600/14 select-none [transform:rotate(-28deg)]"
    >
      {text}
    </span>
  );
}

function VehiclePage(ctx: Ctx) {
  return (
    <Sheet label={ctx.vehicleTitle}>
      <div className="absolute inset-y-[5.8cqw] right-[5cqw] left-[5cqw] flex flex-col border-t border-l border-r border-[#4b4a3f]/55 [font-family:Arial,Helvetica,sans-serif]">
        <Full nr="15" ctx={ctx} open extra={<span className={cn(value, "absolute top-1/2 right-[2.4cqw] -translate-y-1/2")}>weiss</span>} />
        <Full nr="17" ctx={ctx} />
        <Full nr="19" ctx={ctx} />
        <Full nr="21" ctx={ctx} />
        <Full nr="23" ctx={ctx} />
        <Full nr="25" ctx={ctx} />
        <Full nr="26" ctx={ctx} />
        <Pair a="27" b="30" ctx={ctx} />
        <Pair a="18" b="32" ctx={ctx} />
        <Pair a="24" b="33" ctx={ctx} />
        <Pair a="37" b="35" ctx={ctx} />
        <Pair a="76" b="31" ctx={ctx} />
        <Pair a="78" b="55" ctx={ctx} />
        <Pair a="36" b="72" ctx={ctx} />
        <Row>
          <Cell nr="38" ctx={ctx} className="flex-1 items-center pr-[0.8cqw] pl-[0.5cqw]">
            <span className="w-[2.6cqw] shrink-0 self-end pb-[1cqw] text-[1.5cqw] text-[#2f2e27]">38</span>
            <span className={cn(value, "ml-[1.6cqw]")}>{ctx.values["38"]}</span>
          </Cell>
        </Row>
        <Row className="flex-[1.66]">
          <Cell nr="39" ctx={ctx} className="flex-1 items-stretch">
            <span className="flex w-[19.1cqw] shrink-0 items-center px-[0.8cqw]">
              <Labels nr="39" />
            </span>
            <span className="flex min-w-0 flex-1 items-center px-[2.4cqw]">
              <span className={value}>{ctx.values["39"]}</span>
            </span>
          </Cell>
        </Row>
      </div>
      <Watermark text={ctx.watermark} />
    </Sheet>
  );
}

function HolderPage(ctx: Ctx) {
  const holder = (ctx.values["01-06"] ?? "").split("\n");
  return (
    <Sheet label={ctx.holderTitle}>
      <div className="absolute inset-y-[5.8cqw] right-[3cqw] left-[5cqw] flex flex-col [font-family:Arial,Helvetica,sans-serif]">
        <div className={cn("flex h-[38cqw] border", line)}>
          <span aria-hidden="true" className="absolute top-[20cqw] -left-[4cqw] text-[2.3cqw] font-bold text-[#23221c]">
            C
          </span>
          <span className={cn("flex w-[6cqw] shrink-0 items-center justify-center border-r", line)}>
            <span className="-rotate-90 text-[1.45cqw] leading-[1.1] whitespace-nowrap text-[#3a392f]">
              Halter · Détenteur
              <br />
              Detentore · Possessur
            </span>
          </span>
          <Cell nr="01-06" ctx={ctx} className="flex-1 items-stretch">
            <span className={cn("flex w-[24cqw] shrink-0 flex-col justify-between border-r px-[1cqw] py-[1.2cqw]", line)}>
              <span className="text-[1.9cqw] text-[#2f2e27]">01–06</span>
              {[
                ["Name, Vornamen", "Wohnort"],
                ["Nom, prénoms", "Domicile"],
                ["Cognome, nomi", "Domicilio"],
                ["Num, prenums", "Domicil"],
              ].map(([a, b]) => (
                <span key={a} className="text-[1.45cqw] leading-[1.08] text-[#3a392f]">
                  {a}
                  <br />
                  {b}
                </span>
              ))}
            </span>
            <span className="flex min-w-0 flex-1 flex-col justify-center gap-[1.6cqw] px-[3cqw]">
              {holder.map((h) => (
                <span key={h} className={value}>
                  {h}
                </span>
              ))}
            </span>
          </Cell>
        </div>
        <div className={cn("flex h-[9cqw] border-x border-b", line)}>
          <Cell nr="07" ctx={ctx} className={cn("w-[62%] items-stretch border-r", line)}>
            <span className={cn("flex w-[24cqw] shrink-0 items-center border-r px-[0.8cqw]", line)}>
              <Labels nr="07" />
            </span>
            <span className="flex flex-1 items-center px-[2cqw]">
              <span className={value}>{ctx.values["07"]}</span>
            </span>
          </Cell>
          <Cell nr="08" ctx={ctx} className="flex-1 items-stretch">
            <span className="flex w-[19cqw] shrink-0 items-center px-[0.8cqw]">
              <Labels nr="08" />
            </span>
            <span className="flex flex-1 items-center">
              <span className={value}>{ctx.values["08"]}</span>
            </span>
          </Cell>
        </div>
        <div className={cn("flex h-[11cqw] border-x border-b", line)}>
          <Cell nr="09" ctx={ctx} className="flex-1 items-stretch">
            <span className={cn("flex w-[30cqw] shrink-0 items-center border-r px-[0.8cqw]", line)}>
              <Labels nr="09" />
            </span>
            <span className="flex flex-1 items-center px-[3cqw]">
              <span className={value}>{ctx.values["09"]}</span>
            </span>
          </Cell>
        </div>
        <div className={cn("flex flex-1 flex-col border-x border-b", line)}>
          {[
            ["13", ["Kantonale Vermerke", "Annotations cantonales", "Annotazioni cantonali", "Annotaziuns chantunalas"]],
            ["14", ["Verfügungen der Behörde", "Décisions de l'autorité", "Decisioni dell'autorità", "Disposiziuns da l'autoritad"]],
          ].map(([nr, labels]) => (
            <Cell key={nr as string} nr={nr as string} ctx={ctx} className="items-center gap-[1cqw] px-[0.8cqw] pt-[1cqw]">
              <span className="w-[3cqw] shrink-0 text-[1.9cqw] text-[#2f2e27]">{nr as string}</span>
              <span className="grid flex-1 grid-cols-4 gap-[1cqw]">
                {(labels as string[]).map((x) => (
                  <span key={x} className="truncate text-[1.45cqw] text-[#3a392f] underline underline-offset-[0.4cqw]">
                    {x}
                  </span>
                ))}
              </span>
            </Cell>
          ))}
          <span className={cn("mx-[0.8cqw] mt-[5cqw] border-b", line)} />
        </div>
      </div>
      <Watermark text={ctx.watermark} />
    </Sheet>
  );
}
