# Umzug auf Hetzner: Plan

> Stand: 29.12.2026 · Status: **geplant, noch nicht begonnen.** Zuerst läuft die Beta auf Vercel ([DEPLOYMENT.md](DEPLOYMENT.md), Abschnitt 0). Sind bis zum Umzug echte Konten entstanden, gilt der Neustart ohne Datenübernahme (Abschnitt 4) nicht mehr: Datenbank, Dateien und die Schlüssel `BETTER_AUTH_SECRET` und `DATA_ENCRYPTION_KEY` müssen dann mit umziehen. Auf dem Server `APP_ENV=production` setzen.

**Ziel:** Veholio läuft auf dem eigenen Hetzner-Server, auf dem schon fascis.eu läuft, aber unabhängig davon. Danach liegt nichts mehr bei Vercel oder Supabase. GitHub bleibt: Code, CI und die fertigen App-Images. Es entstehen keine Mehrkosten, weil Server und Storage Box (für Backups) schon bezahlt sind. Dazu kommt nur die Domain.

Bis zum Umzug gilt [DEPLOYMENT.md](DEPLOYMENT.md) (Vercel + Supabase).

---

## 1. Ausgangslage

Geprüft am 17.12.2026:

- **Supabase** dient nur als normale Postgres-Datenbank und als S3-Dateispeicher. Die Anmeldung läuft über Better Auth in der eigenen Datenbank. Supabase Auth, Realtime, Edge Functions und die Data API nutzt die App nicht. Nichts davon geht also nur bei Supabase.
- **Daten:** Bei Supabase liegen 1 Konto, 0 Fahrzeuge und 0 Dateien. Deshalb ist ein **Neustart ohne Datenübernahme** geplant: Das Konto wird auf dem neuen Server neu registriert. Es braucht kein Umschalt-Fenster: Wir bauen auf Hetzner auf, testen und schalten danach Vercel und Supabase ab.
- **Vercel:** Nur `fahrzeugausweis.vercel.app`, keine eigene Domain. Von Vercel abhängig sind:
  - die drei Cron-Jobs in `vercel.json`;
  - `process.env.VERCEL` in `src/lib/db/index.ts` (Grösse des Verbindungspools);
  - `VERCEL_GIT_COMMIT_SHA` in `src/instrumentation.ts` und `src/app/api/health/route.ts` (Versionsnummer);
  - `VERCEL_URL` und `VERCEL_BRANCH_URL` in `src/lib/auth.ts` (fallen auf dem eigenen Server einfach weg);
  - `export const maxDuration` in einigen Routen (wird ausserhalb von Vercel ignoriert).

  Der Rest ist normales Next.js.
- **fascis auf dem Server:** Es läuft mit Docker Compose unter `/opt/fascis`. Caddy gehört zum fascis-Stack und belegt die Ports 80 und 443. Das App-Image baut GitHub Actions, legt es in der GitHub Container Registry (GHCR) ab und rollt es per SSH aus. Backups gehen nachts auf eine Hetzner Storage Box. Der Server ist ein ARM64-Server (Hetzner CAX). Dieses Muster übernehmen wir für Veholio.

## 2. Zielbild

```
Internet ─► Caddy (/opt/edge, Ports 80/443, HTTPS)
             ├─ www.fascis.eu ─► /opt/fascis            app · db · redis · searxng · ops
             └─ veholio.ch    ─► /opt/fahrzeugausweis   app · db · ops
```

| Heute | Auf Hetzner |
|---|---|
| Vercel (App) | Container `app` (Next.js als `standalone`-Build) |
| Supabase Postgres | eigener Postgres-Container, nur intern erreichbar |
| Supabase Storage (S3) | `STORAGE_DRIVER=local`: Dateien in einem Docker-Volume auf der Server-Festplatte, nachts gesichert |
| Vercel Cron | ops-Container mit crond ruft `/api/cron/*` mit `Authorization: Bearer <CRON_SECRET>` auf |
| Supabase-Backups | Datenbank und Dateien nachts auf die Storage Box, in einem eigenen Unterkonto |
| Vercel-Deploy | GitHub Actions → GHCR → SSH → `deploy.sh` |
| Vercel-Domain und HTTPS | Caddy mit Let's Encrypt |

