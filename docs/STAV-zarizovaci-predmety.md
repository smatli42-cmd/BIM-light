# STAV – zařizovací předměty

Návrh a maketa: `docs/navrh-zarizovaci-predmety.md` (kap. 5, 6, 8, 9), `docs/navrh-zarizovaci-predmety/index.html`.
Uživatel návrh schválil 28. 12. 2026 slovy „Ano, pak sprcha“ (po Z1 sprcha a baterie, potom výkres koupelny).

## Etapy

| Etapa | Obsah | Stav |
|---|---|---|
| Z1 | umístění ke stěně: ikona, natočení, uchycení, míra na osu, kontrola | hotovo za přepínačem `zarizovaci-predmety`, čeká na schválení |
| Z2 | sprcha a baterie | další na řadě |
| Z3 | výkres koupelny | – |
| Z4 | předstěna | – |
| Z5 | zbylé předměty | – |
| Z6 | výpis, legenda a štítky | – |

Ukázka `?flags=zarizovaci-predmety&ukazka=koupelna-osa`, nápověda `docs/napoveda/prvky/zarizovaci-predmety.md`.

## Z1 – akceptační list a testy

1. Vlastní ikona a panel jen s předměty, které program má; Nábytek › Předměty beze změny
   (`ui/fixtures/fixtures.test.tsx`, `ui/palette/main-sets.test.ts`).
2. Natočení zády k nejbližší stěně, i šikmé a obloukové, na líc u myši; Mezerník otočí, Alt vloží volně
   (`core/fixture/fixture.test.ts`, `interaction/tools/fixture-tool.test.ts`).
3. Míra na osu při vkládání, Tab přepne stranu; WC na 450 = 2 kliknutí a jedna míra (`fixture-tool.test.ts`,
   e2e `zarizovaci-predmety.spec.ts`).
4. Uchycený předmět jde se stěnou, smazání stěny ho nechá stát; míra jde přepsat v kótě i v panelu
   (`fixture.test.ts`, `fixtures.test.tsx`).
5. Starší volné kusy se nezmění; Uchytit ke stěně, dál než 300 mm řekne proč (`fixtures.test.tsx`).
6. Mísa a dřez do desky jako dřív, vana u rohu dosedne na obě stěny (`fixture-tool.test.ts`).
7. Kontrola upozorní a nebrání, meze jdou změnit; žádná ukázka nemá planý nález (`core/fixture/check.test.ts`,
   `samples/samples.test.ts`).
8. AI: `item.place` s `along`, `item.wallSpots`, `item.attachToWall`, `item.changeKind`
   (`ai/scenario-zarizovaci-predmety.test.ts`).
9. Formát dat beze změny: uchycení je `mount` na líc stěny, který formát už zná.

## Rozhodl Code (jde změnit)

1. Ke stěně se předmět přitáhne do 1 000 mm od líce, dál stojí volně.
2. Od umyvadla a WC se měří k ose, od vany, skříně a jiného nábytku k bližšímu kraji.
3. Osa pod myší přeskakuje po 10 mm; napsaná míra je přesná a dosednutí na roh nebo souseda také.
4. Při psaní míry stojí stěna, úsek i strana, i když myš uhne.
5. Předmět pootočený Mezerníkem stojí volně, dokud není zády k jiné stěně. Otočení už uchyceného kusu ho uvolní.
6. Na obloukové stěně není kóta (přímá čára by po líci neměřila), míru ukazuje řádek u kurzoru.
7. Meze kontroly patří uživateli v prohlížeči, ne projektu, aby se nezměnil formát dat. Pole Volno vpředu v panelu mění
   tutéž mez.
8. U vany stačí volný vstup v šířce 600 mm kdekoli podél ní. Dva předměty se hlásí i tehdy, když jsou nad sebou.
9. Volné místo vpředu má šířku předmětu, stejnou, jakou měří kontrola (maketa ho kreslí širší).
10. Dlaždice druhů mají půdorysné značky podle makety, ne šikmý pohled z návrhu 9 / 6: závěsné WC by na něm nešlo
    poznat.
11. Umyvadlo má v panelu při vkládání druhy Závěsné a Na desku; u vybraného kusu jde přepnout jen mezi druhy, které
    stojí u stěny (závěsné a stojící WC), protože mísa potřebuje desku.
12. Výška sedátka zůstává 430 (maketa 400) a splachování je zaškrtnutí, ne míra 1 000: program ji jako míru nemá,
    přibude s vývody v Z3.
13. Umyvadla a WC v ukázkách `koupelna`, `zarizovaci-predmety` a v domu s podkrovím mají osu posunutou na 450 od boční
    stěny, protože je nová kontrola oprávněně hlásila.
14. Ukázka se jmenuje `koupelna-osa`: klíč `koupelna` už má ukázka 3D tvarů, na které stojí testy.
15. Od stěn ke zbourání a od stěn jiné varianty se neměří a předmět na ně nejde uchytit, ani přes AI.
