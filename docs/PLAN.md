# Fahrzeugausweis-App Schweiz – Produkt- und Umsetzungsplan

> Name: **Veholio** mit Untertitel «Dein Fahrzeugausweis, digital» (seit 17.12.2026, siehe Abschnitt 14; vorher Arbeitstitel «Fahrzeugausweis»).
> Stand: 16.12.2026 · Status: **Grundsatzentscheide getroffen (Abschnitt 14), Umsetzung noch nicht gestartet**

---

## 0. Zusammenfassung

Wir bauen eine Web-App (installierbar als PWA) für Fahrzeughalterinnen und -halter in der Schweiz:

1. **Fahrzeugausweis fotografieren.** Eine KI liest die Felder des Schweizer Fahrzeugausweises aus (Stammnummer, Fahrgestellnummer, Typengenehmigung, Gewichte, Hubraum, Leistung, 1. Inverkehrsetzung, letzte MFK …).
2. **Digitale Garage.** Alle Fahrzeuge mit Ausweisdaten, Erklärungen zu jedem Feld, Dokumenten, Kosten und Tankbuch.
3. **Erinnerungen.** MFK, Vignette, Versicherung, Service, Reifenwechsel per E-Mail und Push.
4. **Freemium-Modell.** Gratis bis 3 Fahrzeuge, bezahlte Abos in CHF (Karte, TWINT, Apple Pay, Google Pay).

Vorbild ist fahrzeugschein.de. Wir übernehmen die **Idee und das Geschäftsmodell, aber keine Texte, Bilder, Marken oder das Design**. Auf den Schweizer Markt angepasst wird alles, was dort anders ist: das Dokument, die MFK statt TÜV, die kantonalen Steuern, die Vignette, DE/FR/IT, CHF/MWST, TWINT und das revDSG.

---

## 1. Analyse des Vorbilds fahrzeugschein.de

**Was es ist:** Eine Auto-App für Privatpersonen (iOS, Android, Web) von der Autosiastik Software GmbH. Kern ist ein Kamera-Scan der deutschen Zulassungsbescheinigung Teil I (laut Website «über 30 Datenfelder»). Darum herum gibt es eine Fahrzeugverwaltung.

**Funktionen (laut Website):**
- Scan des Fahrzeugscheins mit Prüfmaske; der Tipp dort lautet, nur die zweite Seite zu scannen, dann fehlen Name und Adresse.
- Mehrere Fahrzeuge (gratis bis 3), Fahrzeugprofile, Dokumentenablage in 9 Kategorien, Fotogalerie.
- Kosten/TCO (Kosten pro km, 6 Kategorien), Tankbuch (L/100 km, kWh/100 km), CSV-Import und -Export.
- Beleg-OCR für Tankquittungen und Werkstattrechnungen.
- Erinnerungen: TÜV, Inspektion, Versicherungswechsel, Leasingende, eigene Erinnerungen.
- Reifenverwaltung (DOT, Profiltiefe), Teilefinder, Teilen per Link oder QR-Code, Restwert, Unfallhilfe.
- Rückrufe, Kfz-Steuer, Gebrauchtwagen-Check (nur für Deutschland).

**Geschäftsmodell:**
- Abos: Gratis (3 Fahrzeuge) · EUR 2.99 (10 Fahrzeuge) · EUR 7.99 (30 Fahrzeuge) · EUR 19.99 (unbegrenzt), jeweils pro Monat; Jahresabo bis −19 %.
- Dazu einzeln bezahlte Reports (Fahrzeughistorie EUR 24.99, Marktwert EUR 14.99) und Pakete.
- Kauf auf dem Web lohnt sich, weil dort die App-Store-Gebühren wegfallen.

**Was wir übernehmen:** Freemium mit Fahrzeuglimit, Scan → Prüfen → Speichern in 3 Schritten, Dokumente, Kosten, Erinnerungen und Teilen-Link.

**Was wir besser machen:**
- **Nur belegbare Aussagen.** Das Vorbild verspricht «Ende-zu-Ende-Verschlüsselung» und «nur deutsche Server». Laut eigener Datenschutzerklärung nutzt es aber Azure über Microsoft Ireland sowie Google Analytics und Facebook Pixel. Bei uns gibt es keine erfundenen Nutzerzahlen, Bewertungen oder Testimonials.
- **Echte Datensparsamkeit.** Halterdaten werden standardmässig nicht gespeichert, das Originalbild wird nach der Bestätigung gelöscht, Analytics laufen ohne Cookies.
- **Dreisprachig von Anfang an** (DE/FR/IT, dazu EN). Das Vorbild ist nur deutsch.
- **Später eine B2B-Scanner-API** für Garagen, Versicherer, Leasing und Flotten. Das Vorbild hat dafür eine separate Website, die nicht im Detail analysiert wurde.

---

## 2. Was in der Schweiz anders ist

| Thema | Deutschland (Vorbild) | Schweiz (unsere App) |
|---|---|---|
| Dokument | Zulassungsbescheinigung Teil I | **Fahrzeugausweis** / permis de circulation / licenza di circolazione; Beschriftung in DE/FR/IT/RM |
| Feldsystem | Buchstaben- und Zifferncodes (E, P.2, 2.1 …) | **Nummerierte Felder 01–78** (amtliche ASTRA-Wegleitung, siehe 2.1) |
| Fahrzeug-ID | FIN, HSN/TSN | **Stammnummer** (Feld 18, meist `123.456.789`), **Fahrgestellnummer/VIN** (23), **Typengenehmigung** (24, z. B. `3AA2 32` oder `IVI`/`IVIX`) |
| Prüfung | TÜV/HU alle 2 Jahre | **MFK** (periodische Prüfung nach Art. 33 VTS). Für Personenwagen laut kantonaler Übersicht **5-3-2-2** Jahre; der Kanton verschickt ein Aufgebot. |
| Steuer | Bundeseinheitliche Kfz-Steuer | **Kantonale Motorfahrzeugsteuer**, 26 verschiedene Berechnungsgrundlagen (Hubraum, Gewicht, kW, CO₂ …). St. Gallen z. B. stellt 2026 auf Gesamtgewicht und Leistung um. |
| Autobahn | Keine Vignette | **Vignette** CHF 40, als E-Vignette an das Kontrollschild gebunden, gültig vom 1.12. des Vorjahres bis 31.1. des Folgejahres |
| Digitaler Ausweis | i-Kfz-App (amtlich) | Es gibt **noch keinen digitalen Fahrzeugausweis** (Stand Nov. 2026). Das Original muss weiter mitgeführt werden. ASTRA digitalisiert seit 2026 die Zulassungsdaten (eCoC/IVZ), aber nicht das Dokument. |
| Offene Daten | KBA | **ASTRA Open Data:** Typengenehmigungsdaten (TARGA/TAS) ermöglichen die Anreicherung über Feld 24 (umgesetzt, siehe 7.6) |
| Sprachen | DE | **DE, FR, IT** (dazu EN) |
| Geld | EUR, 19 % USt. | **CHF, MWST 8.1 %**. Steuerpflicht erst ab CHF 100'000 Umsatz. |
| Zahlung | SEPA, PayPal, Karte | **TWINT** (Pflicht in CH), Karte, Apple Pay, Google Pay, PostFinance. Stripe unterstützt TWINT inzwischen auch für Abos. |
| Datenschutz | DSGVO | **revDSG** (seit 1.9.2023) plus DSGVO für EU-Nutzer; Aufsicht durch den EDÖB |

### 2.1 Felder des Schweizer Fahrzeugausweises

Die folgende Liste wurde mit der amtlichen **ASTRA-Wegleitung zu den Prüfungsberichten 13.20 A/B** abgeglichen; der Ausweis verwendet dieselbe Nummerierung. Gedruckt sind nur ausgewählte Felder.

**Linke Seite (Halter, standardmässig nicht speichern):**
01–06 Name/Firma und Adresse · 07 Geburtsdatum · 08 Heimatstaat · 09 Versicherung · 13 Kantonale Vermerke · 14 Verfügungen der Behörde (Auflagen und Codes)

**Rechte Seite (Fahrzeug, Kern des Scans):**

| Feld | Bezeichnung | Format / Beispiel |
|---|---|---|
| 15 | Kontrollschild | Kantonskürzel + Nummer, z. B. `ZH 123456` |
| 17 | Besondere Verwendung | Code, z. B. Veteranenfahrzeug |
| 18 | Stammnummer | `123.456.789` (vor 1982 achtstellig; zwölfstellig angekündigt) |
| 19 | Art des Fahrzeugs | z. B. «Personenwagen» |
| 21 | Marke und Typ | z. B. «VW Golf 1.5 TSI» |
| 23 | Fahrgestellnummer | meist 17-stellige VIN |
| 24 | Typengenehmigung | z. B. `3AA2 32` oder `IVI`/`IVIX` |
| 25 | Karosserie | z. B. «Limousine» |
| 26 | Farbe | z. B. «grau» |
| 27 | Plätze | total / davon vorne |
| 30 | Leergewicht | kg |
| 31 | Anhängelast | kg |
| 32 | Nutz-/Sattellast | kg |
| 33 | Gesamtgewicht | kg |
| 35 | Gewicht des Zuges | kg |
| 36 | 1. Inverkehrsetzung | Datum |
| 37 | Hubraum | cm³ |
| 38 | Ausstellung des Ausweises | Kanton, Datum |
| 39 | Prüfungen (MFK) | Datum, Kanton |
| 55 | Dachlast | kg |
| 72 | Emissionscode | Code |
| 76 | Leistung | kW (× 1.36 = PS) |
| 78 | Leistung/Leergewicht | kW/kg, nur bei Motorrädern |

