# Partnerangebote Autoversicherung (Affiliate): Umsetzungsplan

> Stand: 17.12.2026 · Status: **Plan, Entscheide vom 17.12.2026 in Abschnitt 10, noch nicht umgesetzt.** Ergänzt [PLAN.md](PLAN.md). Dort waren Partner-Integrationen für V2 vorgesehen. Dieser Plan zieht den Versicherungsvergleich vor.

---

## 0. Zusammenfassung

Wer in der App seine Autoversicherung erfasst, sieht vor der Kündigungsfrist ein gekennzeichnetes Partnerangebot: «Prämien vergleichen». Ein Klick führt zu einem Vergleichsportal. Fordert die Person dort eine Offerte an oder schliesst sie ab, zahlt der Partner eine Provision.

Drei Entscheide prägen den Plan:

1. **Wir vergleichen nicht selbst, wir verweisen weiter.** Eine Website mit Provisionsinteresse, die Versicherungen nach individuellen Angaben vergleicht oder rangiert, gilt in der Schweiz als Versicherungsvermittlerin (Art. 182a Abs. 2 AVO). Comparis wurde genau so eingestuft (BVGE 2024 IV/3). Die App zeigt deshalb keine Prämien, Ranglisten oder Empfehlungen für einzelne Versicherer. Sie leitet an ein Portal weiter, das selbst als Vermittler auftritt. Details und Prüfbedarf in Abschnitt 2.
2. **Daten gehen nur mit Einwilligung weiter.** Ohne Zustimmung erfährt der Partner nichts über die Person, nur eine zufällige Klick-ID. Fahrzeugdaten zum Vorausfüllen gehen nur mit, wenn die Person das beim Absprung wählt.
3. **Alles ist vorbereitet, der Partner kommt per Konfiguration.** UI, Datenmodell, Tracking und Auswertung werden mit einem Mock-Partner gebaut und getestet, wie heute Mock-KI und Mock-Abrechnung. Ein echter Partner wird über Umgebungsvariablen und einen Eintrag im Partnerregister aktiviert. UI und Datenmodell bleiben dabei unverändert.

Wunschpartner ist **comparis.ch** (Abschnitt 6). Die Angebote erscheinen in allen Plänen, und die App geht bald live, damit die Anfrage an comparis mit einem echten Produkt läuft.

---

## 1. Ausgangslage im Code

| Was es schon gibt | Wo | Nutzen für die Partnerangebote |
|---|---|---|
| Versicherer, Policenablauf, Kündigungsfrist in Monaten | `vehicle.insuranceCompany`, `insuranceRenewalDate`, `insuranceNoticeMonths` in `src/lib/db/schema.ts`; Formular in `src/components/vehicles/vehicle-form.tsx` (Karte «Termine») | Grundlage für das Wechselfenster |
| Automatische Erinnerung «Letzter Tag für die Kündigung der Versicherung» | `nextInsuranceNoticeDate` in `src/lib/reminders/schedule.ts`, `src/lib/reminders/sync.ts`; Vorlauf 14 Tage | Wichtigster Zeitpunkt für das Angebot |
| Kosten der Kategorie «Versicherung» | `cost_entry.category = 'insurance'` | Jahresprämie vorschlagen |
| Dokumentkategorie «Versicherungspolice» | `document.category = 'insurance'` | später: Police lesen (Phase «später») |
| E-Mail-Sammelmeldung, Web-Push | `src/lib/reminders/notify.ts`, `src/lib/email/templates.ts` | Angebotsblock in der E-Mail, nur mit Opt-in |
| Keine Tracking-Cookies, Analytics ohne Cookies, strenge CSP | `next.config.ts`, `src/components/site/analytics.tsx`, `src/content/legal.ts` | Tracking läuft serverseitig, keine Partner-Skripte in der App |
| Admin, Audit-Log, Datenexport, Aufräum-Cron, Cron-Schutz | `src/lib/admin/stats.ts`, `src/lib/audit.ts`, `src/app/api/export/route.ts`, `src/lib/cleanup.ts`, `src/lib/cron.ts` | Auswertung, Auskunft, Löschfristen |

**Was fehlt:** Deckungsart und Prämie, Einstellungen für Partnerangebote, Klick- und Provisionsdaten, die Platzierungen in der UI und die Rechtstexte dazu.

---

## 2. Rechtlicher Rahmen

> Das ist keine Rechtsberatung. **Entscheid:** Die Einstufung der Weiterleitung klärst du zuerst mit comparis. Eine Fachperson für Versicherungsaufsichtsrecht, Lauterkeitsrecht und Datenschutz kommt bei Bedarf dazu. comparis kann sagen, wie sie die Weiterleitung einordnet. Die Verantwortung für die App bleibt aber bei dir, und comparis hat ein eigenes Interesse an der Partnerschaft. Spätestens bei Zweifeln und für die Rechtstexte, die ohnehin vor dem Launch geprüft werden müssen (DEPLOYMENT.md, Abschnitt 8), eine Fachperson beiziehen. Der Plan ist so gebaut, dass ihr Ergebnis nur Konfiguration oder Texte ändert.

### 2.1 Versicherungsvermittlung (VAG und AVO, Fassung seit 1.1.2024)

- Vermittler ist, wer im Interesse von Versicherern oder Dritten Versicherungsverträge anbietet oder abschliesst (Art. 40 Abs. 1 VAG). Laut Verordnung genügt schon Beraten oder Vorschlagen (Art. 182a Abs. 1 AVO).
- Eine Website mit wirtschaftlichem Interesse gilt als Vermittlerin, wenn sie aufgrund individueller Angaben Verträge zur Auswahl anzeigt oder eine Rangliste mit Preis- und Produktvergleich erstellt (Art. 182a Abs. 2 AVO). Wer nur Daten oder Informationen zur Verfügung stellt, vermittelt nicht (Abs. 3).
- Die FINMA hat comparis.ch als ungebundene Vermittlerin eingestuft. Das Bundesverwaltungsgericht hat die Beschwerde dagegen abgewiesen (BVGE 2024 IV/3, B-5886/2023 vom 5.7.2024). Entscheidend waren der Vergleich nach individuellen Angaben und die Links zur Offertanfrage.
- Ungebundene Vermittler müssen vor der Tätigkeit im FINMA-Register eingetragen sein (Art. 41 VAG). Dazu kommen Ausbildungs- und Informationspflichten.

