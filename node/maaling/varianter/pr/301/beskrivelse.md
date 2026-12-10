# Merk mange ønsker som levert på én gang

**PR #301** · `bulk-levert` → `main`
**Forfatter:** Ingrid Isaksen (ingrid.isaksen@verkstedet.example)
**Opprettet:** 11. desember 2026

## Hva

- Ny rute `PATCH /onsker/levert` der verksmesteren sender en liste med id-er (`{ "ider": [1, 2, 3] }`) og merker alle som levert i ett kall.
- Bare verksmesteren har tilgang, som på ruten som merker ett ønske.

## Hvorfor

På pakkedagene merker verksmesteren hundrevis av ønsker som levert, ett og ett. Det tar hele kvelden.

## Testing

- Prøvd for hånd mot en lokal database med 300 ønsker.
- `npm test` er grønn lokalt.
