# STAV – PDF výkres pro AI (a později podklad)

Návrh: `navrh-pdf-podklad.md` (průzkum praxe, pojetí, etapy PM1–PM6), **schválen 2026-12-18** („PDF schvaluji“;
PDF čte AI přes MCP, import do programu až později a volitelně).
Rozhodnutí `rozhodnuti-platforma-ui-vystupy.md` kap. 20 upraveno na pokyn uživatele 2026-12-18.

## Rozhodl Code (potvrzeno uživatelem 2026-12-18)

Seznam 1–14 je v návrhu, část 10 (pdf.js jen v mostu, rozbor v jádře `sheet/`, měřítko volí AI s ověřením
kótami, odkaz `$sheet` místo opisování obrysů, `pdf_compare` a `element.outline2d`, hlavní cesta bez
přepínače…).

## Etapy

PM1 čtení listu v mostu · PM2 měřítko a kóty · PM3 obrysy, fakta, odkaz `$sheet` · PM4 porovnání,
postup AI, eval · PM5 třetí pokus pult recepce (jen lokálně) · PM6 import jako podklad (volitelné, později).
PM1 hotovo (2026-12-18): `pdf_open`, `pdf_query`, `pdf_render` v mostu (bez přepínače, RC 12), rozbor
v jádře `ref-sheet/`. Další: PM2 (měřítko a kóty) v nové session.

### PM1 – akceptační list (testy `packages/mcp/src/pdf/tools.test.ts`, `read.test.ts`, jádro `ref-sheet/*.test.ts`)

1. `pdf_open` vymyšleného pultu → 9 hladin s rolí (žádná „other“) a 4 oblasti s nadpisy: půdorys, pohled,
   řez, razítko.
2. Zpráva čištění: duplicita a spojené čáry nahlášené; oblouk R 1000 (1:25) = jeden oblouk 40 mm papíru
   ±0,04; kružnice ze 4 křivek = kružnice; rozsekaná čára = jedna čárkovaná.
3. `pdf_query` oblast půdorysu + hladina NABYTEK → jen modré položky, odpověď < 30 kB, další stránka `cursor`.
4. PDF bez hladin → hladiny „barva …“; PDF jen obrázek → varování „PDF bez vektorů“, `pdf_render` funguje.
5. Týž soubor = totéž id listu, změněný soubor = nové id.

## Rozhodl Code (PM1, 2026-12-18)

15. Složka jádra je `packages/core/src/ref-sheet/` (ne `sheet/` z návrhu): `sheet/` už nese výkresový list
    programu. Typy a funkce mají předponu `Ref`/`ref` (`RefSheet`, `RefRect`, `refItemBox`), ať se neplete
    s listem výkresu.
16. Tolerance čištění 0,05 mm papíru (`REF_TOL`, 1,25 mm ve skutečnosti při 1:25); AI ji může změnit
    `pdf_open › clean.tol`, každý krok čištění jde vypnout.
17. Oblasti: shluky položek s mezerou ≥ 6 mm papíru; druh podle slov v nadpisu (půdorys / pohled / řez /
    detail / legenda / razítko), nadpis = nejvyšší text se slovem druhu; razítko i podle hladiny nebo
    ≥ 5 textů vpravo dole. Pořadí shora dolů, zleva doprava (R1…).
18. `pdf_render` kreslí pdf.js na plátno `@napi-rs/canvas` (volitelná závislost pdf.js, v Node bez prohlížeče),
    delší strana výchozí 1600 px; `highlight` = červený rámeček kolem položek.
19. Id listu = otisk cesty, času změny, velikosti, stránky a voleb čištění; most drží nejvýš 8 listů.

## Otázky

- **Zodpovězeno 2026-12-18 (část 12 návrhu):** AI staví rovnou; tabulku „co jsem přečetl“ ukáže spolu
  s výsledkem a `pdf_compare`, čeká jen při nejasnosti.