**Folge für die App (Variante «Weiterleitung»):**

- Kein eigener Prämienvergleich, keine Rangliste, keine Empfehlung wie «Versicherer X ist für dich am günstigsten» und keine Prämien aus einer Partner-Schnittstelle in der App.
- Das Angebot ist für alle gleich: «Prämien vergleichen bei [Portal]». Nur der **Zeitpunkt** richtet sich nach den Daten der Person (Kündigungsfrist), nicht der Inhalt.
- Vergleich, Offerte und Abschluss finden auf der Seite des Portals statt, klar als fremde Seite erkennbar.
- Das Vorausfüllen mit Fahrzeugdaten ist eine Datenweitergabe, kein eigener Vergleich. Ob es zusammen mit der Provision schon als «Vorschlagen» gilt, muss die Prüfung klären. Darum lässt es sich pro Partner abschalten.
- Ein Vergleich direkt in der App (Prämien per Partner-Schnittstelle anzeigen) wäre sehr wahrscheinlich Vermittlung. Dafür bräuchte es eine FINMA-Registrierung oder eine Anbindung als gebundener Vermittler eines Partners. Das ist **nicht Teil dieses Plans**.

### 2.2 Werbung kennzeichnen (UWG)

- Partnerangebote sind Werbung und werden überall so gekennzeichnet: Badge «Partnerangebot» und der Satz «Wir erhalten eine Provision, wenn du über diesen Link eine Offerte anforderst oder abschliesst.» Den Zusatz «Für dich ändert sich der Preis nicht» verwenden wir nur, wenn der Partner das schriftlich bestätigt.
- Keine Aussagen, die wir nicht belegen können («bis zu 40 % sparen», «unabhängiger Vergleich»). Das entspricht dem Grundsatz «nur belegbare Aussagen» aus PLAN.md, Abschnitt 1.
- Werbe-E-Mails brauchen eine Einwilligung (Art. 3 Abs. 1 lit. o UWG). Die Ausnahme für eigene ähnliche Produkte greift bei Partnerangeboten nicht. Darum kommt der Angebotsblock nur mit eigener Einwilligung in E-Mails (bei der Registrierung oder in den Einstellungen, siehe 4.6) und nie in Push-Meldungen.
- Die Einwilligung muss freiwillig und eindeutig sein: eine eigene Checkbox, nicht angekreuzt und nicht an die Zustimmung zu den AGB gekoppelt. Vorangekreuzte oder mit den AGB gekoppelte Einwilligungen sind nach der DSGVO unwirksam und auch nach dem UWG heikel.

### 2.3 Datenschutz (revDSG, DSGVO)

- Ohne Einwilligung geht nur eine zufällige Klick-ID an den Partner. Name, E-Mail, Kontrollschild, Stammnummer, VIN und Halterdaten gehen nie mit (Liste in 5.5).
- Fahrzeugdaten zum Vorausfüllen gehen nur nach aktiver Wahl beim Absprung mit. Die Person sieht vorher die Liste der Felder.
- Die App lädt keine Partner-Skripte, Pixel oder iframes. Cookies setzt erst die Website des Partners, dafür ist der Partner verantwortlich.
- Rechtstexte in DE/FR/IT ergänzen:
  - **Datenschutzerklärung:** neuer Abschnitt «Partnerangebote» mit Zweck, Empfängern, Klick-ID, Provisionsabrechnung, Aufbewahrung und Widerruf.
  - **AGB:** kurzer Hinweis auf Partnerangebote und Provisionen.
  - **Neue öffentliche Seite «So finanzieren wir uns»:** Abo, Partnerangebote, keine Datenverkäufe.

---

## 3. Produktgrundsätze

1. **Nutzen zuerst.** Die Erinnerung an die Kündigungsfrist bleibt der Kern. Das Angebot ist eine zusätzliche Aktion daneben.
2. **Im richtigen Moment, nicht dauernd.** Hervorgehoben wird das Angebot nur im Wechselfenster. Sonst steht nur ein dezenter Link in der Versicherungskarte.
3. **Höchstens ein Angebot pro Bildschirm.** «Nicht jetzt» blendet es bis zum nächsten Wechselfenster aus.
4. **Jederzeit abschaltbar** in den Einstellungen, mit sofortiger Wirkung.
5. **Gleiche Regeln in allen Plänen** (entschieden): Gratis, Plus und Pro sehen die Angebote gleich, alle können sie abschalten.

---

## 4. Nutzerablauf und UI

### 4.1 Versicherung erfassen (erweitert)

Die Versicherungsfelder bekommen eine eigene Karte «Versicherung» im Fahrzeugformular. Heute stehen sie in der Karte «Termine».

| Feld | Neu? | Eingabe | Zweck |
|---|---|---|---|
| Versicherer | bestehend | Text; später Auswahlliste der Schweizer Motorfahrzeugversicherer plus «Andere» | Anzeige; die Liste vermeidet Tippvarianten in Auswertungen |
| Deckung | **neu** | Haftpflicht · Teilkasko · Vollkasko | Kontext für den Wechsel |
| Jahresprämie (CHF) | **neu** | Betrag | Eigene Kosten sichtbar. Vorschlag aus den Kosteneinträgen «Versicherung» der letzten 12 Monate |
| Policenablauf | bestehend | Datum | Berechnung der Kündigungsfrist |
| Kündigungsfrist (Monate) | bestehend | Zahl, Standard 3 | Berechnung der Kündigungsfrist |

Nach dem Speichern erscheint der Hinweis «Wir erinnern dich vor dem letzten Kündigungstag am TT.MM.JJJJ.» Direkt nach dem Erfassen zeigen wir **kein** Angebot. Das wirkte aufdringlich.

### 4.2 Wechselfenster

