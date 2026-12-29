# STAV – zařizovací předměty

Návrh a maketa: `docs/navrh-zarizovaci-predmety.md` (kap. 5, 6, 8, 9), `docs/navrh-zarizovaci-predmety/index.html`.
Uživatel návrh schválil 28. 12. 2026 slovy „Ano, pak sprcha“ (po Z1 sprcha a baterie, potom výkres koupelny).
Zapnutí natrvalo schválil 29. 12. 2026 („Zapnout a vydat“).

## Etapy

| Etapa | Obsah | Stav |
|---|---|---|
| Z1 | umístění ke stěně: ikona, natočení, uchycení, míra na osu, kontrola | hotovo, zapnuto natrvalo 2026-12-29 |
| Z2 | sprcha a baterie | hotovo, zapnuto natrvalo 2026-12-29 |
| Z3 | kóty os a výkres koupelny | hotovo, zapnuto natrvalo 2026-12-29 |
| Z4 | předstěna | hotovo, zapnuto natrvalo 2026-12-29 |
| Z5 A | zbylé předměty koupelny: bidety, dvojumyvadlo, zapuštěné umyvadlo, volná a rohová vana, ruční sprcha | hotovo, zapnuto natrvalo 2026-12-29 |
| Z5 B | dřez s odkapem, výlevka, pračka a sušička, otopný žebřík | hotovo, zapnuto natrvalo 2026-12-29 |
| Z6 | výpis a legenda, výrobek u typu, štítky, doplnění IFC | hotovo, zapnuto natrvalo 2026-12-29 |

Ukázky `?ukazka=koupelna-osa`, `koupelna-druhy` (Z5 A) a `technicka-mistnost` (Z5 B), nápověda `docs/napoveda/prvky/zarizovaci-predmety.md`.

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

## Z6 – akceptační list a testy

1. Výpis má sloupce makety: označení, značka, popis, rozměry, výška, připojení, místnost, počet; výrobce a kód volitelně.
   WC závěsné: 360 × 530, S, K DN 90. Pračka: 600 × 600 × 850, výška –, S, K DN 40, 230 V. Žebřík: 450 × 1 500, topení
   (`core/schedule/fixture-list.test.ts`).
2. Značka je půdorysná značka kusu zády nahoru, stejná v okně, na listu i v PDF; tabulka i karty (legenda) jsou jeden výkaz
   (`fixture-list.test.ts`, zlatý snímek).
3. Starý výkaz Zařizovací předměty se nezmění: stejné sloupce, řádky, bez obrázku (`fixture-list.test.ts`).
4. Výrobce, kód a popis patří typu, starší soubor je má prázdné, formát 195 (`item/product.test.ts`, `persistence`).
5. Panel vybraného předmětu má řádek Výrobek a výpis; platí pro všechny kusy typu, Samostatný typ oddělí jeden
   (`ui/fixtures/fixture-list.test.tsx`).
6. Štítky v panelu místnosti: rámeček s označením u každého předmětu, druhé kliknutí je smaže, jdou s předmětem
   (`core/fixture/tags.test.ts`).
7. IFC: výrobce, kód, popis, vývody `IfcDistributionPort`, předstěna `PLUMBINGWALL` (`ifc/fixture.test.ts`).
8. AI: `itemType.update` s výrobkem, `fixture.tag`, `schedule.create` a `schedule.table` (`ai/scenario-vypis-predmetu.test.ts`).

## Maketa × program (Z6)

