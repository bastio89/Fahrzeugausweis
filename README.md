# Veholio – Dein Fahrzeugausweis, digital

Web-App für Fahrzeughalterinnen und -halter in der Schweiz: Fahrzeugausweis fotografieren, erkannte Felder prüfen, digitale Garage, Erinnerungen für MFK, Vignette, Reifen und Versicherung, Dokumente, Kosten und Tankbuch. Freemium mit Stripe-Abo. Sprachen: Deutsch, Französisch, Italienisch.

> Keine amtliche App. Der Fahrzeugausweis im Original muss weiterhin im Fahrzeug mitgeführt werden.

- Produkt- und Umsetzungsplan: [`docs/PLAN.md`](docs/PLAN.md), mit Umsetzungsstand und Abweichungen in Abschnitt 16
- Partnerangebote Autoversicherung (Affiliate), Plan: [`docs/AFFILIATE.md`](docs/AFFILIATE.md)
- Betrieb und Deployment: [`docs/DEPLOYMENT.md`](docs/DEPLOYMENT.md) (heute Vercel + Supabase)
- Geplanter Umzug auf den eigenen Hetzner-Server: [`docs/UMZUG-HETZNER.md`](docs/UMZUG-HETZNER.md)
- Erkennungsqualität messen: [`eval/README.md`](eval/README.md)

## Schnellstart (lokal, ohne externe Konten)

Voraussetzungen: Node.js 22, PostgreSQL 16 (oder Docker).

```bash
docker compose up -d          # Postgres, MinIO (S3) und Mailpit; alternativ eigenes Postgres
cp .env.example .env.local    # Standard: Mock-KI, lokaler Dateispeicher, E-Mails in der Konsole, Abo ohne Zahlung
npm install
npm run db:migrate
npm run db:seed               # optional: Demo-Konto demo@example.ch / demo-Passwort-2026
npm run dev                   # http://localhost:3000
```

In `.env.local` müssen mindestens `BETTER_AUTH_SECRET` und `DATA_ENCRYPTION_KEY` gesetzt sein (je `openssl rand -base64 32`).

Ohne Konfiguration läuft alles im Testmodus:

| Bereich | Testmodus | Produktiv |
|---|---|---|
| Texterkennung | Zuerst immer im Browser (Tesseract, ohne KI). Reicht das nicht: `AI_PROVIDER=mock` liefert die Werte von Muster «a» | `openai` + `AI_BASE_URL`, `AI_API_KEY`, `AI_MODEL` (eigener OpenAI-kompatibler Anbieter) oder `none` (ganz ohne KI) |
| Dateien | `STORAGE_DRIVER=local` (`.data/storage`) | `s3` (Supabase Storage Zürich, MinIO, AWS) |
| E-Mail | `EMAIL_DRIVER=console`: Tabelle `email_outbox` und Log | `smtp` |
| Abo | `BILLING_MODE=mock`: Plan wechselt ohne Zahlung | `beta` (alle haben Plus gratis, kein Verkauf) oder `stripe` (siehe `npm run stripe:setup`) |
| Web-Push | aus | `npm run vapid:generate` |
| Typendaten | `TYPE_DATA_SOURCE=astra` (Standard) ruft die Open-Data-Datei zur Typengenehmigung beim ASTRA ab. Ohne Internet: `mock` (Testdaten, so laufen die E2E-Tests) oder `off` | `astra` |
| Partnerangebote | aus (`OFFERS_ENABLED=false`). Zum Ausprobieren `OFFERS_ENABLED=true` und `OFFERS_CAR_INSURANCE_PARTNER=mock` | erst mit Partnervertrag, siehe [docs/AFFILIATE.md](docs/AFFILIATE.md) |

E-Mails im Testmodus: `select subject, text from email_outbox order by created_at desc;` (enthält z. B. den Bestätigungslink).

## Befehle