- `noticeDate` ist der nächste letzte Kündigungstag. Er wird mit der bestehenden Funktion `nextInsuranceNoticeDate` berechnet.
- Das Wechselfenster läuft von `noticeDate − 60 Tage` bis `noticeDate`. Die Dauer ist konfigurierbar (`OFFERS_WINDOW_DAYS`).
- Ausserhalb des Fensters gibt es nur den dezenten Link in der Versicherungskarte.
- Fehlen die Versicherungsdaten, zeigt die App statt eines Angebots die Aufforderung «Versicherung erfassen». So kommen die Daten zusammen, die das Fenster braucht.
- **Entschieden:** 60 Tage als Wechselfenster. Der Standard-Vorlauf der Erinnerung «Kündigungsfrist Versicherung» steigt von 14 auf 30 Tage (`DEFAULT_LEAD_DAYS.insurance`). 14 Tage reichen kaum, um Offerten einzuholen und zu kündigen. Die Migration setzt bestehende automatische Versicherungs-Erinnerungen mit dem alten Standard von 14 Tagen auf 30 Tage. Andere, selbst gewählte Vorläufe bleiben.

### 4.3 Platzierungen

| # | Ort | Wann | Form | Datei |
|---|---|---|---|---|
| P1 | Fahrzeug-Übersicht, neue Karte «Versicherung» | immer, wenn eine Versicherung erfasst ist | Daten und dezenter Link «Prämien vergleichen»; im Fenster hervorgehoben mit «noch X Tage» | `src/app/[locale]/app/vehicles/[id]/page.tsx` |
| P2 | Erinnerung «Kündigungsfrist Versicherung» | im Fenster | zweite Aktion neben «Erledigt»: «Angebote vergleichen» | `src/components/reminders/reminder-item.tsx` |
| P3 | Übersicht (Dashboard) | im Fenster, höchstens eine Karte (das Fahrzeug mit der nächsten Frist) | Karte in der Seitenspalte | `src/app/[locale]/app/page.tsx` |
| P4 | E-Mail-Sammelmeldung | nur mit Einwilligung (4.6) und nur, wenn die Kündigungs-Erinnerung in der E-Mail steht | ein gekennzeichneter Absatz mit Link | `src/lib/email/templates.ts`, `src/lib/reminders/notify.ts` |
| P5 | Öffentlicher Ratgeber «Autoversicherung wechseln» | immer | SEO-Seite mit Partnerlink, ohne Login | später |
| – | Push-Meldungen | nie | – | – |

Skizze P1 im Wechselfenster (Handy):

```
┌───────────────────────────────────────────┐
│ Versicherung                               │
│ Beispiel-Versicherung · Vollkasko          │
│ CHF 1'240 pro Jahr · Ablauf 31.12.2027     │
│                                            │
│ ┌───────────────────────────────────────┐ │
│ │ Partnerangebot                         │ │
│ │ Noch 23 Tage bis zum letzten           │ │
│ │ Kündigungstag (30.09.2027).            │ │
│ │ Vergleiche die Prämien, bevor sich     │ │
│ │ deine Police um ein Jahr verlängert.   │ │
│ │                                        │ │
│ │ [ Prämien vergleichen ↗ ]  Nicht jetzt │ │
│ │ Wir erhalten eine Provision, wenn du   │ │
│ │ über diesen Link abschliesst.          │ │
│ └───────────────────────────────────────┘ │
└───────────────────────────────────────────┘
```

### 4.4 Absprung mit Einwilligung

Der erste Klick auf ein Angebot öffnet eine Zwischenseite: als Sheet von unten auf dem Handy, als Dialog auf dem Desktop. Route: `/app/offers/[vehicleId]?placement=…`

```
┌───────────────────────────────────────────┐
│ Weiter zu [Portal]                         │
│                                            │
│ [Portal] vergleicht die Prämien und        │
│ erstellt die Offerten. Wir erhalten eine   │
│ Provision, wenn du dort abschliesst.       │
│                                            │
│ Formular mit deinen Fahrzeugdaten          │
│ vorausfüllen?                              │
│  · Marke und Typ: VW Golf 1.5 TSI          │
│  · 1. Inverkehrsetzung: 03.2021            │
│  · Typengenehmigung: 1VB…                  │
│  · Leistung, Treibstoff, Versicherer       │
│ Nie übergeben: Name, E-Mail, Kontroll-     │
│ schild, Stammnummer, Fahrgestellnummer.    │
│                                            │
│ [ Mit Fahrzeugdaten weiter ↗ ]             │
│ [ Ohne Daten weiter ↗ ]                    │
│ ☐ Meine Wahl merken                        │
└───────────────────────────────────────────┘
```

- **«Mit Fahrzeugdaten weiter»** übergibt die erlaubten Felder. Den Knopf gibt es nur, wenn der Partner das Vorausfüllen unterstützt und es freigegeben ist.
- **«Ohne Daten weiter»** übergibt nur die Klick-ID.
- **«Meine Wahl merken»** speichert die Wahl als Einstellung (immer oder nie). Danach geht ein Klick direkt zur Weiterleitung, ohne Zwischenseite.
- Das Portal öffnet in einem neuen Tab (`target="_blank" rel="sponsored noopener"`), die App bleibt offen.

### 4.5 Nach dem Absprung

Öffnet die Person das Fahrzeug innerhalb von 30 Tagen nach einem Klick wieder, fragt die App: «Hast du die Versicherung gewechselt?»

- «Ja, Daten aktualisieren» öffnet das Formular für den neuen Versicherer und das neue Ablaufdatum.
- «Nein» blendet die Frage aus.

So bleiben die Daten aktuell und das nächste Wechselfenster stimmt. Ausserdem gibt es eine eigene, grobe Erfolgskennzahl, unabhängig vom Partner.

### 4.6 Einwilligung für E-Mails bei der Registrierung

Wie bei anderen Diensten üblich, fragt die Registrierung (`src/app/[locale]/(auth)/register/register-form.tsx`) die Einwilligung gleich mit ab: als zweite, freiwillige Checkbox unter der Pflicht-Checkbox für AGB und Datenschutz.

```
☐ Ich akzeptiere die AGB und die Datenschutzerklärung.      (Pflicht, wie heute)

☐ Ja, ich möchte per E-Mail Hinweise auf Partnerangebote     (freiwillig)
  erhalten, z. B. einen Prämienvergleich vor meiner
  Kündigungsfrist. Abmelden jederzeit in den Einstellungen
  oder über den Link in jeder E-Mail.
```

