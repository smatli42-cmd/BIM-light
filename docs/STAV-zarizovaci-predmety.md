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

## Maketa × program (Z1)

| Místo | Maketa | Program | Shoda |
|---|---|---|---|
| Ikona v paletě | umyvadlo za Nábytkem | totéž | ano |
| Nabídka, záhlaví a skupiny | Koupelna, Stěna a teplo, Technika a kuchyň | totéž | ano |
| Nabídka, dlaždice | 12 druhů | umyvadlo, WC, vana, radiátor, dřez | podle zadání, další v dalších etapách |
| Dlaždice Žebřík | „i radiátor“ | Radiátor | žebřík program ještě nemá |
| Věta o vlastních tvarech z AI | pod skupinami vždy | jen má-li projekt vlastní tvar | úmyslně |
| Vkládání, modrý rámeček s návodem | druh a věta | totéž | ano |
| Druh | dvě dlaždice s půdorysnou značkou | totéž | ano |
| Míry WC | šest polí | pět; bez Splachování, Horní hrana = Výška sedátka 430 | bod 12 |
| Rámeček s osou | „Osa od zástěny: 450“, Tab, Mezerník | „Osa od rohu vlevo: 450“, totéž | ano |
| Poklop a tlačítko | nejsou | dnešní zaškrtnutí pod rámečkem s osou | navíc, dnešní funkce nesmí zmizet |
| Kresba při vkládání | předmět modře, osa, volno, kóta s rámečkem | totéž; volno v šířce předmětu | bod 9 |
| Podrobnost značky v půdorysu | vždy s mísou | podle podrobnosti pohledu, v 1:100 obrys | jako dnes (základ 5) |
| Vybraný kus, záhlaví | „Umyvadlo závěsné“, U1 · 1.01 Koupelna | „Umyvadlo“, totéž | název šablony |
| Vybrané umyvadlo, Druh | čtyři dlaždice | není | bod 11, další druhy v Z5 |
| Osa od… | dvě pole a kóta s klikacím číslem | totéž | ano |
| Vývody, Baterie, Výrobek a výpis | řádky | nejsou | Z2, Z3 a Z6 |
| Stěna | řádek „jde s ní“ | totéž | ano |
| Volno vpředu | zelený řádek „✓ Volno vpředu 1 350, stačí 650. Dveře nezasahují.“ dole | totéž, výš pod mírami na osu | ano, čísla bez mezery jako jinde |
| Materiály, poloha, typ | nejsou | dnešní sekce dole | navíc, dnešní funkce nesmí zmizet |

Kliknutí: WC závěsné na 450 od rohu = 2 kliknutí a jedna míra s Enterem; umyvadlo 600 od něj = 1 kliknutí a jedna míra.