| Maketa | Program | Shoda |
| --- | --- | --- |
| Výpis: Označení, Značka, Popis, Rozměry, Výška, Připojení, Místnost, Ks | stejné sloupce i pořadí, označení tučně | ano |
| Řádky WC, U, PR, OT | stejné popisy, rozměry a připojení | ano |
| Řádek S1 | stejné označení i popis | ano |
| Místnost „1.01“ | stejně | ano |
| „Jeden výkaz: tabulka i legenda se značkou“ | tabulka má značku, podoba Karty je legenda | ano |
| Panel místnosti: Kóty, Štítky „WC1, U1, S1…“, Výkres koupelny, Výpis zařizovacích předmětů | stejně | ano |
| Řádek Volný prostor | není | bod 33 |
| Štítek v rámečku před předmětem, u sprchy uvnitř | stejně, i zaoblené rohy; písmo 2 mm místo 1,4 | bod 60 |
| Vybrané umyvadlo: Výrobek a výpis „výrobce, kód, poznámka“ | stejně, vyplněný výrobek řádek ukáže | ano |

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
12. Závěsné WC má hranu mísy 400 jako maketa. Dřívějších 430 byla horní hrana sedátka nad mísou. Panel Horní hrana,
    výkres i výpis ukazují mísu, uložená míra je sedátko o 40 výš. WC vložená dřív zůstanou, jak jsou (mísa 390).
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
23. Sprcha a baterie se vkládají jen novým nástrojem, aby se nabídky Nábytek a Předmět nezměnily.
24. Zástěna je v IFC `IfcSanitaryTerminal` bez druhu (IFC4 ho nemá). Sprcha má označení S jako maketa; je-li S1 stůl,
    dostane další volné číslo. Zástěna je ZA, baterie BA. Dřív vložené typy SP se nepřejmenují.
25. Formát 190 nepřidává pole, jen druhy šablon a třídu `IfcValve`; test vydání 1 nevypsal žádnou změnu, proto v
    `tools/prevody-formatu.json` není záznam.

Z3:

26. Místnost se vybírá klikem na popisek jako dosud (`docs/napoveda/prvky/mistnosti.md`), ne klikem do plochy.
27. Kóty leží za stěnou jako v maketě. Je-li za ní jiná místnost, vedou uvnitř před předměty, jinak by patřily k ní.
    Odstupy rostou s měřítkem půdorysu (6 a 7 mm na papíře, nejmíň 180 a 190 mm).
28. Celková délka je v každém směru jen jednou, jako v maketě. U zástěny se kótuje vzdálenější líc, u sprchy na boční
    stěně jen osa baterie. Dveře se samy nekótují, patří ke kótám stavby. Obloukové stěny kóty ani předměty ve výkresu nemají.
    U šikmého rohu řetěz začne až první osou, protože kolmá míra k šikmé stěně není. Smazaná místnost vezme své kóty os s sebou
    (zamčené zůstanou), kopie místnosti má své vlastní.
29. Předmět ve výkresu je bílý a zakryje obklad za sebou, sklo má průhlednou modrou plochu a obklad je
    za ním vidět. Skříňka pod mísou se nekreslí.
30. Výšky mají jeden řetěz na druh předmětu, dva stejné kusy ve stejné výšce se neopakují.
31. Výkres je výkres obkladu s volbou Na stěnách (bez předmětů / předměty / předměty a vývody). Je v pravém panelu
    výkresu, v záhlaví by se na 1366 px nevešel název výkresu ani měřítko. Dosavadní výkres se nemění, založí se druhý.
32. Mimo koupelnu (třeba kuchyň s dřezem) se jmenuje „Výkres předmětů“.
33. Štítky a Výpis z panelu makety patří do Z6. Řádek Volný prostor není: kontrola ho hlídá a kreslí se při vkládání.
34. Formát 191: volba předmětů u výkresu, kóta na předmět a míry vývodů u šablon. Test vydání 1 žádnou ztrátu nevypsal,
    v `tools/prevody-formatu.json` proto není záznam.

Z4:

35. Předstěna je stěna s vazbou na líc stěny za ní, skladba rám a opláštění 2 × 12,5. Nejde k jiné předstěně a nenapojuje
    se do uzlů stěn. Zmizí-li stěna za ní, zůstane na místě jako obyčejná nízká stěna.
36. Umyvadlo, WC, radiátor a nástěnná baterie v mezeře místo nezabírají, přejdou na předstěnu, když na ni dosáhnou
    spodkem. Stejně zásuvky a vypínače pod horní hranou, jinak by zůstaly schované. Zanikne-li předstěna nebo se zmenší,
    vrátí se na stěnu za ní. Sprcha, vana a skříň zůstanou a předstěna u nich skončí.