- **Eigene Checkbox, nicht angekreuzt.** Sie ist nicht Teil der AGB-Zustimmung, und die Registrierung funktioniert auch ohne sie (siehe 2.2).
- **Speichern:** `offersEmail = true` und `offersEmailConsentAt` mit dem Zeitpunkt, dazu ein Audit-Eintrag `offers.consent` mit der Quelle `register`. Technisch kommt `offersEmail` als `additionalFields`-Feld mit `input: true` in `src/lib/auth.ts`. Den Zeitstempel setzt der Server im Better-Auth-Hook beim Anlegen des Kontos, nicht der Browser.
- **Wirksam erst nach bestätigter E-Mail-Adresse.** Die Bestätigung gibt es schon heute. Die Bestätigungs-E-Mail erwähnt die Einwilligung in einem Satz, das dient auch als Nachweis.
- **Abmelden:** Jede E-Mail mit Angebotsblock enthält einen Link, der nur die Partnerangebote abbestellt, ohne Login (signierter Link). Die Erinnerungen bleiben aktiv.
- **Bestehende Konten:** einmaliger Hinweis in der App (Karte auf der Übersicht) mit derselben Checkbox. Per E-Mail fragen wir nicht nach, denn das wäre selbst schon Werbung.

### 4.7 Einstellungen

Neue Karte «Partnerangebote» in `/app/settings` (`src/app/[locale]/app/settings/page.tsx`):

- Schalter «Partnerangebote in der App anzeigen» (Standard: an)
- Schalter «Partnerangebote per E-Mail» (Standard: aus, ausser bei Einwilligung bei der Registrierung; Zeitstempel bei jeder Änderung)
- Auswahl «Fahrzeugdaten an Partner übergeben»: jedes Mal fragen (Standard) · immer · nie
- Liste der aktiven Partner mit den Feldern, die übergeben werden können, und Link auf «So finanzieren wir uns»

### 4.8 Texte

Neuer Namespace `offers` in `messages/{de,fr,it}.json`. Entwürfe auf Deutsch:

- Badge: «Partnerangebot»
- Karte im Fenster: «Noch {days} Tage bis zum letzten Kündigungstag. Vergleiche die Prämien, bevor sich deine Police um ein Jahr verlängert.»
- Hinweis: «Wir erhalten eine Provision, wenn du über diesen Link eine Offerte anforderst oder abschliesst.»
- Ausserhalb des Fensters: «Prämien vergleichen»
- Checkbox bei der Registrierung: siehe 4.6

FR und IT werden wie die übrigen Texte vor dem Launch gegengelesen.

---

## 5. Technische Architektur

### 5.1 Ablauf

```
Klick auf «Prämien vergleichen»
  → /app/offers/[vehicleId]                Zwischenseite mit Einwilligung (Login, Besitzer-Check)
  → GET /api/offers/go?vehicle&partner&placement&share
       1. prüft Session, Besitz, Einstellungen, Partner aus der Konfiguration
       2. legt offer_click an (id = Klick-ID)
       3. baut die Partner-URL: Sub-ID = Klick-ID, plus erlaubte Felder bei share=1
       4. 302-Weiterleitung
  → Portal / Netzwerk (Vergleich, Offerte, Abschluss)
  → Lead oder Abschluss mit Sub-ID
       a) POST /api/offers/postback/[network]   Server-zu-Server, sofort
       b) GET /api/cron/offers-sync             täglicher Abgleich mit dem Report des Netzwerks
  → offer_conversion → Admin-Auswertung
```

### 5.2 Module in `src/lib/offers/`

| Datei | Inhalt |
|---|---|
| `partners.ts` | Partnerregister: ID, Name, Kategorie (`car_insurance`), Netzwerk, Ziel-URL je Sprache, Name des Sub-ID-Parameters, erlaubte Vorausfüll-Felder mit Zuordnung, aktiv ja/nein, Vergütungsmodell (nur für die Anzeige im Admin). Geheimnisse kommen aus der Umgebung. |
| `eligibility.ts` | Reine Funktion `(fahrzeug, einstellungen, ausblendungen, heute) → Platzierungen`. Berechnet Wechselfenster, Opt-outs und «Nicht jetzt». Unit-getestet wie `schedule.ts`. |
| `handoff.ts` | Datenminimierung: baut aus Fahrzeug und Partner-Zuordnung die Parameter. Erlaubte Felder stehen in einer Allowlist, Halter- und Identifikationsfelder sind ausgeschlossen. |
| `network.ts` | Schnittstelle `AffiliateNetwork` mit `buildUrl`, `verifyPostback`, `parsePostback` und optional `fetchReport`. Umsetzungen: `mock` und `generic-postback`. Netzwerkspezifische Adapter kommen dazu, sobald der Partner feststeht. Gleiches Muster wie `ExtractionProvider` beim Scan. |
| `tracking.ts` | Impressionen (nur als Tageszähler), Klicks, Conversions; idempotent. |
| `service.ts` | Einstellungen lesen und schreiben, «Nicht jetzt», «Gewechselt?». |

### 5.3 Datenmodell (Migration `0002_offers`)

**Neue Spalten**

| Tabelle | Spalte | Typ | Standard | Zweck |
|---|---|---|---|---|
| `vehicle` | `insuranceCoverage` | text (`liability` \| `partial` \| `full`) | null | Deckung |
| `vehicle` | `insurancePremiumChf` | numeric(10,2) | null | Jahresprämie |
| `user` | `offersInApp` | boolean | true | Angebote in der App |
| `user` | `offersEmail` | boolean | false | Opt-in für E-Mail |
| `user` | `offersEmailConsentAt` | timestamptz | null | Nachweis der Einwilligung |
| `user` | `offersDataSharing` | text (`ask` \| `always` \| `never`) | `ask` | Vorausfüllen |

Die neuen `user`-Spalten müssen wie `emailReminders` auch in `additionalFields` in `src/lib/auth.ts` eingetragen werden: `offersEmail` mit `input: true` (Checkbox bei der Registrierung), die übrigen mit `input: false`.

**Neue Tabellen**

`offer_click`: ein Klick auf ein Angebot

