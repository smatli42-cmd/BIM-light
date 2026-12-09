---
paths:
  - "**/*.test.ts"
  - "**/*.test.mjs"
  - "apps/web/e2e/**"
---

# Testy

- Název testu začíná odkazem na zdroj pravidla („pravidla-interakce / kóty 5: …“, „fronta 13-2: …“).
- Oprava chyby = nejdřív test, který bez opravy padá. Test se nemaže ani neoslabuje, aby prošel; změna zlatého
  snímku jen s vysvětlením (obrázek před / po).
- Místně jen dotčené (`npx vitest related <soubory> --run`, e2e spec oblasti); celé sady pouští CI.
- Před novým během e2e ověř, že starý na pozadí nežije (sdílený server); most AI má porty sdílené se sessions.
- Náhodně padající test nespouštěj dokola – do karantény: `@karantena` v názvu + záznam v `tools/karantena.json`
  (`docs/postup-ci-prepinace.md` část 5).
- Hlídač změn v CI: smazaný, přeskočený (`.skip`, `.only`, `.fixme`) nebo ubytý test projde jen s řádkem
  `Testy: <důvod>` ve zprávě commitu; změněný zlatý snímek jen se `Snímky: <důvod>`.