| Befehl | Zweck |
|---|---|
| `npm run dev` / `build` / `start` | Entwicklung, Produktions-Build, Produktionsserver |
| `npm run lint` / `typecheck` | ESLint, `next typegen` + TypeScript |
| `npm test` | Unit-Tests (Vitest) |
| `npm run test:e2e` | End-to-End-Tests (Playwright; braucht `npm run build` und eine migrierte DB) |
| `npm run db:generate` / `db:migrate` | Migration aus `src/lib/db/schema.ts` erzeugen bzw. anwenden |
| `npm run db:seed` | Demo-Daten (nur gegen lokale Datenbanken; `-- --reset` legt das Konto neu an) |
| `npm run samples:generate` / `eval` | Muster-Ausweise erzeugen, Erkennung messen (`-- --engine ocr` für die Texterkennung im Browser) |
| `npm run ocr:assets` | OCR-Dateien nach `public/ocr/` kopieren (läuft automatisch vor `dev` und `build`) |
| `npm run stripe:setup` | Produkte, CHF-Preise, Kundenportal und Webhook in Stripe anlegen |
| `npm run vapid:generate` | Schlüssel für Web-Push |
| `npm run icons:generate` | App-Icons und Favicon aus dem Logo-Zeichen |

## Aufbau

```
src/
  app/[locale]/            Website (Start, Funktionen, Preise, Ratgeber, Tools, FAQ, Rechtliches)
  app/[locale]/(auth)/     Registrierung, Anmeldung (Passwort oder Magic Link), 2FA, Passwort, E-Mail-Bestätigung
  app/[locale]/app/        App: Übersicht, Fahrzeuge (Ausweis, Dokumente, Kosten, Tankbuch, Erinnerungen, Dossier),
                           Scan, Erinnerungen, Einstellungen (inkl. Abo), Admin
  app/[locale]/v/[token]   Öffentliche Seite hinter dem Teilen-Link (noindex)
  app/api/                 Auth, Dateien, Dokument-Upload, Export, Push, Stripe-Webhook, Cron, Health, Dossier-PDF, Teilen-Link
  lib/                     Fachlogik: registration (Felder, Validierung), scan (Dokumenterkennung, OCR-Auswertung, KI), receipts (Beleg-Scan),
                           reminders, mfk, costs, fuel, documents, listing (Dossier, PDF, Teilen-Link), billing, storage,
                           email, admin, cleanup
  config/brand.ts          Name, Kontakt, Impressum: vor dem Launch ausfüllen
messages/{de,fr,it}.json   Alle Texte
drizzle/                   SQL-Migrationen
tests/unit, tests/e2e      Vitest und Playwright
scripts/                   Migration, Seed, Muster-Ausweise, Eval, Stripe-Setup, VAPID, Icons
```

Stack: Next.js 16 (App Router), React 19, TypeScript, Tailwind CSS 4, next-intl, Drizzle ORM mit PostgreSQL, Better Auth (Passwort, Magic Link, 2FA), Stripe, S3-kompatibler Speicher, Tesseract.js (Texterkennung im Browser), OpenAI-kompatible KI-Schnittstelle als Rückfall, Vitest, Playwright.

### Kamera: nur das Dokument, ohne Hintergrund

«Foto aufnehmen» (Ausweis) und «Beleg fotografieren» öffnen eine eigene Kamera (`src/components/scan/camera`). Alles läuft auf dem Gerät, ohne zusätzliche Bibliothek:

1. `src/lib/scan/frame/detect.ts` sucht im Livebild (Web Worker, rund 64 000 Pixel pro Bild) nach vier Kanten, die zusammen ein Blatt ergeben. Der Rahmen rastet darauf ein und folgt ihm.
2. `guide.ts` macht daraus den Hinweis: «Näher ran», «Etwas weiter weg», «Handy gerade darüber halten», «Mehr Licht, bitte» oder «Perfekt, ruhig halten». Passt alles 0,9 Sekunden lang und ist die Schrift scharf, löst die Kamera selbst aus. Der Auslöser funktioniert immer.
3. `crop.ts` legt die Ecken im grossen Bild genau fest, schneidet das Blatt aus und stellt es gerade. Erst dieses Bild geht in die Texterkennung und bei Bedarf an die KI. Findet die Suche kein Blatt, bleibt das ganze Bild.

Ohne Livebild (alter Browser, kein HTTPS, Zugriff verweigert) öffnet sich die Kamera-App des Handys. Hochgeladene Bilder und der Foto-Leser für Police, MFK-Aufgebot und Servicerechnung werden nicht zugeschnitten.

### Scan: zuerst auf dem Gerät, KI nur bei Bedarf

