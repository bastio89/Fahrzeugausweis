# Deployment: Vercel + Supabase Zürich

> **Geplant:** Umzug auf den eigenen Hetzner-Server neben fascis.eu, danach nichts mehr bei Vercel oder Supabase. Plan und Schritte: [UMZUG-HETZNER.md](UMZUG-HETZNER.md). Bis dahin gilt diese Anleitung.

Diese Anleitung beschreibt den Weg vom Repo zum produktiven Betrieb. Grundlage sind die Entscheide in [PLAN.md](PLAN.md):
- App auf Vercel in Frankfurt (`fra1`)
- Datenbank und Dateien bei Supabase in Zürich (`eu-central-2`)
- KI über einen OpenAI-kompatiblen Anbieter
- Zahlungen über Stripe

> **Stand heute:** Das Supabase-Projekt läuft vorerst als Testumgebung in **Irland** (`eu-west-1`).
> Die Website sagt deshalb «Daten in der EU gespeichert». Nach dem Umzug nach Zürich diese Texte
> in DE, FR und IT anpassen: `meta.description`, `footer.dataLocation`, `home.trustData` in
> `messages/*.json`, die FAQ-Antwort «Wo werden meine Daten gespeichert?» in `src/content/faq.ts`
> und Abschnitt 5 der Datenschutzerklärung in `src/content/legal.ts`.

