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
4. Funkci schovej za přepínač (`apps/web/src/flags.ts`, návod v komentáři souboru; výchozí vypnuto). Změnu
   formátu dat ani výchozího vzhledu kresby přepínač neschová – pak náhled `nahledy/<jméno>` (krok 8) nebo
   velká věc. `SCHEMA_VERSION` jen o +1 v jednom commitu.
5. Ve stejné změně ukázková scéna a odstavec nápovědy (skill `/ukazka-a-napoveda`).
5a. **Rozhraní podle schválené makety (pokyn uživatele 2026-12-17):** maketa je zadání, ne inspirace – stejné
   kresby, popisky, velikosti a rozvržení, nic nezjednodušovat (ikonky místo obrázků s popiskem = chyba).
   Před kódem projdi zdroje makety a sepiš tabulku „maketa × program“ prvek po prvku (záhlaví, palety,
   panely, dlaždice, náhledy, lišty, co se při tom skryje). Před odevzdáním ji doplň o shodu a přilož
   snímky maketa / program vedle sebe. Odchylka jen technicky nutná, s důvodem v „Rozhodl Code“ a ve
   zprávě. Bez tabulky a snímků se funkce neodevzdává.
6. Místně jen dotčené testy (`npx vitest related <soubory> --run`, e2e spec oblasti). Celé sady pouští CI.
7. Spusť pomocníka `kontrola-rozdilu` jednou: výchozí commit + akceptační list. Chyby oprav hned (nejdřív test),
   rizika do `docs/fronta-nalezu*.md`, opakovatelný nález dostane hlídač.
8. Zprávy commitů: ubývá-li test, řádek `Testy: <důvod>`; mění-li se zlatý snímek, `Snímky: <důvod>`.
   `git fetch origin && git rebase origin/main`, pak:
   - za přepínačem: `git push origin HEAD:auto/<jméno>` – CI po zelené sama posune `main` a nasadí web;
   - bez přepínače: `git push origin HEAD:nahledy/<jméno>` → náhled `…/BIM-light/nahled/<jméno>/`; po schválení
     `git push origin nahledy/<jméno>:auto/<jméno>` a `git push origin --delete nahledy/<jméno>`.

   Ověř `verze.txt?v=<číslo>` (u náhledu otevři jeho adresu). Mechanika: `docs/postup-ci-prepinace.md`.
9. Zpráva ke schválení: odkaz `…/BIM-light/?flags=<název>&ukazka=<klíč>` (nebo náhled), snímek před / po, co
   zkusit, Rozhodl Code. Schválení = zapnutí přepínače (skill `/zapnout-flag`).