Jede App hat ihre eigene Datenbank, ihre eigenen Dateien, ihre eigene `.env`, ihre eigenen Backups und ihr eigenes Deploy. Ein Update der einen App betrifft die andere nicht.

## 3. Der Knackpunkt: Ports 80 und 443

Heute gehört Caddy zum fascis-Stack. Zwei Programme können nicht beide auf Port 443 lauschen. Einen Eintrag in die Caddy-Konfiguration von fascis zu schreiben, reicht nicht: Das fascis-Deploy überschreibt diese Datei bei jedem Update.

**Vorschlag:** Caddy zieht in einen eigenen kleinen Stack unter `/opt/edge`.

- `/opt/edge/Caddyfile` enthält nur die globalen Einstellungen und `import sites/*.caddy`.
- Jede App legt bei ihrem Deploy ihre eigene Datei nach `/opt/edge/sites/` und lädt Caddy neu (`caddy reload`). Ist eine Datei fehlerhaft, lehnt Caddy das Neuladen ab, und die laufende Konfiguration bleibt bestehen. So kann keine App die andere lahmlegen.
- Caddy und die Apps hängen an einem gemeinsamen Docker-Netz `edge`. Beide App-Dienste heissen `app`. Deshalb bekommen sie in diesem Netz eindeutige Namen (Aliase): `fascis-app` und `veholio-app`.
- Das bestehende Zertifikats-Volume von fascis wird übernommen, es muss kein neues Zertifikat ausgestellt werden.
- Das braucht eine einmalige Änderung im fascis-Repo: Caddy aus dem Compose entfernen, die App ans Netz `edge` hängen, das Deploy anpassen. Bei der Umstellung ist fascis etwa 1 Minute nicht erreichbar.

**Kleinere Alternative:** Caddy bleibt bei fascis und liest zusätzlich `sites/*.caddy` ein. Das ist weniger Arbeit, aber Veholio ist dann offline, sobald jemand den fascis-Stack stoppt.

## 4. Entscheide

| Thema | Stand |
|---|---|
| Domain | **veholio.ch** (siehe [PLAN.md](PLAN.md), Abschnitt 14). Noch zu registrieren, vorher Markenprüfung auf Swissreg. DNS bei all-inkl, wie für fascis.eu. |
| Daten | **Neustart ohne Datenübernahme.** Empfehlung, beim Start bestätigen. Deshalb können `BETTER_AUTH_SECRET`, `DATA_ENCRYPTION_KEY` und die VAPID-Schlüssel neu erzeugt werden. |
| Caddy | **Eigener Stack `/opt/edge`.** Empfehlung, beim Start bestätigen. |
| Datenstandort | **Deutschland (EU)** statt wie ursprünglich geplant Zürich: Hetzner hat keine Rechenzentren in der Schweiz. «Daten in der EU» auf der Website bleibt richtig. |
| Dateien | **Lokal auf dem Server** (`STORAGE_DRIVER=local`). Es gibt keinen Direkt-Upload. Dokumente bis 15 MB laufen über die App, die Grenze von 4 MB galt nur bei Vercel. Später ist ein Wechsel zu Hetzner Object Storage möglich, der Code kann S3 schon. |

## 5. Schritte

### Phase 0 – Server prüfen

Wie viel RAM und Festplatte frei sind, zeigt:

```bash
ssh deploy@SERVER-IP 'uname -m; nproc; free -h; df -h /; docker stats --no-stream --format "table {{.Name}}\t{{.MemUsage}}"'
```

Schätzung für Veholio: App höchstens 1 GB (`mem_limit`), Postgres etwa 150–300 MB, ops-Container einige MB. Auf einem Server mit 8 GB ist das auf dem Papier knapp, weil fascis allein bis zu 4 GB nutzen darf. Entscheidend ist der gemessene Verbrauch. Wird es eng, die Grenze der fascis-App senken, statt einen grösseren Server zu mieten.