| Spalte | Typ | Hinweis |
|---|---|---|
| `id` | uuid, PK | Klick-ID; geht als Sub-ID an den Partner |
| `userId` | text → user, `on delete set null` | Personenbezug, wird nach Frist entfernt |
| `vehicleId` | uuid → vehicle, `on delete set null` | |
| `partnerId` | text | |
| `placement` | text | `vehicle_card` \| `reminder` \| `dashboard` \| `email` \| `guide` |
| `locale` | text | |
| `dataShared` | boolean | |
| `sharedFields` | jsonb (string[]) | nur Feldnamen, keine Werte |
| `createdAt` | timestamptz | Index |

`offer_conversion`: ein Lead oder Abschluss, den der Partner meldet

| Spalte | Typ | Hinweis |
|---|---|---|
| `id` | uuid, PK | |
| `clickId` | uuid → offer_click, `on delete set null`, nullable | Conversions ohne zuordenbaren Klick bleiben erhalten |
| `partnerId` | text | |
| `externalId` | text | Transaktions-ID des Netzwerks; **unique mit `partnerId`** (Idempotenz) |
| `type` | text | `lead` \| `sale` |
| `status` | text | `pending` \| `approved` \| `rejected` \| `paid` |
| `commissionChf` | numeric(10,2) | |
| `currency`, `amountOriginal` | text, numeric | falls nicht in CHF abgerechnet wird |
| `occurredAt`, `createdAt`, `updatedAt` | timestamptz | |
| `raw` | jsonb | Postback ohne Personendaten |

`offer_dismissal`: «Nicht jetzt», mit `userId`, `vehicleId` und `until` (Ende des aktuellen Wechselfensters).

`offer_impression_daily`: Tageszähler ohne Personenbezug (`day`, `partnerId`, `placement`, `count`) für die Klickrate.

### 5.4 Endpunkte

| Route | Zweck | Schutz |
|---|---|---|
| `GET /[locale]/app/offers/[vehicleId]` | Zwischenseite mit Einwilligung | Login, Besitzer-Check |
| `GET /api/offers/go` | Klick speichern und weiterleiten | Session, Besitzer-Check, Ziel nur aus der Partnerkonfiguration (kein offener Redirect), Rate-Limit; Doppelklicks innerhalb von 30 min werden zusammengefasst |
| `POST /api/offers/postback/[network]` | Conversion vom Netzwerk | Signatur oder Geheimnis des Netzwerks, wenn möglich IP-Allowlist, idempotent, Rate-Limit |
| `GET /api/cron/offers-sync` | täglicher Abgleich der Status (`pending` → `approved`/`rejected`) | `isCronAuthorized` aus `src/lib/cron.ts`, neuer Eintrag in `vercel.json` |
| `GET /api/offers/unsubscribe` | Partnerangebote per E-Mail abbestellen, aus dem Link in der E-Mail | signierter Link (HMAC, `OFFERS_SIGNING_SECRET`), ohne Login; ändert nur `offersEmail` |
| Server Actions | Einstellungen, «Nicht jetzt», «Gewechselt?» | wie die bestehenden Actions |
| `GET /api/offers/mock-partner` | Mock-Partner für Entwicklung und Tests: zeigt die empfangenen Parameter, löst per Knopf einen Postback aus | nur bei `OFFERS_CAR_INSURANCE_PARTNER=mock` |

Weitere technische Punkte:

- Der Link zu `/api/offers/go` ist ein normales `<a>`, kein `next/link`. Sonst würde das Vorladen Klicks erzeugen.
- Die CSP muss nicht geändert werden. Weiterleitungen in einem Tab schränkt sie nicht ein, und es laden keine Partner-Skripte. Nur ein späteres Partner-Widget im iframe bräuchte einen Eintrag in `frame-src`.
- Mit der bestehenden `Referrer-Policy: strict-origin-when-cross-origin` sieht der Partner nur unsere Domain, nicht den Pfad mit der Fahrzeug-ID.

### 5.5 Datenweitergabe beim Vorausfüllen

| Daten | Quelle | Weitergabe | Grund |
|---|---|---|---|
| Marke und Typ | Feld 21 | mit Einwilligung | Grundlage jeder Offerte |
| 1. Inverkehrsetzung | Feld 36 | mit Einwilligung | prämienrelevant |
| Typengenehmigung | Feld 24 | mit Einwilligung | bestimmt das Modell eindeutig, Schweizer Rechner fragen oft danach |
| Fahrzeugart, Treibstoff, Leistung, Hubraum | Fahrzeugtyp, Treibstoff, Felder 76 und 37 | mit Einwilligung | prämienrelevant |
| Aktueller Versicherer, Deckung, Policenablauf | Karte «Versicherung» | mit Einwilligung | Zeitpunkt des Wechsels |
| Kontrollschild, Stammnummer, Fahrgestellnummer | Felder 15, 18, 23 | **nie** (Phase 1) | identifizieren das Fahrzeug und über die Halterauskunft die Person |
| Halterdaten, Name, E-Mail, Geburtsdatum | Felder 01–09, Konto | **nie** | nicht nötig |
| Jahresprämie | Karte «Versicherung» | **nie** (Phase 1) | nicht nötig für eine Offerte |

Wie die Daten übergeben werden (URL-Parameter oder Schnittstelle) und in welchem Format, bestimmt die Dokumentation des Partners. Bietet der Partner kein Vorausfüllen an, gibt es nur «Weiter».

### 5.6 Konfiguration

```
OFFERS_ENABLED=false              # Hauptschalter; aus: keine Platzierung, Endpunkte antworten 404
OFFERS_WINDOW_DAYS=60             # Wechselfenster vor dem letzten Kündigungstag
OFFERS_SIGNING_SECRET=…           # signiert Zwischenseite und Abmeldelinks (sonst von BETTER_AUTH_SECRET abgeleitet)
OFFERS_CAR_INSURANCE_PARTNER=mock # aktiver Partner für die Kategorie; mock = Testpartner
OFFER_<ID>_URL_DE / _FR / _IT     # Tracking-Link je Sprache, vom Netzwerk (nur https)
OFFER_<ID>_NAME                   # Anzeigename, z. B. auf der Zwischenseite
OFFER_<ID>_SUBID_PARAM            # Parameter für die Klick-ID, Standard subid
OFFER_<ID>_POSTBACK_SECRET        # zum Prüfen der Postbacks
OFFER_<ID>_REPORT_URL             # optional, für den täglichen Abgleich (https, JSON)
OFFER_<ID>_REPORT_API_KEY         # optional, Bearer-Token für den Report
```

