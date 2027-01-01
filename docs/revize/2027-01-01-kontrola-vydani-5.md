# Kontrola vydání 5 a toho, co přibylo do vývojové verze (1. 1. 2027)

Zkušební dům je vymyšlený: 10 × 8 m, dvě podlaží po 3 m, obvodová zeď 15 + 300 + 160 + 40 + 20 mm (omítka, zdivo, izolace,
mezera, obklad), okna ve třech stěnách i u rohu, strop jen nad částí 1.NP. Čísla jsem nejdřív spočítal ručně, pak je
porovnal s programem. „Příkaz“ = úprava příkazem z registru, „myš“ = klikání v sestavené aplikaci v prohlížeči.

**Výsledek:** čtyři chyby, všechny opravené s testem. Formát dat se neměnil.

## Nalezené a opravené chyby

| # | Chyba | Jak se projevila | Závažnost |
|---|---|---|---|
| 1 | Skrytá čára se po **rozdělení stěny** zase ukázala na nové části; po **sloučení** dvou stěn se ukázal díl zaniklé stěny | půdorys: líc 0–7 000 mm se znovu kreslil; stejně horní hrana na fasádě | vyšší: čára se vrátí na hotový výkres bez upozornění |
| 2 | **Uložit jako nový styl** vrátil spáry obkladu a dlažby, když je v okně vypínala hrubá podrobnost | ukázka šraf, 1.NP – Studie: o 24 čar víc | nižší |
| 3 | Záměna okna za **balkonové dveře** smazala kusu žaluzii | jen příkazem (AI); nabídka typů v panelu okna dveře nenabízí | nižší |
| 4 | Čára okapu se hned po skrytí hlásila „po změně se zase kreslí“ | štítek Skryté čáry; kresba byla správně | drobná |

Pro pracovní verzi stojí za přenos oprava 1, ostatní počkají na další vydání.

## Venkovní žaluzie

Ručně: šířka žaluzie = otvor − 100, délka kastlíku = žaluzie + 30, výška žaluzie = otvor + svazek − 30.

| Případ | Ručně | Program | |
|---|---|---|---|
| Okno 1500 × 1500, Z-90 | žaluzie 1400, svazek 215, kastlík 250, délka 1430, výška 1685, za kastlíkem 70 | stejně | ✓ |
| Totéž u rohu a ve východní stěně | stejné míry | stejně | ✓ |
| Okno 600 × 600 | 500 / 165 / 200 / 530 / 735 | stejně, upozorní na šířku mimo výrobu | ✓ |
| Okno 1200 × 2700 | 1100 / 290 / 330 / 1130 / 2960, kastlík 50 mm nad stěnou | stejně, „přesahuje … o 50 mm“ | ✓ |
| Typ zvýšený na 1600 | 225 / 260 / 1795 | stejně | ✓ |
| Balkonové dveře a HS portál, parapet 0 | 2250 + 260 − 30 = 2480, šířka otvor − 100 (800 a 2900) | stejně | ✓ |
| Úbytek izolace, okno 1500 | 1,43 × 0,25 × 0,09 = 0,0322 m³ | 0,0322 m³ (výkaz i 3D) | ✓ |
| Úbytek mezery, okno 1500 | 1,43 × 0,25 × 0,04 = 0,0143 m³ | 0,0143 m³ | ✓ |
| Výpis stínění, 5 kusů (myš) | 5 × 1,4 × 1,685 = 11,80 m² | 11,80 m² | ✓ |
| Okna této fasády (myš) | 4 kusy | 4, Zpět vrátí celou fasádu najednou | ✓ |
| Kopie, smazání, Zpět (myš) | kopie má žaluzii | stejně | ✓ |
| Zrcadlení, otočení stěny, jiná skladba stěny, dvě okna nad sebou, kulaté okno | žaluzie drží, upozornění podle situace | stejně | ✓ |
| Pohled, řez, 3D (myš) | bez chyby a prázdného okna | stejně | ✓ |
| IFC | tolik žaluzií a kapes, kolik stíněných oken | 6 a 6, později 3 a 3 | ✓ |

## Skrýt čáru

| Případ | Očekávání | Program | |
|---|---|---|---|
| Půdorys: líc severní stěny (myš) | zmizí 10,00 m | „Stěna – obrys, 10,00 m“ | ✓ |
| Rozdělení stěny (příkaz i myš) | čára zůstane skrytá | vrátila se na nové části | **oprava 1** |
| Posun rozdělené části, smazání části, Zpět (myš) | jde se stěnou / zmizí jen její díl / vrátí se | stejně | ✓ |
| Kopie pohledu a řezu | kopie má čáru skrytou, vrácení v kopii nezmění originál | stejně | ✓ |
| Fasáda: klik na roh nad úrovní 2.NP (myš) | zmizí kus stěny, na kterou se kliklo | zmizel roh 2.NP, 1.NP zůstal | ✓ (viz postřeh 1) |
| Náhodné čáry v ukázkách po opravě 1 (848 skrytí, 472 rozdělení) | nezmizí výplně ani kóty, uložení beze změny, vrácení dá původní kresbu | 1 odlišné rozdělení: dělicí bod padl přesně na napojení příčky a kresba se opravdu změnila | ✓ |

List jsem myší neprocházel, hlídají ho stávající testy (kopie pohledu na listu a ukázka `skryt-caru`).