37. Místo má aspoň 100 mm, hloubka je 50 až 600 mm. Kraje jdou zadat jen příkazem, v panelu je hloubka a výška.
38. Vzduch a strop nad nízkou předstěnou k místnosti patří (objem, plocha stropu, malba nad ní). Podlahu zmenší jako každá stěna.
39. Ve výkresu je předstěna přes svou stěnu bez vlastního písmene. Obrys pohledu vede kolem celé stěny, hrany
    předstěny jsou tenčí. Řetěz výšek u předmětů na ní končí její horní hranou, řetěz os má i její kraje. Navázané spáry
    mají jeden křížek, na stěně, a když je tam schovaný, na předstěně.
40. Polička se ve výkazu povrchů počítá k obkladu stěny, ne do ostění.
41. Formát 192: vazba stěny na líc za ní. Starší nízké stěny zůstanou stěnami, převod nic nedoplňuje.
42. Půdorys předstěny kreslí tatáž pravidla jako u každé stěny: obrys je společný, hranice vrstev ukáže styl Projekt.
    Zvláštní čára jen pro předstěnu by porušila jednotnou kresbu stěn.
43. Obklad předstěny má ve výkresu barvu svého typu, tmavší plocha by v legendě vypadala jako jiný obklad. Nad
    předstěnou je druhá čára poličky, 25 mm nad hranou; předstěna ke stropu ji nemá.
44. Dveře, výklenek a okno s parapetem pod výškou předstěny jsou sousedé: předstěna vyplní mezeru vedle nich.
    Zadané kraje nebo výšku přes ně příkaz odmítne. Okno vložené za předstěnu později zůstane, ostění má jen nad ní (i s obloukem nebo šikminou).
45. Povrch zadaný stěně platí i na předstěně, dokud předstěna nemá svůj. Zrušení povrchu stěny vlastní povrch nechá.
46. Zrcadlená předstěna vede čáru obráceně, předměty na ní drží svou míru. Přehodí-li se strana stěny za ní, zůstane
    předstěna ve své místnosti. Zúžená vrátí předměty na stěnu, rozšířená je zase převezme. Vlastní stranu
    ani referenční čáru předstěna nemění, vždy stojí zády ke své stěně; na druhý líc se vloží nová.

Z5 A:

47. Zapuštěné umyvadlo je vlastní druh, ne jen volba Na desku: ovál 520 × 380, okraj leží 20 nad deskou. Jde i pod desku.
48. Dvojumyvadlo se vkládá mírou na svůj střed; kótují se obě osy, vývody má u obou a soused se měří od bližší osy.
    Kontrola 450 od boční stěny měří jeho střed.
49. Bidet má v kontrole stejné meze jako WC (450 od stěny, 500 vpředu). Baterie je jeho součást a jde vypnout.
50. Rohová vana má jednu míru Strana (čtverec se zaobleným rohem) a v pravém rohu se zrcadlí jako sprcha.
    Volná vana se u stěny také uchytí; dál od ní stojí volně (Alt).
51. Ruční sprcha je u koutu zapnutá, u baterie na stěnu na přání a u podomítkové není. Sprchy ve starších souborech ji
    po otevření mít nebudou (formát 193), aby se jejich kresba nezměnila; ani nové kusy vložené typem z takového souboru.
52. U vybraného kusu jde přepnout jen mezi druhy u stěny, jako u bodu 11.
53. Ve výkresu koupelny ustoupí ze značek číslo, které je delší než jeho úsek (30 mezi 550 a 580); jen v řadách předmětů,
    kóty výkresu obkladu zůstávají. První přizpůsobení výkresu nechá volné místo pro lištu nástrojů vlevo.
54. Vana a sprcha dosedlá na roh v něm po změně druhu nebo šířky zůstane; jinde a u předmětů měřených k ose stojí osa.
55. Pračka a sušička stojí u stěny jako zařizovací předmět, ale mají funkci spotřebič (zkratka PR a SU v půdorysu, výkaz
    spotřebičů, IFC `IfcElectricAppliance`). V knihovně kuchyňských spotřebičů nejsou. Měří se od jejich kraje a na
    předstěnu nepřecházejí, předstěna u nich skončí.
56. „Na sobě“ je volba pračky: na ní stojí sušička stejné velikosti, je to jeden kus. Kohout 500 je 100 vlevo a sifon 550
    100 vpravo od osy, ať se značky nekryjí.
