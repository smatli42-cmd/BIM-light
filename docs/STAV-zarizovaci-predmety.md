# STAV – zařizovací předměty

Návrh a maketa: `docs/navrh-zarizovaci-predmety.md` (kap. 5, 6, 8, 9), `docs/navrh-zarizovaci-predmety/index.html`.
Uživatel návrh schválil 28. 12. 2026 slovy „Ano, pak sprcha“ (po Z1 sprcha a baterie, potom výkres koupelny).

## Etapy

| Etapa | Obsah | Stav |
|---|---|---|
| Z1 | umístění ke stěně: ikona, natočení, uchycení, míra na osu, kontrola | hotovo za přepínačem `zarizovaci-predmety`, čeká na schválení |
| Z2 | sprcha a baterie | hotovo za týmž přepínačem, čeká na schválení |
| Z3 | výkres koupelny | další na řadě |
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

Z2:

16. Kout má baterii na boční stěně a v rohu se zrcadlí sám, i po přesunu do druhého rohu; ruční zrcadlení na místě
    zůstane, dokud sprcha stojí ve svém rohu; kopie se řídí rohem, do kterého padne. Mimo roh by boční baterie neměla stěnu, tam se zvolí Zadní nebo Bez.
17. S dveřmi se kout zavře i zpředu: boční sklo je na celou délku, vpředu pevný díl a dveře, které se otvírají ven.
    U samostatné zástěny je pevný díl u stěny a dveře za ním. Dráha dveří zástěny se nekontroluje.
18. Spád 2 % není míra, kterou by šlo změnit: ukazují ho čárkované čáry a šipka. Číslo ke spádu patří do výkresu
    koupelny (Z3).
19. Délka zástěny koutu = délka sprchy. Kratší sklo jde postavit zástěnou Bez a samostatnou zástěnou.
20. Samostatná baterie na stěnu má výchozí výtok (značka z makety), pod omítku hlavici; obojí přepne Hlavová sprcha.
21. Baterie na stěně nezabírá místo předmětům pod sebou a od nich se k ní neměří; baterie sama se měří k ose umyvadla.
22. V kontrole patří sprše celá její plocha. Pro volno vpředu před WC je kout bez skla volná podlaha.
23. Sprcha a baterie se vkládají jen novým nástrojem, aby se nabídky Nábytek a Předmět bez přepínače nezměnily.
24. Zástěna je v IFC `IfcSanitaryTerminal` bez druhu (IFC4 ho nemá). Označení SP, ZA a BA, protože S má stůl.
25. Formát 190 nepřidává pole, jen druhy šablon a třídu `IfcValve`; test vydání 1 nevypsal žádnou změnu, proto v
    `tools/prevody-formatu.json` není záznam.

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

## Z2 – akceptační list

1. V nabídce jsou nové dlaždice Sprcha (Žlab, Vanička, Zástěna) a Baterie (Na stěnu, Pod omítku, Stojánková) na místech
   podle makety. Nábytek › Předměty ani program bez přepínače se nezmění.
2. Sprcha se žlabem 900 × 1 200, žlab 750, zástěna 1 200 × 2 000 se sklem 8 a baterie s hlavicí na boční stěně se vloží do
   rohu dvěma kliknutími (dlaždice, roh) a dosedne na obě stěny. V pravém rohu je zrcadlově: baterie vždy na stěně,
   zástěna vždy k místnosti.
3. Sprcha s vaničkou 900 × 900, zástěna pevná, s dveřmi, nebo žádná. Šířka dveří a výška zástěny jdou změnit.
4. Samostatná zástěna 1 200 × 2 000 stojí kolmo ke stěně, pevná i s dveřmi.
5. Baterie na stěnu a podomítková: osa mírou jako v Z1, výška 1 100, hlavice 2 050; bez hlavice má výtok. Stojánková se
   osadí do desky s vlastním otvorem jako mísa.
6. Vedle sprchy se měří od zástěny („Osa od zástěny: 450“), WC 450 od ní je přesně 450,0. Baterie nad vanou nebo
   umyvadlem vložení nebrání a nevadí jejich ose.
7. Kontrola: předmět, který zasahuje do sprchového koutu, se hlásí; baterie nebo zástěna v něm ne. Ukázky bez planých
   hlášení.
8. AI: tytéž šablony v `item.place` s `along`, stejný výsledek jako myš; krok ve scénáři „sprcha do rohu, WC 450 od
   zástěny, baterie nad vanu“.
9. IFC: sprcha `IfcSanitaryTerminal` SHOWER, baterie `IfcValve` FAUCET.
10. Formát 190 s krokem převodu, soubory vydání 1 se otevřou beze ztráty.

Testy: `fixture/shower.test.ts`, `item/templates/showers.test.ts`, `ui/fixtures/fixtures.test.tsx`, scénář AI
`scenario-zarizovaci-predmety.test.ts`, IFC `furniture.test.ts`, formát `tools/vydani-prevody.test.mjs`, e2e
`zarizovaci-predmety.spec.ts`.

## Maketa × program (Z2)

| Místo | Maketa | Program | Shoda |
|---|---|---|---|
| Dlaždice Sprcha | mezi Bidetem a Vanou, „žlab, vanička“, značka se žlabem | mezi WC a Vanou, totéž | ano, Bidet v Z5; značka má navíc baterii, je součást kusu |
| Dlaždice Baterie | za Vanou, „na stěnu“ | totéž | ano |
| Druhy sprchy a baterie | nejsou nakreslené | dlaždice Druh jako u WC | podle vzoru WC |
| Značka sprchy se žlabem | žlab, čáry spádu, čtverec vpusti, šipka, sklo | totéž | ano |
| Značka vaničky | obrys, úhlopříčky, plná výpust, vnitřní obrys | totéž, výpust jen obrysem, navíc sklo a baterie | ano, značky předmětů jsou jen z čar |
| Značka baterie | těleso 180 × 60 se zaoblením 25, výtok, dva kohouty | totéž | ano |
| Sprcha v půdorysu | roh, baterie na boční stěně 600 od rohu, hlavice čárkovaně | totéž | ano |
| Osa vedle sprchy | „Osa od zástěny: 450“ | totéž | ano |
| Pohled B: baterie 1 100, tyč, hlavice 2 050 | v pohledu na stěnu | tělesa ve stejných výškách; ruční sprcha chybí | ruční sprcha není v zadání |
| Volby zástěny a baterie | nejsou nakreslené | přepínače Zástěna a Baterie na stěně pod mírami | podle kap. 4 |

Kliknutí: sprcha do rohu = 2 kliknutí; WC 450 od zástěny = 1 kliknutí a jedna míra; baterie nad vanu = 2 kliknutí.