Der Treibstoff (Feld 63) steht im Prüfungsbericht, aber **nicht auf dem Ausweis**. Wir lassen ihn die Nutzerin oder den Nutzer wählen oder holen ihn aus den Typengenehmigungsdaten.

---

## 3. Zielgruppen und Positionierung

**Primär (B2C):** Privatpersonen und Haushalte mit 1–3 Fahrzeugen, auch Motorräder, Wohnmobile und Anhänger.
- Probleme: Papierchaos, vergessene MFK oder Vignette, keine Kostenübersicht, Daten für Versicherung, Verkauf oder Garage nicht zur Hand.

**Sekundär:** Kleinbetriebe und Familien mit mehreren Fahrzeugen, später Flotten.

**Später (B2B, V2):** Garagen, Versicherer, Leasinggesellschaften und Occasionshändler. Sie brauchen eine **Scanner-API**, um Ausweisdaten automatisch zu erfassen, statt sie abzutippen.

**Positionierungssatz (Entwurf):**
> «Dein Fahrzeugausweis, digital und verständlich erklärt. Mit Erinnerungen für MFK, Vignette und Versicherung. Daten in der Schweiz gespeichert.»

**Wichtig:** Die App ist **kein amtliches Dokument** und ersetzt den Ausweis nicht. Das kommunizieren wir klar, so wie das Vorbild gegenüber der i-Kfz-App.

---

## 4. Funktionsumfang nach Phasen

### MVP (erste Version, die live gehen kann)

| Bereich | Inhalt |
|---|---|
| **Sprachen** | **Deutsch, Französisch und Italienisch zum Launch** (Website, App, E-Mails, Rechtstexte). Englisch folgt in V1. Vor dem Launch lesen Muttersprachler FR und IT gegen. |
| **Öffentliche Website** | Landingpage, Funktionen, Preise, FAQ, Ratgeber «Fahrzeugausweis: Was steht wo?» (interaktiv, alle Felder erklärt), Kontakt, Impressum, Datenschutz, AGB |
| **Gratis-Tools (SEO)** | MFK-Rechner («Wann ist meine nächste MFK?»), kW↔PS-Rechner, Feld-Erklärer |
| **Konto** | Registrierung mit E-Mail und Passwort oder Magic Link, E-Mail-Bestätigung, Passwort zurücksetzen, optional 2FA (TOTP), Konto löschen, Datenexport (JSON/CSV) |
| **Scan** | Foto mit der Kamera oder Upload (JPG/PNG/HEIC/PDF), Rahmen als Aufnahmehilfe, Komprimierung im Browser. KI liest die Felder aus; die **Prüfmaske** markiert unsichere Felder. Gespeichert wird erst nach Bestätigung. **Datenschutz-Modus** (Standard): Halterfelder werden verworfen, das Bild nach dem Speichern gelöscht. |
| **Digitale Garage** | Fahrzeugliste, Fahrzeugprofil mit allen Ausweisfeldern und Erklärungen, manuelles Anlegen und Bearbeiten, Foto des Fahrzeugs, Fahrzeugtypen (PW, Motorrad, Wohnmobil, Anhänger, Lieferwagen) |
| **Erinnerungen** | MFK (aus Feld 36/39 und dem Intervall berechnet, Datum aus dem Aufgebot eintragbar), Vignette (jährlich), Versicherungsablauf und Kündigungsfrist, Service, Reifenwechsel («von O bis O»: Oktober/Ostern), Leasingende, eigene Erinnerungen. Versand per **E-Mail** und **Web-Push**, Vorlaufzeit einstellbar. |
| **Dokumente** | Upload (PDF/Bild) pro Fahrzeug, Kategorien: Versicherungspolice, MFK-Bericht, Rechnungen, Kaufvertrag, Leasing/Finanzierung, Service, Schaden, Sonstiges. Speicherkontingent je Abo. |
| **Kosten und Tankbuch** | Kosteneinträge (Treibstoff/Strom, Service, Versicherung, Steuer, Vignette, Parkieren, Sonstiges), Tankbuch mit Verbrauch (L/100 km, kWh/100 km), Kilometerstand-Verlauf, Kosten pro km und Jahr, einfache Diagramme |
| **Abo und Zahlung** | Stripe Checkout (Karte, TWINT, Apple Pay, Google Pay), Kundenportal (kündigen, Zahlungsmittel, Rechnungen), Limits nach Plan, Downgrade ohne Datenverlust |
| **Admin** | Nutzerübersicht, Abos, Scan-Statistik (Anzahl, Korrekturquote pro Feld, Kosten), Feature-Flags |
| **Betrieb** | Monitoring, Fehlertracking, Backups, Logs, Rate-Limits, Health-Check |

### V1 (nach dem Launch)
- **Englisch** als vierte Sprache (für Expats und Zugezogene).
- **Beleg-OCR:** Tankquittungen und Werkstattrechnungen werden automatisch zu Kosteneinträgen.
- **Anreicherung über die Typengenehmigung** (Feld 24) mit ASTRA-Open-Data: Treibstoff, Abmessungen, Verbrauch, CO₂ und Reifen, soweit vorhanden.
- **Motorfahrzeugsteuer-Rechner pro Kanton:** zuerst die grossen Kantone (ZH, BE, VD, AG, SG, GE, LU, TI), dann alle 26. Regeln als versionierte Datentabellen.
- **Teilen-Link und QR-Code** mit Sichtbarkeitssteuerung (für Verkauf oder Garage) und **PDF-Fahrzeugdossier** (z. B. für den Occasionsverkauf). Umgesetzt am 18.12.2026, siehe Abschnitt 16.
- **Reifenverwaltung** (Sommer/Winter, DOT-Alter, Profiltiefe, Einlagerungsort).
- **CSV-Import und -Export** (Tankbuch).
- **Code-Erklärer** für Feld 14 (Auflagen und Codes der Behörde). Dafür ist Recherche nötig.

### V2 (Ausbau)
- **B2B-Scanner-API:** REST-Endpoint `POST /v1/scans`, API-Keys, Webhooks, nutzungsbasierte Abrechnung, Organisationen mit Rollen, Sandbox und Dokumentation (OpenAPI).
- **Familien- und Team-Konten** (mehrere Benutzer pro Garage).
- **Flottenfunktionen** (Fahrerzuordnung, Exporte, Kostenstellen).
- **Native Apps** mit Capacitor-Wrapper um die PWA, falls App-Store-Präsenz nötig ist.
- **Partner-Integrationen** (Versicherungsvergleich, Occasionsbewertung, Garagenbuchung), nur mit echten Verträgen. Der Versicherungsvergleich wird vorgezogen: Plan in [AFFILIATE.md](AFFILIATE.md).

---

## 5. Preismodell (entschieden)

| Plan | Preis | Inhalt |
|---|---|---|
| **Gratis** | CHF 0 | bis 3 Fahrzeuge, Ausweis-Scan pro Fahrzeug (Fair Use), alle Erinnerungen, 200 MB Dokumente, Kosten und Tankbuch |
| **Plus** | CHF 3.90/Monat oder CHF 39/Jahr | bis 10 Fahrzeuge, 5 GB Dokumente, PDF-Dossier, Teilen-Links, CSV-Export, Beleg-OCR (ab V1) |
| **Pro** | CHF 9.90/Monat oder CHF 99/Jahr | bis 30 Fahrzeuge, 25 GB, mehrere Benutzer (ab V2), priorisierter Support |
| **Business/API** (V2) | ab CHF 49/Monat plus pro Scan gestaffelt | API, Webhooks, Organisationen |

Gratis, Plus und Pro sind so beschlossen. Die Preise liegen in Stripe und bleiben jederzeit änderbar. Die Plan-Limits (Fahrzeuge, Speicher) stehen zentral in einer Konfiguration.

**Kosten pro Scan:** Sie hängen von deinem KI-Anbieter und Modell ab. Die App liest bei jedem Scan den Token-Verbrauch aus der Antwort und rechnet ihn mit einem konfigurierbaren Preis um. Die Kosten pro Scan stehen dann im Admin-Bereich. Weil ein Ausweis nur einmal pro Fahrzeug gescannt wird, bleibt das auch im Gratis-Plan tragbar. Rate-Limits verhindern Missbrauch.

---

## 6. Datenmodell (Kern)