1. Der Browser verkleinert das Foto, entfernt Metadaten und liest es mit Tesseract (WebAssembly, Dateien selbst gehostet unter `/ocr`).
2. `src/lib/scan/ocr.ts` ordnet die Wörter den Feldnummern zu, korrigiert typische Verwechslungen (O/0, I/1, S/5 …) und entscheidet mit `judgeOcr`, ob das Ergebnis reicht: Kontrollschild, Stammnummer, Marke, VIN und 1. Inverkehrsetzung gültig, mindestens 10 Felder, keine Plausibilitätsfehler.
3. Reicht es, gehen nur die Feldwerte an den Server, das Foto bleibt auf dem Gerät (ausser «Scan-Fotos aufbewahren» ist an). Sonst geht das Foto mit, und die KI liest es. Der Server prüft die Entscheidung nochmals.
4. Ohne KI (`AI_PROVIDER=none`) oder wenn die KI ausfällt, kommen die OCR-Werte mit Lücken in die Prüfmaske.

Jeder Scan zählt fürs Monatskontingent, egal ob mit oder ohne KI.

### Beleg-Scan (ab Plus)

Tankquittungen, Ladebelege und Werkstattrechnungen werden zu Einträgen im Tankbuch oder bei den Kosten (`/app/vehicles/<id>/receipt`).

1. Tesseract liest das Foto im Browser als eine Textspalte; `src/lib/receipts/parse.ts` sucht Datum, Endbetrag inkl. MWST, Liter oder kWh, Preis pro Einheit, Kategorie und Tankstelle (DE/FR/IT). Menge × Preis muss zum Total passen.
2. `judgeReceipt` (Browser und Server) entscheidet: Art, Datum und Betrag (bei Tankfüllungen auch die Menge) sicher erkannt, Währung nicht Euro. Dann gehen nur diese Werte an den Server.
3. Sonst liest die KI das Foto (eigener Prompt und Schema in `src/lib/receipts`), Lücken füllen die Werte vom Gerät. Das Foto wird dafür nicht gespeichert.
4. Der Nutzer prüft im vorbelegten Formular (Hinweise bei fehlenden oder unsicheren Feldern), ergänzt den Kilometerstand und speichert. Auf Wunsch wird das Foto als Dokument abgelegt und mit dem Eintrag verknüpft (`document_id`).

Belege zählen zum selben Scan-Kontingent und Stundenlimit wie der Ausweis (`scan_job.kind = 'receipt'`); der Admin-Bereich zeigt sie getrennt.

## Tests

- **Unit** (`tests/unit`): Feldvalidierung und Normalisierung, OCR-Auswertung und Scan-Weg, MFK-Berechnung, Erinnerungen, Scan-Prüfmaske, Zahlen und Verbrauch, Kosten, Dokumentprüfung, Abo-Zuordnung, Fahrzeugdossier (Daten, Formular, Teilen-Token), Beleg-Parser (Tankquittungen und Rechnungen in DE/FR/IT), KI-Antwort und Browser-Daten für Belege, Dokumenterkennung der Kamera (Suche, Hinweise, Zuschnitt).
- **E2E** (`tests/e2e`): Registrierung und Anmeldung (inkl. 2FA), Garage und Besitzerprüfung, Scan mit Texterkennung im Browser (ohne Upload) und KI-Rückfall, Prüfmaske und Datenschutz-Modus, Erinnerungen und Cron, Dokumente, Kosten, Tankbuch, Abo (Testmodus), Fahrzeugdossier als PDF und Teilen-Link, Beleg-Scan (auf dem Gerät, KI-Rückfall, Beleg als Dokument, Gratis-Sperre), Kamera mit Dokumenterkennung (simuliertes Kamerabild, `fake-camera.ts`), priorisierter Support, Admin, Health und Aufräum-Cron, mobile Darstellung sowie der Gesamtablauf von der Registrierung bis zum Plus-Abo (`journey.spec.ts`).
- **Optional gegen Ersatzdienste:** `billing-stripe.spec.ts` gegen [stripe-mock](https://github.com/stripe/stripe-mock) (läuft in der CI), `s3-upload.spec.ts` gegen MinIO oder moto. Die Kommentare am Anfang der Dateien beschreiben den Aufruf.

Die CI (`.github/workflows/ci.yml`) führt Lint, Typecheck, Unit-Tests, Build, alle E2E-Tests und den Stripe-Ablauf gegen stripe-mock aus.

## Rechtliches

Datenschutzerklärung, AGB und Impressum (`src/content/legal.ts`, `src/config/brand.ts`) sind **Vorlagen**. Sie müssen vor dem Launch fachlich geprüft werden. E-Mail-Dienst und KI-Anbieter stehen in `brand.processors`. Die Übersetzungen FR und IT brauchen ein Gegenlesen durch Muttersprachler.
