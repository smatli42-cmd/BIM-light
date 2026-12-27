# Podhled – návrh prvku

Stav: **schváleno 26. 12. 2026; hotové P1, P2 a P3 schváleny 27. 12. 2026.** Zadání uživatele z 19. 12. 2026. Stav kódu: `docs/STAV-podhledy.md`.

- Klikací maketa: https://claude.ai/artifact/D96H52tyNBurRS5C7QDb9S (soukromá). Totéž v repu:
  `docs/navrh-podhledy/index.html`, skládá se příkazem `node docs/navrh-podhledy/sestav.mjs`.
- Přímé odkazy na stavy: `#novy`, `#rovny`, `#hotovy`, `#uroven`, `#led`, `#zaclony`, `#nastaveni`, `#kazety`, `#ai`,
  `#podkrovi`, `#zdola`, `#vykres`, `#vypis`.
- Průzkum praxe se zdroji a seznamem neověřeného: `docs/navrh-podhledy-pruzkum.md`.
- Vzhled a ovládání podle `docs/prirucka-vzhledu.md`, panel stejný jako `docs/maketa-menu-nabytku.md`.

![Panel a výkres podhledů](navrh-podhledy/obr-panel.png)

## 1. Podstata v deseti větách

1. Podhled je samostatný prvek: vybere se obrázek předlohy, klikne se do místnosti a podhled vyplní její obrys.
2. Zadává se jedna výška, buď jako světlá výška nad čistou podlahou, nebo jako snížení pod strop.
3. Do podhledu se přidávají úrovně: pás po obvodu, sníženina, ostrůvek, zvýšený střed a vlastní obrys.
4. Kde se potkají dvě výšky, vznikne svislé čelo samo; nikdo ho nekreslí a nejde na něj zapomenout.
5. Tvar čela se vybírá obrázkem řezu: rovné, LED kaslík, plovoucí hrana, šikmé, oblé, schody nebo vlastní profil.
6. U stěny se stejně vybírá napojení: zatmelené, stínová spára, záclonový kaslík, LED u stěny, lišta.
7. Svítidla, výustky a revizní dvířka drží místo v místnosti a výšku berou z podhledu; smazáním podhledu nezmizí.
8. Místnost se o podhledu dozví sama: opraví se světlá výška, objem, malba, obklad i kontrola podle vyhlášky.
9. Výkres podhledů má orientaci půdorysu, výšky v rámečku, štítky skladeb, světla, kaslíky, legendu a detaily.
10. Výpis dá m² podle skladeb, m² a metry čel a kaslíků, metry LED a kolejnic a kusy; totéž jde zadat slovy přes AI.

## 2. Co program už má

| Co | Kde | Pro podhled |
| --- | --- | --- |
| Povrch stropu místnosti `room.coverings.ceiling` (druh `ceiling`, IFC CEILING) | `covering/types.ts` | jen povrch: nemá výšku, tloušťku ani rošt. Zůstává na malbu a omítku |
| Kazety 600 × 600 a 600 × 1200 s rastrem a výkazem | `covering`, STAV-povrchy bod 19 | leží na stropní ploše místnosti, ne níž. Přejdou do typu podhledu |
| Dělení ploch | `docs/navrh-deleni-ploch.md` | dělí povrch v jedné rovině, výšky neumí |
| Obrys svázaný s místností a hranami stěn | `SlabLink`, `SlabEdgeLink` v `slab/types.ts` | použít stejně |
| Otvory v hostiteli | `slab-opening`, základ 19 | svítidla, výustky a dvířka |
| Skladby vrstev | `composition` | deska a izolace |
| Profil po dráze s pokosy v rozích | `cabinet/profile-part.ts`, `profile/`, `geometry/bulge-path.ts` | čela a kaslíky; přesunout z nábytku do společného místa |
| LED profil 17 × 8 mm | `cabinet/led.ts` (E7, zatím ve větvi náhledu) | použít, odpoutat od desky nábytku |
| Svítidla, i liniová s délkou | `electro/types.ts` | hostitel je stěna, nebo volný bod „na stropě“; podhled neznají |
| Podhled na šikmině střechy | `covering/slope-surfaces.ts` | rovina šikminy a její ořez |
| Výkaz, výkres, pera a šrafy, řez a 3D ze sítě | `schedule/`, `sheet/`, `view/`, `mesh/` | beze změny principu |
| IFC pro podbití střechy | `packages/ifc/src/soffit.ts` | stejný zápis `IfcCovering` |