```
User ─┬─ Session / Account (Auth)
      ├─ Subscription (plan, status, stripe ids, current_period_end)
      ├─ Vehicle ─┬─ RegistrationData (Ausweisfelder 15–78, Quelle: scan|manuell, geprüft_am)
      │           ├─ HolderData (01–09, verschlüsselt, optional)
      │           ├─ Reminder (typ, fällig_am, wiederholung, vorlauf_tage, status)
      │           ├─ Document (kategorie, datei, grösse, datum)
      │           ├─ CostEntry (kategorie, betrag_chf, datum, km)
      │           ├─ FuelEntry (liter|kwh, preis, km_stand, voll_getankt)
      │           ├─ OdometerEntry (km, datum)
      │           └─ ShareLink (token, sichtbare_felder, ablauf) [V1]
      ├─ ScanJob (status, bild_ref, roh_ergebnis, konfidenz_pro_feld, korrekturen, kosten, dauer)
      ├─ NotificationPreference / PushSubscription
      └─ AuditLog
[V2] Organization, Membership, ApiKey, WebhookEndpoint, UsageRecord
```

- Die Ausweisfelder werden als **typisierte Spalten** gespeichert (Gewichte als Integer, Daten als Date), damit Erinnerungen und Steuerberechnung damit arbeiten können.
- Pro Feld sichern wir den **Originaltext** (`raw`) und den **normalisierten Wert**.
- Die **Korrekturen** aus der Prüfmaske werden pro Feld gespeichert. Daraus wird die Feldgenauigkeit gemessen, was für Qualität und Eval nötig ist.

---

## 7. Scan-Pipeline (das Herzstück)

### 7.1 Ablauf
1. **Browser:** Livekamera (getUserMedia), die das Dokument selbst findet: Der Rahmen rastet auf das Blatt ein, Hinweise führen («Näher ran», «Etwas weiter weg», «Perfekt, ruhig halten»), ausgelöst wird automatisch. Weiter geht nur das Blatt, gerade gestellt und ohne Hintergrund (seit 25.12.2026, Aufbau im README). Rückfall ist die Kamera-App (`<input capture>`).
2. **Browser:** HEIC wird zu JPEG umgewandelt, EXIF-Daten (inkl. GPS) entfernt, das Bild auf eine konfigurierbare lange Kante verkleinert (Standard 2048 px) und optional zugeschnitten.
3. **Texterkennung auf dem Gerät (seit 17.12.2026):** Tesseract liest das Foto im Browser. `judgeOcr` prüft, ob Kontrollschild, Stammnummer, Marke, VIN und 1. Inverkehrsetzung gültig sind, mindestens 10 Felder erkannt wurden und keine Plausibilitätsfehler vorliegen. Reicht das, gehen nur die Feldwerte an den Server, kein Foto und kein KI-Aufruf (weiter mit Schritt 5). Details in 7.7.
4. **Sonst Upload** in einen privaten, verschlüsselten Speicher und **Server:** Der Aufruf an das KI-Modell enthält das Bild, eine Beschreibung des Ausweis-Layouts und ein **JSON-Schema**. Zurück kommen alle Felder mit `wert`, `rohtext` und `konfidenz`.
5. **Validierung und Normalisierung:** Regeln pro Feld (7.3).
6. **Prüfmaske:** Unsichere oder ungültige Felder werden gelb oder rot markiert, mit dem Bildausschnitt daneben. Gespeichert wird erst nach Bestätigung.
7. **Aufräumen:** Das Originalbild wird gelöscht, sofern die Nutzerin oder der Nutzer nicht «Bild behalten» wählt. Halterfelder werden im Datenschutz-Modus verworfen.

### 7.2 KI-Anbieter (entschieden: eigener Anbieter, OpenAI-kompatibel)
- **Anschluss:** Dein eigener Anbieter wird über eine **OpenAI-kompatible Schnittstelle** angebunden (Chat Completions mit Bildeingabe). Wir nutzen das offizielle `openai`-npm-Paket mit eigener Adresse (`baseURL`).
- **Einstellungen** (Umgebungsvariablen, nichts fest im Code):
  - `AI_BASE_URL`, `AI_API_KEY`, `AI_MODEL`
  - `AI_JSON_MODE` = `json_schema` (Standard) oder `json_object` (falls der Anbieter kein Schema unterstützt)
  - `AI_MAX_IMAGE_EDGE` (Standard 2048 px), `AI_PRICE_INPUT_PER_1M` / `AI_PRICE_OUTPUT_PER_1M` (für die Kostenanzeige)
- **Anfrage:** Das Bild geht als Base64-Daten-URL mit. Die Antwort wird über `response_format` als JSON nach unserem Schema angefordert. Unterstützt der Anbieter kein Schema, steht es im Prompt und wir verlangen nur gültiges JSON.
- **Absicherung:** Jede Antwort wird serverseitig mit **Zod** gegen das Schema geprüft. Bei ungültigem JSON folgt ein einziger neuer Versuch, danach eine klare Fehlermeldung mit der Möglichkeit, die Daten von Hand einzugeben.
- **Voraussetzungen an das Modell:** Es muss Bilder lesen und JSON ausgeben können. Ein JSON-Schema-Modus ist ideal, aber nicht Pflicht.
- **Schnittstelle `ExtractionProvider`** im Code, mit zwei Umsetzungen: **OpenAI-kompatibel** und **Mock** (für Entwicklung und Tests, ohne API-Key). Weitere Anbieter lassen sich später ergänzen, ohne den Rest der App anzufassen.
- **Datenstandort:** Er hängt von deinem Anbieter ab. Für die Datenschutzerklärung und den Auftragsbearbeitungsvertrag brauche ich vor dem Launch:
  - Name des Anbieters und Serverstandort
  - ob Daten gespeichert oder zum Training verwendet werden
  - EU und Schweiz gelten nach revDSG als angemessen; bei anderen Ländern braucht es Garantien (z. B. Standardvertragsklauseln) und eine Offenlegung.
- **Datensparsamkeit beim Scan:**
  - Standardmässig wird nur die Fahrzeugseite gescannt; ein Tipp in der App erklärt das.
  - Optional schwärzt der Browser den linken Bereich vor dem Upload.

### 7.3 Validierungsregeln (Beispiele)
- **Kontrollschild (15):** Kantonskürzel aus der Liste der 26 Kantone (plus Spezialschilder) und 1–6 Ziffern.
- **Stammnummer (18):** `^\d{3}\.\d{3}\.\d{3}$`; 8-stellige Altformate und künftig 12-stellige Nummern werden toleriert.
- **VIN (23):** 17 Zeichen ohne I, O, Q. Keine Prüfziffer-Pflicht, denn die gibt es nur in Nordamerika. Ältere oder Sonderfahrzeuge haben ein abweichendes Format, das als Warnung statt als Fehler markiert wird.
- **Typengenehmigung (24):** Muster für Schweizer TG-Nummern oder `IVI`/`IVIX`; der Zusatz `M` (geändert) ist erlaubt.
- **Plausibilität:**
  - Gesamtgewicht (33) ≥ Leergewicht (30); Nutzlast (32) ≈ 33 − 30.
  - Leistung (76) zwischen 1 und 1500 kW; Hubraum (37) zwischen 0 (E-Fahrzeug) und 10'000 cm³.
  - Datum (36) ≤ Ausstellungsdatum (38) ≤ heute.

### 7.4 MFK-Berechnung
- **Basis:** letzte Prüfung (Feld 39) oder 1. Inverkehrsetzung (36). Darauf kommt das Intervall nach Fahrzeugart; für Personenwagen und Motorräder laut kantonaler Übersicht 5-3-2-2.
- **Vor der Umsetzung gegen den aktuellen Wortlaut von Art. 33 VTS (fedlex) prüfen.** Die Intervalle hinterlegen wir als Konfiguration, nicht fest im Code.
- **Anzeige** als «voraussichtlich fällig ab». Ein Hinweis erklärt, dass der Kanton ein Aufgebot schickt und das Datum aus dem Aufgebot eingetragen werden kann.

### 7.5 Qualitätssicherung (Eval)
- **Ausgangslage:** Du lieferst **1 bis 5 echte Fotos**. Das reicht für Funktionstest und Prompt-Feinschliff, aber nicht für eine verlässliche Genauigkeitszahl. Deshalb drei Ebenen:
  1. **Echte Fotos (1–5):** Wir erfassen die korrekten Werte von Hand als Referenz. Die Fotos kommen **nicht ins Git-Repo**, sondern in einen ignorierten Ordner (`eval/private/`).
  2. **Muster-Ausweise:** Ich erzeuge klar als «MUSTER» markierte Fantasie-Beispiele mit erfundenen Daten. Dazu kommen automatische Varianten (gedreht, unscharf, Spiegelung, schlechtes Licht). Sie dienen nur dem Testen und sind kein echtes Dokument.
  3. **Live-Messung nach dem Launch:** Die Korrekturquote pro Feld aus der Prüfmaske ist die laufende Qualitätskennzahl im Admin-Bereich.
- **Optional (V1):** Nutzerinnen und Nutzer können einen Scan freiwillig zur Qualitätsverbesserung freigeben, mit ausdrücklicher Einwilligung, standardmässig aus.
- **Eval-Skript:**
  - Misst die Genauigkeit pro Feld und pro Dokument, die Kosten und die Dauer.
  - Läuft bei jeder Prompt-, Modell- oder Anbieteränderung als Regressionstest.
- **Zielwerte:** ≥ 97 % korrekte Felder bei guten Fotos; ≥ 99 % bei Stammnummer, VIN und Typengenehmigung nach der Prüfmaske. Ob das erreicht ist, zeigt erst die Live-Messung.

