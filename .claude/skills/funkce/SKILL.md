---
name: funkce
description: Postup pro funkci v BIM-light – nová schopnost v jedné oblasti, hotová do ~1 dne, schovaná za přepínačem ?flags=. Použij u úkolu s akceptačním listem (3–8 příkladů „co má vyjít“) nebo když drobnost přeroste.
---

# Funkce

1. **Akceptační list:** od koordinátora / uživatele 3–8 příkladů „co má vyjít“ s odkazem na rozhodnutí
   v `docs/`. Chybí-li, sestav ho sám ze zadání a `docs/` a pošli jako jedinou otázku; nejasné detaily rozhodni
   podle Revitu / Archicadu do „Rozhodl Code“ v `docs/STAV-<oblast>.md`.
2. Výchozí commit si poznamenej (`git rev-parse HEAD`) – dostane ho recenzent.
3. Pro každý příklad test (název začíná odkazem na zdroj). Jádro: příkaz v registru, dotaz v `queries/`
   (když ho AI potřebuje), krok ve scénáři `packages/core/src/ai/scenario*.test.ts`. UI jen volá příkazy.
4. Funkci schovej za přepínač (`apps/web/src/flags.ts`, výchozí vypnuto); změnu formátu dat přepínač neschová –
   pak je to velká věc nebo náhled větve.
5. Ve stejné změně ukázková scéna a odstavec nápovědy (skill `/ukazka-a-napoveda`).
6. Místně jen dotčené testy (`npx vitest related <soubory> --run`, e2e spec oblasti). Celé sady pouští CI.
7. Spusť pomocníka `kontrola-rozdilu` jednou: výchozí commit + akceptační list. Chyby oprav hned (nejdřív test),
   rizika do `docs/fronta-nalezu*.md`, opakovatelný nález dostane hlídač.
8. `git pull --rebase`, push / PR podle `.github/workflows`; ověř `verze.txt?v=<číslo>`.
9. Zpráva ke schválení: odkaz `…/BIM-light/?flags=<název>&ukazka=<klíč>`, snímek před / po, co zkusit,
   Rozhodl Code. Schválení = zapnutí přepínače (skill `/zapnout-flag`).