**Chybí:** prvek s výškou a skladbou, úrovně, hrany mezi nimi, vazba svítidel na podhled, druh pohledu „podhledy“ a
skutečná světlá výška místnosti.

### Jak se dnes počítá světlá výška

`roomHeight` (`room/geometry.ts`) měří od podlahy místnosti k jejímu hornímu konci. Ten je ve výchozím stavu
**podlaží nad**, takže číslo „Světlá výška“ v razítku je dnes konstrukční výška podlaží, pokud uživatel nezadal pevnou
výšku nebo vazbu na spodní líc desky. Stejné číslo berou objem, plocha stropu, výška malby a obkladu, dolištování
skříní, výkres obkladu a IFC. Podhled by proto dnes nezměnil nic, i kdyby ho někdo vymodeloval deskou.

Návrh: dvě hodnoty z jedné funkce.

| Hodnota | Co to je | Kdo ji bere |
| --- | --- | --- |
| Výška ke konstrukci | podlaha → spodní líc stropní desky; bez desky jako dnes | rošt a snížení podhledu, vedení, IFC `Height` |
| Světlá výška | podlaha → podhled, v každém místě zvlášť | razítko, objem, malba, obklad, skříně, kontroly, IFC `FinishCeilingHeight` |

- Razítko píše nejmenší světlou výšku; u více výšek rozsah „2 400–2 650“. Přepíná se v nastavení razítka.
- Objem = součet ploch úrovní × jejich výška. V maketě 92,6 m³ místo 100,8 m³.
- Malba stěn končí u podhledu nebo o zadaný přesah výš. Uvnitř záclonového kaslíku jde až ke stropu.
- Skříň „ke stropu“ se dolištuje k podhledu nad sebou.

## 3. Datový model

Podhled patří do místnosti, čela do podhledu, nic z toho není kresba (základ 4).

```
Ceiling (prvek, IfcCovering CEILING)
  typeId            skladba: PO1…
  storeyId, roomId  podlaží; místnost je nositel obrysu
  outline           { kind: 'room' } | { kind: 'own', points, arcs, edgeLinks }
  height            { from: 'floor' | 'slab', value }   ukládá se to, co uživatel zadal
  levels[]          { id, kind, name, shape, height, typeId? }
  edges[]           { a, b, edgeTypeId, at? }            jen přiřazení tvaru dvojici úrovní, at = výjimka pro úsek
  wallEdges[]       { wallId, side, edgeTypeId }
  grid              { start: 'center' | 'corner', offset, rotation }

CeilingType         značka, vrstvy, rošt, rozteče, závěs, tmelení, kazeta nebo lamela, nejmenší snížení
CeilingEdgeType     druh, míry, LED a kolejnice, nebo profil z knihovny
CeilingFixture      revizní dvířka, výustka; otvor v podhledu (základ 19)
Svítidlo (elektro)  navíc hostitel { kind: 'ceiling', roomId, point }
```

Pravidla:

1. **Úrovně se překrývají v pořadí.** Základní je vespod, později přidaná vyhrává. Pás po obvodu má jen šířku a
   přizpůsobí se místnosti; ostatní mají obrys (úsečky a oblouky), vázaný odstupem od stěn.
2. **Hrany se nikdy neukládají jako čáry.** Jádro rozřeže místnost podle úrovní a čelo dá tam, kde se výška mění. Uloží
   se jen volba tvaru. Když úroveň zanikne, zanikne i její čelo; když se posune, čelo jde s ní.
3. **Kaslík ubírá z nižší úrovně,** rozdíl výšek určuje výšku čela, míry kaslíku nese druh hrany.
4. **Dvě stejné výšky vedle sebe** hranu nemají, kreslí se jako jedna plocha.
5. **Podhled drží obrys místnosti.** Přidaná příčka místnost rozdělí a podhled se rozdělí s ní; úroveň, která tím
   přijde o plochu, se hlásí a nemaže. Vazbu jde vypnout.
6. **Volný okraj** (vlastní obrys, ostrov pod holým stropem) má čelo až ke stropu, se stejným výběrem tvarů. Tak jde
   udělat i samotný záclonový kaslík nebo LED rámeček bez celého podhledu.
7. Stav (nový, bourat), varianta, profese a hladina jako u ostatních prvků.