### Phase 1 – Repo Veholio (Code)

- [ ] `output: "standalone"` in `next.config.ts`. Vorher die Doku in `node_modules/next/dist/docs/` lesen, siehe `AGENTS.md`.
- [ ] `Dockerfile` (mehrstufig, `node:22-alpine`):
  - Den Build auf der Plattform des Build-Rechners laufen lassen, das Image für `linux/arm64` bauen.
  - `sharp` braucht im Image die ARM-Version für musl (z. B. `npm install --os=linux --cpu=arm64 --libc=musl sharp`).
  - Dazu eine `.dockerignore`.
- [ ] Beim Start des Containers die Migrationen ausführen, wie bei fascis:
  - `scripts/migrate.ts` mit esbuild zu einer JS-Datei bündeln, weil `tsx` im Image fehlt.
  - Der Supabase-Teil im Skript wird ohne die Rolle `anon` automatisch übersprungen.
- [ ] Ordner `deploy/` mit:
  - `docker-compose.yml`: Dienste `app`, `db` und `ops`. `app` hängt zusätzlich am Netz `edge` (Alias `veholio-app`) und hat `mem_limit`. `db` bekommt kleine Einstellungen, z. B. `shared_buffers=128MB`.
  - `veholio.caddy` als Site-Datei für `/opt/edge/sites/`, mit `X-Real-IP` und `X-Forwarded-For` aus der echten Verbindung, wie bei fascis.
  - `deploy.sh`, `server-setup.sh` (erzeugt die Geheimnisse in `.env`) und `.env.production.example`.
- [ ] ops-Container, Zeiten in `TZ=Europe/Zurich`:
  - Erinnerungen täglich um 07:00, Aufräumen um 04:30, Abgleich der Partnerangebote (`/api/cron/offers-sync`) um 06:15. Alle rufen `/api/cron/*` über das interne Netz mit `CRON_SECRET` auf.
  - Backup nachts nach dem von fascis, z. B. um 03:45: `pg_dump` und das Datei-Volume aufs eigene Unterkonto der Storage Box, 30 Tage aufbewahrt.
  - Ein Wiederherstellungs-Skript.
- [ ] Workflow `.github/workflows/deploy.yml` («Deploy (Hetzner)»):
  - Bei einem Push auf `main` das Image nach GHCR bauen und per SSH ausrollen.
  - Das Repo ist öffentlich, deshalb sind die ARM-Runner (`ubuntu-24.04-arm`) kostenlos und bauen ohne Emulation.
  - Werte, die beim Build fest eingebaut werden, kommen als GitHub-Variablen und Build-Args ins Image: `NEXT_PUBLIC_VAPID_PUBLIC_KEY`, `NEXT_PUBLIC_ANALYTICS_*`, `STORAGE_DRIVER`. Letzteres wegen der CSP in `next.config.ts`.
  - Die Variable `DEPLOY_ENABLED` schaltet das Ausrollen frei.
- [ ] Vercel-Reste entfernen:
  - Versionsnummer aus `APP_VERSION` (Build-Arg mit dem Commit-Hash) statt `VERCEL_GIT_COMMIT_SHA`.
  - Kommentare anpassen, die Vercel nennen.
  - `vercel.json` erst in Phase 5 löschen.
- [ ] Die CI wieder grün machen: Die E2E-Tests sind auf `main` schon länger rot. Ausrollen erst, wenn die CI grün ist.
- [ ] `docs/DEPLOYMENT.md` für Hetzner neu schreiben, nach dem Muster der fascis-Anleitung: Schritt für Schritt, mit Betriebsbefehlen.

### Phase 2 – fascis-Repo (Caddy auslagern)