Dazu ein Eintrag in `.env.example`, in der Tabelle «Testmodus / Produktiv» im README und eine Statuszeile in `systemStatus()` im Admin.

### 5.7 Admin-Auswertung

Neuer Abschnitt in `/app/admin` (`src/lib/admin/stats.ts`), letzte 30 Tage, pro Partner und Platzierung:

- Impressionen, Klicks, Klickrate
- Leads, Abschlüsse, Conversion-Rate
- Provision offen, bestätigt, abgelehnt, ausbezahlt
- Liste der letzten Conversions ohne Personendaten
- CSV-Export für die Buchhaltung

### 5.8 Datenschutz im Betrieb

- **Datenexport** (`/api/export`): Klicks der Person aufnehmen (Datum, Partner, übergebene Felder).
- **Konto löschen:** `offer_click.userId` wird `null`. Die Provisionsdaten bleiben ohne Personenbezug für die Buchhaltung.
- **Aufräum-Cron** (`RETENTION` in `src/lib/cleanup.ts`): Personenbezug in `offer_click` nach 13 Monaten entfernen (`userId` und `vehicleId` auf `null`). Provisionsdaten zehn Jahre aufbewahren (Geschäftsbücher, Art. 958f OR). Beide Fristen stehen in Abschnitt 9 der Datenschutzerklärung.
- **Audit-Log:** Änderungen der Einwilligungen als `offers.consent`.

### 5.9 Tests

**Unit (Vitest)**

- Wechselfenster: Grenzen, Jahreswechsel, fehlende Daten, Kündigungsfrist 0
- Datenminimierung: ausgeschlossene Felder kommen nie in die URL
- Link-Bau: nur konfigurierte Hosts, Sub-ID gesetzt, richtige Sprache
- Postback: Signatur, Idempotenz (dieselbe Transaktion zweimal), Statuswechsel, unbekannte Klick-ID

**E2E (Playwright, mit Mock-Partner)**

- Versicherung erfassen → im Fenster erscheint die gekennzeichnete Karte → Zwischenseite → «Ohne Daten weiter» → der Mock-Partner erhält nur die Sub-ID → Postback → der Admin zeigt die Conversion
- «Mit Fahrzeugdaten weiter» → der Mock-Partner erhält genau die erlaubten Felder
- Schalter aus: keine Platzierung. «Nicht jetzt»: weg bis zum nächsten Fenster
- Registrierung: zweite Checkbox ist nicht angekreuzt, Registrierung klappt ohne sie; mit Haken sind `offersEmail` und Zeitstempel gesetzt
- E-Mail: Angebotsblock nur mit Einwilligung und bestätigter Adresse; der Abmeldelink schaltet nur die Partnerangebote ab
- `OFFERS_ENABLED=false` (Standard): nichts sichtbar, Endpunkte antworten 404. Die bestehenden Tests bleiben unverändert grün.

---

## 6. Partner und Netzwerke

| Weg | Beispiele | Vorteil | Nachteil |
|---|---|---|---|
| Vergleichsportal direkt | comparis.ch, bonus.ch, FinanceScout24 | ein Partner, echter Vergleich, Portal tritt selbst als Vermittler auf | Konditionen verhandeln, eventuell Mindestvolumen |
| Affiliate-Netzwerk | z. B. Awin; für die Schweiz wird Connects genannt | einheitliches Tracking, Auszahlung, Reports | das Netzwerk prüft die Website; Programme kommen und gehen |
| Einzelner Versicherer | Programme einzelner Versicherer | einfach | kein Vergleich, wirkt wie Werbung für einen Anbieter |

**Entschieden:** ein Vergleichsportal direkt als Hauptpartner, Wunschpartner **comparis.ch**.

- Ein öffentliches Partnerprogramm von comparis.ch habe ich nicht gefunden (Stand 17.12.2026), weder auf der eigenen Website noch bei Awin. Die Zusammenarbeit muss also direkt bei comparis angefragt werden (Werbung oder Partnerschaften), mit den Fragen unten.
- comparis wird nach Reichweite fragen (Nutzerzahlen, Fahrzeuge, Sprachregionen). Die Admin-Zahlen nach dem Launch helfen dabei.
- Klappt es nicht oder dauert es, sind bonus.ch, FinanceScout24 oder ein Netzwerk die Ausweichmöglichkeiten. Der Partner ist per Konfiguration austauschbar.
- Aktuelle Konditionen konnte ich für keinen Anbieter belastbar finden. Die Einträge in Verzeichnissen von Partnerprogrammen sind teils mehrere Jahre alt.

**Fragen an den Partner:**

1. **Vergütung:** pro Lead (Offertanfrage) oder pro Abschluss? Höhe, Stornoregeln, Auszahlung in CHF, MWST
2. **Tracking:** Name des Sub-ID-Parameters, Server-zu-Server-Postback (Format, Signatur), Report-Schnittstelle
3. **Zuordnung:** Laufzeit des Trackings (z. B. 30 Tage), Wechsel des Geräts
4. **Deep Links** je Sprache (DE/FR/IT) direkt zum Autoversicherungsrechner
5. **Vorausfüllen:** welche Parameter, welche Formate (Typengenehmigung, Datum)
6. **Werbemittel und Markenrichtlinien:** Logo, Pflichttexte
7. **Erlaubte Kanäle:** in der App, E-Mail mit Opt-in, Ratgeberseite
8. **Preis:** schriftliche Bestätigung, dass der Preis für Nutzer gleich bleibt
9. **Vermittlerstatus:** ist der Partner im FINMA-Register eingetragen, und wie stuft er unsere Weiterleitung ein (inkl. Vorausfüllen der Fahrzeugdaten)? Die Antwort bitte schriftlich, sie ist die Grundlage für den Entscheid in Abschnitt 2.

**Voraussetzung für die Anfrage:** Portale und Netzwerke prüfen meist eine öffentlich erreichbare Website mit Impressum und Datenschutzerklärung. Die App ist noch nicht deployt (PLAN.md, Abschnitt 16). **Entschieden:** Die App geht bald live (Phase B0).

