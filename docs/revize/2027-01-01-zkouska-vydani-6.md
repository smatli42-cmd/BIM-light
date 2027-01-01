# Zkouška před vydáním 6 (1. 1. 2027)

Zkušební dům je vymyšlený, ale stavěný jako skutečné podkroví: 24 × 14 m, nadezdívka 1 200, valba 22° s přesahem 600,
pultový vikýř 13 m v líci fasády (5 oken), malý vikýř 2,6 m naproti, rovný strop +2 700 napojený na šikminu, příčky
vysoké 2 830, vaznice s ocelí jen v části délky a kaslíkem, otvor pro schody u nároží. Zapnuto bylo vše nové: zeď pod
pozednicí, věnec, dutý okap, podhled vikýře, odpojení a složení, žaluzie. Míry jsem nejdřív spočítal ručně.

**Výsledek:** osm chyb opravených s testem, jedna popsaná a neopravená. Vydání nic neblokuje. Formát dat se neměnil.

**Jak se zkoušelo:** model i všechny úpravy šly příkazy z registru, výkresy jsem prohlížel jako obrázky. Myší v prohlížeči
jsem podkroví neklikal a 3D jsem porovnával jen čísly, ne okem.

## Opravené chyby

| # | Chyba | Jak se projevila | Od kdy |
|---|---|---|---|
| 1 | Rovný podhled vikýře a strop podkroví ve stejné výšce se překrývaly | řez: čelo podhledu ve vatě stropu, plocha podhledu navíc | nové |
| 2 | Podhled vikýře procházel příčkou, která sahá výš | řez: desky a závěs přes příčku | nové |
| 3 | Pod střechou vikýře visel ve vzduchu pás omítky 15 mm | řez oknem vikýře, silná čára nad vnitřním lícem | i vydání 5 |
| 4 | Uvnitř vrstev střechy byla místy silná čára | 10 z 93 řezů domem, po opravě 0 | i vydání 5 |
| 5 | Kontrola hlásila „otvor zasahuje do věnce, sniž ho“ u nadezdívky přerušené vikýřem | falešné upozornění u každého vikýře ve fasádě | nové |
| 6 | Výkaz zdí a věnců počítal zdivo i beton také tam, kde zeď přerušuje vikýř | nadezdívka s vikýřem 13 m: zdivo 3,39 místo 2,60 m³, věnec 1,05 místo 0,80 m³, délka věnce bez přerušení | nové (zeď s pozednicí nebo věncem) |
| 7 | Znak napsaný hned po Enteru se v číselném poli ztratil | na pomalejším počítači; příčina občasného pádu testu `vypocet-v-poli` | i vydání 5 |
| 8 | Rozdělený bok živého vikýře zmizel | druhá polovina zdi měla objem 0, bez upozornění | i vydání 5 |
| 9 | Pod rohem čela a boční zdi vikýře chyběl kus nadezdívky | čelo v líci fasády: výřez od podlahy po šikminu, vidět zevnitř, v řezu i v půdorysu; v řezu rohem čelo 250 místo 465 mm | i vydání 5 |
| 10 | Obložení pod boční zdí vikýře pokračovalo za hřeben do protějšího vikýře | 3D i řez: pás podhledu ve vzduchu, zub u okapu; v řezu druhá čára nad šikminou | nové |
| 11 | Kontrola hlásila trám zakrytý druhým kaslíkem v rohu do L | falešné upozornění „zasahuje pod rovný podhled“ | nové |

Testy: `dormer/corner-foot.test.ts`, `dormer/beside.test.ts`, `junction/edges-huge.test.ts`, `e2e/vypocet-v-poli.spec.ts`.

## Ručně × program

| Co | Ručně | Program | |
|---|---|---|---|
| Plochy místností (5) | 56,78 / 96,80 / 52,79 / 89,50 / 6,50 m² | stejně | ✓ |
| Zdivo nadezdívky pod pozednicí, věnec 250 | zdivo do 810, věnec 810–1 060, pozednice 1 060–1 200 | stejně | ✓ |
| Zdivo jižní nadezdívky s vikýřem | 10,7 × 0,81 × 0,3 = 2,600 m³ | 2,600 | ✓ po opravě 6 |
| Věnec téže zdi | 10,7 × 0,3 × 0,25 = 0,803 m³ | 0,802 | ✓ po opravě 6 |
| Dutý okap | čelo 2 956,8 až 3 256,8, podhled končí na líci izolace | stejně | ✓ |
| Příčka ve stropu | vyřízne strop do 2 830 | stejně | ✓ |
| Žaluzie, 5 kusů | 5 × 1,44 × 1,715 = 12,35 m² | 12,35 m² | ✓ |
| Kaslík | dno 2 549 − 24 = 2 525, s ocelí širší o 80 | 2 525, šířky 279 a 359 | ✓ |
| Zdi: 3D × výkaz | stejný objem | 79,72 × 79,47 m³ (rozdíl 0,3 %) | viz postřeh 1 |
| Strop: 3D × výkaz | stejný objem | 23,157 × 23,157 m³ | ✓ |