57. Dřez s odkapem má jen osazení do desky s lemem 10; jednoduchý dřez zůstává jako druh i v Nábytku. Kóta a vývody jsou na
    ose vany. Vana je hluboká 350, aby prošla mezi horní lišty skříňky.
58. Žebřík je druh vedle radiátoru, 450 × 1 500, spodek 500 nad podlahou, bez vývodů (přívod se v návrhu neřeší).
59. Výpis je obyčejný výkaz zařizovacích předmětů, jeden na projekt; tlačítko z panelu místnosti ho otevře, nebo založí.
    Dřívější výkaz bez popisu a připojení zůstává, jak byl, i bez praček a sušiček. Tabulka na obrazovce zarovná vpravo tytéž sloupce jako na listu.
60. Štítek je popiska jako u nábytku, jen menší: písmo 2 mm (maketa v 1:50 vychází 1,4 mm, to se na papíře nedá číst)
    a zaoblené rohy, které má každý rámeček štítku předmětu. Uhne sousedům, dveřím a názvu místnosti; přes vanu smí. V
    místnosti bez místa stojí o řádek dál a jde posunout.
61. Popis se skládá z druhu a měr, vlastní popis typu má přednost. DN jsou obvyklé hodnoty: WC závěsné 90, kombi a
    výlevka 110, umyvadlo, bidet a pračka 40, sprcha, vana a dřez 50. Stojánková baterie připojení nemá, to nese
    umyvadlo.
62. Výpis má podle makety Ks a místnost jen číslem. Ostatní výkazy se nemění. Stejné
    označení s jinou mírou je samostatný řádek.
63. Výrobce a kód pračky a sušičky jsou tytéž údaje jako u spotřebiče.
64. IFC: vývody jsou porty předmětu, předstěna `PLUMBINGWALL`; žlab je součást sprchy, ne samostatný
    `IfcWasteTerminal`.
65. Míra začíná jen od kusu, který stojí u téže stěny (do 100 mm od líce). Kus na kolmé stěně, který do pásu jen zasahuje,
    místo zabírá, ale měří se od rohu.
66. Pračka se sušičkou na sobě je v modelu jeden kus. V půdorysu má PR a pod tím SU, v panelu místnosti se počítá za dva
    předměty a ve výpisu má dva řádky; sušička má označení pračky s příponou („PR1-SU“). Výrobce a kód patří pračce – kdo
    potřebuje i výrobce sušičky, vloží ji jako samostatný předmět. V IFC zůstává jeden kus.
67. Dřez s odkapem má v hrubé kresbě (sada Studie) i vanu.
68. Kóty os patří sadě, ve které vznikly (základ 28): každá sada má své. Řádek Kóty v jiné sadě řekne, kde jsou, a klik je
    přidá i tam; smazání se týká jen sady, ve které se pracuje. Je-li skupina kót vypnutá v pohledu, klik ji zapne.
69. Písmeno pohledu je pořadí stěny ve výkresu a stejné má i orientační půdorys, proto je v ukázce sprcha „Pohled D“, ne B.
    Výchozí odpad závěsného WC je 220 a umyvadla 530 (maketa a návrh kap. 3). WC kombi má ve výpisu dál sedátko 420,
    maketa pro něj výšku neuvádí.
70. Stav (stávající, bourání, nový) se mění u kusu i u víc kusů a celé sestavy naráz (`furniture.setStatus`). Deska nad
    vybranými skříňkami a předměty v nich jdou s nimi, jen když měly stejný stav; nový dřez ve staré lince zůstane nový.
71. Kde se překrývá bouraná a jiná místnost, patří předmět, nábytek a elektro do té, která se nebourá.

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
| Míry WC | šest polí | totéž, Horní hrana 400 | ano |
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
   podle makety. Nábytek › Předměty se nezmění.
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

## Z3 – akceptační list

1. Klik na popisek místnosti s předměty: panel nahoře ukáže řádek Kóty (osy předmětů a baterií), tlačítko Výkres koupelny a větu
   z kontroly. Klik na Kóty je zapne a vypne. Místnost bez předmětů se nezmění.
