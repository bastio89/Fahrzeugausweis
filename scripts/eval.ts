/**
 * Misst die Erkennungsqualität des konfigurierten KI-Anbieters.
 *
 *   npm run eval                       # Muster-Ausweise + eval/private (falls vorhanden)
 *   npm run eval -- --set samples      # nur Muster-Ausweise
 *   npm run eval -- --set private      # nur echte Fotos aus eval/private/
 *   npm run eval -- --limit 5 --variant clean
 *
 * Ergebnis: Genauigkeit pro Feld und pro Dokument, Kosten, Dauer.
 * Der Bericht landet in eval/results/ (nicht im Git).
 */
import fs from "node:fs/promises";
import path from "node:path";
import { loadEnvConfig } from "@next/env";
import { normalizeImage } from "../src/lib/images";
import { FIELD_KEYS } from "../src/lib/registration/validation";
import { scanCostUsd } from "../src/lib/scan/cost";
import { MockProvider } from "../src/lib/scan/mock-provider";
import { OpenAiCompatibleProvider, openAiConfigFromEnv } from "../src/lib/scan/openai-provider";
import type { ExtractionProvider } from "../src/lib/scan/provider";
import { reviewIssues, reviewValues } from "../src/lib/scan/review";
import { generateSamples, type SampleCase } from "./generate-samples";

loadEnvConfig(process.cwd());

const LOW_CONFIDENCE = 0.8;
const ROOT = path.join(process.cwd(), "eval");

type EvalCase = { set: "samples" | "private"; file: string; absPath: string; variant: string; expected: Record<string, string>; holderVisible?: boolean };
type FieldOutcome = "correct" | "wrong" | "missed" | "extra" | "empty";

function arg(name: string) {
  const i = process.argv.indexOf(`--${name}`);
  return i > -1 ? process.argv[i + 1] : undefined;
}

async function exists(p: string) {
  return fs
    .access(p)
    .then(() => true)
    .catch(() => false);
}

async function loadCases(set: string): Promise<EvalCase[]> {
  const cases: EvalCase[] = [];
  if (set === "all" || set === "samples") {
    const file = path.join(ROOT, "samples", "cases.json");
    const samples: SampleCase[] = (await exists(file)) ? JSON.parse(await fs.readFile(file, "utf8")).cases : await generateSamples();
    for (const c of samples) {
      cases.push({ set: "samples", file: c.file, absPath: path.join(ROOT, "samples", c.file), variant: c.variant, expected: c.expected, holderVisible: c.holderVisible });
    }
  }
  if (set === "all" || set === "private") {
    const file = path.join(ROOT, "private", "cases.json");
    if (await exists(file)) {
      const priv: { cases: { file: string; expected: Record<string, string>; holderVisible?: boolean }[] } = JSON.parse(await fs.readFile(file, "utf8"));
      for (const c of priv.cases) {
        cases.push({ set: "private", file: c.file, absPath: path.join(ROOT, "private", c.file), variant: "real", expected: c.expected, holderVisible: c.holderVisible });
      }
    } else if (set === "private") {
      console.error("eval/private/cases.json fehlt – siehe eval/README.md");
      process.exit(1);
    }
  }
  return cases;
}

function provider(): ExtractionProvider {
  return process.env.AI_PROVIDER === "openai" ? new OpenAiCompatibleProvider(openAiConfigFromEnv()) : new MockProvider();
}

const pct = (a: number, b: number) => (b === 0 ? "–" : `${((a / b) * 100).toFixed(1)} %`);