Objemy místností jsem ručně nepřepočítal.

| Úprava | Výsledek |
|---|---|
| Odpojit a složit velký vikýř | zase 2 vikýře, počet nálezů kontroly stejný ✓ |
| Posun obou vikýřů, smazání malého, smazání kaslíku, posun a smazání domu | proběhlo bez chyby ✓ |
| Kopie podlaží | všechny díly dvakrát; kopie vikýřů jsou samostatné stěny, střecha a otvor (jde je složit zpět) |
| Zpět po každé z deseti úprav | model přesně jako předtím ✓ |

## Zbylé body ze skutečného projektu

| Bod | Stav |
|---|---|
| 5 kaslík u konce boční zdi vikýře a chybějící kus SDK v rohu | **opraveno**, podobu schválil uživatel 1. 1. 2027; příčina níže |
| 7 izolace stropu ve 3D níž než v řezu | nevyskytlo se: strop pod střechou 3° končí svisle mezi y 920 a 960 ve 3D i v řezu a má stejnou výšku |
| 8 rozdělená zeď trčí střechou | nevyskytlo se: příčka pod střechou, obvodová zeď i bok odpojeného vikýře mají po dělení stejný vršek a objem. U živého vikýře našla zkouška chybu 8 |
| 9 příčka nad nízkou zdí jde do pláště vikýře | nevyskytlo se: nad zdivem končí u vnitřního líce čela |
| 10 betonový věnec se šrafou | věnec na zdi je v řezu šedý s vlastním obrysem ✓ |

**Příčina bodu 5.** Otvor v hlavní střeše pro vikýř sahá k vnějšímu líci boční zdi. Pod zdí proto chybí podhled šikminy
v celé její tloušťce a zdola je vidět spodek zdi. Desky kaslíku a vata rovného stropu v témže místě naopak do zdi zasahují.
Je to vidět jen v řezu vedeném přímo v tloušťce boční zdi (u 465 mm silné zdi pás 465 × 270 mm) a v pohledu zdola.
Oprava: podhled šikminy, rovný strop i kaslík jdou pod boční zdí dál až k jejímu vnitřnímu líci a zeď začíná nad nimi.
Mění to řezy a výkazy všech vikýřů v líci fasády (o něco víc desek a vaty, o něco méně zdiva boční zdi).

## Soubory z vydání 1 až 5

Všechny vzorové projekty se otevřely. Porovnal jsem v nich 14 výkazů a řezy mezi vydáním 5 a dnešní verzí a totéž udělal
se zkušebním podkrovím uloženým ve vydání 5.

| Co se po otevření změní | O kolik (podkroví) |
|---|---|
| Zdi připojené ke střeše nad pozednicí | tepelná izolace +21 % (17,8 → 21,4 m³), zdivo −4 % (57,7 → 55,5 m³) |
| Závětrná lišta vikýře jen na volných hranách | dva řádky zmizely, klempířské prvky celkem 175 → 159 m |
| Objem místnosti, kterou strop kryje jen z části | 738 → 707 m³ (−4 %); výška se píše rozsahem, třeba 2 700–3 000 |
| Plochy místností, okna, stínění, krov, plochy střech | beze změny |
| Vzhled sad Studie, Projekt, Elektro, Nábytek | uložené projekty beze změny |

Změny platí hned po otevření. První úprava vikýře (posun o 10 mm) už nic dalšího nepřinesla.

Ve vzorových projektech se změnily jen závětrné lišty vikýřů, zápis výšky místnosti a několik čar v řezech.

## Postřehy, zatím neřešené

1. Čelo vikýře má ve 3D o 2 % větší objem než ve výkazu. Na obou nadezdívkách je rozdíl 0,02 m³.
2. Přání: kopie podlaží by mohla nechat vikýř vikýřem, aby se nemusel skládat.
3. U kaslíku v šikmině Kontrola vypíše každou krokev zvlášť (19 řádků). Přání: jeden řádek s počtem.