> **Stand:** Alles hier ist lokal mit Mock-Diensten, MinIO-/S3-Emulator und stripe-mock getestet, aber noch **nicht gegen echte Vercel-, Supabase- oder Stripe-Konten**. Die Punkte, die beim ersten echten Deployment zu prüfen sind, stehen in der [Checkliste](#8-checkliste-vor-dem-launch).

---

## 0. Beta auf Vercel (entschieden am 29.12.2026)

Zuerst läuft eine Beta auf dem bestehenden Vercel- und Supabase-Projekt, der Umzug auf Hetzner folgt später. In der Beta hat jedes Konto Plus gratis, verkauft wird nichts (`BILLING_MODE=beta`). Stripe braucht es dafür nicht.

**Umgebungsvariablen für *Production*:**

| Variable | Wert |
|---|---|
| `APP_URL` | `https://veholio.ch` |
| `BILLING_MODE` | `beta` |
| `EMAIL_DRIVER` | `smtp` |
| `EMAIL_FROM` | `Veholio <hallo@veholio.ch>` (das Postfach muss es geben) |
| `SMTP_HOST`, `SMTP_PORT`, `SMTP_USER`, `SMTP_PASSWORD` | Zugang des Postfachs, Port `587`, `SMTP_SECURE=false` |
| `AI_PROVIDER` | `none`, oder `openai` mit Anbieterdaten. Dann den Anbieter in `brand.processors.ai` eintragen, damit ihn die Datenschutzerklärung nennt. |
| `OFFERS_ENABLED` | `false` |
| `ADMIN_EMAILS` | eigene Adresse, für den Systemstatus unter `/de/app/admin` |

**Reihenfolge:**

1. Variablen setzen.
2. `veholio.ch` und `www.veholio.ch` im Vercel-Projekt hinzufügen und bei all-inkl die DNS-Einträge setzen, die Vercel anzeigt. Die MX- und SPF-Einträge für die E-Mails nicht verändern.
3. Den aktuellen Stand von `main` als *Production* deployen. Ein Push auf `main` ergab zuletzt nur eine Vorschau: unter *Settings → Environments → Production* prüfen, welcher Branch eingestellt ist.
4. Im Admin-Bereich den Systemstatus prüfen: E-Mail «SMTP», Abrechnung «Beta», Dateispeicher «S3», Cron und Verschlüsselung aktiv.
5. Selbst durchspielen: Registrierung mit E-Mail, Scan auf iPhone und Android, Dokument über 4 MB, Erinnerung per E-Mail.

**Schutz im Live-Betrieb:** Auf der Production-Umgebung ersetzt die App fehlende Einstellungen nie durch Testwerte (`src/lib/deployment.ts`). Ohne SMTP nimmt sie keine Registrierungen an, statt den Bestätigungslink nirgends zuzustellen. Statt der Test-KI gilt «keine KI», statt Abos ohne Zahlung gilt die Beta.

**Vercel-Plan:** Der Hobby-Plan erlaubt nur nicht-kommerzielle Nutzung. Spätestens vor dem ersten Verkauf oder Partnerangebot auf Pro wechseln oder umziehen.

**Ende der Beta:** Die AGB versprechen, das Ende 30 Tage im Voraus per E-Mail anzukündigen. Danach `BILLING_MODE=stripe` setzen und neu deployen: Alle Konten ohne Abo wechseln in den Gratis-Plan, ihre Daten bleiben.

---

## 1. Überblick

| Teil | Dienst | Hinweis |
|---|---|---|
| Web-App, API, Cron | Vercel **Pro** (kommerzielle Nutzung ist im Hobby-Plan nicht erlaubt) | Region `fra1` ist in `vercel.json` gesetzt |
| Datenbank | Supabase Postgres, Projekt in **Zürich** | Zugriff über den Transaction-Pooler |
| Dateien | Supabase Storage über die **S3-Schnittstelle**, privater Bucket | Zugriff nur über kurzlebige signierte URLs |
| E-Mail | Beliebiger SMTP-Anbieter | Bestätigungen, Magic Links, Erinnerungen |
| Zahlung | Stripe Billing (CHF, TWINT, Karte, Apple Pay, Google Pay) | Checkout und Kundenportal von Stripe |
| KI | Eigener Anbieter, OpenAI-kompatibel | Nur für den Ausweis-Scan |

Täglich laufen drei Cron-Jobs (`vercel.json`), alle mit `Authorization: Bearer <CRON_SECRET>`:

| Pfad | Zeit (UTC) | Aufgabe |
|---|---|---|
| `/api/cron/reminders` | 06:00 | Fällige Erinnerungen per E-Mail und Push |
| `/api/cron/cleanup` | 03:30 | Abgelaufene Scans und Uploads, Sitzungen, Rate-Limits und alte Protokolle löschen |
| `/api/cron/offers-sync` | 05:15 | Status der Partner-Provisionen mit dem Report des Netzwerks abgleichen (ohne Report-Schnittstelle: nichts zu tun) |

---

## 2. Supabase (Zürich)

1. **Projekt anlegen** in der Region *Central EU (Zurich)* `eu-central-2`. Plan: **Pro**, wegen der täglichen Backups (siehe [Abschnitt 7](#7-backups-und-wiederherstellung)).
2. **Datenbank-URL** im Dashboard unter *Connect* holen:
   - **App (`DATABASE_URL` bei Vercel):** den *Transaction pooler* (Port **6543**) verwenden und `?sslmode=require` anhängen. Der Code setzt bereits `prepare: false`, wie es der Pooler verlangt. Bei Port 6543 schickt er zudem nur eine Abfrage gleichzeitig pro Verbindung (`max_pipeline: 1`), weil Supavisor bei mehreren gleichzeitig gesendeten Abfragen hängen bleibt, und bricht hängende Abfragen nach 30 Sekunden ab.
   - **Migrationen:** den *Session pooler* (Port 5432) verwenden, weil Migrationen in einer Sitzung laufen sollten.
3. **Migrationen ausführen**, vom eigenen Rechner oder aus der CI:
   ```bash
   DATABASE_URL="postgres://…:5432/postgres?sslmode=require" npm run db:migrate
   ```
   Vercel führt beim Build keine Migrationen aus. Migrationen deshalb **vor** dem Deployment des neuen Codes einspielen und rückwärtskompatibel halten (neue Spalten zuerst, Aufräumen später).
4. **Tabellen für die Supabase-API sperren.** Die App greift direkt über Postgres zu und braucht Supabase Auth und die REST-/GraphQL-API nicht.
   - `npm run db:migrate` erledigt das automatisch, sobald es eine Supabase-Datenbank erkennt (Rolle `anon` vorhanden):
     - Row Level Security ohne Policies auf allen Tabellen in `public`
     - Rechte von `anon` und `authenticated` entzogen
   - Die App verbindet sich als Tabellenbesitzer `postgres`. Diese Rolle umgeht RLS, die App ist also nicht betroffen.
   - Der *Security Advisor* meldet danach «RLS Enabled No Policy» (Stufe INFO). Das ist gewollt.
   - Wer ganz sicher gehen will, schaltet zusätzlich *Project Settings → Data API* ab.
5. **Storage:**
   - Einen **privaten** Bucket anlegen, z. B. `fahrzeugausweis`.
   - Unter *Storage → S3 Configuration* (bzw. *Settings*) S3-Zugangsschlüssel erzeugen und den Endpunkt notieren. Er hat die Form `https://<project-ref>.storage.supabase.co/storage/v1/s3`.
   - Diese Schlüssel haben Vollzugriff auf alle Buckets. Sie gehören nur in die Vercel-Umgebungsvariablen.
6. **Direkt-Upload prüfen (CORS):**
   - Dokumente werden vom Browser direkt über eine signierte URL in den Bucket hochgeladen (`PUT`).
   - Ob Supabase Storage diese Browser-Anfragen mit den nötigen CORS-Headern beantwortet, ist nicht offiziell dokumentiert. Es muss nach dem ersten Deployment mit einem echten Upload geprüft werden.
   - Scheitert der Direkt-Upload, lädt die App Dateien bis 4 MB automatisch über den Server hoch. Grössere Dateien bis 15 MB brauchen den Direkt-Upload. Die Browser-Konsole zeigt dann `direct upload failed, check the bucket's CORS rules`.
   - Scan-Fotos sind nicht betroffen: Sie werden im Browser verkleinert und immer über die App hochgeladen.

---

## 3. Vercel

1. **Projekt importieren** (Git-Repo verbinden). Das Framework wird automatisch erkannt. Build: `npm run build` (Standard von Vercel; kopiert zuerst die OCR-Dateien nach `public/ocr/`, dann `next build`). Einen eigenen Build-Befehl nur setzen, wenn er `npm run build` aufruft. Node.js 22 (wie in der CI).
2. **Umgebungsvariablen** setzen (*Settings → Environment Variables*). Siehe [Abschnitt 6](#6-umgebungsvariablen) und `.env.example`.
3. **Wichtig: Einige Werte werden beim Build eingebrannt.** Nach einer Änderung ist ein neues Deployment nötig, ein Neustart reicht nicht:
   - `STORAGE_DRIVER` und `S3_ENDPOINT` landen in der Content-Security-Policy (`connect-src` für den Direkt-Upload).
   - `NEXT_PUBLIC_*` (VAPID-Public-Key, Analytics) wird in den Browser-Code übernommen.
4. **Domain** verbinden und `APP_URL` auf genau diese Adresse setzen (mit `https://`, ohne Schrägstrich am Ende). Anmeldung, E-Mail-Links und Stripe-Rücksprünge hängen davon ab.
5. **Preview-Deployments** nie mit der Produktionsdatenbank oder echten Stripe-Schlüsseln betreiben. Am einfachsten setzt man für *Preview* eigene Werte: `BILLING_MODE=mock`, `EMAIL_DRIVER=console`, `AI_PROVIDER=mock` und eine separate Datenbank. Sonst lässt man Previews ohne Datenbank laufen und nutzt sie nur für die öffentliche Website.
6. **Cron:**
   - Vercel sendet `CRON_SECRET` automatisch als Bearer-Token, wenn die Variable gesetzt ist.
   - Unter *Settings → Cron Jobs* prüfen, ob alle drei Jobs angelegt sind.
   - Ein Job lässt sich dort manuell auslösen.

---

## 4. Stripe

1. **Konto** in der Schweiz mit Währung CHF. **TWINT früh beantragen**:
   - Stripe unterstützt TWINT seit Mai 2026 auch für wiederkehrende Zahlungen.
   - Das gilt nur in CHF und mit einem aktiven Mandat pro Händler und Kunde.
   - Quellen: [Stripe-Changelog](https://docs.stripe.com/changelog/dahlia/2026-05-27/recurring-payments-twint), [TWINT für Abos](https://docs.stripe.com/billing/subscriptions/twint).
2. **Produkte, Preise und Kundenportal anlegen**, zuerst im Testmodus:
   ```bash
   STRIPE_SECRET_KEY=sk_test_… APP_URL=https://<domain> \
     npm run stripe:setup -- --webhook-url=https://<domain>/api/stripe/webhook
   ```
   - Das Skript ist idempotent: Produkte werden über Metadaten erkannt, Preise über `lookup_key`.
   - Es gibt die Zeilen für Vercel aus: Preis-IDs, Portal-Konfiguration und gegebenenfalls das Webhook-Secret.
   - Für den Live-Modus dasselbe mit `sk_live_…` und zusätzlich `--live`.
3. **Zahlungsmethoden** im Stripe-Dashboard aktivieren: TWINT, Karten, Apple Pay, Google Pay.
   - Die App gibt im Checkout keine Methoden vor. Stripe zeigt an, was im Dashboard aktiv ist und zur Währung passt.
   - Fehlt eine Methode, muss der Text `pricing.paymentMethods` in `messages/*.json` angepasst werden. Er nennt alle vier.
4. **Webhook** (falls nicht vom Skript angelegt): Ziel `https://<domain>/api/stripe/webhook`. Ereignisse:
   - `checkout.session.completed`
   - `customer.subscription.created`, `.updated`, `.deleted`, `.paused`, `.resumed`

   Das Signing-Secret kommt in `STRIPE_WEBHOOK_SECRET`.
5. **MWST:**
   - Die Preise sind als Endpreise in CHF angelegt.
   - Ob und wie die MWST ausgewiesen wird (Pflicht ab CHF 100 000 Umsatz), mit der Treuhand klären und dann die AGB anpassen (Abschnitt 4 in `src/content/legal.ts`).
6. Erst nach einem vollständigen Testkauf mit TWINT und Karte im Testmodus auf Live umstellen (`BILLING_MODE=stripe`, Live-Schlüssel).

---

## 5. Weitere Dienste

- **Texterkennung und KI-Anbieter:**
  - Der Ausweis wird zuerst im Browser gelesen (Tesseract.js, rund 5 MB beim ersten Scan, danach im Browser-Cache). Die Dateien liegen unter `/ocr` auf der eigenen Domain; die CSP erlaubt dafür `'wasm-unsafe-eval'`. Kein CDN, keine Daten an Dritte.
  - Die KI liest das Foto nur, wenn die Texterkennung nicht reicht oder der Nutzer Halterdaten speichern will. `AI_PROVIDER=none` schaltet die KI ganz ab: Dann ergänzt der Nutzer fehlende Felder von Hand.
  - `AI_PROVIDER=openai`, `AI_BASE_URL`, `AI_API_KEY`, `AI_MODEL`.
  - Unterstützt der Anbieter kein JSON-Schema: `AI_JSON_MODE=json_object`.
  - Vor dem Launch die Erkennungsqualität messen: `npm run eval -- --engine ocr` (Texterkennung) und `npm run eval` (KI) mit den Muster-Ausweisen und den 1–5 echten Fotos in `eval/private/`. Diese Fotos kommen nicht ins Git. Wichtigste Zahl bei der OCR: «falsch gelesene Werte, die durchgingen» muss 0 bleiben.
  - Für die Kostenanzeige im Admin-Bereich `AI_PRICE_INPUT_PER_1M` und `AI_PRICE_OUTPUT_PER_1M` setzen.
- **E-Mail:**
  - `EMAIL_DRIVER=smtp` und `SMTP_*`.
  - Für die Absenderdomain SPF, DKIM und DMARC einrichten, sonst landen Bestätigungs-Mails im Spam.
  - `EMAIL_FROM` muss zur Domain passen.
- **Web-Push:**
  - `npm run vapid:generate` einmal ausführen. Die Schlüssel danach nicht mehr wechseln, sonst werden alle Abos ungültig.
  - `VAPID_SUBJECT` ist eine `mailto:`-Adresse.
- **Fehlermeldungen:**
  - `ERROR_WEBHOOK_URL` bekommt Serverfehler als JSON, im Format für Slack- und Discord-Webhooks (`text` bzw. `content`).
  - Gesendet werden nur Meldung, Pfad ohne Query-String, Methode und Version. Header und Cookies werden nie gesendet.
  - Gleiche Fehler werden höchstens einmal pro Minute gemeldet.
- **Verfügbarkeit:**
  - `GET /api/health` liefert `200`, wenn die Datenbank antwortet, sonst `503`.
  - Den Endpunkt bei einem Uptime-Dienst eintragen, z. B. mit einer Abfrage alle 5 Minuten.
- **Analytics (optional, ohne Cookies):**
  - `NEXT_PUBLIC_ANALYTICS_SCRIPT` (Skript-URL von Plausible oder Umami) und `NEXT_PUBLIC_ANALYTICS_DOMAIN`.
  - Die Herkunft des Skripts wird automatisch in die CSP aufgenommen. Weil die CSP beim Build entsteht, ist danach ein neuer Build nötig.
- **Admin-Bereich:**
  - `ADMIN_EMAILS` (durch Komma getrennt). Admin-Rechte gelten erst, wenn die Adresse bestätigt ist.
  - Erreichbar unter `/de/app/admin`. Er zeigt Kennzahlen, Scan-Qualität und welche Dienste konfiguriert sind, aber keine geheimen Werte.

---

## 6. Umgebungsvariablen

Vollständige Liste mit Kommentaren: [`.env.example`](../.env.example). Für die Produktion gilt:

| Variable | Produktion | Hinweis |
|---|---|---|
| `APP_URL` | `https://<domain>` | Ohne Schrägstrich am Ende |
| `DATABASE_URL` | Transaction-Pooler, Port 6543, `?sslmode=require` | |
| `BETTER_AUTH_SECRET` | `openssl rand -base64 32` | **Nicht wechseln:** Alle Nutzer würden abgemeldet, und die eingerichtete 2FA (damit verschlüsselt) wäre nicht mehr nutzbar. Sicher aufbewahren. |
| `DATA_ENCRYPTION_KEY` | `openssl rand -base64 32` | **Verschlüsselt die Halterdaten.** Geht er verloren, sind diese Daten nicht mehr lesbar. Zusätzlich sicher aufbewahren (Passwort-Manager). Es gibt noch keine Schlüsselrotation. |
| `AI_PROVIDER`, `AI_*` | `openai` + Anbieterdaten, oder `none` (nur Texterkennung im Browser) | |
| `STORAGE_DRIVER`, `S3_*` | `s3`, Supabase-Endpunkt, `S3_REGION` = Region des Supabase-Projekts, `S3_FORCE_PATH_STYLE=true` (bei Supabase-Endpunkten ohnehin aktiv) | Beim Build gesetzt (CSP) |
| `EMAIL_DRIVER`, `EMAIL_FROM`, `SMTP_*` | `smtp` | |
| `BILLING_MODE`, `STRIPE_*` | `beta` ([Abschnitt 0](#0-beta-auf-vercel-entschieden-am-29122026)), später `stripe` | `STRIPE_API_BASE` **leer** lassen (nur für Tests; wird bei Live-Schlüsseln ignoriert) |
| `NEXT_PUBLIC_VAPID_PUBLIC_KEY`, `VAPID_*` | aus `npm run vapid:generate` | Public-Key wird beim Build gesetzt |
| `CRON_SECRET` | lange Zufallszeichenkette | |
| `ADMIN_EMAILS` | eigene Adresse(n) | |
| `ERROR_WEBHOOK_URL` | optional | |
| `OFFERS_ENABLED`, `OFFERS_*` | `false`, bis ein Partnervertrag vorliegt | **Nie** `OFFERS_CAR_INSURANCE_PARTNER=mock` in Produktion. Siehe [AFFILIATE.md](AFFILIATE.md) |
| `NEXT_PUBLIC_ANALYTICS_*` | optional | Wird beim Build gesetzt |
| `TYPE_DATA_SOURCE` | nicht setzen (= `astra`) | Ruft die Typendaten zu Feld 24 bei `opendata.astra.admin.ch` ab (nur die Nummer, Ergebnis 30 Tage in `type_data_cache`). `mock` nur für Tests, `off` schaltet die Karte ab |
| `AUTH_RATE_LIMIT` | **nicht setzen** | `off` schaltet die Login-Bremse ab; nur für E2E-Tests |

---

## 7. Backups und Wiederherstellung

Was Supabase mitbringt ([Supabase: Backups](https://supabase.com/docs/guides/platform/backups)):
- Pro-Plan: tägliche Datenbank-Backups, 7 Tage aufbewahrt. Team-Plan: 14 Tage. Enterprise: 30 Tage.
- Wiederherstellung auf jede Sekunde (Point-in-Time Recovery) gibt es als kostenpflichtiges Add-on.
- **Dateien im Storage sind in diesen Backups nicht enthalten.** Gesichert werden nur die Datenbank und die Verweise auf die Dateien.

Deshalb zusätzlich:
1. **Dateien sichern:**
   - Den Bucket täglich über die S3-Schnittstelle an einen zweiten Ort kopieren, z. B. mit `rclone sync` aus einem geplanten CI-Job zu einem Schweizer S3-Anbieter.
   - Am Ziel Versionierung bzw. Aufbewahrung einschalten.
2. **Längere Aufbewahrung der Datenbank:**
   - Im Plan waren 30 Tage vorgesehen. Mit dem Pro-Plan geht das über einen eigenen wöchentlichen `pg_dump`, verschlüsselt am selben Ort abgelegt.
   - Alternativ das PITR-Add-on.
3. **Wiederherstellungstest** vor dem Launch und danach regelmässig:
   - Dump in eine leere Datenbank einspielen, App lokal dagegen starten, Login und ein Dokument öffnen.
   - Dazu muss der `DATA_ENCRYPTION_KEY` verfügbar sein.
4. **Löschfristen:**
   - Gelöschte Konten bleiben bis zum Ablauf der Backups darin enthalten. Die Datenschutzerklärung muss das abdecken.
   - Die Fristen im Code stehen in `src/lib/cleanup.ts` (`RETENTION`) und entsprechen Abschnitt 9 der Datenschutzerklärung.

---

## 8. Checkliste vor dem Launch

**Recht und Inhalte**
- [ ] Rechtstexte (`src/content/legal.ts`) von einer Fachperson prüfen lassen. Bei MWST-Pflicht in den AGB, Abschnitt 4, «inklusive MWST» ergänzen.
- [x] Impressum und Firmendaten in `src/config/brand.ts` eintragen.
- [ ] KI-Anbieter und E-Mail-Dienst in `brand.processors` eintragen, daraus entsteht die Liste in der Datenschutzerklärung. `noTraining` nur, wenn der Vertrag es zusichert. Auftragsbearbeitungsvertrag abschliessen.
- [ ] Französisch und Italienisch von Muttersprachlern gegenlesen lassen.
- [ ] Finaler Name, Domain und Markenprüfung (z. B. Swissreg). Name, Logo und Farben werden zentral in `src/config/brand.ts` geändert, die Icons mit `npm run icons:generate`.

**Technik**
- [ ] Supabase: Projekt in Zürich, Migrationen eingespielt (RLS an, keine Rechte für `anon`), privater Bucket.
- [ ] Vercel: alle Variablen gesetzt, Domain verbunden, `APP_URL` stimmt, Cron-Jobs sichtbar.
- [ ] Direkt-Upload eines Dokuments über 4 MB im Browser geprüft (CORS, siehe [2.6](#2-supabase-zürich)).
- [ ] Ausweis-Scan mit dem echten KI-Anbieter: `npm run eval`, danach ein Scan in der App.
- [ ] Kamera auf einem iPhone und einem Android-Handy: Ausweis und Beleg fotografieren. Rahmen rastet ein, Hinweise passen, löst selbst aus, Ausschnitt ist scharf und gerade.
- [ ] E-Mail: Registrierung, Magic Link und eine Erinnerung kommen an und landen nicht im Spam.
- [ ] Web-Push auf Android und iOS (als installierte Web-App) getestet.
- [ ] Stripe-Testmodus: Kauf mit TWINT und Karte, Wechsel zwischen Monat und Jahr, Kündigung im Kundenportal, Webhook-Zustellung im Dashboard sichtbar.
- [ ] Cleanup-Cron einmal manuell ausgelöst; Antwort im Log geprüft.
- [ ] `/api/health` im Uptime-Dienst eingetragen und `ERROR_WEBHOOK_URL` mit einem Testfehler geprüft.
- [ ] Datei-Backup und Wiederherstellungstest erledigt ([Abschnitt 7](#7-backups-und-wiederherstellung)).
- [ ] Danach: Stripe auf Live umstellen und einen echten Kauf mit kleinem Betrag machen und stornieren.

---

## 9. Lokal gegen echte Dienste testen

Die E2E-Tests lassen sich gegen Emulatoren laufen lassen (siehe README):
- **Stripe:** [stripe-mock](https://github.com/stripe/stripe-mock) mit `STRIPE_API_BASE=http://localhost:12111`. In der CI läuft das automatisch.
- **S3:** MinIO aus `docker-compose.yml` oder ein anderer S3-Emulator, mit `STORAGE_DRIVER=s3` und den Variablen `S3_*`.

Gegen das echte Stripe im Testmodus: `stripe listen --forward-to localhost:3000/api/stripe/webhook` und das ausgegebene Secret als `STRIPE_WEBHOOK_SECRET` eintragen.
