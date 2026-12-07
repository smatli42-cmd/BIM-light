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