IFC: jeden `IfcCovering` za úroveň, čelo jako vlastní `IfcCovering` druhu `MOLDING`, vše zařazené v `IfcSpace`
a spojené agregací. Vlastnosti `Pset_CoveringCommon`, `Pset_CoveringCeiling`, množství `Qto_CoveringBaseQuantities`.
Profily roštu se jednotlivě nemodelují.

### Skladby v knihovně

| Značka | Skladba | Rošt | Na výkrese |
| --- | --- | --- | --- |
| PO1 | SDK 12,5 | CD po 500, přímý závěs | řídké tečky |
| PO2 | SDK do vlhka H2 12,5 | totéž | čárky |
| PO3 | SDK 2 × 12,5 | CD po 500, noniový závěs | husté tečky |
| PO4 | SDK požární DF 15 | podle listu výrobce | křížky |
| PO5 | minerální kazety 600 × 600 | viditelný T rošt | rastr |
| PO6 | děrovaná deska, akustická | CD po 320 | kroužky |
| PO7 | dřevěné lamely 90 + 20 | CD | čáry lamel |

SDK = sádrokarton. Vše jsou data v knihovně a jde je upravit. Požární odolnost program nepočítá, je to text ze skladby.

### Druhy hran a výchozí míry

| Mezi výškami | Míry | U stěny | Míry |
| --- | --- | --- | --- |
| Rovné čelo | – | Ke stěně, zatmelené | – |
| LED kaslík | šířka 100, lem 30, pásek na lemu | Stínová spára | 15 |
| Plovoucí hrana | zapuštění 80 | Záclonový kaslík | šířka 200, dvě kolejnice (150 pro jednu) |
| LED v hraně | výška profilu 30 | Záclony a LED | šířka 220, LED ve výšce 40 |
| Šikmé čelo | 45° | LED u stěny | mezera 100, lem 40 |
| Oblé čelo | R 120 | Štuková lišta | 60 |
| Dva schody | 60 | | |
| Vlastní profil | Editor 2D nebo AI | | |

![Tvar hrany a řez s kótami](navrh-podhledy/obr-led.png)

## 4. Ovládání

Všechno levým klikem, pravé tlačítko nic navíc neskrývá.

1. **Založení.** Nástroj Podhled v paletě → obrázek předlohy (rovný, pás s LED, zvýšený střed, sníženina, ostrůvek,
   popsat slovy) → výška → klik do místnosti. Místnost se pod kurzorem podbarví. „Vlastní obrys“ se kreslí sadou ručního
   kreslení z `docs/standard-rucni-kresleni.md`; v maketě jen obdélníkem.
2. **Přidat.** Úrovně, Hrana mezi výškami, U stěny, Do podhledu. Klik na obrázek → místo v kresbě. Kliknutím má úroveň
   výchozí rozměr, tažením vlastní. Přichytí se ke stěně, na osu místnosti a na osu stolu pod ní.
3. **Vybraná věc nabídku zúží.** Úroveň ukáže výšku, rozměry, odstupy od čtyř stěn, hranu dokola a skladbu. Hrana
   ukáže osm obrázků, velký řez s kótami a míry. Stěna ukáže šest ukončení. Světlo ukáže polohu.
4. **Platí pro.** U hrany celá hranice, nebo jen úsek; u stěny tato, nebo všechny.
5. **Dvě okna.** Pod výkresem podhledů je řez, ve kterém je změna hned vidět. Bez něj by se výšky zadávaly naslepo.
6. **Nastavit.** Seznam úrovní a hran, skladba, rošt, vazba na místnost, výměry, kontroly, uložení jako předloha.
7. **Popsat slovy.** Text → návrh složený ze stejných úrovní a hran → Vrátit, nebo Nechat. Jeden krok Zpět.

### Kontroly (jen upozorní)

| Kontrola | Výchozí mez |
| --- | --- |
| Nejnižší místo obytné místnosti | 2 200 mm |
| Plocha pod 2 500 mm | nejvýš polovina místnosti |
| Málo místa na rošt | podle skladby, PO1 45 mm |
| Mezera nad LED kaslíkem | 100 mm |
| Podhled níž než okno nebo dveře pod ním | 0 mm |
| Skříň vyšší než podhled nad ní | 0 mm |
| Plocha bez dilatace | strana 15 m |
| Svítidlo v kaslíku nebo na hraně | – |

Meze podle předpisů jsou v nastavení projektu, protože vyhláška se od roku 2027 mění.

## 5. Kresba