---

## 7. Umsetzungsphasen

| Phase | Inhalt | Partner nötig? | Umfang |
|---|---|---|---|
| **B0 Deployment** | App auf Vercel + Supabase live schalten nach [DEPLOYMENT.md](DEPLOYMENT.md), läuft parallel zu B1–B5 | nein, aber deine Zugangsdaten | je nach Zugangsdaten |
| **B1 Versicherungsdaten** | Karte «Versicherung» im Formular und auf der Übersicht, Deckung, Prämie mit Vorschlag aus den Kosten, Migration, Vorlauf 30 Tage | nein | klein |
| **B2 Einwilligung, Einstellungen und Recht** | Checkbox bei der Registrierung, Karte «Partnerangebote» in den Einstellungen, Hinweis für bestehende Konten, Seite «So finanzieren wir uns», Entwürfe für Datenschutzerklärung und AGB in DE/FR/IT | nein | klein |
| **B3 Platzierungen und Absprung** | `eligibility`, P1–P3, Zwischenseite, `/api/offers/go`, `offer_click`, Mock-Partner, Hauptschalter (standardmässig aus) | nein (Mock) | mittel |
| **B4 Conversions und Admin** | Postback, täglicher Abgleich, `offer_conversion`, Admin-Auswertung, CSV, Export, Löschung, Fristen | nein (Mock) | mittel |
| **B5 E-Mail** | Angebotsblock in der Sammelmeldung, Abmeldelink | nein | klein |
| **B6 Go-live mit Partner** | Netzwerk-Adapter, Konfiguration, Test-Conversion, rechtliche Prüfung, Hauptschalter an | **ja** | klein bis mittel, je nach Netzwerk |
| später | Ratgeberseite «Autoversicherung wechseln» (SEO), Versicherer und Ablauf aus der hochgeladenen Police lesen, weitere Kategorien (Leasing, Reifen, Garagen), Textvarianten testen | – | – |

B1 bis B5 lassen sich sofort bauen. Jede Phase endet wie bisher mit grünen Tests und einem Push. B6 wartet auf die Antwort von comparis, die Klärung der Einstufung und das Deployment (B0).

**Stand der Umsetzung**

- B1 erledigt: Karte «Versicherung», Deckung, Jahresprämie mit Vorschlag aus den Kosten, Migration `0002_offers`, Vorlauf 30 Tage.
- B2 erledigt:
  - Checkbox bei der Registrierung, mit Zeitpunkt und Audit-Eintrag (`offers.consent`).
  - Karte «Partnerangebote» in den Einstellungen und einmaliger Hinweis auf dem Dashboard.
  - Seite `/how-we-earn` («So finanzieren wir uns»).
  - Abschnitte in Datenschutzerklärung (6, 9) und AGB (9).
  - Die Einwilligung lässt sich nicht über den allgemeinen Endpunkt `/api/auth/update-user` setzen, nur über die Einstellungen, den Hinweis oder den Abmeldelink.
- B3 erledigt:
  - Module `partners`, `eligibility`, `handoff`, `network`, `signing`, `tracking` und `service` in `src/lib/offers/`.
  - Platzierungen P1 (Karte «Versicherung»), P2 (Erinnerung) und P3 (Dashboard).
  - Zwischenseite `/app/offers/[vehicleId]`, Weiterleitung `/api/offers/go` und Mock-Partner `/api/offers/mock-partner`.
  - «Nicht jetzt», «Hast du gewechselt?» und Impressionen als Tageszähler.
  - Abweichungen vom Plan:
    - Die Zwischenseite nutzt Links statt eines Formulars, weil die CSP (`form-action`) eine Formular-Weiterleitung auf fremde Domains blockiert. Die Wahl ist darum mit HMAC signiert (`OFFERS_SIGNING_SECRET`, sonst abgeleitet von `BETTER_AUTH_SECRET`). Ein Link ohne gültige Signatur führt bei «Jedes Mal fragen» zur Zwischenseite und gibt nie Daten weiter.
    - `OFFERS_DRIVER` entfällt. Der Testpartner wird mit `OFFERS_CAR_INSURANCE_PARTNER=mock` gewählt, ein echter Partner mit seiner ID und `OFFER_<ID>_URL_DE` (FR, IT optional), `OFFER_<ID>_NAME`, `OFFER_<ID>_SUBID_PARAM`.
    - Echte Partner starten ohne Vorausfüllen. Die Zuordnung der Felder kommt erst mit der Dokumentation des Partners (B6).
    - Impressionen zählen nur die hervorgehobene Platzierung im Wechselfenster, nicht den dezenten Link.
- B4 erledigt:
  - Postback `GET/POST /api/offers/postback/[network]` (`mock`, `generic`), geprüft mit `OFFER_<ID>_POSTBACK_SECRET` (Header `x-postback-secret` oder Parameter `secret`).
  - Speichern ist idempotent pro Transaktion. «paid» ist endgültig. Conversions ohne bekannten Klick bleiben erhalten.
  - Parameter: `subid`, `txid`, `type` (lead/sale), `status`, `commission`, `currency`, `occurred_at`. Gespeichert werden nur diese, nie Personendaten.
  - Täglicher Abgleich `/api/cron/offers-sync` (05:15). Generisch: `OFFER_<ID>_REPORT_URL` und `OFFER_<ID>_REPORT_API_KEY`, JSON mit denselben Feldern. Ohne Report-Schnittstelle meldet er `no_report_api`.
  - Admin-Abschnitt «Partnerangebote», CSV unter `/api/admin/offers`, Statuszeile im System-Block.
  - Klicks im Datenexport. Aufräum-Cron: Personenbezug nach 13 Monaten entfernt, Provisionsdaten nach 10 Jahren gelöscht.
  - Abweichung vom Plan: Postbacks werden auch bei `OFFERS_ENABLED=false` angenommen, solange der Partner konfiguriert ist, damit keine Provision verloren geht.