## Kóta, rámeček pohledu, uložení stylu

| Případ | Očekávání | Program | |
|---|---|---|---|
| Kóta mezi vnitřními líci (myš) | po prvním kliku živá míra, nad druhým lícem 10 000 | 4 991 u kurzoru na 4 991, pak 10 000 | ✓ |
| Rámeček uloženého pohledu (myš) | jen kopie má rámeček a štítek, klik vrátí pracovní okno | stejně | ✓ |
| Nový styl z řezu a fasády s fází Nový stav (myš) | kresba se nezmění, tlačítko zmizí | 67 a 164 čar před i po | ✓ |
| Ukázky, různé fáze (918 výkresů) | stejná kresba před a po | bez rozdílu | ✓ |
| Ukázky, skrytá nebo potlačená vrstva (2 158 případů) | stejná kresba | bez rozdílu | ✓ |
| Ukázky, hrubá podrobnost (461 půdorysů) | stejná kresba | dřív 2 rozdíly v ukázce šraf, teď žádný | **oprava 2** |

## Místnost pod stropem jen nad částí, 6 × 4 m

Strop tl. 260 mm s horní hranou +3 000, pod ním je tedy 2 740 mm.

| Případ | Ručně (m³) | Program | |
|---|---|---|---|
| Bez stropu | 24 × 3,0 = 72,00 | 72,00 | ✓ |
| Strop nad celou | 24 × 2,74 = 65,76 | 65,76 | ✓ |
| Strop nad 4 m | 16 × 2,74 + 8 × 3,0 = 67,84 | 67,84 (i v IFC) | ✓ |
| Strop nad 2 m | 8 × 2,74 + 16 × 3,0 = 69,92 | 69,92 | ✓ |
| Otvor ve stropě 1 × 1 a 2 × 3 m | 65,76 (otvor výšku nemění) | 65,76 | ✓ |
| Bouraný strop | 72,00 | 72,00 | ✓ |
| Vlastní horní hrana 2 600 | 62,40 | 62,40 | ✓ |
| Podlaha +100 | 65,44 | 65,44 | ✓ |
| Dům 10 × 8, strop 260 mm nad půlkou s horní hranou +2 850 (myš) | 40 × 2,59 + 40 × 3,0 = 223,60 | 223,60; výška 2 590–3 000 v panelu i výpisu | ✓ |

Seděly i dva a tři stropy, mezera mezi nimi, překryv, galerie, podesta a podhledy (dalších 13 případů).

## Stav nových základů

| Fáze v okně (myš) | Nová patka | |
|---|---|---|
| Vše, Bourací práce, Plánovaný stav, Nový stav | nová | ✓ |
| Stávající stav | stávající | ✓ |

Pas pod stěnou vznikl i myší (délka osy 8 930 mm). Stav hotové patky jde změnit a Zpět ho vrátí. Příkazem prošly i pas
podle čáry, Založit pod stěnami, rozdělení stěny a výkaz.

## Uložení a převod z vydání 4

| Případ | Výsledek | |
|---|---|---|
| Uložit, zavřít, otevřít znovu (myš) | model je stejný | ✓ |
| 17 ukázek otevřených jádrem vydání 4 a dnešním | výkazy a výměry stejné, tři rozdíly níže | ✓ |
| Uložit → otevřít → uložit | soubory se neliší | ✓ |

Rozdíly: výpis místností má navíc nejvyšší výšku; světlá výška jedné místnosti je rozsah 2400–2800 (záměr z vývojové verze);
objem jedné stěny v ukázce 3D na výkrese je 6,312 místo 6,32 m³. U posledního předpokládám ohlášenou opravu styku stěny
a trámu, neověřoval jsem to.

## Postřehy a jak dopadly (rozhodnuto 1. 1. 2027)

1. **Svislý roh domu přes dvě podlaží** se na fasádě skrývá po podlažích, i když je zvolená „celá čára“. Chování zůstává,
   nápověda to teď říká.
2. **Klik mimo čáru** při Skrýt čáru vypisoval i název příkazu `view.hideElements`. Teď odkazuje na Vrstvy. Název příkazu
   jsem odstranil ze všech hlášek, které program ukazuje uživateli (přes 50 míst). AI v mostu čte texty dál beze změny.
   Hlídá to test `tools/hlasky-bez-prikazu.test.mjs`.
3. **Podhled výš než spodek stropu** program odmítal i tam, kde strop není. Mez teď platí jen pod stropem, jinde jde světlá
   výška až 30 mm pod podlaží nad. Rozhodnutí 81 v `STAV-podhledy` se nemění, program ho jen nedodržel. Ověřeno myší: strop
   2 800 nad částí místnosti, podhled 2 900 vznikl vedle něj, 2 990 program odmítl s mezí 2 970.
4. **Rozdělení stěny přesně v napojení příčky** ukáže na fasádě kus skryté čáry, protože ho nově kreslí jiná stěna. Je to
   správné chování, zůstává.

## Co jsem nezkoušel

Hromadné běhy měly časový strop, neprošly tedy úplně každou z 323 ukázek. Obloukové stěny se žaluziemi, list a PDF se skrytými čarami myší, otevření IFC v cizím programu, skutečné projekty. Soubor
`flags.ts`, střechy, věnce, kaslíky a vikýře podle zadání vynechané; v nich jsem žádnou chybu nehledal.