| Pohled | Co je vidět |
| --- | --- |
| Půdorys | jen čárkované hrany podhledu nad rovinou řezu, jde vypnout; razítko se skutečnou světlou výškou |
| Výkres podhledů | plochy, čela plnou čarou, zadní strana kaslíku čárkovaně, LED oranžově čárkovaně, záclona vlnovkou a kolejnicí, zařízení, výška a skladba v rámečku, rastr kazet |
| Řez | deska podle skladby, profily roštu a závěsy (podrobnost střední a vysoká), kaslíky, LED, záclona |
| Pohled na stěnu, výkres obkladu | hrana podhledu, čelo v pohledu, obklad končí u podhledu |
| 3D | skutečné plochy, čela a kaslíky; svítící pás jen jako barva, světlo se nepočítá |

Čáry, šrafy a barvy jdou přes funkci grafiky (základy 11, 32, 34); barvy z makety jsou výchozí styl.

**Výkres podhledů** je nový druh pohledu `ceiling`, založí se sám s prvním podhledem na podlaží. Orientace je stejná
jako u půdorysu. Pozor, výkres obkladu dnes kreslí strop z pohledu zdola, tedy obráceně; podhledy to nepřevezmou.
List A3 má půdorys 1 : 50, řez, detaily použitých kaslíků 1 : 10, legendu jen z toho, co na výkrese je, a výpis.

![Výkres podhledů](navrh-podhledy/obr-vykres.png)

### Napojení na okolí

| Kde | Jak |
| --- | --- |
| Stěna | podhled končí na líci stěny; u kaslíku a spáry dřív o zadanou míru |
| Okno | kaslík se nabídne u stěny s oknem; podhled pod nadpražím hlásí kontrola |
| Šikmina | podhled jde po krokvích, vodorovně pod kleštinami a svisle po kolínku; zlom má svůj druh hrany |
| Předstěna v podkroví | kolínko předsazené o zadanou míru |
| Svítidlo | leží na spodním líci úrovně, u závěsného se počítá délka závěsu; zapuštěné dělá otvor |
| Kazeta | svítidlo a výustka se přichytí doprostřed kazety |
| Sloup, komín, šachta | vyříznou se jako u podlahy místnosti |

## 6. Výpisy

Hodnoty z makety, stejné na výkrese i ve výpisu.

| Co | Jednotka | V maketě |
| --- | --- | --- |
| Podhled podle skladby a úrovně, viditelná plocha | m² | 34,56 |
| Čela a kaslíky podle druhu, v rozvinuté ploše | m² | 7,66 |
| z toho LED kaslík / rovné čelo / záclonový kaslík | m | 21,30 / 5,10 / 7,20 |
| LED pásek v profilu | m | 21,30 |
| Napojení na stěny | m | 16,80 |
| Zařízení a dvířka podle druhu | ks | 12 |

Otvory se od plochy odečítají až nad 2 m², jako v českém ceníku; mez jde změnit. Rošt a závěsy jen orientačně na m²
podle skladby, bez kreslení jednotlivých profilů. Prořez je číslo ve skladbě, výchozí 0, protože obvyklou hodnotu se
nepodařilo ověřit.

## 7. Příkazy a dotazy pro AI

Co jde myší, jde jedním příkazem se stejným výsledkem (základy 6 a 15).

| Příkaz | Co udělá |
| --- | --- |
| `ceiling.create` | podhled do místnosti nebo s vlastním obrysem, i z předlohy |
| `ceiling.update`, `ceiling.delete` | výška, skladba, vazba, rastr |
| `ceiling.addLevel`, `ceiling.updateLevel`, `ceiling.moveLevel`, `ceiling.deleteLevel`, `ceiling.orderLevel` | úrovně |
| `ceiling.setEdge` | tvar hrany mezi dvěma úrovněmi nebo jen jednoho úseku |
| `ceiling.setWallEdge` | ukončení u stěny nebo u všech stěn |
| `ceiling.addFixture`, `ceiling.arrayFixtures` | dvířka, výustka; řada svítidel rozdělená rovnoměrně |
| `ceiling.compose` | celý podhled jedním popisem: úrovně, hrany, zařízení; jeden krok Zpět |
| `ceilingType.*`, `ceilingEdgeType.*` | knihovna skladeb a hran |

| Dotaz | Co vrátí |
| --- | --- |
| `ceiling.list`, `ceiling.get` | podhledy, úrovně a dopočtené hrany s délkami |
| `ceiling.quantities` | výměry z oddílu 6 |
| `ceiling.check` | hlášky kontrol |
| `room.clearHeight` | výška ke konstrukci, nejmenší světlá výška, podíl pod mezí, výška v bodě |

