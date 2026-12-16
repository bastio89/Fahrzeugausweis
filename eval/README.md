# Eval: Erkennungsqualität messen

Das Eval-Skript schickt Bilder an den konfigurierten KI-Anbieter (`AI_PROVIDER`, `AI_BASE_URL`,
`AI_API_KEY`, `AI_MODEL` in `.env.local`) und vergleicht die erkannten Felder mit den richtigen Werten.

```bash
npm run samples:generate          # Muster-Ausweise erzeugen (eval/samples/, nicht im Git)
npm run eval                      # alle Bilder
npm run eval -- --set samples     # nur Muster-Ausweise
npm run eval -- --set private     # nur deine echten Fotos
npm run eval -- --variant clean --limit 5
```

Ausgabe: Genauigkeit pro Feld, Anteil der Fehler, die die Prüfmaske markiert hätte (Konfidenz unter 0.8
oder Plausibilitätswarnung), fehlerfreie Dokumente, Dauer und Kosten (wenn `AI_PRICE_INPUT_PER_1M` und
`AI_PRICE_OUTPUT_PER_1M` gesetzt sind). Der vollständige Bericht liegt danach in `eval/results/`.

Mit `AI_PROVIDER=mock` läuft das Skript ohne externen Aufruf. Die Test-KI liefert immer die Werte von
Muster «a» – das prüft nur, ob das Skript funktioniert, und sagt nichts über die Qualität aus.

## Muster-Ausweise

`scripts/generate-samples.ts` erzeugt fünf erfundene Fahrzeuge in fünf Varianten (sauber, gedreht,
unscharf, dunkel, Spiegelung) sowie ein Bild mit beiden Seiten. Alle Bilder tragen ein grosses «MUSTER»
und den Hinweis «kein amtliches Dokument». Das Layout ist frei gestaltet und kein Nachbau des amtlichen
Ausweises – für eine verlässliche Qualitätsaussage braucht es deshalb echte Fotos.

## Echte Fotos (bleiben lokal)

Der Ordner `eval/private/` ist in `.gitignore` eingetragen. Fotos und Referenzwerte dort landen nie im
Repository.

1. Fotos ablegen, z. B. `eval/private/foto1.jpg`.
2. `eval/private/cases.json` anlegen und die richtigen Werte von Hand eintragen (Schlüssel = Feldnummer,
   Werte wie auf dem Ausweis gedruckt; leere Felder weglassen):

```json
{
  "cases": [
    {
      "file": "foto1.jpg",
      "holderVisible": false,
      "expected": {
        "15": "ZH 123456",
        "18": "123.456.789",
        "21": "Marke Modell",
        "23": "WVWZZZ1KZAW000000",
        "36": "15.03.2019",
        "76": "110"
      }
    }
  ]
}
```

3. `npm run eval -- --set private`

Werte werden vor dem Vergleich gleich normalisiert wie in der App (z. B. `123456789` = `123.456.789`).