2. Kóty v půdorysu: u každé stěny s předměty řetěz od rohu k rohu přes osy (WC, umyvadlo, baterie) a hrany (vana, zástěna)
   a celková kóta za ním. Koupelna 3 000: 900 + 450 + 600 + … = 3 000. Jsou to běžné kóty: jdou s předmětem i se stěnou.
3. Kóta jde na předmět i ručně: nástroj Kóta chytá osu předmětu a jeho kraje. Smazaný předmět vezme svou kótu s sebou.
4. Výkres koupelny = výkres obkladu s předměty a vývody. Pohled na stěnu ukáže předměty, které u ní stojí nebo na ni
   navazují, ve skutečném tvaru; sprchu v pohledu na zadní i na boční stěnu.
5. Kóty v pohledu: dole řetěz os od rohu a celková délka, vpravo výšky podle druhu (WC odpad, hrana, tlačítko; umyvadlo
   odpad, ventily, hrana; sprcha baterie, hlavice) s názvem druhu pod řetězem.
6. Vývody: odpad zeleně, teplá červeně, studená modře. Výšky a rozteč jdou změnit u kusu v řádku Vývody. Jdou vypnout,
   předměty zůstanou.
7. Dosavadní výkres obkladu zůstane bez předmětů, dokud je v jeho panelu někdo nezapne. Soubor vydání 1 se otevře beze
   ztráty (formát 191).
8. AI: kóty, výkres i výšky vývodů jedním příkazem, dotaz vrátí předměty a vývody v pohledu; krok ve scénáři.

Testy: `fixture/dims.test.ts`, `room-elevation/fixtures.test.ts`, `ui/fixtures/room-fixtures.test.tsx`, scénář AI
`scenario-zarizovaci-predmety.test.ts`, formát `tools/vydani-prevody.test.mjs`, e2e `zarizovaci-predmety.spec.ts`.

## Maketa × program (Z3)

| Místo | Maketa | Program | Shoda |
|---|---|---|---|
| Panel, záhlaví | „1.01 Koupelna“, „5,70 m² · 5 předmětů…“ | totéž, pod ním dnešní pole místnosti | ano |
| Řádek Kóty | „osy předmětů a baterií“, ✓ | totéž; – vypnuto, + chybí nový předmět | ano |
| Řádky Štítky a Volný prostor, tlačítko Výpis | jsou | nejsou | bod 33 |
| Tlačítko Výkres koupelny | modré přes celou šířku | totéž | ano |
| Věta z kontroly | „✓ Nic nestojí ve stěně ani ve dveřích.“ | totéž v zeleném poli jako u předmětu | ano |
| Kóty půdorysu nahoře | 900, 450, 600…, za nimi 3 000 | totéž | ano |
| Kóty půdorysu vlevo | 600, 1 400, za nimi 2 000 | totéž, v ukázce uvnitř (vedle je jiná místnost) | bod 27 |
| Kóty dveří dole | 1 550, 700, 750 | nejsou, dole je osa a kraj předmětu | bod 28 |
| Pohled A: předměty | WC, tlačítko, umyvadlo s baterií a sifonem | tělesa předmětů ve skutečných mírách | ano |
| Pohled A: kóty dole | osy a celková délka | totéž | ano |
| Pohled A: výšky vpravo | řetěz WC a umyvadlo s názvem | totéž; bez horní míry k předstěně | předstěna je Z4 |
| Vývody | zelený odpad, červená a modrá voda | totéž s křížkem | ano |
| Pohled na sprchu | baterie 1 100, hlavice + 950, sklo | totéž i s modrou plochou skla | ano |
| Název pohledu | „Pohled B – sprcha“ | „Pohled D – sprcha“ | písmeno drží orientační půdorys (bod 69) |
| Odkazové čáry od výšek k předmětu | tenké čáry | totéž, i svislé k řadě os; barva a pero kót | ano |
| Věta pod výkresem | „Zelená odpad, červená teplá…“ | totéž v legendě výkresu | ano |
| Předstěna a pračka | jsou | jsou od Z4 a Z5 B | ano |

Kliknutí: z půdorysu k výkresu koupelny = 3 (popisek místnosti, Kóty, Výkres koupelny).

## Z4 – akceptační list

Zdroj: návrh kap. 2, 4, 5, 6 a 8 (Z4) a maketa. Koupelna 3 000 × 2 000, sprcha 900 vlevo, vpravo kus 600.