## 8. Rozhodl Code (k potvrzení)

1. Jeden podhled na místnost, úrovně jsou jeho části. Víc podhledů v místnosti jde přes vlastní obrys.
2. Světlá výška v razítku je nejmenší výška, u více výšek rozsah.
3. Výchozí výška 150 mm pod stropem; pás po obvodu 500 mm široký a o 150 mm níž; sníženina a ostrůvek o 200 mm níž.
4. LED pásek je výchozí na lemu, ne na dně kaslíku: svítí dál a není vidět. Přepíná se.
5. Změna míry kaslíku platí pro všechny hrany toho druhu v projektu. Jiná míra = kopie druhu, jako typ stěny.
6. Meze výšek podle vyhlášky 146/2024 Sb. jen upozorňují a jsou v nastavení projektu.
7. Kazety z povrchů přejdou do typu podhledu; povrch stropu zůstane na malbu, omítku a obklad stropu.
8. Rošt se kreslí jen v řezu schematicky, rozmístění profilů se neřeší. Stačí na projekt, ne na výrobu.
9. Podlaží nad se počítá jako strop jen tam, kde není stropní deska.
10. Tvary, které nejdou popsat výškou a hranou (vlna, zavěšené lamely do oblouku), dělá AI jako 3D tvar vložený do úrovně.
11. Napínané stropy a chladicí podhledy nejsou v tomto návrhu; popíše je vlastní skladba.

## 9. Etapy

Každá asi jeden den práce Code, rozdělaná etapa za vlastním přepínačem (P4 `?flags=podhledy-hrany`). „Formát“ = zvedne `SCHEMA_VERSION` o 1, ve vývojové
fázi bez migrace. Oblast stojí za nábytkem, dokud uživatel neřekne jinak.

**P1 Rovný podhled. Formát ano.**
- Klik do místnosti 7,2 × 5,0 m založí podhled 36,00 m² ve výšce +2,650; jeden krok Zpět ho odebere.
- Zadání 150 mm pod stropem 2 800 dá stejný výsledek; po zvednutí stropu o 100 je podhled na 2 750.
- Posun stěny o 500 mm změní plochu, vypnutá vazba ne. Vlastní obrys jde nakreslit celou sadou ručního kreslení.
- V řezu a ve 3D je deska 12,5 mm v dané výšce. Příkaz i myš dají stejný výsledek.

**P2 Světlá výška místnosti. Formát ne.**
- Místnost bez podhledu pod deskou 200 mm má ve výchozím stavu výšku ke spodnímu líci desky.
- S podhledem +2,650 píše razítko 2 650, objem 95,4 m³, malba stěn a obklad končí na 2 650.
- Skříň „ke stropu“ se dolištuje k podhledu. IFC nese obě výšky.
- Místnosti bez podhledu a s pevně zadanou výškou se nezmění.

**P3 Úrovně a rovná čela. Formát ano.**
- Pás 500, sníženina 3 600 × 1 500 a ostrůvek 1 800 × 900 dají plochy z makety (18,84 / 8,70 / 5,40 / 1,62 m²).
- Čela vzniknou sama; po posunu ostrůvku se přesunou, po smazání zmizí.
- Úroveň se táhne myší, přichytí se ke stěně a na osu, odstupy jdou zadat číslem.
- Kontroly výšek hlásí podíl pod 2 500 mm; v maketě 20 %.

**P4 Tvary hran a kaslíky. Formát ano.** Navazuje na LED z nábytku (E7).
- Osm tvarů mezi výškami a šest u stěny, míry podle oddílu 3. Rohy mají pokos.
- LED kaslík na všech hranách makety dá 21,30 m pásku; záclonový kaslík 7,20 m.
- Tvar jde dát celé hranici i jednomu úseku. Vlastní profil jde z Editoru 2D.
- Nízká mezera nad kaslíkem se hlásí.
- **Ostrůvek podle náčrtu uživatele (pokyn 27. 12. 2026):** zaoblený čtverec, dole širší deska, nad ní užší krček až
  k podhledu nebo přímo k holému stropu a na přesahu desky dokola LED pásek.
  - Poloměr rohu se zadá číslem u úrovně i u vlastního obrysu. Oblouk se ukládá jako oblouk (dnes lomená čára po 5°).
  - Krček, LED i lem jdou souběžně s obrysem, oblouky jsou soustředné.
  - V půdorysu a v pohledu na strop jsou čáry obrys, LED a krček, v řezu profil desky s krčkem a páskem.