### 7.6 ASTRA-Typengenehmigungsdaten (geprüft und umgesetzt am 18.12.2026)
- **Quelle:** ASTRA-Datenplattform `opendata.astra.admin.ch/ivzod/`, Ordner `4000-Typengenehmigungen_TAS`.
  - Pro Typengenehmigung der 3. Generation (über 200 000; Nummern wie `1AH831` oder, seit Kurzem, `AXK125`) gibt es eine JSON-Datei mit einem deutschen und einem französischen Eintrag: `4100-json-Files/MV_1AH831.json`. MV steht für Motorwagen, MB für Motorräder, TR für Anhänger; die Felder unterscheiden sich je Gruppe.
  - Dazu Gesamtdatensätze als CSV und XLSB in `4300-Datensaetze` (allein die Automobil-CSV rund 340 MB). Aktualisierung monatlich.
  - Typengenehmigungen vor 1995 (`2000-Typengenehmigungen_TG_TARGA`, zum Teil nur als PDF-Scan) und CoC-Fahrzeuge (`IVI`) haben keine JSON-Datei.
- **Nutzungsbedingungen:**
  - Die ASTRA-Übersicht «Informationsprodukte Fahrzeugdaten» (1.7.2026) führt die Typengenehmigungsdaten als «frei verfügbar (Open Data)». Als Verwendungszweck nennt sie unter anderem die «Modellidentifikation für Fahrzeug- und Teilehandel», also auch eine kommerzielle Nutzung.
  - Eine eigene Lizenz (etwa Creative Commons oder die Bedingungen von opendata.swiss) nennt keine der ASTRA-Seiten. Einzige Bedingung: «Datennutzer verpflichten sich zu einem sorgsamen und fachgerechten Umgang mit den Dateninhalten.» Rechtsgrundlage ist die IVZV (SR 741.58).
  - Gebührenpflichtig und nur mit Rahmenvertrag: Fahrzeugbestände mit PLZ und Ort sowie die Zuordnung von Kontrollschildern zu Fahrzeugtypen. Den Inhabercode einer Typengenehmigung gibt ASTRA nicht heraus, Fahrgestellnummern und Halteradressen ebenfalls nicht.
- **Folgerung:** Abruf und Anzeige sind zulässig, mit Quellenangabe und dem Hinweis, dass der Fahrzeugausweis massgebend ist. Vor dem Launch lassen wir uns von ASTRA schriftlich bestätigen, dass die Nutzung in einer kostenpflichtigen App in Ordnung ist (Abschnitt 14, offener Punkt 8).
- **Umsetzung:**
  - Kein Import der Gesamtdatensätze. Beim ersten Aufruf der Fahrzeugübersicht holt die App die JSON-Datei zur Nummer aus Feld 24. Übertragen wird nur die Nummer, mit 6 Sekunden Timeout.
  - Die App behält nur die benötigten Felder (rund 2.5 statt 40 KB) und speichert sie in `type_data_cache`: 30 Tage, unbekannte Nummern 7 Tage. Ist ASTRA nicht erreichbar, zeigt sie die letzte Kopie.
  - Die Karte lädt in einem eigenen Suspense-Bereich, die übrige Seite wartet nicht. Schalter: `TYPE_DATA_SOURCE=astra|mock|off`.
  - Code: `src/lib/type-data/`, Karte `src/components/vehicles/type-data-card.tsx`.
- **Anzeige:** Die Karte «Technische Daten» zeigt:
  - Motor: Hubraum, Leistung, Drehmoment, Höchstgeschwindigkeit, Antrieb.
  - Verbrauch und CO₂: WLTP, sonst NEFZ; Strom in kWh/100 km und Reichweite.
  - Gewichte und Lasten: Anhängelast, Stützlast, Dachlast.
  - Abmessungen und die zulässigen Reifen und Felgen.
- **Weitere Nutzung:**
  - Der WLTP-CO₂-Wert fliesst in die Steuerschätzung (CO₂-Bonus/-Malus in der Waadt, Rabatte), wenn alle Varianten denselben Wert haben.
  - Die Reifengrössen erscheinen als Vorschläge im Reifenformular.
- **Bewusst nicht umgesetzt:**
  - Ausweisfelder automatisch füllen: Die Typendaten enthalten Bereiche über mehrere Varianten.
  - Suche nach Marke und Modell ohne Nummer.
  - Daten vor 1995.

---

### 7.7 Texterkennung auf dem Gerät, KI als Rückfall (entschieden am 17.12.2026)

- **Warum:** Kein Foto verlässt das Gerät, wenn die Erkennung dort reicht; keine KI-Kosten für diese Scans; Betrieb auch ganz ohne KI möglich (`AI_PROVIDER=none`).
- **Wie:** Tesseract.js (WebAssembly) mit deutschen, französischen oder italienischen Sprachdaten je nach Oberflächensprache, selbst gehostet unter `/ocr`. Gelesen wird mit einer Vorlage der echten Fahrzeugseite (`src/lib/scan/form/`), in zwei Durchgängen:
  1. Tesseract liest die ganze Seite. Die gedruckten Feldbezeichnungen («Stammnummer», «Leergewicht» …) werden unscharf mit der Vorlage abgeglichen. Daraus ergibt sich die Lage der Seite im Foto, auch schräg, perspektivisch, quer oder auf dem Kopf (RANSAC, dann Homographie).
  2. Jedes Wertfeld wird einzeln ausgeschnitten, gerade gerichtet und im Licht ausgeglichen. Linienreste und «**» werden entfernt. Dann wird das Feld als eine Zeile gelesen, mit den Zeichen, die dort vorkommen können.
  Typische Verwechslungen werden pro Feldtyp korrigiert; Stammnummer und VIN werden notfalls im Gesamttext gesucht. Der Server prüft das Ergebnis nochmals und nimmt nur Fahrzeugfelder an.
- **KI nur bei Bedarf:** wenn die Prüfregel nicht erfüllt ist, die Erkennung auf dem Gerät scheitert (alter Browser, Zeitlimit 60 s) oder Halterdaten gespeichert werden sollen. Fällt die KI aus oder ist keine konfiguriert, kommen die OCR-Werte mit Lücken in die Prüfmaske.
- **Messung an echten Ausweisen** (17.12.2026, `npm run eval -- --engine ocr --set private`): 2 echte Fahrzeugseiten mit je 11 erschwerten Varianten (gedreht, quer, perspektivisch, klein, unscharf, dunkel, Schatten, JPEG, auf Holztisch). 97 % der Felder richtig, Ø 3,2 s pro Bild. Alle Varianten des Handyfotos gehen ohne KI durch; durchgerutscht ist nur ein fehlender Schlusspunkt bei der Farbe. Beim zweiten Ausweis ist das Kontrollschild im Bild unkenntlich gemacht, darum geht er richtigerweise an die KI. Die frei gestalteten Muster-Ausweise aus `scripts/generate-samples.ts` liest die Texterkennung nicht mehr; sie dienen nur noch der KI und dem Rückfall.
- **Kontingent:** Jeder Scan zählt, auch ohne KI.

## 8. Technische Architektur

| Schicht | Wahl | Begründung |
|---|---|---|
| Framework | **Next.js (App Router) + TypeScript** | Website, App und API in einem Projekt; SEO dank Server-Rendering |
| UI | **Tailwind CSS + shadcn/ui**, Lucide-Icons | Schnell, zugänglich und gut anpassbar für eine eigene Marke |
| PWA | Manifest, Service Worker, Web-Push | Installierbar, Kamera und Push ohne App Store |
| i18n | **next-intl**, Routen `/de` `/fr` `/it` `/en`, `hreflang` | Mehrsprachiges SEO von Anfang an |
| Anrede | **Deutsch «du», Französisch «vous», Italienisch «tu», Englisch «you»** – auf der Website, in der App, in E-Mails und Rechtstexten gleich | Üblich im jeweiligen Sprachraum; eine Anrede pro Sprache |
| Datenbank | **PostgreSQL + Prisma** (produktiv: Supabase Zürich) | Ausgereift, mit Migrationen, überall hostbar |
| Auth | **Better Auth** (E-Mail/Passwort, Magic Link, 2FA, später Passkeys) | Daten in der eigenen DB, kein Vendor-Lock-in |
| Dateien | **S3-kompatibler Speicher** (produktiv: Supabase Storage Zürich, lokal MinIO), private Buckets, signierte URLs | Gleicher Code lokal und produktiv |
| Jobs/Cron | **Vercel Cron** ruft täglich einen geschützten Endpunkt auf; Versandstatus in einer Tabelle in Postgres | Passt zu Vercel, kein zusätzlicher Dienst nötig |
| E-Mail | Transaktionaler Anbieter über SMTP/API + **React Email**-Vorlagen DE/FR/IT | Lokal mit Mailpit testbar |
| Zahlung | **Stripe Billing** (Checkout, Kundenportal, Webhooks), CHF, TWINT aktiviert | Standard, unterstützt TWINT für Abos |
| KI | **Eigener Anbieter über OpenAI-kompatible API** (`openai`-npm-Paket mit `baseURL`), Antwort per JSON-Schema, Prüfung mit Zod | Siehe Abschnitt 7.2 |
| Analytics | **Plausible oder Umami** (ohne Cookies) | Kein Cookie-Banner nötig, datenschutzfreundlich |
| Fehler/Monitoring | Sentry (EU-Region) oder selbst gehostetes GlitchTip, strukturierte Logs | |
| Tests | **Vitest** (Logik), **Playwright** (End-to-End), Eval-Skript (Scan) | |
| CI | GitHub Actions: Lint, Typecheck, Tests, Build | |
| Lokal | **docker-compose**: Postgres, MinIO, Mailpit; Mock-KI | Läuft komplett ohne externe Konten |

