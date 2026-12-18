# Zkušební zadání mostu k AI (etapa K0)

Sada 12 zadání pro schodiště (`cases.ts`, `cases-tools.ts`): věta uživatele, ukázka, ze které se založí
soubor, a ověřitelný výsledek (počet výšek a ramen, b, nálezy kontroly, lom, obrázek, uložení). Zdroje:
ukázky U1, U2, U5 v `docs/navrh-schodiste-ai-2.md` a zkušební schodiště Z1, Z2 (rozhodnutí C5).

## Bez AI (deterministicky)

```
npm run eval:ai            # výsledek do konzole, soubory a obrázky do dočasné složky
npm run eval:ai -- D:/eval # do zadané složky
```

Každé zadání má `solve` – „hráče“, který volá **jen nástroje mostu** (jména MCP, JSON přes text) jako
klient MCP. Projde-li, nástroje na zadání stačí. Totéž běží v testech (`src/eval.test.ts`) a v CI.

## S AI (ručně, po změně nástrojů nebo pokynů)

1. Zapojit most do Claude Code (nápověda _Most k AI_).
2. Pro každé zadání nový rozhovor: „Založ `<složka>/<id>-ai.bim` z ukázky `<sample>` a …“ + věta `prompt`.
3. Po skončení porovnat s očekáváním v `solve` (stair_get / stair_check v souboru, obrázek):
   - stejný počet výšek a ramen, žádné nálezy kontroly (kromě těch, které zadání čeká),
   - počet kol oprav ≤ 3, AI se zeptala, jen když měnila půdorys,
   - celé v jedné dávce (`ai_batch`), soubor uložený.
4. Výsledek zapsat do `docs/STAV-schodiste.md` (část K0, tabulka běhů s AI): datum, model, kolik zadání
   prošlo napoprvé, co AI pokazila. Opakující se chyba = změna popisu nástroje nebo pokynů (`src/instructions.ts`),
   ne jen poznámka.

## Výkres PDF → pult (PM4)

`cases-pdf.ts` + `pdf-read.ts`, test `src/eval-pdf.test.ts` (běží v CI). Vymyšlený list `src/pdf/test-pdf-pm4.ts`
(pult 3000 × 700 × 750, roh R 100, boky 18, 14 lamel; jedna přepsaná kóta „2 000“, odměřeno 1 950). Hráč
volá nástroje přes Router (PDF nástroje jsou asynchronní):

1. přečte list (`pdf_open`, `pdf_outlines`, `pdf_query` legenda, `pdf_dims`) → tabulka „co jsem přečetl“:
   pohledy s měřítkem, díly z legendy, rozměry obrysů, otázky (přepsaná kóta, hloubka boků);
2. postaví pult příkazy přes `command_run` – lamely nejdřív rovnoměrně (typický první odhad);
3. opravuje podle `pdf_compare` (move u párů, přebývající díl na chybějící obrys) – nejvýš tři kola, cíl
   ≤ 5 mm v půdorysu i pohledu.

S AI ručně: soubor PDF vyrobit (`makePdf(pultPm4Shapes())`), v novém rozhovoru věta `PDF_PROMPT`; čekáme
tabulku se stejnými pohledy a díly, otázku na kótu 2 000 a `pdf_compare` ≤ 5 mm do tří kol. Výsledek do
`docs/STAV-podklad.md` (PM4, běhy s AI).