1. Nabídka má ve skupině Stěna a teplo jako první dlaždici Předstěna „vyplní mezeru“. Klik na ni a klik na horní stěnu
   vyplní mezeru 1 500 mezi sprchou a kusem vpravo, hloubka 200, výška 1 200.
2. Hloubka a výška (1 200 nebo ke stropu) jdou zadat před vložením i u vložené předstěny. Záda zůstanou na stěně.
3. WC se k předstěně postaví s mírou 450 od jejího kraje. Před WC zbude 1 270, před umyvadlem 1 350.
4. Předměty, které už na stěně visely, přejdou na líc předstěny a osa jim zůstane. Po smazání předstěny se vrátí na stěnu.
5. Předstěna jde se stěnou za ní, kopíruje se s ní a po rozdělení stěny přejde na tu, která za ní zůstala.
6. Výkres má za stěnu s předstěnou jeden pohled 3 000. Spáry pokračují přes předstěnu, výšky končí na 1 200 a řetěz os
   je jeden. Obklad horní poličky a boků je ve výměře i v počtu dlaždic.
7. Plocha místnosti je 5,70 m². Strop a objem nad nízkou předstěnou se počítají, sokl za ní ne.
8. Panel místnosti píše „předmětů a předstěna“, vybraný předmět „předstěna 1 200, jde s ní“.
9. Předstěnu založí a změní příkaz se stejným výsledkem jako myš, AI má krok ve scénáři. Pro IFC je PLUMBINGWALL.
10. Formát 192: starší soubory se otevřou beze ztráty a nízké stěny v nich zůstanou stěnami jako dnes.

Testy: 1 a 2 `web/interaction/tools/front-place.test.ts`, `ui/fixtures/room-fixtures.test.tsx`; 3, 4, 5 a 9
`core/wall-front/wall-front.test.ts`, `ai/scenario-zarizovaci-predmety.test.ts`; 6 `core/wall-front/elevation.test.ts`; 7
`core/wall-front/surfaces.test.ts`; 8 `room-fixtures.test.tsx`; 10 `persistence`; kliknutí e2e `zarizovaci-predmety.spec.ts`.

## Maketa × program (Z4)

| Místo | Maketa | Program | Shoda |
|---|---|---|---|
| Nabídka, skupina Stěna a teplo | dlaždice Předstěna první, „vyplní mezeru“ | totéž | ano |
| Obrázek dlaždice | pás s opláštěním a pěti sloupky | totéž | ano |
| Vložení | klik na Předstěnu a na horní stěnu, mezera 1 500 | totéž, náhled s kótou šířky | ano |
| Hloubka a výška | 200 a 1 200, nebo ke stropu | pole v panelu před vložením i u vybrané předstěny | v maketě obraz není |
| Půdorys, předstěna | obrys kolem dokola | ve stylu Studie splývá se stěnou, v Projektu je mezi nimi čára | bod 42 |
| Kóty nahoře | 900, 450, 600, 450, 600 a 3 000 | totéž | ano |
| Panel místnosti | „5,70 m² · 5 předmětů a předstěna“ | totéž | ano |
| Vybrané umyvadlo, řádek Stěna | „předstěna 1 200, jde s ní“ | totéž, číslo bez mezery | jako ostatní čísla panelu |
| Pohled A | jeden pohled 3 000, předstěna přes obklad | totéž | ano |
| Plocha předstěny v pohledu | tmavší | barva obkladu stejná, předstěnu ohraničuje čára | bod 43 |
| Horní polička | druhá čára 25 nad předstěnou | totéž | ano |
| Výšky vpravo | WC 220, 180, 600, 200; umyvadlo 530, 50, 270, 350 | totéž | ano |
| Pračka v mezeře 600 | je | je od Z5 B | ano |

Kliknutí: Předstěna = 2 (dlaždice a stěna), jak chce návrh kap. 5.

## Z5 A – akceptační list

1. Dlaždice Bidet je za WC; Umyvadlo má 4 druhy, Vana 3, Bidet 2, v pořadí makety; Nábytek › Předměty beze změny
   (`ui/fixtures/bathroom-more.test.tsx`, `ui/cabinet-menu/new/new-panel.test.tsx`).