### 8.1 Hosting (entschieden: Vercel + Supabase Zürich)

- **Vercel:** Next.js-App, Funktionen in der Region Frankfurt (`fra1`), tägliche Vercel-Cron-Jobs für Erinnerungen. Für ein kommerzielles Angebot ist bei Vercel der **Pro-Plan** nötig; der Hobby-Plan ist nur für private Nutzung gedacht.
- **Supabase, Projekt in der Region Zürich (`eu-central-2`):**
  - **Postgres** über den Verbindungs-Pooler, Migrationen mit Prisma.
  - **Storage** mit privaten Buckets über die S3-kompatible Schnittstelle, derselbe Code wie lokal mit MinIO.
  - **Supabase Auth nutzen wir bewusst nicht.** Better Auth läuft in der eigenen Datenbank, damit ein späterer Umzug einfach bleibt.
- **Aussage auf der Website:** «Daten in der Schweiz gespeichert», sobald die Daten in Zürich liegen. Solange das Projekt in Irland läuft, heisst es «Daten in der EU gespeichert» (siehe [DEPLOYMENT.md](DEPLOYMENT.md)). Nicht «gehostet in der Schweiz», weil die App-Server in Frankfurt laufen und die KI-Verarbeitung beim Anbieter stattfindet.
- **Portabel:** Standard-Postgres, S3-API und ein Docker-Image. Ein Umzug zu einem Schweizer Anbieter (z. B. Infomaniak oder Exoscale) bleibt möglich.

### 8.2 Sicherheit
- **Verschlüsselung:**
  - TLS überall; Verschlüsselung der Datenbank und der Dateien im Ruhezustand.
  - **Halterdaten zusätzlich auf Feldebene** mit AES-256-GCM verschlüsselt, Schlüssel ausserhalb der DB.
- **Zugriff:** Autorisierung bei jedem Zugriff serverseitig (Besitzer-Check) und Tests dafür. Rate-Limits für Login, Scan und Upload.
- **Web-Schutz:** CSP, sichere Cookies, CSRF-Schutz, Upload-Prüfung (Typ, Grösse, Bildinhalt).
- **Nachvollziehbarkeit:** Audit-Log für sensible Aktionen; tägliche Backups mit 30 Tagen Aufbewahrung und Wiederherstellungstest.
- **Betroffenenrechte:** Konto löschen (inkl. Dateien und Stripe-Kunde) und Datenexport, als Selbstbedienung umgesetzt.

---

## 9. Seitenstruktur

**Öffentlich (mehrsprachig):**
```
/                        Landingpage
/funktionen              Funktionsübersicht
/preise                  Pläne, FAQ zu Abo/Zahlung
/fahrzeugausweis         Ratgeber: interaktiver Muster-Ausweis, jedes Feld klickbar und erklärt
/fahrzeugausweis/feld-18 … Einzelseiten pro Feld (SEO: «Was ist die Stammnummer?»)
/mfk-rechner             Gratis-Tool
/kw-ps-rechner           Gratis-Tool
/faq  /kontakt  /impressum  /datenschutz  /agb
(/blog, /motorfahrzeugsteuer/[kanton] in V1)
```

**Landingpage (Aufbau):**
1. **Hero:** Nutzen in einem Satz, CTA «Gratis starten», Mockup des Scans.
2. **Vertrauensleiste** nur mit wahren Aussagen: «Daten in der Schweiz gespeichert», «revDSG-konform», «DE · FR · IT», «Gratis bis 3 Fahrzeuge».
3. **So funktioniert's:** Fotografieren → Prüfen → Fertig.
4. **Funktionen:** Kacheln.
5. **Fahrzeugausweis erklärt:** Ausschnitt des interaktiven Ratgebers.
6. **Erinnerungen:** MFK, Vignette, Versicherung.
7. **Preise**, **FAQ** (inkl. «Ersetzt die App den Ausweis? Nein.»), **Schluss-CTA**, **Footer**.

**App (nach Login):**
```
/app                     Dashboard: nächste Fälligkeiten, Fahrzeuge, Kosten dieses Jahr
/app/scan                Scan-Assistent
/app/fahrzeuge           Liste
/app/fahrzeuge/[id]      Tabs: Übersicht · Ausweisdaten · Dokumente · Kosten · Tankbuch · Erinnerungen
/app/erinnerungen        Alle Fälligkeiten
/app/einstellungen       Profil · Sicherheit (2FA) · Benachrichtigungen · Abo · Datenexport · Konto löschen
/admin                   Nur für Admins
```

**Design:**
- **Eigene Marke**, ruhig, vertrauenswürdig und modern: z. B. Anthrazit/Dunkelblau mit einer Akzentfarbe; Mobile-first; WCAG 2.1 AA.
- **Kein Schweizer Wappen.** Das Schweizerkreuz verwenden wir nur, wenn die Swissness-Kriterien des Wappenschutzgesetzes erfüllt sind.
- **Kontrollschilder ohne Wappen.** Wir zeichnen sie wie ein echtes Frontschild (300 × 80 mm), das auch in Wirklichkeit kein Wappen trägt. Kantonswappen und das Schweizerwappen dürfen nach Art. 8 WSchG nur die Kantone bzw. der Bund verwenden, auch nachgezeichnete oder verwechselbare Zeichen nicht.
- **Nichts vom Vorbild übernommen:** weder Logo noch Texte noch Bilder.

---

## 10. Recht und Compliance (Schweiz)

**Impressum:** Pflichtangaben für Online-Angebote (UWG Art. 3 Abs. 1 lit. s): Name, Adresse, E-Mail.

**Datenschutzerklärung nach revDSG und DSGVO:**
- Zwecke, Kategorien von Daten, Empfänger und Auftragsbearbeiter (Hosting, KI, Stripe, E-Mail).
- **Bekanntgabe ins Ausland** mit Länderangabe, Aufbewahrungsdauer, Rechte der Betroffenen.

**Weitere Pflichten:**
- **Auftragsbearbeitungsverträge** mit allen Anbietern.
- Verzeichnis der Bearbeitungstätigkeiten (empfohlen, auch wenn es für kleine Firmen nicht zwingend ist).
- Ablauf für die Meldung von Datenschutzverletzungen an den EDÖB.

**AGB:**
- Abo-Bedingungen, automatische Verlängerung transparent, Kündigung jederzeit auf Ende der Periode.
- Haftungsausschluss für KI-Erkennung: Die Daten müssen geprüft werden.

**Abgrenzung:** Wir treten nicht als Behörde auf und ahmen weder ASTRA noch Strassenverkehrsämter nach.

**Weitere Klärungen:**
- **MWST** ab CHF 100'000 Umsatz.
- **Markenrecherche:** «Fahrzeugausweis» ist beschreibend und daher schwer schützbar. Deshalb heisst die App seit 17.12.2026 **Veholio** (siehe Abschnitt 14). Vor dem Kauf der Domain auf Swissreg prüfen, auch ähnlich klingende Marken in den Klassen 9 und 42.

**Empfehlung:** Die rechtlichen Texte entwerfe ich als Vorlage. **Vor dem Launch sollte eine Fachperson sie prüfen.**

---

## 11. Umsetzungsplan (Meilensteine)

Jeder Meilenstein endet mit lauffähigem, getestetem Stand und einem Commit/Push auf `claude/loving-allen-tzga7d`.

| # | Meilenstein | Ergebnis |
|---|---|---|
| **M0** | Grundgerüst | Next.js-Projekt, TypeScript strict, Tailwind/shadcn, ESLint/Prettier, next-intl (DE/FR/IT aktiv, EN vorbereitet), Prisma + Postgres, docker-compose (Postgres, MinIO, Mailpit), CI |
| **M1** | Website | Landingpage, Funktionen, Preise, FAQ, Ratgeber mit interaktivem Muster-Ausweis, Feldseiten, MFK- und kW/PS-Rechner, Rechtstexte (Vorlage), SEO (Sitemap, hreflang, strukturierte Daten, OG-Bilder) |
| **M2** | Konto | Registrierung, Login, Magic Link, E-Mail-Bestätigung, Passwort-Reset, 2FA, Einstellungen, Konto löschen, Datenexport |
| **M3** | Garage | Fahrzeug-CRUD, Ausweisfeld-Modell mit Validierung, Fahrzeugprofil mit Erklärungen, Fahrzeugfoto |
| **M4** | Scan | Kamera/Upload, Bildaufbereitung, Provider-Schnittstelle (OpenAI-kompatibel + Mock), JSON-Schema mit Zod-Prüfung, Validierung, Prüfmaske, Datenschutz-Modus, Muster-Ausweise, Eval-Skript |
| **M5** | Erinnerungen | MFK-Berechnung, Vignette, Versicherung, Service, Reifen, eigene; Cron/Queue; E-Mail-Vorlagen; Web-Push |
| **M6** | Dokumente und Kosten | Dokumentenablage mit Kategorien und Kontingent, Kosten, Tankbuch, Kilometer, Diagramme |
| **M7** | Abo | Stripe-Produkte/Preise in CHF, Checkout (TWINT), Webhooks, Kundenportal, Plan-Limits durchgesetzt |
| **M8** | Admin und Betrieb | Admin-Dashboard, Monitoring, Rate-Limits, Security-Härtung, Backups, E2E-Tests der Kernabläufe, Deployment-Anleitung |
| → | **MVP-Beta** | Live auf Vercel + Supabase Zürich, in DE/FR/IT, mit Testnutzern |
| **V1** | EN, Beleg-OCR, ASTRA-Anreicherung, Steuerrechner, Teilen-Link, PDF-Dossier, Reifen, CSV | ✅ umgesetzt (Stand in Abschnitt 16), dazu Kalender-Abo, Servicebuch und Haushalt |
| **V2** | B2B-API, Teams, Flotten, native Apps, Partner | |

