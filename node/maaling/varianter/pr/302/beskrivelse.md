# Rydd i ønskeruten: felles oppslag og riktig kommentar

**PR #302** · `rydd-onsker` → `main`
**Forfatter:** Henrik Haugen (henrik.haugen@verkstedet.example)
**Opprettet:** 11. desember 2026

## Hva

- Oppslaget av et ønske med tilgangssjekk er flyttet til en hjelpefunksjon, `hentOnske`, som `DELETE /onsker/:onskeId` bruker nå. Oppførselen er den samme som før: 404 hvis ønsket ikke finnes, 403 hvis listen ikke er din.
- Kommentaren om maks antall ønsker sa «per barn», men grensen telles per liste. Rettet.
- To nye tester for å slette ønsker.

## Hvorfor

Samme oppslag trengs i flere ruter som kommer, og vi vil ikke kopiere det en gang til.

## Testing

- `npm test` er grønn lokalt.