2. Bidet 360 × 530 vedle WC, ventily 215 s roztečí 120 a odpad 150 (`item/templates/bathroom-more.test.ts`,
   `fixture/bathroom-more.test.ts`).
3. Dvojumyvadlo 1 200 má dvě mísy, dvě osy v kótách a dvoje vývody (tamtéž).
4. Rohová vana dvěma kliknutími od dlaždice dosedne na obě stěny, v pravém rohu zrcadlově (`bathroom-more.test.tsx`).
5. Zapuštěné umyvadlo vyřízne do desky ovál, okraj zůstane 20 nad ní (`fixture/bathroom-more.test.ts`).
6. Ruční sprcha u koutu i u baterie na stěnu; starší soubor se otevře bez ní a beze změny kresby
   (`showers.test.ts`, `persistence/migrate-hand-shower.test.ts`).
7. IFC: bidet BIDET, vany BATH, umyvadla WASHHANDBASIN (`packages/ifc/src/furniture.test.ts`).
8. AI: všechny druhy přes `item.place`, druh mění `item.changeKind` (`ai/scenario-zarizovaci-predmety.test.ts`).

## Maketa × program (Z5 A)

| Maketa | Program | Shoda |
| --- | --- | --- |
| Pořadí dlaždic Umyvadlo, WC, Bidet, Sprcha, Vana, Baterie | stejně | ano |
| „4 druhy“ u umyvadla, „3 druhy“ u vany, bidet bez počtu | stejně | ano |
| Značka bidetu, dvojumyvadla, zapuštěného umyvadla, volné a rohové vany | půdorysné značky ze stejných tvarů | ano |
| Ruční sprcha ve sprše | zaškrtnutí Ruční sprcha, držák a hadice ve výkresu | ano |
| Dřez, výlevka, pračka, žebřík | část B, tabulka níže | ano |

## Z5 B – akceptační list

1. Skupina Stěna a teplo: Předstěna, Žebřík „i radiátor“; Technika a kuchyň: Pračka „i sušička“, Dřez „do desky“, Výlevka
   (`ui/fixtures/fixtures.test.tsx`, `ui/fixtures/utility.test.tsx`).
2. Žebřík klikem u stěny visí 500 nad podlahou (`utility.test.tsx`).
3. Pračka 600 × 600 × 850 do rohu, soused se měří od jejího kraje; Na sobě = 1 700 (`fixture/utility.test.ts`,
   `item/templates/utility.test.ts`).
4. Dřez s odkapem vyřízne desku, Odkap přesune vanu, kótu i vývody na druhou stranu (tamtéž).
5. Vývody: pračka 500 a 550, výlevka 180, dřez 580 a 450 (`fixture/utility.test.ts`).
6. Předstěna skončí u pračky, výlevka na ni přejde (tamtéž).
7. Starší soubor se otevře beze změny, formát 194 (`persistence/old-files.test.ts`); IFC výlevka SINK
   (`packages/ifc/src/furniture.test.ts`).
8. AI: vložení, druh i volby příkazem (`ai/scenario-zarizovaci-predmety.test.ts`).

## Maketa × program (Z5 B)

| Maketa | Program | Shoda |
| --- | --- | --- |
| Dlaždice Předstěna, Žebřík „i radiátor“ | stejně | ano |
| Dlaždice Pračka „i sušička“, Dřez „do desky“, Výlevka | stejně | ano |
| Značka pračky s kruhem, dřezu s vanou a rýhami, výlevky s mřížkou | půdorysné značky ze stejných tvarů | ano |
| Pračka v pohledu: ovládací pás 730–850, kruhová dvířka ve výšce 400, zásuvka | stejně | ano |
| Žebřík v pohledu | sloupky a příčky ve třech skupinách, mezi nimi mezera na ručník | ano |
| Ve stylu Studie | pračka obrys, čelo a PR, dřez jen obrys | hrubá podrobnost jako u ostatních předmětů |

Rozhodl Code (zkušební stavby 2026-12-29, k potvrzení): úchytka má značku UCH, stůl ST a průchodka kabelů KP,
aby umyvadlo, sprcha a pračka (U, S, PR) číslovaly od jedničky. Hotová označení se nemění.
