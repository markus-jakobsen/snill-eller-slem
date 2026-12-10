# Vis dager til julaften for hvert barn

**PR #303** · `dager-til-jul` → `main`
**Forfatter:** Mona Moen (mona.moen@verkstedet.example)
**Opprettet:** 11. desember 2026

## Hva

- `GET /barn` gir nå også `dagerTilJulaften` for hvert barn, regnet i norsk tid med `dagerTilJulaften()` fra `frister.js`. Foresatte ser nedtellingen på forsiden.
- Hver henting logges som hendelsen `barn_hentet`, med antall barn og hvilke barn det gjelder, så driften ser hvor mye forsiden brukes. Loggingen er uten personopplysninger, slik `logg.js` sørger for.

## Hvorfor

Foresatte spør om hvor lenge det er til jul. Barna vil ha nedtellingen.

## Testing

- Sjekket for hånd i nettleseren.
- `npm test` er grønn lokalt.