async function main() {
  const set = arg("set") ?? "all";
  const variant = arg("variant");
  const limit = Number(arg("limit") ?? Infinity);
  const cases = (await loadCases(set)).filter((c) => !variant || c.variant === variant).slice(0, limit);
  const p = provider();
  console.log(`Anbieter: ${p.name} · Modell: ${p.model} · ${cases.length} Bilder\n`);

  const fields = Object.keys(FIELD_KEYS);
  const perField: Record<string, Record<FieldOutcome, number> & { flaggedWrong: number }> = Object.fromEntries(
    fields.map((nr) => [nr, { correct: 0, wrong: 0, missed: 0, extra: 0, empty: 0, flaggedWrong: 0 }]),
  );
  const results: unknown[] = [];
  let docsPerfect = 0;
  let totalCost = 0;
  let costKnown = false;
  let totalMs = 0;
  let failures = 0;
  let holderChecks = 0;
  let holderCorrect = 0;

  for (const c of cases) {
    const input = await normalizeImage(await fs.readFile(c.absPath), {
      maxEdge: Number(process.env.AI_MAX_IMAGE_EDGE ?? 2048),
      format: "jpeg",
      quality: 88,
    });
    const started = Date.now();
    try {
      const run = await p.extract({ image: input.body, mimeType: input.contentType, includeHolder: false });
      const ms = Date.now() - started;
      totalMs += ms;
      const cost = scanCostUsd(run.usage);
      if (cost !== null) {
        totalCost += cost;
        costKnown = true;
      }
      const raw = Object.fromEntries(Object.entries(run.result.fields).map(([nr, r]) => [nr, r.text]));
      const got = reviewValues(raw);
      const want = reviewValues(c.expected);
      const issues = reviewIssues(raw);
      const diffs: Record<string, { expected: string; got: string; confidence: number }> = {};
      for (const nr of fields) {
        const e = want[nr] ?? "";
        const g = got[nr] ?? "";
        const conf = run.result.fields[nr]?.confidence ?? 0;
        const outcome: FieldOutcome = !e && !g ? "empty" : e === g ? "correct" : !g ? "missed" : !e ? "extra" : "wrong";
        perField[nr][outcome]++;
        if (outcome !== "correct" && outcome !== "empty") {
          diffs[nr] = { expected: e, got: g, confidence: conf };
          // Would the review form have pointed the user to this error?
          if (conf < LOW_CONFIDENCE || issues.some((i) => i.field === nr)) perField[nr].flaggedWrong++;
        }
      }
      if (c.holderVisible !== undefined) {
        holderChecks++;
        if (run.result.holderDataVisible === c.holderVisible) holderCorrect++;
      }
      const perfect = Object.keys(diffs).length === 0 && run.result.isRegistrationDocument;
      if (perfect) docsPerfect++;
      console.log(`${perfect ? "✓" : "✗"} ${c.set}/${c.file} · ${ms} ms${Object.keys(diffs).length ? ` · Abweichungen: ${Object.keys(diffs).join(", ")}` : ""}`);
      results.push({ set: c.set, file: c.file, variant: c.variant, ms, attempts: run.attempts, usage: run.usage, cost, isDocument: run.result.isRegistrationDocument, holderDataVisible: run.result.holderDataVisible, diffs });
    } catch (err) {
      failures++;
      console.log(`! ${c.set}/${c.file} · Fehler: ${err instanceof Error ? err.message : String(err)}`);
      results.push({ set: c.set, file: c.file, variant: c.variant, error: err instanceof Error ? err.message : String(err) });
    }
  }

  console.log("\nFeld  korrekt  falsch  fehlt  zuviel  Genauigkeit  Fehler markiert");
  let allCorrect = 0;
  let allRelevant = 0;
  for (const nr of fields) {
    const f = perField[nr];
    const relevant = f.correct + f.wrong + f.missed + f.extra;
    allCorrect += f.correct;
    allRelevant += relevant;
    const errors = f.wrong + f.missed + f.extra;
    console.log(
      `${nr.padEnd(5)} ${String(f.correct).padStart(7)} ${String(f.wrong).padStart(7)} ${String(f.missed).padStart(6)} ${String(f.extra).padStart(7)}  ${pct(f.correct, relevant).padStart(11)}  ${errors ? pct(f.flaggedWrong, errors) : "–"}`,
    );
  }
  const done = cases.length - failures;
  console.log(`\nFelder gesamt: ${pct(allCorrect, allRelevant)} korrekt`);
  console.log(`Dokumente ohne Fehler: ${docsPerfect} von ${done} (${pct(docsPerfect, done)})`);
  if (holderChecks) console.log(`Halterdaten richtig erkannt (sichtbar ja/nein): ${holderCorrect} von ${holderChecks}`);
  console.log(`Fehlgeschlagen: ${failures}`);
  console.log(`Dauer: Ø ${done ? Math.round(totalMs / done) : 0} ms`);
  console.log(`Kosten: ${costKnown ? `${totalCost.toFixed(4)} USD gesamt, Ø ${(totalCost / Math.max(done, 1)).toFixed(5)} USD` : "unbekannt (Preise in AI_PRICE_* setzen)"}`);

  await fs.mkdir(path.join(ROOT, "results"), { recursive: true });
  const out = path.join(ROOT, "results", `${new Date().toISOString().replace(/[:.]/g, "-")}.json`);
  await fs.writeFile(out, JSON.stringify({ provider: p.name, model: p.model, perField, docsPerfect, total: cases.length, failures, totalCost: costKnown ? totalCost : null, results }, null, 2));
  console.log(`\nBericht: ${path.relative(process.cwd(), out)}`);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