**Pohled na strop. Formát ano.** Pokyn uživatele 27. 12. 2026: dělá se před P5, ne až v P6.
- Vlastní druh pohledu `ceiling` jako v Revitu. List, legenda a detaily zůstávají v P6.

**P5 Panel podle makety. Formát ne.**
- Přidat a Nastavit, předlohy, obrázky, velký řez s kótami, dvě okna, nápověda, ukázková scéna obýváku.
- Tabulka maketa × program bez rozdílu, okno 1366 × 768, světlý i tmavý motiv.
- Obývák z makety jde postavit od prázdné místnosti jen levým tlačítkem, nejvýš na 25 kliknutí.

**P6 Výkres podhledů. Formát ano.**
- Navazuje na pohled na strop (viz výše): vznikne sám, má orientaci půdorysu a drží rámeček s výškou a skladbou.
- List obsahuje půdorys 1 : 50, řez, detaily použitých kaslíků, legendu a výpis; kóty se zakládají samy.
- Legenda obsahuje jen to, co na výkrese je. Tisk do PDF ve správných tloušťkách čar.

**P7 Zařízení v podhledu. Formát ano.**
- Bodovka, řada, liniové a závěsné svítidlo, výustka, revizní dvířka a hlásič; výšku berou z úrovně.
- Po smazání podhledu svítidla v místnosti zůstanou a vrátí se na strop.
- Zapuštěná svítidla dělají otvor; na výkrese elektro jsou na stejném místě.

**P8 Výpisy a IFC. Formát ne.**
- Výpis podhledů, čel a kaslíků, délek a kusů s čísly z oddílu 6, i do tabulky pro rozpočet.
- Otvor 0,5 m² plochu nezmění, otvor 2,5 m² ano.
- IFC se otevře v prohlížeči a podhled je v místnosti, čela jsou jeho částí.

**P9 Kazety, lamely, akustika. Formát ano.**
- Rastr od středu nebo od rohu, krajní kazeta nikdy užší než polovina. V maketě 12 sloupců a kraje 400 mm.
- Svítidlo se přichytí na střed kazety; výkaz celých a řezaných kazet.
- Kazetové povrchy z ukázkového domu jsou převedené na podhled.

**P10 Podkroví. Formát ano.**
- Podhled po krokvích, pod kleštinami a po kolínku podle střechy; předstěna o zadané odsazení.
- Sklon 40° a kolínko 900 dají rozměry z makety; plocha nad hranicí výšky souhlasí s výpočtem místnosti.
- Zlomy se vykážou v metrech.

**P11 Zadání slovy a AI. Formát ne.**
- Věta z makety dá podhled se čtyřmi úrovněmi, LED a záclonovým kaslíkem v jednom kroku Zpět.
- Návod pro AI, příklady, scénář v testech; `ceiling.check` po zápisu vrací nálezy.

Pořadí: P1 → P2 → P3 → P4 → pohled na strop → P5. Potom jsou P6 až P11 na sobě nezávislé, jen P8 čeká na P7. Nejdřív užitečné po P5.

## 10. Otázka pro uživatele

Můžeme podhled stavět podle makety, tedy jako jeden prvek na místnost, kde čela a kaslíky vznikají samy z rozdílu výšek?
Doporučení: ano. Samostatně kreslené kaslíky by šly posunout mimo podhled a výpis by nesouhlasil; samotný záclonový
kaslík bez podhledu jde i tak, přes vlastní obrys.

## 11. Kontrola makety

- Prohlédnuto 13 stavů na 1366 × 768 světle, tři tmavě, šest na šířce 400 a dva na 760. Konzole bez chyb, bez
  vodorovného posuvu stránky.
- Skriptem proklikáno: založení, ostrůvek klikem i posun tahem, sníženina tahem, LED kolem úrovně, záclonový kaslík,
  řada bodovek, výjimka pro úsek, Zpět, vlastní obrys, návrh AI.
- Maketa zjednodušuje: obrysy jsou jen obdélníky, stěny nejdou posouvat, AI dá vždy stejný návrh, druh roštu a závěsu
  a údaje LED pásku jsou jen pole bez vlivu na kresbu, Editor 2D se neotvírá.