- [ ] Stack `/opt/edge` beschreiben: Compose, `Caddyfile` mit `import sites/*.caddy`, Netz `edge` und das übernommene Zertifikats-Volume.
- [ ] fascis-Compose: Caddy entfernen, die App ans Netz `edge` hängen (Alias `fascis-app`), `deploy/fascis.caddy` als Site-Datei anlegen.
- [ ] fascis-Deploy: die Site-Datei nach `/opt/edge/sites/` kopieren und Caddy neu laden, statt den eigenen `Caddyfile` hochzuladen.

### Phase 3 – Server einrichten

1. `/opt/edge` anlegen, fascis umstellen (etwa 1 Minute Unterbruch) und prüfen, ob fascis normal läuft.
2. Bei all-inkl einen A- und einen AAAA-Eintrag für `veholio.ch` (und `www`) auf den Server setzen.
3. Bei der Storage Box ein Unterkonto für die Veholio-Backups anlegen. Das kostet nichts und trennt die Backups der beiden Apps.
4. `/opt/fahrzeugausweis/.env` füllen. Die Geheimnisse erzeugt `server-setup.sh`. Selbst eintragen:
   - SMTP: ein all-inkl-Postfach, Port 587. Hetzner sperrt bei neuen Servern ausgehend die Ports 25 und 465.
   - KI-Zugang.
   - Stripe-Schlüssel, zuerst im Testmodus.

   KI- und Stripe-Zugang lassen sich aus den Vercel-Einstellungen übernehmen.
5. Bei GitHub einen eigenen Deploy-Schlüssel für dieses Repo anlegen, dazu die Secrets `DEPLOY_HOST` und `DEPLOY_SSH_KEY` und die Variable `DEPLOY_ENABLED=true`. Dann das erste Deploy starten.

### Phase 4 – Abnahme

- [ ] HTTPS auf `veholio.ch`, und `www` leitet weiter.
- [ ] Registrierung, Bestätigungs-E-Mail, Magic Link und 2FA.
- [ ] Scan mit Texterkennung im Browser und mit KI-Rückfall.
- [ ] Dokument mit etwa 15 MB hochladen und wieder öffnen.
- [ ] Alle drei Cron-Jobs einmal von Hand auslösen und die Antwort im Log prüfen.
- [ ] Backup auslösen und testweise in eine leere Datenbank wiederherstellen.
- [ ] Stripe-Testkauf, Webhook kommt an, Kundenportal funktioniert.
- [ ] Web-Push auf Android und iOS.
- [ ] `/api/health` bei einem Uptime-Dienst eintragen.
- [ ] fascis läuft unverändert.

### Phase 5 – Vercel und Supabase abschalten

- [ ] Stripe-Webhook auf `https://veholio.ch/api/stripe/webhook` umstellen (`npm run stripe:setup -- --webhook-url=…`).
- [ ] Rechtstexte in DE, FR und IT anpassen: Hosting, Datenbank und Dateien bei Hetzner Online GmbH in Deutschland. Betroffen sind `src/content/legal.ts` (Abschnitt Empfänger und Datenschutz), die FAQ «Wo werden meine Daten gespeichert?» in `src/content/faq.ts` und die Texte in `messages/*.json`, die den Speicherort nennen.
- [ ] `vercel.json` löschen.
- [ ] Vercel: die Git-Verbindung trennen, damit Pushes nicht mehr dort bauen. Danach das Projekt löschen.
- [ ] Supabase: eine letzte Kopie der Datenbank als Archiv ziehen (`pg_dump`), das Projekt pausieren und nach ein paar Tagen löschen.

## 6. Bis zum Umzug beachten

Damit der Umzug einfach bleibt, beim Weiterentwickeln nichts einbauen, was nur bei Vercel oder Supabase läuft:

- **Vercel:** keine `@vercel/*`-Pakete (Blob, KV, Edge Config, Analytics) und kein Edge-Runtime.
- **Supabase:** weder Supabase Auth noch Realtime, Edge Functions oder die Data API.
- **Dateien:** immer über `storage()` aus `src/lib/storage`.
- **Neue Zeitpläne:** als Endpunkt unter `/api/cron/…` mit `CRON_SECRET`, wie die bestehenden drei.
