# BIM-light – paměť projektu pro Claude Code

Vlastní lehký BIM program (web, později desktop). Uživatel je architekt, programovat se učí: piš česky, stručně,
odborný pojem vysvětli jednou větou. Jak spolu pracujeme (role, tři stupně úkolů, souběh, testy, revize):
`docs/pracovni-postup.md`. Co je teď na řadě: `docs/STAV.md`.

## Stupně úkolů (podrobně `docs/pracovni-postup.md`)

- **Drobnost** (do ~100 řádků, bez změny formátu dat): test, který chybu chytí → oprava → push do
  `auto/<jméno>`, CI po zelené sama posune `main` a nasadí web; bez lidské brány a dokumentů. Skill `/drobnost`.
- **Funkce:** akceptační list → kód za přepínačem `?flags=` + ukázková scéna + nápověda ve stejné změně →
  `kontrola-rozdilu` jednou → `auto/<jméno>`; schválení = zapnutí přepínače. Co přepínač neschová (formát dat,
  výchozí vzhled kresby), jde do `nahledy/<jméno>` (…/nahled/<jméno>/). Skill `/funkce`.
- **Velká věc** (víc oblastí, formát dat, nové jádro): specifikace a plán ke schválení, pak série funkcí.
- Nejasné chování: standard z Revitu / Archicadu, zapiš do „Rozhodl Code“ v `docs/STAV-<oblast>.md` a pokračuj.
  Rozhodnutí v `docs/` měň jen na pokyn uživatele. Nedívej se do repa zaměřování (`smatli42-cmd/zamerovani`).
- Repo je veřejné: žádná hesla, klíče ani reálná data klientů; ukázková data jen vymyšlená.
- Malé commity česky, jedna věc. Před pushem `git fetch origin && git rebase origin/main`; mechanika větví
  `docs/postup-ci-prepinace.md`. „Je na webu“ až podle
  `https://smatli42-cmd.github.io/BIM-light/verze.txt?v=<číslo>`.

## Pravidla, která hlídají testy (dodržuj, ať CI projde)

- Každé pravidlo z dokumentů = test; název začíná odkazem na zdroj („pravidla-interakce / kóty 5: …“).
  Oprava chyby = nejdřív test, který ji chytí (v ladicím režimu `/ladeni` až na konci, na celé chování). Hlídač změn v CI: ubývá-li test, patří do zprávy commitu
  řádek `Testy: <důvod>`; mění-li se zlatý snímek, `Snímky: <důvod>`.
- **Vše ovladatelné přes AI (základy 6, 15):** co jde myší, jde jedním příkazem z registru se stejným výsledkem;
  logika patří do jádra. K nové funkci: příkaz, dotaz v `queries/` (když ho AI potřebuje) a krok ve scénáři
  `packages/core/src/ai/scenario*.test.ts`. Hlídají `ai/tools.test.ts` a `tools/ui-commands.test.mjs`.
- Žádné pevné milimetry čar, barvy ani šrafy v generátorech – vždy přes funkci grafiky (základy 11, 32).
- Jádro bez DOM, souborů a prohlížeče (základy 9, 13) – hlídá ESLint.
- Plocha s kreslením myší = sada z `docs/standard-rucni-kresleni.md` přes službu `interaction` (hlídá `tools/kresleni-plochy.test.mjs`).
- **Formát dat od vydání 1 (pokyn uživatele 2026-12-27):** soubory z každého vydání pracovní verze musí otevřít každá
  další verze beze ztráty. Změna formátu = `SCHEMA_VERSION` +1 (i nové nepovinné pole) a krok převodu v jednom
  commitu; co test vypíše, zapiš do `tools/prevody-formatu.json` s důvodem. Zahodit data jen se souhlasem uživatele.
  Formáty starší než vydání 1 se nehlídají. Postup `docs/postup-ci-prepinace.md` 8.