**Definition of Done für das MVP:**
- Ein neuer Nutzer kann sich registrieren, einen Ausweis scannen und die Felder prüfen und speichern.
- Er erhält eine MFK-Erinnerung per E-Mail, lädt ein Dokument hoch, erfasst eine Tankfüllung und schliesst im Stripe-Testmodus ein Plus-Abo mit TWINT oder Karte ab.
- Der ganze Ablauf ist durch einen Playwright-Test abgedeckt.
- Lokal startet alles mit einem Befehl, ohne externe Konten (Mock-KI).

---

## 12. Risiken und Gegenmassnahmen

| Risiko | Massnahme |
|---|---|
| Erkennungsfehler bei schlechten Fotos (Hülle, Spiegelung, Falz) | Aufnahmehilfe, Prüfmaske mit Konfidenz, Eval-Set, Korrekturquote überwachen |
| Datenschutz-Bedenken (Ausweis = persönliche Daten) | Datenschutz-Modus als Standard, Bild löschen, Speicherung in CH, transparente Datenschutzerklärung, nur wahre Versprechen |
| Geringe Zahlungsbereitschaft | Starkes Gratis-Angebot, SEO-Tools als Kundengewinnung, Jahresabo, später B2B-Umsatz |
| ASTRA führt einen amtlichen digitalen Ausweis ein | Positionierung als Verwaltungs- und Erinnerungs-App, die den Ausweis ergänzt, wie das Vorbild neben i-Kfz |
| Kantonale Vielfalt (Steuer, MFK-Aufgebot) | Regeln als Daten statt Code, schrittweise Abdeckung, «voraussichtlich» kommunizieren |
| Abhängigkeit von einem KI-Anbieter | Provider-Schnittstelle, Eval-Set erlaubt einen schnellen Wechsel |
| Anbieter liefert kein sauberes JSON oder liest Bilder schlecht | Zod-Prüfung, ein neuer Versuch, Fallback auf Handeingabe; Eval zeigt Probleme vor dem Launch |
| Wenige echte Testfotos | Muster-Ausweise mit Varianten, Live-Korrekturquote, optionale Freigabe durch Nutzer (V1) |
| Übersetzungsqualität FR/IT | Gegenlesen durch Muttersprachler vor dem Launch, Fachbegriffe aus den amtlichen Ausweis-Beschriftungen übernehmen |
| TWINT-Onboarding bei Stripe dauert | Früh beantragen; Karte, Apple Pay und Google Pay funktionieren sofort |

---

## 13. Was ich in dieser Session konkret umsetzen würde

Nach deiner Freigabe: **M0 bis M8**, also das komplette MVP als lauffähigen Code in diesem Repo.

**Mit dabei:**
- Tests, docker-compose und Mock-KI.
- Seed-Daten (Demo-Fahrzeuge).
- README mit Setup- und Deployment-Anleitung, `.env.example`.

**Ohne deine Zugangsdaten nicht möglich:**
- Echte KI-Scans (Adresse, API-Key und Modellname deines Anbieters).
- Echte Zahlungen (Stripe-Konto) und E-Mail-Versand (Anbieter noch offen).
- Live-Deployment auf Vercel und Supabase (Konten sind verbunden; vor dem ersten Deployment frage ich dich) und eine eigene Domain.

Das alles baue ich so, dass du es per Umgebungsvariable aktivierst.

---

## 14. Entscheide und offene Punkte

### Entschieden am 16.12.2026

| Thema | Entscheid |
|---|---|
| Fokus | **App für Privatpersonen zuerst**; Firmen-API in V2. Der Scan-Teil wird intern so gebaut, dass die API später ein kleiner Schritt ist. |
| Hosting | **Vercel (Frankfurt) + Supabase (Zürich)** |
| KI | **Eigener Anbieter über OpenAI-kompatible API** (API-Key), dazu ein Mock-Anbieter für Entwicklung und Tests |
| Sprachen | **Deutsch, Französisch und Italienisch zum Launch**, Englisch in V1 |
| Name | Arbeitstitel **«Fahrzeugausweis»** vorerst behalten; Name, Logo und Farben zentral konfigurierbar |
| Preise | **Gratis** (3 Fahrzeuge) · **Plus** CHF 3.90/Monat oder 39/Jahr · **Pro** CHF 9.90/Monat oder 99/Jahr |
| Testfotos | **1 bis 5 echte Fotos** von dir, ergänzt durch Muster-Ausweise und Live-Messung |

### Entschieden am 17.12.2026

| Thema | Entscheid |
|---|---|
| Name | **Veholio** (Fahrzeug, véhicule, veicolo + Folio, also «Fahrzeugmappe»), immer mit Untertitel: DE «Dein Fahrzeugausweis, digital», FR «Votre permis de circulation, numérique», IT «La tua licenza di circolazione, digitale» |
| Warum nicht «Fahrzeugausweis» | `fahrzeugausweis.ch` ist seit 2008 vergeben und leitet auf fahrzeugschein.de weiter; das Wort ist beschreibend und kaum als Marke schützbar, wirkt amtlich und ist nur deutsch. Als Suchbegriff bleibt es im Untertitel und in den Inhalten. |
| Domain | **veholio.ch** (am 17.12.2026 frei, veholio.com ebenfalls). Noch zu registrieren, vorher Markenprüfung auf Swissreg. |
| Hosting | **Umzug auf den eigenen Hetzner-Server** neben fascis.eu, danach nichts mehr bei Vercel oder Supabase; GitHub bleibt. Daten dann in Deutschland statt Zürich. Plan: [UMZUG-HETZNER.md](UMZUG-HETZNER.md). Ersetzt den Hosting-Entscheid vom 16.12.2026, sobald umgesetzt. |

### Entschieden am 29.12.2026

| Thema | Entscheid |
|---|---|
| Start | **Zuerst eine Beta auf Vercel und Supabase**, der Umzug auf Hetzner folgt danach. In der Beta hat jedes Konto Plus gratis, ohne Stripe (`BILLING_MODE=beta`). Ablauf: [DEPLOYMENT.md](DEPLOYMENT.md), Abschnitt 0. |

### Noch offen (blockiert den Start nicht, muss aber vor dem Launch geklärt sein)

1. **KI-Anbieter im Detail:** Name, Modell, Serverstandort, Datenaufbewahrung und Training. Das braucht es für Datenschutzerklärung und Auftragsbearbeitungsvertrag.
2. **Testfotos:** Übergabe der 1–5 Fotos, sobald der Scan steht (M4). Die Fotos kommen nicht ins Git-Repo.
3. **Gegenlesen FR/IT:** Wer liest die Übersetzungen vor dem Launch?
4. **Impressum:** Firmenname, Adresse und Kontakt-E-Mail.
5. **E-Mail-Anbieter** für den Versand (Bestätigungen, Erinnerungen).
6. **Markenprüfung für «Veholio»** auf Swissreg, danach `veholio.ch` registrieren.
7. **Rechtstexte** von einer Fachperson prüfen lassen.
8. **ASTRA-Typendaten:** Bei ASTRA (Fahrzeugdaten) schriftlich bestätigen lassen, dass die Anzeige der Open-Data-Typendaten in einer kostenpflichtigen App so in Ordnung ist. Die Datenschutzerklärung nennt den Abruf bereits.

## 15. Quellen