- B5 erledigt:
  - Angebotsblock in der Sammelmeldung der Erinnerungen (P4), klar als «Partnerangebot» gekennzeichnet, mit Provisionshinweis und Abmeldelink. Er erscheint nur mit E-Mail-Einwilligung, bestätigter Adresse und einer Kündigungserinnerung für ein Fahrzeug im Wechselfenster. «Nicht jetzt» in der App gilt auch für die E-Mail. Höchstens ein Angebot pro E-Mail.
  - Der Link führt über `/api/offers/go` (Platzierung `email`). Ohne Login geht es zuerst zur Anmeldung und danach auf die Zwischenseite.
  - Abmeldelink `/api/offers/unsubscribe`, mit HMAC signiert und ohne Login. Er schaltet nur `offersEmail` ab, die Erinnerungen laufen weiter, und schreibt den Audit-Eintrag `offers.consent` mit Quelle `unsubscribe`. Danach folgt die Seite `/offers/unsubscribed` (bei ungültigem Link mit Hinweis auf die Einstellungen).
  - Impressionen der E-Mail zählen als Platzierung `email` im Tageszähler.

---

## 8. Kennzahlen

- Anteil der Fahrzeuge mit Versicherungsdaten (Voraussetzung für alles andere)
- Impressionen → Klicks (Klickrate) je Platzierung
- Klicks → Leads und Abschlüsse (vom Partner gemeldet)
- Provision pro aktivem Nutzer und Jahr
- Gegenkennzahlen: Anteil abgeschalteter Partnerangebote, Abmeldungen vom E-Mail-Opt-in, Support-Anfragen dazu

---

## 9. Risiken

| Risiko | Massnahme |
|---|---|
| Einstufung als Versicherungsvermittler | Variante «Weiterleitung», kein Vergleich in der App, Vorausfüllen abschaltbar, schriftliche Einschätzung von comparis, Fachperson bei Zweifeln |
| comparis bietet keine Partnerschaft an | Ausweichen auf bonus.ch, FinanceScout24 oder ein Netzwerk; Partner per Konfiguration austauschbar |
| Die App wirkt werblich, Vertrauen sinkt | Wechselfenster, höchstens ein Angebot pro Bildschirm, Kennzeichnung, Opt-out, keine Push-Werbung |
| Tracking geht verloren (Safari, Blocker, Gerätewechsel) | Server-zu-Server-Postback mit Sub-ID statt Cookies auf unserer Seite, dazu der tägliche Abgleich mit dem Report |
| Partner beendet das Programm | Partner per Konfiguration austauschbar, Netzwerk-Schnittstelle |
| Daten veralten nach einem Wechsel | Frage «Gewechselt?» nach dem Klick; die Erinnerung rollt jährlich weiter |
| Missbrauch der Endpunkte (falsche Klicks, offene Weiterleitung, gefälschte Postbacks) | Ziel nur aus der Konfiguration, Session und Besitzer-Check, Rate-Limits, Prüfung der Signatur, Idempotenz |

---

## 10. Entscheide und offene Punkte

### Entschieden am 17.12.2026

| Thema | Entscheid |
|---|---|
| Partner | Vergleichsportal direkt, Wunschpartner **comparis.ch**. Ob es ein Partnerprogramm gibt, fragst du direkt an (Fragen in Abschnitt 6). |
| Live-Website | Die App geht **bald live** (Vercel + Supabase), damit die Anfrage mit einem echten Produkt läuft (Phase B0). |
| Rechtliche Einordnung | Variante **«nur weiterleiten»**, kein Vergleich in der App. Die Einstufung klärst du zuerst mit comparis, eine Fachperson kommt bei Bedarf dazu. |
| Pläne | Partnerangebote in **allen Plänen** (Gratis, Plus, Pro), für alle abschaltbar. |
| E-Mail | Einwilligung **bei der Registrierung** als eigene, freiwillige Checkbox neben den AGB (nicht angekreuzt, nicht gekoppelt), dazu in den Einstellungen. |
| Vorausfüllen | **Ja, mit Einwilligung** beim Absprung, Felder wie in 5.5. Aktiv nur, wenn comparis es unterstützt. |
| Wechselfenster | **60 Tage** vor dem letzten Kündigungstag. |
| Vorlauf der Erinnerung | **30 statt 14 Tage** vor dem letzten Kündigungstag. |

### Noch offen

1. **Antwort von comparis:** Partnerprogramm, Vergütung, Tracking, Deep Links, Vorausfüllen und die Einschätzung zum Vermittlerstatus (Abschnitt 6).
2. **Zugangsdaten für das Deployment** (DEPLOYMENT.md, Abschnitt 8): Domain, E-Mail-Versand (SMTP), Stripe, KI-Anbieter, Freigabe für Vercel und Supabase.
3. **Auszahlung:** UID und MWST-Status sowie Bankverbindung für die Provisionen. Das gibst du direkt bei comparis an, nicht in der App.

---

## 11. Quellen

- [Urteil des Bundesverwaltungsgerichts B-5886/2023 vom 5.7.2024 (BVGE 2024 IV/3), comparis.ch als Versicherungsvermittlerin](https://entscheide.weblaw.ch/cache.php?link=BVGE-2024-IV-3&sel_lang=de)
- [Sothura: Wer muss sich als Versicherungsvermittler registrieren? (Art. 40 VAG, Art. 182a AVO)](https://sothura.com/de-ch/wissen/artikel/versicherungsvermittler-registrierung-gebunden-ungebunden)
- [FinanceScout24: Die besten Autoversicherungs-Vergleiche der Schweiz](https://www.financescout24.ch/de/page/die-besten-autoversicherungs-vergleiche-in-der-schweiz)
- [bonus.ch: Vergleich Autoversicherungen](https://www.bonus.ch/Autoversicherung/Praemien-Autoversicherung-Vergleich.aspx)
- [Verzeichnis: FinanceScout24.ch-Partnerprogramm (älterer Eintrag)](https://www.affiliate-marketing.de/partnerprogramme/financescout24.ch), [tcs.ch-Partnerprogramm (älterer Eintrag)](https://www.100partnerprogramme.de/p/tcs-ch-17404/)
- [liebefinanzen.ch: Affiliate Marketing Schweiz (Netzwerke)](https://liebefinanzen.ch/geld-verdienen-mit-affiliate-marketing-schweiz/)

Die Gesetzesartikel vor der Umsetzung im aktuellen Wortlaut auf fedlex.admin.ch prüfen (VAG SR 961.01, AVO SR 961.011, UWG SR 241).