- Velikost (základ 33): zdrojový soubor cíl 250 řádků (varování), tvrdý limit 400 (CI); funkce do 50 řádků.
  Dělení = samostatný commit bez změny chování. Výjimky jen v `tools/size-exceptions.json` se souhlasem
  uživatele. Dokumenty v `docs/` do ~40 KB (dělí jen uživatel), `CLAUDE.md` do 150 řádků.

## Základy 1–35 (závazné; plné znění `docs/rozhodnuti-bim-light.md`)

1–3 model ve tvaru IFC (GlobalId, Projekt → Budova → Podlaží → prvek, typ + instance, vztahy jako objekty);
prvek nese kategorii, profesi, stav a variantu; data 3D od začátku. 4 nic se neukládá jako kresba, geometrie
k hostiteli. 5 tři podrobnosti kresby. 6 každá změna = pojmenovaný příkaz s JSON, Undo. 7 průřezová pravidla
v tabulce „pravidlo × typ prvku“. 8 výkazy a legendy jeden mechanismus. 9 mm, `SCHEMA_VERSION` (převody povinné od
vydání 1), jádro bez DOM. 10 typ = výškové pásy × vrstvy, referenční čára. 11 grafika jednou funkcí,
6 pater přepisů, umí „proč“. 12 výška vázaná na podlaží. 13 soubory a systém jen přes `Platform`. 14 povrchy
logicky (místnost + stěna + strana + zóna). 15 ovládání z popisů (registr příkazů, parametry, nastavení).
16 generované prvky a ruční úpravy se zámkem. 17 georeference (S-JTSK, natočení, Bpv). 18 mřížka polí jeden
mechanismus. 19 otvor v hostiteli jeden mechanismus. 20 interakce jedna služba. 21 typ = kopie s odkazem na
knihovnu. 22 2D kresba jedno jádro, čáry nejsou BIM prvky. 23 stěna přímá nebo oblouk. 24 napojení stěn je
uložený vztah (ATSTART / ATEND / ATPATH). 25 vybraná entita se pohybuje, ostatní stojí; pohne se uchopený konec.
26–27 pohled má styl; styly jsou data, Studie / Projekt / Elektro předvolby. 28 kóty, popisky a 2D kresba patří
podlaží a skupině anotací. 29 měřítko mění jen tloušťky čar. 30 pravidla grafiky jsou data. 31 nastavení
zobrazení přenositelný JSON. 32 tloušťka jen jako číslo pera (ISO 128, 7 per). 33 velikost souborů hlídaná
automaticky. 34 šrafa samostatná položka knihovny, barva u materiálu. 35 odolnost a bezpečný start
(`platform/stored.ts`, `?bezpecne`, hranice chyb, záchranné stažení).

## Kde co je

- `packages/core` jádro (po prvcích, testy vedle), `apps/web` aplikace (Vite + Preact, canvas 2D, e2e
  v `apps/web/e2e`), `packages/mcp` most k AI, `tools/` hlídače. Pravidla oblastí: `.claude/rules/`.
- Rejstřík rozhodnutí: `docs/rozhodnuti-bim-light.md`. Při rozporu má přednost `pravidla-interakce`, pak
  `katalog-pohledy-styly`, pak `katalog-kresleni`, pak starší rozhodnutí.

## Příkazy

- `npm install`; `npm run dev` → http://localhost:5173/BIM-light/ (živý náhled jen v ladicím režimu `/ladeni`).
- Dotčené testy: `npx vitest related <soubory> --run`; jeden soubor: `npx vitest run <cesta>`.
- Jedna e2e: `npx playwright test -c apps/web/playwright.config.ts <spec>`; celé `npm run test:e2e`
  (poprvé `npx playwright install chromium`). Celé sady pouští CI – místně jen při podezření.
- `npm run typecheck`, `npm run lint`, `npm run format`, `npm run check:size`; `npm run check` = vše kromě e2e.

## Jiný počítač („pokračujeme“)

Repo `git clone https://github.com/smatli42-cmd/BIM-light.git` (jinak `git pull` na `main`, `git status` čisto),
Node LTS 22+, `npm install`, `npx playwright install chromium`, `npm run check` zelené; pak `docs/STAV.md`.