- fahrzeugschein.de (Startseite, Preise, App-Seite, AI-Info, Datenschutz), abgerufen 16.12.2026
- [ASTRA: Wegleitung Prüfungsberichte 13.20 A/B (Feldnummern)](https://www.kapomuck.ch/wp-content/uploads/2011/02/080901_Anhang_I_WPB1320_Wegleitung-1.pdf) (Kopie der amtlichen ASTRA-Wegleitung, Stand 01.09.2008)
- [typenscheine.com: Fahrzeugausweis-Felder erklärt](https://typenscheine.com/ratgeber/fahrzeugausweis-felder) (Layout, Stand digitaler Ausweis)
- [ASTRA: Infoblatt Fahrzeugausweis IVI](https://www.astra.admin.ch/dam/astra/de/dokumente/abteilung_strassenverkehrallgemein/infoblatt-fahrzeugausweis-ivi.pdf.download.pdf/Infoblatt%20Fahrzeugausweis%20IVI.pdf)
- [ASTRA Open Data: TARGA-Dokumentation](https://opendata.astra.admin.ch/ivzod/2000-Typengenehmigungen_TG_TARGA/2100-Dokumentation_und_Uebersichtstabelle/%5b711584087%5d%20Dokumentation%20TARGA%20Daten.pdf), [ASTRA Fahrzeugdaten](https://www.astra.admin.ch/fahrzeugdaten), [Newsletter Fahrzeugdaten 2/2026](https://www.astra.admin.ch/dam/de/sd-web/YZ5OtKJr5yXO/Newsletter_Fahrzeugdaten_2_2026_DE.pdf)
- [ASTRA: Übersicht Informationsprodukte Fahrzeugdaten (1.7.2026)](https://www.astra.admin.ch/dam/de/sd-web/BakiDqfaJMx8/01%20%C3%9Cbersicht%20Informationsprodukte%20Fahrzeugdaten-20260701.pdf), [ASTRA: FAQ Fahrzeugdaten](https://www.astra.admin.ch/de/faq-fahrzeugdaten), [ASTRA: Rechtliche Grundlagen Informationsprodukte](https://www.astra.admin.ch/de/rechtliche-grundlagen-informationsprodukte), [ASTRA-Datenplattform (TAS-Typengenehmigungen)](https://opendata.astra.admin.ch/ivzod/4000-Typengenehmigungen_TAS/)
- [Kanton Basel-Landschaft: Prüfintervalle nach Fahrzeugart](https://www.baselland.ch/politik-und-behorden/direktionen/sicherheitsdirektion/motorfahrzeugkontrolle/fahrzeugzulassung/vorfuehren-von-fahrzeugen/intervalle-der-verschiedenen-fahrzeugarten), [TCS: Amtliche Nachprüfung MFK](https://www.tcs.ch/de/auto-zweirad/kontrollen-unterhalt/amtliche-nachpruefung-mfk/)
- [Kanton St. Gallen: Neue Motorfahrzeugabgabe ab 2026](https://www.sg.ch/verkehr/strassenverkehr/rechnung_gebuehren/neue-motorfahrzeugabgabe-ab-2026.html)
- [Stripe: TWINT](https://docs.stripe.com/payments/twint), [Stripe: TWINT für Abos](https://docs.stripe.com/billing/subscriptions/twint)
- [Supabase: Verfügbare Regionen](https://supabase.com/docs/guides/platform/regions)

---

## 16. Umsetzungsstand und Abweichungen

Stand 16.12.2026, Branch `claude/loving-allen-tzga7d`. Setup und Befehle stehen im [README](../README.md), der Weg in die Produktion in [DEPLOYMENT.md](DEPLOYMENT.md).

### Meilensteine

| # | Stand | Inhalt |
|---|---|---|
| M0 | ✅ | Next.js 16, TypeScript strict, Tailwind 4, next-intl (DE/FR/IT), Drizzle-Schema, docker-compose, CI |
| M1 | ✅ | Website, Ratgeber mit allen Feldern, MFK- und kW/PS-Rechner, Rechtstexte (Vorlage), Sitemap, hreflang, strukturierte Daten, Vorschaubilder pro Sprache |
| M2 | ✅ | Registrierung, Passwort oder Magic Link, E-Mail-Bestätigung, Passwort zurücksetzen, 2FA (TOTP), Konto löschen, Datenexport (JSON/CSV) |
| M3 | ✅ | Fahrzeuge mit allen Ausweisfeldern und Prüfregeln, Fahrzeugfoto, Fahrzeugtypen |
| M4 | ✅ | Scan mit Bildaufbereitung und Schwärzen im Browser, OpenAI-kompatibler Anbieter und Mock, Prüfmaske, Datenschutz-Modus, Muster-Ausweise, Eval-Skript |
| M5 | ✅ | MFK, Vignette, Versicherung, Service, Reifen, Leasing, eigene Erinnerungen; täglicher Cron, E-Mail-Sammelmeldung, Web-Push |
| M6 | ✅ | Dokumente mit Kategorien und Kontingent, Kosten, Tankbuch mit Verbrauch, Kilometerstand, Diagramme |
| M7 | ✅ | Stripe-Produkte und CHF-Preise per Skript, Checkout, Webhooks, Kundenportal, Planlimits, Mock-Abrechnung |
| M8 | ✅ | Admin-Dashboard, Health-Check, Aufräum-Cron mit Löschfristen, Fehlermeldungen per Webhook, Seed-Daten, Test des Gesamtablaufs, Deployment-Anleitung |
| MVP-Beta | ⏳ | Noch nicht deployt. Wartet auf deine Freigabe und die Zugangsdaten (KI-Anbieter, Stripe, SMTP, Domain). |

### V1-Funktionen

| Funktion | Stand | Inhalt |
|---|---|---|
| PDF-Fahrzeugdossier | ✅ 18.12.2026 | Ab Plus. Aufbau wie ein Inserat bei AutoScout24 oder mobile.de: Titel und Preis, Foto, Kontakt, QR-Code, Eckdaten (Kilometer, 1. Inverkehrsetzung, Leistung, Treibstoff, nächste MFK), Beschreibung, technische Daten aus dem Ausweis, Verbrauch aus dem Tankbuch, MFK und Service, Belege (nur Titel und Datum), Kilometerverlauf, optional Kosten. In DE/FR/IT. Erzeugt mit `@react-pdf/renderer` (`src/lib/listing/pdf.tsx`). |
| Teilen-Link und QR-Code | ✅ 18.12.2026 | Ab Plus. Öffentliche Seite `/v/<token>` (32 Zeichen, zufällig) mit denselben Abschnitten, PDF-Download, Anrufen und E-Mail. `noindex`, Aufrufzähler ohne IP, Link neu erzeugen oder abschalten, Audit-Einträge. Ohne Plus oder Pro ist der Link pausiert und kommt mit einem Upgrade zurück. |
| Sichtbarkeit | ✅ | Pro Fahrzeug wählbar: Foto, Kilometerstand, MFK und Service, Verbrauch, Kosten mit Beträgen, Kontrollschild, Stammnummer und VIN. Die letzten drei und die Kosten sind zu Beginn aus. Halterdaten, Versicherung und Dateien sind nie sichtbar. |
| Priorisierter Support (Pro) | ✅ 18.12.2026 | Das Kontaktformular erkennt angemeldete Nutzer, füllt Name und E-Mail vor und speichert Konto und Plan. Pro-Anfragen tragen im Betreff `[Priorität · Pro]` und im Admin-Bereich das Abzeichen «Priorität». Einstellungen haben eine Karte «Hilfe und Support». |
| Beleg-OCR | ✅ 18.12.2026 | Ab Plus, in Tankbuch und Kosten («Beleg scannen»). Tankquittungen, Ladebelege und Rechnungen werden zuerst auf dem Gerät gelesen (Tesseract und Parser für DE/FR/IT), die KI nur, wenn Art, Datum, Betrag oder Menge fehlen oder unsicher sind; das Foto wird dafür nicht gespeichert. Vorbelegtes Formular mit Prüfhinweisen, Wechsel zwischen Tankfüllung und Kosten, Hinweis bei Euro-Belegen. Auf Wunsch wird der Beleg als Dokument abgelegt und am Eintrag verlinkt. Zählt zum Scan-Kontingent, Korrekturen fliessen in die Admin-Statistik. |
| ASTRA-Anreicherung (Typengenehmigung) | ⏳ | Auf der Website als «Demnächst» angekündigt |
| Motorfahrzeugsteuer pro Kanton | ⏳ | Auf der Website als «Demnächst» angekündigt |
| Englisch, Reifenverwaltung, CSV-Import | ⏳ | Nicht angekündigt |

Tests: `tests/e2e/dossier.spec.ts`, `tests/e2e/support.spec.ts`, `tests/unit/listing.test.ts`. Migration: `drizzle/0003_listing.sql`.

### Definition of Done

| Kriterium | Stand |
|---|---|
| Registrieren, Ausweis scannen, Felder prüfen und speichern | ✅ `tests/e2e/journey.spec.ts` (mit Mock-KI) |
| MFK-Erinnerung per E-Mail | ✅ Der Cron erzeugt die E-Mail. Im Test wird sie im Ausgang (`email_outbox`) geprüft, nicht über einen echten Versand. |
| Dokument hochladen, Tankfüllung erfassen | ✅ im selben Test |
| Plus-Abo abschliessen | ✅ Im Gesamtablauf über die Mock-Abrechnung. Der Stripe-Ablauf (Checkout, Rücksprung, Webhook, Portal) wird separat gegen stripe-mock getestet, in der CI automatisch. ⏳ Ein Kauf im echten Stripe-Testmodus mit TWINT und Karte braucht ein Stripe-Konto. |
| Ganzer Ablauf als Playwright-Test | ✅ |
| Lokal ohne externe Konten | ✅ Mit Mock-KI, lokalem Speicher, E-Mail in der Konsole und Mock-Abrechnung. Es sind drei Befehle statt einer: `docker compose up -d`, `npm run db:migrate`, `npm run dev`. |

### Abweichungen vom Plan

| Plan | Umsetzung | Grund |
|---|---|---|
| Prisma | **Drizzle ORM** mit postgres.js | SQL-nah, keine Engine-Binärdatei, kurze Kaltstarts auf Vercel; funktioniert mit dem Supabase-Pooler (`prepare: false`) |
| shadcn/ui | **Eigene kleine Tailwind-Komponenten** (`src/components/ui`), Lucide-Icons | Wenige Bausteine nötig; kein zusätzlicher Generator und keine Radix-Abhängigkeiten |
| React Email | **HTML- und Textvorlagen** in `src/lib/email/templates.ts` | Wenige, einfache Vorlagen in DE/FR/IT; eine Abhängigkeit weniger |
| Sentry/GlitchTip | **`onRequestError`** in `src/instrumentation.ts` meldet Serverfehler an `ERROR_WEBHOOK_URL`; dazu die Vercel-Logs | Kein weiterer Datenempfänger nötig. Sentry lässt sich später ergänzen. |
| Feature-Flags im Admin | **Schalter über Umgebungsvariablen**. Der Admin-Bereich zeigt nur an, welche Dienste aktiv sind. | Einfacher und ohne Risiko, Einstellungen im Betrieb zu verstellen |
| ESLint/Prettier | **Nur ESLint** | Prettier lässt sich später ohne Codeänderung ergänzen |
| Scan auch aus PDF | **Scan nur aus Fotos** (JPG, PNG, WebP, HEIC). PDFs gehören in die Dokumentenablage. | Die Bildaufbereitung (Drehen, Verkleinern, Schwärzen) läuft im Browser. PDF-Seiten zu rendern bräuchte eine zusätzliche Bibliothek. |
| Übersetzte URL-Pfade | **Englische Pfade mit Sprachpräfix** (`/de/pricing`, `/fr/guide/field/24`), mit hreflang und Canonical | Übersichtlicher Code. Übersetzte Pfade lassen sich mit `pathnames` von next-intl nachrüsten. |
| Englisch vorbereitet | **Vier Sprachen aktiv** (seit 18.12.2026 auch Englisch) | Wie geplant für V1 |
| Dateien über signierte URLs | **Direkt-Upload** in den Bucket. Scheitert er, z. B. wegen CORS, gehen Dateien bis 4 MB über die App. | Vercel begrenzt Anfragen an Funktionen auf rund 4.5 MB |
| Backups 30 Tage | **Supabase Pro hält 7 Tage**, Dateien im Storage sind nicht enthalten. Längere Aufbewahrung und Datei-Backup sind in DEPLOYMENT.md, Abschnitt 7, beschrieben. | Leistungsumfang von Supabase |
| Queue für Erinnerungen | **Vercel Cron ohne Queue.** Der Versandstatus steht beim Termin. So wird derselbe Termin nicht mehrfach gemeldet. | Wie in Abschnitt 8 vorgesehen, ohne zusätzlichen Dienst |
| Admin-Rechte | **`ADMIN_EMAILS` gilt erst nach bestätigter Adresse**, zusätzlich zur Rolle `admin` | Absicherung |
| Scan nur über KI | **Zuerst Texterkennung im Browser (Tesseract), KI nur als Rückfall** (Abschnitt 7.7) | Datenschutz (Foto bleibt meist auf dem Gerät), Kosten, Betrieb ohne KI möglich |
| ASTRA-Daten importieren und periodisch aktualisieren | **Abruf pro Nummer bei Bedarf**, 30 Tage zwischengespeichert (Abschnitt 7.6) | Die Gesamtdatensätze sind Hunderte MB gross; Nutzer brauchen nur die Typen ihrer Fahrzeuge |
| Familien-Konten (V2) | **Teilen pro Fahrzeug** in V1: Plus bis 3, Pro bis 5 Personen pro Fahrzeug, per Einladungslink | Deckt den häufigsten Fall (Paar, Familie) ohne Organisationen und Rollen |
| Beleg-OCR «automatisch zu Kosteneinträgen» | **Vorbelegtes Formular, das der Nutzer bestätigt.** Belege nur als Foto, keine PDF-Rechnungen. | Beträge und Datum auf Quittungen sind oft verblasst; ein falscher Eintrag verfälscht Verbrauch und Kosten. PDF-Rechnungen gehören vorerst in die Dokumentenablage (wie beim Ausweis-Scan). |
| PDF-Dossier | **Standardschrift Helvetica** im PDF, keine eingebettete Schrift. Zeichen ausserhalb von Windows-1252 erscheinen ohne Akzent (z. B. «ć» als «c»). | Kleine Dateien, keine Schriftdateien im Deployment; Deutsch, Französisch, Italienisch und Englisch sind vollständig abgedeckt |
| Zwei Dossiers (Branch und `main`) | **Das PDF-Dossier von `main` bleibt**, das Dossier des Branches (`/share/…`, Tabelle `share_link`) entfällt. Übernommen wurden Servicebuch und Reifen als Quelle, der Hinweis auf Code 178 und der Ablauf des Links nach 90 Tagen (verlängerbar, Link und QR-Code bleiben gleich). | Preis, Beschreibung, Kontakt und echtes PDF passen besser zum Verkauf |
| Zwei Wege, Belege auszulesen | **Tankbuch und Kosten nutzen den Beleg-Scan von `main`** (zuerst Texterkennung auf dem Gerät). Der Foto-Leser des Branches bleibt für Servicerechnung, Police und MFK-Aufgebot und gilt wie der Beleg-Scan ab Plus. Seine Scans heissen in `scan_job` `serviceInvoice`, `policy` und `mfkNotice`. | Ein Weg pro Formular; die Beleg-Statistik im Admin bleibt sauber |
| Haushalt und Scans | **Auf einem geteilten Fahrzeug gelten Plan und Scan-Kontingent der Besitzerin bzw. des Besitzers**, auch wenn ein Mitglied scannt | Mitglieder brauchen kein eigenes Abo |
| Migrationen | Die Migrationen des Branches (bisher 0003–0009) sind in **`0005_v1_features`** zusammengefasst, nach `0003_listing` und `0004_receipts` von `main`. Die lokale Datenbank wurde neu aufgesetzt. | Es war noch nichts produktiv migriert |

### V1 (Stand 18.12.2026)

| Funktion | Stand | Commit |
|---|---|---|
| Englisch als vierte Sprache (Website, App, E-Mails, Rechtstexte) | ✅ | `51d4196` |
| Kalender-Abo (ICS) für alle Erinnerungen | ✅ | `87170db` |
| Servicebuch und Reifenverwaltung (Sätze, Lagerort, DOT, Profil) | ✅ | `3487742` |
| E-Vignette-Link und Leasing-Kilometerbudget | ✅ | `6aca4fa` |
| Steuerrechner pro Kanton und Erklärer für Feld 14 (Codes, Halterwechselsperre 178) | ✅ | `fb2561a` |
| Versicherungspolice, MFK-Aufgebot und Servicerechnung per Foto auslesen (ab Plus) | ✅ | `08ea26c`, angepasst beim Merge |
| CSV-Import für Tankbuch und Kosten | ✅ | `343dad9` |
| Verkaufsdossier: PDF und Teilen-Link aus `main` (`f649c7f`), ergänzt um Servicebuch, Reifen, Hinweis auf Code 178, Ablauf nach 90 Tagen und Englisch | ✅ | Merge |
| Beleg-Scan für Tankbuch und Kosten aus `main` (`6af8999`), auch für Haushaltsmitglieder | ✅ | Merge |
| Fahrzeuge im Haushalt teilen | ✅ | `4cf7521` |
| Technische Daten aus den ASTRA-Typendaten | ✅ | `1f32236` |
| Kamera findet Ausweis und Beleg, führt mit Hinweisen und übernimmt nur das Dokument (25.12.2026) | ✅ | `fdd32e0` |

Alle Funktionen haben Unit- und Playwright-Tests (Desktop und Handy). Die Typendaten laufen in den Tests über `TYPE_DATA_SOURCE=mock`; der echte Abruf bei ASTRA wurde am 18.12.2026 von Hand mit Motorwagen, Motorrad, Anhänger und einer unbekannten Nummer geprüft.

### Was nicht automatisch getestet ist

Ohne echte Konten konnten diese Punkte nur mit Mocks oder Emulatoren geprüft werden:
- echter KI-Anbieter
- Livekamera mit Dokumenterkennung auf echten Handys (iPhone und Android: Schärfe, Tempo, Auflösung); getestet ist sie mit simuliertem Kamerabild in Chromium
- Texterkennung auf echten Handys (Dauer, Speicher); getestet sind echte Ausweisfotos in Node und in Chromium mit Handy-Bildschirm
- Web-Push-Zustellung auf Geräten
- echtes Stripe inkl. TWINT
- Supabase Storage (Signaturen und CORS)
- SMTP-Versand
- Vercel Cron und Laufzeitumgebung
- Zustellung des Fehler-Webhooks

Die [Checkliste in DEPLOYMENT.md](DEPLOYMENT.md#8-checkliste-vor-dem-launch) führt diese Punkte für das erste echte Deployment auf. Die offenen Entscheide aus Abschnitt 14 gelten weiter.
