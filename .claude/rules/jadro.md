---
paths:
  - "packages/core/**"
---

# Jádro (`packages/core`)

- Bez DOM, API prohlížeče a přímého přístupu k souborům (základy 9, 13; hlídá ESLint). Soubory a systém jen přes
  rozhraní `Platform` v aplikaci.
- Nový prvek = nová složka; uvnitř malé soubory podle odpovědnosti (data, geometrie, příkazy, kreslení), testy
  vedle (`*.test.ts`), `index.ts` jen exportuje.
- Kresba je seznam primitiv (čáry, výplně, šrafy, texty) s číslem pera, barvou a typem čáry; canvas ani mm čar
  jádro nezná. Vzhled vždy přes funkci grafiky (základy 11, 32), ne `'solid'`, barva nebo mm v generátoru.
- Druhy prvků jen přes registr `src/rules/` – žádné nové ruční výčty (`switch` / pole druhů).
- Každá změna modelu je příkaz z registru (základ 6) s kontrolou tvaru parametrů; jedna akce uživatele = jeden
  krok Zpět. Nová vazba mezi prvky patří do kontroly celistvosti (`model.integrity`) a do mazání.
- AI: k nové funkci příkaz, dotaz v `queries/` (když ho AI potřebuje) a krok ve scénáři `src/ai/scenario*.test.ts`.
- Vývojová fáze: změna formátu dat bez migrace, jen zvýšit `SCHEMA_VERSION` (najednou jen jedna otevřená změna).
- Výkon: nic drahého (geometrie všech prvků, kopie modelu) při pohybu myši ani v náhledu příkazu.
