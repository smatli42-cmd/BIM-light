# Stav – podhledy

Návrh `docs/navrh-podhledy.md` a maketa `docs/navrh-podhledy/index.html` (schváleno uživatelem 26. 12. 2026).
P1 až P6 schválil uživatel 27. 12. 2026, jsou v programu natrvalo bez přepínače.
Ukázky `podhledy` (byt před podhledem), `podhledy-rovne` (tři podhledy s řezem), `podhledy-urovne` (obývací pokoj
z makety), `podhledy-hrany` (týž s LED a záclonovým kaslíkem), `podhledy-ostruvek` (ostrůvek podle
náčrtu), `podhledy-strop` (celý byt v pohledu na strop) a `podhledy-vykres` (byt připravený pro výkres na list).

## Hotovo

### P1 a P2 – rovný podhled a světlá výška (2026-12-26, schváleno 27. 12. 2026)

- **Data** (formát 179): `ceilings` (obrys podle místnosti, nebo vlastní; zadaná výška od podlahy, nebo pod stropem) a
  `ceilingTypes` (skladba, rošt, tmelení; PO1–PO7 z knihovny). Úrovně, hrany a zařízení přibudou jako další pole.
- **Jeden výpočet** `ceiling/solve.ts` (tvar a výška) a `ceiling/zones.ts` (výšky místnosti). Berou z nich kresba, 3D,
  razítko, objem, povrchy, výkres obkladu, skříň „ke stropu“ i IFC.
- **Příkazy** `ceiling.create / update / setOutline / delete`, `ceilingType.create / update / duplicate / delete /
  purgeUnused`; **dotazy** `ceiling.list / get / check`, `ceilingType.list`, `room.clearHeight`.
- **Rozhraní:** nástroj Podhled, panel podle makety (`apps/web/src/ui/ceiling/`), výběr v půdorysu, řezu a 3D, světlá
  výška v info boxu místnosti.
- **Kontrola rozdílu (2026-12-26):** chyba (malba ve 3D po změně výšky) a dvě rizika (svislý posun mimo meze, díly
  stropu pod částečným podhledem) opravené, testy `ceiling/revize.test.ts` a `scene-rooms-podhled.test.ts`.
- **Testy:** `ceiling/ceiling-p1.test.ts`, `ceiling/clear-height-p2.test.ts`, `ai/scenario-podhledy.test.ts`,
  `ifc/ceiling.test.ts`, `ceiling-tool.test.ts`, `ceiling-panel.test.tsx`, `apps/web/e2e/podhledy.spec.ts`.

### P3 – úrovně a rovná čela (schváleno 27. 12. 2026)

- **Data** (formát 181): `Ceiling.levels` – druh, název, tvar (pás se šířkou, nebo vlastní obrys), výška, skladba.
  Čela se neukládají, počítá je `ceiling/edges.ts`; berou z nich půdorys, řez, 3D, výměry i IFC.
- **Příkazy** `ceiling.addLevel / updateLevel / moveLevel / deleteLevel / orderLevel`; `ceiling.get` vrací úrovně, hrany a
  stoly pod podhledem.
- **Rozhraní:** seznam úrovní, Přidat úroveň, stránka úrovně, hrany (`ui/ceiling/Levels.tsx`); přidání a tah
  v půdorysu (`select/level-add.ts`, `level-ops.ts`), přichycení v jádru (`ceiling/level-snap.ts`).
- **Z P1:** vodorovný posun podhledu vázaného na místnost program ohlásí.
- **Testy:** `ceiling/levels-p3.test.ts`, `ceiling/level-snap.test.ts`, `ceiling-level.test.ts` a doplněné scénář AI,
  panel, IFC, ukázky a e2e.

### P4 – tvary hran, kaslíky a zaoblený ostrůvek (schváleno 27. 12. 2026)

- **Data** (formát 185): `ceilingEdgeTypes` (tvar a míry, LED jako u nábytku, vlastní profil z `profiles`),
  `Ceiling.edges` a `wallEdges` (který tvar kde, celá hranice nebo úsek), `bulges` a `radius` u obrysů.
- **Jeden výpočet** `ceiling/edges.ts` (s `edge-chain.ts`, `edge-profile.ts`, `edge-bodies.ts`); berou z něj půdorys, řez,
  3D, výměry i IFC. Zaoblení a soustředné odsazení je v `ceiling/ring.ts`.
- **Příkazy** `ceiling.setEdge / setWallEdge`, `ceilingEdgeType.create / update / duplicate / delete / purgeUnused`; `radius` a
  `bulges` u `ceiling.create / setOutline / addLevel / updateLevel`. **Dotazy** `ceiling.get` (hrany, stěny, LED),
  `ceilingEdgeType.list`.
- **Rozhraní:** stránka hrany a stěny (`ui/ceiling/EdgePage.tsx`), klik na hranu v půdorysu (`select/edge-ops.ts`),
  Poloměr rohu a Hrana dokola u úrovně.
- **Kontrola rozdílu (2026-12-27):** dvě chyby (kaslík u rozdělené a sloučené stěny), tři rizika a dvě drobnosti; opravené,
  testy v `edges-p4-scope.test.ts`, `ceiling-edge.test.ts` a `edge-page.test.tsx`.
- **Za řezem a v pohledu** (oprava 27. 12. 2026) se kreslí průmět skutečných těles (`ceiling/edge-view.ts`), nad přesahem
  kaslíku je volná mezera. Platí i pro rovná čela z P3: bližší čelo zakryje vzdálenější a deska s čelem nemá spáru.
- **Testy:** `ceiling/edges-p4.test.ts`, `edges-p4-draw.test.ts`, `edges-p4-view.test.ts`, `edges-p4-scope.test.ts`, `edge-page.test.tsx`, `ceiling-edge.test.ts` a doplněné
  scénář AI, IFC, ukázky a e2e.

### P5 – pohled na strop a panel Přidat / Nastavit (schváleno 27. 12. 2026)

- **Data:** jen nový druh pohledu `View.kind: 'ceiling'`. Do `main` šel spolu s P4 ve formátu 185.
- **Pohled na strop** kreslí `ceiling/draw-plan.ts` (tóny výšek, čela, LED, záclony, rastr, rámečky) a skládá
  `view/draw-ceiling-view.ts`. Vznikne s prvním podhledem na podlaží (`commands/ceiling/view.ts`).
- **Příkazy:** `ceiling.create` má `preset` a `recipe`, `view.create` druh `ceiling`. **Dotazy:** `ceiling.asPreset`
  (předloha z hotového podhledu), `view.list` vrací druh.
- **Rozhraní:** předlohy (`ui/ceiling/Presets.tsx`), karty (`AddTab.tsx`), velký řez (`EdgeSection.tsx`), tvar hrany
  klikem do výkresu (`select/edge-arm.ts`), Dvě okna (`session/ceiling-view.ts`, `session/windows.ts`).
- **Testy:** `ceiling/plan-view.test.ts`, `presets.test.ts`, `section-line.test.ts`, `ceiling-strop.test.ts`,
  `strop-panel.test.tsx`, scénář AI, ukázky a `e2e/podhledy-strop.spec.ts` (obývák z prázdné místnosti na 15 kliknutí).

#### Zjednodušení podle náčrtu ostrůvku (27. 12. 2026)

- **Předloha *Ostrůvek s LED*** (`ui/ceiling/IslandForm.tsx`, `island-pic.ts`, `interaction/tools/ceiling-island.ts`): řez
  s mírami a šest polí, klik do místnosti. V `?ukazka=podhledy` tři kliknutí i s nástrojem. Hotový ostrůvek má týž blok.
- **Jádro** `ceiling/island.ts` čte šest čísel z obrysu, výšky a tvaru hrany; nový druh prvku to není. Příkazy
  `ceiling.createIsland / updateIsland`, `ceiling.get` vrací `levelList › island`.
- **Police:** `strip: 'shelf'` u LED kaslíku (formát 185) zavře těleso nahoře a pásek na ní leží.
- **Kreslení:** Šířka a Hloubka číslem u obdélníku 2D kresby, obrysu podhledu i u nové úrovně (`draft/draft-box.ts`); roh
  obdélníku nechá obdélník. Úroveň *Základní* s vlastním obrysem má rozměry a odstupy (`commands/ceiling/base-level.ts`).
- **Míry hrany** jsou pod obrázky *Hrana dokola*. Nápověda začíná dvěma úlohami krok za krokem.
- **Kontrola rozdílu (27. 12. 2026):** tři chyby a dvě rizika při položení (`ceiling/island-place.ts`,
  `commands/ceiling/island-edge.ts`), opravené i s testy.
- **Testy:** `ceiling/island.test.ts`, `ceiling-island.test.ts`, `strop-panel.test.tsx`, scénář AI a e2e.

#### Maketa × program

| Prvek makety | Program |
|---|---|
| Záložka Podhledy 1.NP, popisek „Výkres podhledů 1.NP“ | stejně |
| Tlačítko Dvě okna vpravo nad výkresem, zapnuté modře | stejně |
| Nahoře výkres 55 %, dole horní část řezu | stejně, dělítko jde táhnout; popisek „Řez A, horní část“ (řez se tak jmenuje všude) |
| Nový podhled: šest předloh, výška, Kam, skladba | šest předloh včetně *Ostrůvek s LED*, *Popsat slovy* přijde s P11; navíc vlastní uložené |
| Karty Přidat a Nastavit | stejně |
| Přidat: Úrovně, Hrana mezi výškami, U stěny, Do podhledu | stejně bez *Tvar z AI* (P11) a *Do podhledu* (P7) |
| Přidat u úrovně: Hrana dokola, Další úroveň | stejně |
| Nabitá dlaždice, nápověda, hlášky, Esc | stejně; nápověda je ve spodní liště |
| Nastavit: hlášky až výměry, Uložit jako předlohu | stejně, navíc seznam U stěny (bod 24); *Otevřít výpis* přijde s P8 |
| Úroveň: výška, rozměry, od stěn, osa, stůl, hrana, skladba | stejně, navíc Poloměr rohu (P4) |
| Hrana a stěna: dlaždice, velký řez s kótami, míry, Platí pro, LED | stejně, řez má skutečné míry tvaru |
| Spodní lišta: Světlá výška | stejně |
| Rastr kazet Od středu / Od rohu | dva obrázky pod Skladbou (P9) |

#### Panel z P1 až P4 → nový

| Dřív | Od P5 |
|---|---|
| Vybraný podhled: jeden dlouhý panel | klik ve výkresu otevře Nastavit; vše kromě dlaždic úrovní je tam |
| Přidat úroveň pod seznamem úrovní | karta Přidat, tytéž dlaždice; další klik na dlaždici ji zruší, Esc také |
| Klik na podhled ho vybere, druhý klik úroveň nebo hranu | v půdorysu, řezu a 3D stejně; v pohledu na strop stačí jeden |
| Další klik na tutéž hranu vezme jen úsek | stejně |
| Esc a křížek z úrovně nebo hrany na celý podhled | stejně, otevře se karta Přidat |
| Koš a Delete na úrovni a hraně | stejně |
| Delete nad celým podhledem | stejně; po posledním na podlaží se místo prázdného stropu ukáže půdorys |
| Tah, šipky, rohy, číslo, Alt, Shift u úrovně | stejně, i v pohledu na strop |
| Nový podhled: Rovný, výšky, Kam, tvary obrysu, skladba | stejně, Rovný je předvybraný; po založení se otevře pohled na strop a řez |
| Klik do místnosti s podhledem ho vybere | stejně |
| Víc vybraných podhledů | stejný panel |

**Kontrola rozdílu P5 (2026-12-27):** čtyři chyby (Dvě okna u oken vedle sebe, s jiným podlažím a s otevřeným 3D, název
pohledu po přečíslování podlaží), tři rizika (široký tvar mimo obrázek řezu, míry v předloze, poškozená předloha) a dvě
drobnosti. Všechno opravené, každé má test.

## P6, výkres na list: akceptační list (příklady s mírami)

Schváleno 27. 12. 2026, bez přepínače, formát 187. Příklady 1 až 3 jsou na bytě z `?ukazka=podhledy` (obývací pokoj 7 200 × 5 000, strop
2 800), příklady 4 až 9 na témž bytě s hotovým podhledem z předlohy (`?ukazka=podhledy-vykres`: základ +2,650, pás 500
+2,500 s LED, ostrůvek 1 800 × 900 +2,400 s LED, sníženina nad linkou 3 600 × 1 500 +2,400, záclonový kaslík u oken).

1. Podhled v obývacím pokoji +2,650, pohled na strop, **Výkres na list**: jedno kliknutí založí a otevře A3 naležato
   s razítkem, půdorysem 1 : 50, řezem 1 : 50, legendou a výpisem. Detail žádný, protože kaslík není. Kóty 7 200 a 5 000,
   v řezu 2 650 a 150. Výpis: základní úroveň 2 650, 36,00 m².
2. Jedno **Zpět** odebere list, kóty, řez, legendu i výpis. **Druhé kliknutí** otevře tentýž list, počet listů je pořád 1.
3. Podhledy ve všech třech místnostech (byt 9 925 mm široký): půdorys se vejde na A3 v 1 : 50, nebo program vezme větší
   papír či měřítko 1 : 100 a řekne to hláškou.
4. Hotový podhled: k půdorysu a řezu přibudou dva detaily 1 : 10, **D1 LED kaslík** (šířka 100, výška 150) a **D2
   Záclonový kaslík** (šířka 200, výška 300 ke stropu). Místa jsou v půdorysu označená D1 a D2.
5. Kóty půdorysu: vodorovně 500, 500, 1 800, 800, 3 100, 500 a celkem 7 200; svisle odshora 500, 1 000, 750, 900, 1 150,
   500, 200 a celkem 5 000. Čísla se nepřekrývají. Smazaná kóta se po změně podhledu nevrátí, změněný odstup kótu přepíše.
6. Výpis: 18,84 m² (+2,650), 8,70 m² (+2,500), 5,40 m² a 1,62 m² (+2,400), LED kaslík 21,30 m, záclonový kaslík 7,20 m, LED
   pásek 21,30 m, podhled celkem 34,56 m².
7. Legenda má skladbu, výšku v rámečku, hranu, LED pásek a kolejnici. Hrany s LED přepnuté na rovné čelo: z legendy zmizí
   LED pásek, z listu detail D1 a z výpisu oba řádky LED.
8. Ostrůvek posunutý o 100 mm: list ho hned kreslí jinde a kóty 500 a 800 ukazují 600 a 700.
9. PDF z exportu má stránku 420 × 297 mm a čáry v tloušťkách per 0,13 až 0,70 mm podle nastavení per.
10. AI: `ceiling.createSheet` udělá totéž co tlačítko, `ceiling.sheet` řekne, co na listu je.

## P7, zařízení v podhledu: akceptační list (příklady s mírami)

**Zapnuto natrvalo 28. 12. 2026** („Zapnout oboje“), formát 188. Příklady 1 až 3 jsou na `?ukazka=podhledy-bodovky` (prázdný pokoj 4 000 × 5 000 s
rovným podhledem +2,600), příklady 4 až 8 na `?ukazka=podhledy-zarizeni` (obývací pokoj 7 200 × 5 000 s úrovněmi z makety).

1. **Řada bodovek.** Vybraný podhled, dlaždice *Řada bodovek*, klik u stěny dlouhé 5 000: vzniknou 4 bodovky, od stěny k první 625,
   rozteč 1 250, polohy 625, 1 875, 3 125 a 4 375. Panel hned ukáže jeden obrázek s těmito čísly. Jedno Zpět řadu odebere.
2. **Přesné míry.** *Od stěny k řadě* 800: všechny čtyři leží 800 od stěny. *Rozteč* 1 200: polohy 700, 1 900, 3 100, 4 300, kraje
   zůstanou stejné. *Od stěny k první* 500: rozteč 1 333. *Počet* 5: 500, 1 000, 1 000, 1 000, 1 000, 500.
3. **Dvě řady.** *Řad* 2: druhá řada je souměrně u protější stěny, tedy 800 od ní, mezi řadami 2 400, celkem 8 bodovek.
4. **Výška z úrovně.** Bodovka v pásu +2,500 má spodní líc 2 500, v základní ploše 2 650. Závěsné svítidlo na 900 mm pod ostrůvkem
   +2,400 má spodek 1 500. Po smazání podhledu všechna zařízení zůstanou v místnosti pod stropem 2 800.
5. **Otvor v desce.** Bodovka Ø 90 udělá otvor Ø 75, dvířka 400 × 400 a výustka 1 200 × 100 svůj; hlásič a závěsné svítidlo ne.
   Otvor je vidět v řezu i ve 3D. Plocha podhledu ve výpisu se jím nemění.
6. **Kde je vidět.** Pohled na strop: skutečný obrys se značkou podle makety; půdorys: čárkovaně; řez, 3D a list s legendou
   a výpisem po kusech (bodovka 7 ks).
7. **Elektro.** Bodovka z podhledu je na výkrese elektro na témže místě a v legendě elektro jednou; výustka a dvířka tam nejsou.
   Svítidlo vložené dřív v elektru se do podhledu převezme tlačítkem, nevznikne druhé.
8. **Kontrola.** Bodovka v záclonovém kaslíku ohlásí „leží v kaslíku, ne v podhledu“. AI udělá příklady 1 až 3 příkazem.

## P8, výpisy a IFC: akceptační list (příklady s mírami)

Schváleno uživatelem 28. 12. 2026, v programu natrvalo bez přepínače. Formát beze změny. Příklady jsou na `?ukazka=podhledy-zarizeni` (obývací pokoj 7 200 × 5 000).

1. **Otevřít výpis** (Nastavit › Výměry) založí tabulku *Výpis podhledů pro rozpočet*, druhý klik otevře tutéž. Čísla jsou ve
   sloupcích Plocha (m²), Délka (m) a Počet (ks) a **Exportovat CSV** je dá do Excelu.
2. **Úrovně** 18,84 / 8,70 / 5,40 / 1,62 m², celkem 34,56 m². **Čela a kaslíky** 7,66 m²: LED kaslík 21,30 m, rovné čelo 5,10 m,
   záclonový kaslík 7,20 m. **LED pásek** 21,30 m, **napojení na stěny** 16,80 m, **zařízení** 12 ks.
3. **Otvor** 0,5 m² v podhledu 36 m² plochu nezmění, otvor 2,5 m² dá 33,50 m². Otvor přesně 2 m² se neodečte. Mez jde ve výkazu změnit.
   Platí pro otvor v obrysu, v desce nad místností i pro výřez zařízení.
4. **Po místnostech:** *Seskupit podle* Místnost dá každé místnosti vlastní řádky a součty.
5. **IFC:** podhled je v místnosti (`IfcSpace`), jeho části jsou čtyři úrovně (`CEILING`) a čela s kaslíky (`MOLDING`). Hrubá
   plocha úrovní, délky a plochy čel jsou stejné jako ve výpisu, čistá plocha je bez všech otvorů; tělesa jsou uzavřená a leží v téže výšce.
6. **Zařízení v IFC:** 9 svítidel, výustka, dvířka a hlásič ve své třídě v téže místnosti, spojené s podhledem.
7. **AI:** `ceiling.quantities` vrátí tytéž řádky.

IFC čte v testech zpátky knihovna web-ifc (`packages/ifc/src/ceiling-parts.test.ts`), čísla se berou z přečteného souboru.

## P9, kazety, lamely, akustika: akceptační list (příklady s mírami)

Schváleno 29. 12. 2026, bez přepínače. Ukázka `?ukazka=podhledy-kazety`. Místnost 7 200 × 5 000, podhled +2,600.

1. **Od středu** (výchozí): kazety 600 × 600 mají 12 sloupců a 9 řad, horní a spodní řada je 400 mm. Celých 84, řezaných 24.
   Místnost 7 300 × 5 000: kraje 350 mm, nikdy pod 300.
2. **Od rohu**: počátek je vlevo nahoře, 12 sloupců a 9 řad, spodní řada 200 mm. Celých 96, řezaných 12. Volba je dvěma obrázky
   v panelu pod Skladbou, jen u úrovně s kazetami; jedno Zpět ji vrátí.
3. **Svítidlo**: klik do bodu 1 000 / 1 100 položí bodovku na střed kazety (900 / 1 300), s Alt zůstane v bodě kliknutí.
   Kus delší než kazeta (výustka 1 200) sedne na dvě celé kazety. Tlačítko *Na střed kazety* to udělá i později.
4. **Výpis** na listu i pro rozpočet: pod řádkem úrovně jsou řádky *celé* 84 ks a *řezané* 24 ks; totéž vrací `ceiling.quantities`.
5. **Lamely 90 + 20**: v pohledu čáry po 110, v řezu napříč samostatné lamely 90 × 20 s mezerou 20, ve 3D a v IFC také, nad nimi
   černá textilie. **Akustická deska**: kroužky po 160 v pohledu a ve 3D, nad deskou v řezu textilie. Oboje má vzorek v legendě.
6. **Ukázkový dům**: kuchyň má místo kazetového povrchu podhled PO5, strop místnosti je vymalovaný.
7. **Starší soubor**: podhled PO6 dostane děrování, jinak se nic nezmění a nic neubude. Kazetové povrchy uživatele zůstanou povrchy.
8. **AI**: `ceiling.updateLevel` s `gridStart`, `ceiling.addFixture` a `ceiling.updateFixture` s `tile`, počty v `ceiling.get`.

## P10, podkroví: akceptační list (příklady s mírami)

Schváleno 30. 12. 2026, bez přepínače, formát 197. Ukázka `?ukazka=podhledy-podkrovi`.

Pokoj z makety: šířka 5 200, délka 6 000, sedlová střecha 40°, viditelné kolínko 900, vodorovná část 2 500.

1. **Šikminy a strop.** Podhled jde po krokvích, zlom se stropem je 1 906,8 mm od stěny (maketa 1 907) a vodorovná část je široká
   1 386 mm. Na 6 m délky: šikminy 29,87 m², vodorovná část 8,32 m², kolínka 10,80 m².
2. **Zlomy v metrech.** Dva zlomy šikmina a strop a dva šikmina a kolínko, dohromady 24,00 m (maketa 4,00 m na metr délky). Druh
   zlomu (pružný roh, oblý, stínová spára) má ve výpisu vlastní řádek.
3. **S předstěnou 600.** Líc předstěny má výšku 1 403 mm, šikminy se zkrátí na 20,47 m². Předstěna je skutečná stěna z Z4
   s vrškem na střeše, dají se na ni věšet předměty.
4. **Pod krokvemi** jdou šikminy až do hřebene bez vodorovné části.
5. **Plocha místnosti.** Hranice 1 300 mm leží pod podhledem, ne pod krokvemi: 476,7 mm od stěny. Započítaná plocha
   místnosti, čára v půdorysu, malba a objem vycházejí ze stejného líce.
6. **Změna střechy** (sklon, výška) podhled hned přepočítá, nic se neukládá.
7. **Řez** ukáže šikminy, závěsy vodorovné části, kolínka, čáru 1 300, úhel a kroužky ve zlomech. Pohled na strop má čáry zlomů a
   popisku šikminy, 3D a IFC desky ve sklonu.
8. **Starší soubory** vydání 1 a 2 se otevřou beze ztráty a jejich podhledy vypadají jako dřív.

## P11, popsat slovy: akceptační list

Schváleno 30. 12. 2026, bez přepínače. Ukázka `?ukazka=podhledy-slovy`. Obývák 7 200 × 5 000, strop 2 800, stůl 1 800 × 900, linka 3 600. Formát dat se nemění.

1. **Věta z makety** dá základní výšku 2 650, pás 500 s LED 2 500, sníženinu 3 600 × 1 500 a ostrůvek 1 800 × 900 na 2 400
   a záclonový kaslík 200 u oken. `ceiling.check` po zápisu mlčí.
2. **Vrátit** je jeden krok Zpět a text zůstane. **Nechat** zavře stránku, celý návrh pak vrátí jedno Zpět.
3. **Hotový podhled** jde slovy upravit: `ceiling.context` ho dá ve tvaru, který `ceiling.compose` vezme zpátky beze změny.
4. **Bez klíče** stránka nabídne zadat klíč nebo zkopírovat zadání pro připojenou AI. Nejde souběžně s oknem AI ani s mostem.
5. **Otázka nebo chyba AI** projekt nezmění a ukáže se na stránce. Jiný podhled AI změnit nesmí.

## Zbývá

P7 (zařízení v podhledu) schválil uživatel 28. 12. 2026 a je zapnutá natrvalo. P8 (výpis pro
rozpočet a IFC po částech) schválil týž den a je také natrvalo. P9 (kazety, lamely, akustika)
schválil 29. 12. 2026 a je natrvalo. P10 (podkroví, formát 197)
a P11 (popsat slovy) schválil 30. 12. 2026 a jsou natrvalo. Typy podhledů zatím nemají kartu v Editoru typů, jen příkazy a pole Rošt. V Obsahu má pohled na strop
ikonu půdorysu, seznam patří Organizátoru.

## Rozhodl Code

Body 1–11 (P1 a P2) i 12–20 (P3) schválil uživatel 27. 12. 2026. Body 21–33 (P4) a 34–47
(P5) čekají na potvrzení.

1. **Výška bez podhledu (P2).** Místnost bez podhledu pod nosnou deskou má výšku ke spodnímu líci desky, dřív výšku
   podlaží. Změní se objem a výměra malby. Platí jen pro místnost bez zadané výšky; rozhoduje nejnižší deska, která
   kryje aspoň polovinu místnosti.
2. **Razítko:** výška se píše v mm („sv. v. 2 650“, dřív „2,65 m“), u více výšek rozsah. U místnosti s podhledem je za
   plochou vždy (volba *Světlá výška u podhledu*). Maketa ji píše i bez podhledu; tam zůstalo výchozí razítko beze změny.
3. Klik do místnosti, která podhled má, ho vybere a druhý nezaloží. Kde se překrývají vlastní obrysy, platí nižší.
4. Smazaná místnost nechá podhled na místě s vlastním obrysem a ohlásí to. Totéž udělá kopie bez místnosti.
5. **Rošt** v panelu mění typ, tedy všechny podhledy téhož typu; poznámka se ukáže, jen když je jich víc.
6. **Půdorys** kreslí čárkovaně jen okraj, který nejde podél stěny. **Řez** má desku, ve střední a vysoké podrobnosti i
   rošt se závěsy a výšku v rámečku.
7. Oblouk vlastního obrysu se ukládá jako lomená čára po 5° (od P4 neplatí, viz bod 21).
8. **Skříň „ke stropu“** pod částečným podhledem bere nejmenší výšku místnosti.
9. **IFC:** podhled je IfcCovering CEILING. FinishCeilingHeight má jen místnost s podhledem, výšku ke konstrukci každá.
10. Podhled zatím nejde do skupiny.
11. **Proti maketě navíc:** čtyři tvary vlastního obrysu, panel pro víc vybraných podhledů a odkaz z místnosti.
12. **P3, čísla makety:** 18,84 / 8,70 / 5,40 / 1,62 m² platí i se záclonovým kaslíkem 200 mm u oken, který přijde s P4.
    Bez něj má celá místnost 20,08 / 8,90 / 5,40 / 1,62 m² (dohromady 36,00).
13. **P3, dlaždice úrovní** jsou v části *Přidat úroveň* pod seznamem úrovní; od P5 jsou na kartě *Přidat*. *Tvar z AI*
    přijde s P11.
14. **P3, vlastní obrys** se kreslí po bodech (maketa pokládá obdélník). Rohem obdélníkové úrovně se mění rozměr.
15. **P3, čelo** visí na nižší úrovni a sahá k vyšší, u volného okraje ke stropu. Malba čel se zatím nepočítá.
16. **P3, stěny:** úroveň ležící na stěně jde při posunu stěny stranou s ní, ostatní stojí. Celá místnost bere všechny.
17. **P3, pořadí:** později přidaná úroveň překrývá dřívější, pás je pod ostatními. Změní ho jen příkaz
    `ceiling.orderLevel`. Úroveň bez viditelné plochy hlásí kontrola.
18. **P3, klik:** u vybraného podhledu má jeho úroveň přednost před nábytkem pod ní; základní plocha jen před deskou.
19. **P3, IFC:** úrovně i čela jsou v jednom IfcCovering, rozdělení přijde s P8. Do té doby se zapisuje jen základní skladba,
    jiná skladba úrovně v IFC chybí.
20. **P3, otočení místnosti:** úrovně se otočí nebo zrcadlí s ní, jsou-li ve výběru všechny její stěny.
21. **P4, oblouky** se ukládají jako oblouky, kruh jako čtyři. Obrys s oblouky mění velikost jen rovnoměrně, jinak by
    z kruhu byla elipsa. Poloměr rohu je jedno číslo pro celý obrys.
22. **P4, míry patří tvaru** (jako typ v Revitu): změní se u všech hran, které ho mají. *Jiné míry jen tady* udělá kopii.
    Pole *Druh* se ukáže, až když je tvarů stejného druhu víc.
23. **P4, úsek** je část hranice mezi dvěma ostrými rohy; zaoblený roh ji nedělí. Druhý klik na tutéž hranu vezme jen úsek.
24. **P4, U stěny:** panel má samostatný seznam všech stěn místnosti; maketa ukazuje jen ty s kaslíkem. Rovné čelo a zatmelení ke
    stěně jsou výchozí a neukládají se.
25. **P4, světové strany** stěn počítají se severem nahoře, natočení projektu zatím neberou.
26. **P4, záclona** se v kaslíku nekreslí, jen kolejnice. Kužel světla je jen v obrázcích panelu, v řezu je LED pásek.
27. **P4, vlastní profil** začíná vzorovou římsou a natáhne se na šířku a výšku čela.
28. **P4, ostrůvek pod holým stropem** je podhled s vlastním obrysem; krček jde až ke stropu.
29. **P4, půdorys:** krček čárkovaně, LED pásek oranžově. Barvu a pero mění funkce grafiky jako u ostatních čar.
30. **P4, kontrola navíc:** kaslík hlubší, než je úroveň široká.
31. **P4, smazaný tvar** hrany nechá hranám, které ho měly, rovné čelo.
32. **P4, Koš a Delete** na stránce hrany ji vrátí na rovné čelo, úroveň ani podhled nesmaže.
33. **P4, sloučené stěny:** když měla kaslík jen jedna, má ho pak celá sloučená stěna; rozdíl drží zbylá stěna.
34. **P5, pohled na strop** založí první podhled na podlaží vždy (jako půdorys základů první základ). Po
    smazání podhledu pohled zůstane. Jeden je na podlaží, další jde založit v *Nový pohled*.
35. **P5, co je ve výkresu:** stěny, okna, dveře jen obrysem otvoru, kóty a 2D kresba podlaží. Nábytek a razítka místností ne.
36. **P5, tóny:** nejvyšší plocha podlaží je nejsvětlejší, nejnižší nejtmavší, společně pro všechny podhledy podlaží.
37. **P5, rámeček s výškou** si místo hledá sám mimo osu, kudy vede řez. Kam se nevejde, tam není. Značka skladby je v něm,
    jen když je skladeb na podlaží víc.
38. **P5, rastr kazet** je od středu plochy.
39. **P5, klik v pohledu na strop** vybere podhled i za plochu a hned otevře úroveň nebo hranu.
40. **P5, Dvě okna** berou první řez, který podhledem vede. Když žádný není, založí ho napříč kratším směrem. U nového podhledu
    je řez ve stejném kroku Zpět.
41. **P5, Dvě okna ze 3D** otevřou nahoře pohled na strop. 3D otevřené vedle půdorysu se na tu dobu zavře
    a po vypnutí Dvou oken vrátí.
42. **P5, zavření Dvou oken** vrátí rozvržení, které bylo předtím: pořadí oken, co ukazovala, i jejich záložky.
43. **P5, zmizí-li pohled** po Zpět, okno ukáže poslední půdorys ze svých záložek.
44. **P5, předloha** drží výšky proti základní výšce. Zvýšený střed má zadanou výšku nahoře, okraj je níž. Nad linkou je 2 400, pod
    nízkým stropem o 200 mm níž než zbytek.
45. **P5, vlastní předloha** je v prohlížeči, ne v projektu, nejvýš dvanáct. Ukončení u stěn si pamatuje, jen když je u
    všech stěn, nebo u všech stěn s okny stejné. Stejný název dostane číslo. Nese i míry tvarů; kde projekt takový druh nemá,
    založí se. Tvar hrany platí podle nejdelšího úseku. Skladba úrovně přejde jen v projektu, který ji má.
46. **P5, tvar u stěny** vezme nejbližší stěnu místnosti, i když se klikne do stěny samé.
47. **P5, Otevřený půdorys** se tlačítkem Dvě okna nepřepíná, přidá se jen řez.
48. **Ostrůvek s LED, police:** těleso z předlohy je nahoře zavřené vždy, i nižší než 60 mm. Obyčejný *LED kaslík* zůstal
    s otevřeným lemem; polici mu zapne *Pásek › Na polici*.
49. **Ostrůvek s LED, výchozí míry** jsou z náčrtu: 2 000 × 2 000, těleso 100, mezera 100, zapuštění 100, ostré rohy. Výšku
    pod stropem určuje součet tělesa a mezery, proto panel předlohy pole výšky, *Kam* ani skladbu nemá.
50. **Ostrůvek s LED, změna mír** nechá střed na místě; od stěny se ostrůvek odsune. Změna výšky podhledu mění mezeru.
    Strana přisazená ke stěně krček ani pásek nemá.
51. **Ostrůvek s LED, řez:** když řez podhledem ostrůvkem nevede, založí se při položení nový.
52. **Míry tělesa** patří tvaru hrany. Má-li ho víc ostrůvků, změna čísel u jednoho mu dá vlastní tvar.
53. **Ostrůvek pod víc výškami** visí od nejnižší úrovně, které se dotýká, ať se s ní neprotne. Po tahu myší výšku drží,
    malou mezeru ohlásí *Kontrola*.
54. **Ostrůvek s LED se nepoloží** přes jiný ostrůvek ani do šikminy a otvoru ve stropu; od stěny se odsune. Bouraný podhled
    se jako strop nad ním nebere a novému podhledu nedělá souseda.
55. **P6, papír:** A3, A2, A1 v měřítku 1 : 50, pak A2, A1, A0 v 1 : 100. Vyhraje první, na který se všechno vejde.
56. **P6, řez** se vezme ten, který podhledem už vede; jinak se založí. Kóta nejvyššího bodu stavby v novém řezu není.
57. **P6, kóty** jsou řetěz všech hran s celkovou mírou, předloha má jen některé. Svislé stojí na straně, kde nejsou stěny vedlejší
    místnosti. Kóty patří pohledu na strop, v půdorysu nejsou.
58. **P6, detail** je jeden na druh kaslíku (LED kaslík, plovoucí hrana, záclonový kaslík), rovné čelo detail nemá.
59. **P6, záclona a svit LED** se v řezu kreslí jen na výkrese podhledů. Skladba má v půdorysu tečky, ne trojúhelníčky.
60. **P6, popisky oken a dveří** jsou v pohledu na výkrese vypnuté; v nastavení pohledu jdou zapnout.
61. **P6, výpis** počítá úrovně v m², čela a kaslíky v bm s rozvinutou plochou. Rozpočet a IFC přijdou s P8.
62. **P6, smazaný list** jde tlačítkem založit znovu, kóty v pohledu zůstanou.
63. **P6, titulky a razítko** jsou podle vzhledu listů programu, ne podle předlohy. Bodovky, výustky a dvířka přijdou s P7.
64. **P6, dva pohledy na strop** téhož podlaží mají kóty společné. Přibude-li větší podhled, řez i s kótami přejde na něj.
65. **P6, kóta kaslíku u stěny** mění druh kaslíku; mají-li ho i jiné podhledy, program to napíše.

66. **P7, jedna věc v elektru i v podhledu:** zařízení je prvek elektra s příznakem „v podhledu“. Svítidla a hlásič jsou na výkrese
    elektro, výustka a dvířka ne. Starší stropní prvky elektra zůstaly beze změny, převezme je tlačítko.
67. **P7, výška** se neukládá: bere se z úrovně nad bodem, bez podhledu ze stropu. V otevřeném kaslíku je u stropu a panel to napíše.
68. **P7, otvor** plochu podhledu ani výpis nemění. IFC a rozpočet zařízení přijdou s P8.
69. **P7, řada** je vždy souměrná a neukládá se: čísla se čtou z poloh bodovek. Posunutá bodovka z řady vypadne.
70. **P7, první návrh řady:** rozteč nejblíž 1 200, od stěny k první polovina rozteče.
71. **P7, poloha klikem** se zaokrouhlí na 50 mm nebo na osu úrovně, Alt ji nechá volnou.
72. **P7, půdorys** kreslí zařízení čárkovaně; kde ukazuje značku elektra, obrys se nekreslí.
73. **P7, Do podhledu** je na kartě Přidat hned pod Úrovněmi. Maketa ho má poslední, tam by se k němu muselo rolovat.
74. **P7, závěsné svítidlo v řezu** je celé i s lankem, když rovina protne jen stínidlo.

### P7: maketa × program

| Maketa | Program | Proč se liší |
| --- | --- | --- |
| sedm dlaždic Do podhledu, pořadí, popisky, značky | stejné | |
| Do podhledu jako poslední část karty | druhá, pod Úrovněmi | nejčastější úloha bez rolování (bod 73) |
| řada: počet a okraj | obrázek s kótami a šest čísel | zadání P7: přesné míry u jednoho obrázku |
| stránka kusu: poloha od stěn, rozměry | stejné, navíc Na osu úrovně, Celá řada a Označení | |
| název „Štěrbinová výustka“, „Revizní dvířka 400 × 400“ | „Výustka“, „Revizní dvířka“ | rozměr jde změnit |
| kóty bodovek na listu | nejsou | kreslí se ručně, řetěz by zaplnil výkres |

### P6: předloha `obr-vykres.png` × program

| Předloha | Program | Proč se liší |
| --- | --- | --- |
| A3, půdorys 1 : 50, řez, D1 a D2 1 : 10, legenda, výpis, razítko vpravo dole | stejné, stejné rozmístění | |
| výška v rámečku, tóny podle výšky, LED oranžově, záclona modře, tečky skladby | stejné | |
| kóty vodorovně nahoře, svisle vlevo | nahoře a vpravo | vlevo jsou stěny vedlejších místností |
| 3 900 mezi linkou a pásem | 800 a 3 100 | řetěz má všechny hrany (bod 57) |
| D1 na pravé hraně | na spodní | detail vede nejdelším úsekem kaslíku |
| okno v řezu vpravo | vlevo | řez kouká podle šipek A |
| kroužky s číslem, podtitulky, kratší razítko | titulky a razítko programu | jednotný vzhled listů (bod 63) |
| zjednodušené stěny a kuchyň | skutečné stěny, okna, dveře a nábytek modelu | |
| bodovky, výustka, hlásič, dvířka, svítidla | nejsou | P7 |
| poznámka dole na listu | pod výpisem | drží se výpisu, když se list změní |
75. **P8, výpis pro rozpočet** je obyčejný výkaz ze zdroje Podhledy: úprava, filtr, list i CSV jsou stejné jako u ostatních.
76. **P8, mez 2 m²** má jen výpis pro rozpočet. Výpis na listu a panel ukazují dál viditelnou plochu. Když se nějaký otvor
    neodečetl, je to pod tabulkou napsané. Stávající a bourané podhledy mají v rozpočtu vlastní řádky.
77. **P8, sloup a komín** nejsou otvor: podhled kolem nich končí jako u stěny a do plochy se nepočítají.
78. **P8, prořez, rošt a závěsy** ve výpisu nejsou. Prořez je podle návrhu údaj skladby, a to je změna formátu.
79. **P8, IFC:** výměry nesou jen části, celek je nemá, aby se nepočítaly dvakrát. Rovný podhled bez čel je jeden prvek. LED pásek
    a kolejnice jsou v tělese svého kaslíku. Čela jednoho druhu u jedné úrovně jsou jedna část.
80. **P8, IFC zařízení** se zapíšou i pod stropem bez podhledu. Ostatní elektro v IFC zatím není.
81. **Výška podle konstrukce** (nález ze skutečného projektu 28. 12. 2026). Mez světlé výšky je 30 mm pod nejvyšším místem
    desky, střechy nebo střechy vikýře nad podhledem. Úroveň podlaží platí, jen když nad místem nic není.
82. **Snížení pod stropem** se měří dál od stropu místnosti (deska, jinak podlaží), aby se hotové podhledy neposunuly. Když je
    podhled nad ním, panel pole *Pod stropem* neukazuje.
83. **Závěsy a volná čela** jdou k tomu, co nad místem skutečně je, i když je to výš než podlaží.
84. **Nižší konstrukce** se hlásí při zadání výšky, v panelu a v `ceiling.check` (plocha, strana, nejnižší místo). Deska s více
    než 1 800 mm volného místa nad sebou je patro v místnosti, ne strop. Pod nižší deskou podhled
    končí a světlá výška jde k ní; dřív tam deskou procházel. V podkroví se hlásí i běžný doběh do šikminy.
85. **Bouraná střecha** nový podhled neomezuje. Od 28. 12. 2026 s ní nepočítá ani světlá výška, objem a povrchy nové místnosti (R2812-1).

P9, kazety, lamely a akustika (body 86–95 schválil uživatel 29. 12. 2026):

86. **Od rohu** začíná vlevo nahoře. Rastr leží podle nejdelší strany podhledu, v natočené místnosti se natočí s ní.
87. **Počty:** výřez pro svítidlo nedělá kazetu řezanou, zbytek pod 1 cm² se nepočítá. Lamely ve výpisu po kusech nejsou.
88. **Svítidlo přes víc kazet** sedne na celé kazety: přes sudý počet na spáru, přes lichý na střed, vždy
    na nejbližší místo, kam se vejde. Do obsazené kazety klik ani `tile` druhý kus nedá a řekne
    proč, s Alt jde položit volně. Dva kusy na sobě ohlásí kontrola. Řada bodovek drží přesné míry
    z P7, na středy ji dá tlačítko *Na střed kazety* nebo `tile`.
89. **Řez kazetami:** pásnice T24 je 2 mm pod lícem kazet, profil v každé skutečné spáře. Výška podhledu je líc kazety.
90. **Lamela** začíná u stěny, mezera je na spáře. Krajní lamela má nejmíň polovinu šířky modulu, u stěny se přiřízne.
91. **Děrování** se kreslí jako značka, kroužek 44 mm po 160 mm. Skutečné díry 8 po 18 mm by v měřítku splynuly, jsou v legendě.
92. **Kazety a lamely nemají šrafu materiálu**, poznají se podle spár. Popiska výšky a značky zařízení spáry pod sebou zakryjí,
    dřív čáry vedly přes text.
93. **Starší soubory:** skladba PO6 a její kopie se stejnou deskou dostanou údaj o děrování. PO7 se nově kreslí po lamelách, uložená data se nemění.
94. **Kazetové povrchy uživatele se nepřevádějí.** Povrch nezná výšku podhledu, převod by si ji musel vymyslet a změnil by
    světlou výšku, výměry i osazení. Ztratil by také posun počátku, natočení a výrobce. Převedená je jen kuchyň ukázky.
95. **Kuchyň ukázkového domu** má podhled 2 450. Pod stropem 2 590 potřebuje rošt kazet 120 mm, takže 2 500 nevyjde a kontrola
    výšku připomene.

P11, popsat slovy (schváleno 30. 12. 2026; P10 má body 96–107 a 117):

108. **AI běží přes klíč z okna AI**, stejný model i počet kol. Nic se neposílá samo, jen po kliknutí na Navrhnout.
109. **Návrh se rovnou zapíše** a okno AI o potvrzení nežádá, místo toho jsou podle makety tlačítka Vrátit a Nechat.
110. **Věta z makety je v poli jako šedý příklad**, ne jako hotový text: v jiné místnosti by ji uživatel musel mazat.
111. **Dlaždice na kartě Přidat** se jmenuje Popsat slovy, ne „Tvar z AI, vlna, lamely“. Vlnu formát podhledu neumí.
     Ze stejného důvodu chybí tlačítko Popsat AI u vlastního profilu hrany.
112. **Tabulku Návrh počítá program** z hotového podhledu, ne AI. Pod ní jsou i upozornění kontroly.
113. **Stěna s oknem** je jen ta, která má okno v téhle místnosti. Dřív dostala záclonový kaslík i koupelna, když okno bylo
     v téže stěně vedle v obýváku.

114. **Hotová úroveň má v popisu id** a AI mění jen to, co je jinak. Rastr kazet, výjimky hran, kóty i pořadí tak zůstanou.
     Úroveň, která v popisu chybí, se smaže.
115. **Změna podhledu během běhu AI** má přednost: návrh se nepoužije a program to řekne. Otevření jiného projektu běh ukončí.
116. **V podkroví** dostane AI sklony, kolínko a nejvyšší bod. Podhled do hřebene nemá základní výšku, tabulka Návrh ukazuje
     *Výšku v hřebeni*; jiná zadaná výška z něj udělá vodorovnou část jako v panelu.

Kontrola rozdílu (29. 12. 2026): tři chyby, tři rizika a tři drobnosti, všechny opravené s testy
(`compose.test.ts`, `scenario-podhledy-slovy.test.ts`, `slovy-panel.test.tsx`).

### P11: maketa × program

| Maketa (stav Popsat slovy) | Program | Proč se liší |
| --- | --- | --- |
| dlaždice Popsat slovy, navrhne AI u předloh | stejné, za Ostrůvkem | |
| záhlaví podhledu, šipka zpět, Popsat slovy | stejné | |
| pole Co má podhled umět s větou | šedý příklad | bod 110 |
| Navrhnout a věta pod ním | stejné, při běhu Přerušit | AI pracuje několik sekund |
| tabulka Návrh, 5 řádků | stejné řádky a čísla | |
| Vrátit, Nechat, věta pod nimi | stejné | |
| pohled na strop a řez | stejné | |
| dlaždice Tvar z AI na kartě Přidat | Popsat slovy, navrhne AI | bod 111 |
| Popsat AI u vlastního profilu | není | bod 111 |
| bez stavu bez klíče | Zadat klíč, Zkopírovat zadání | bez klíče AI v programu neběží |

### P9: maketa × program

| Maketa (stav Kazety) | Program | Proč se liší |
| --- | --- | --- |
| záhlaví Základní, Úroveň podhledu, +2,600 | stejné | |
| Výška, pak Skladba se sedmi dlaždicemi | stejné | |
| Rastr kazet jen u kazet, hned pod Skladbou | stejné | |
| přepínač slovy Od středu, Od rohu | dva obrázky se stejnými slovy | zadání P9: volba obrázkem |
| bez počtů | počet, celé, řezané a šířka krajů | zadání P9: počty hned u volby |
| Plocha 36,00 m² | stejné | |
| 12 sloupců, kraje 400 mm | stejné, ve výpisu 84 + 24 | |
| svítidlo na středu kazety | stejné, navíc tlačítko Na střed kazety | pro kusy položené dřív |

P10, podkroví (schváleno 30. 12. 2026):

96. **Pod krokvemi** vedou šikminy až do hřebene (podle obrázku makety). Zadaná výška vrátí vodorovnou část.
97. **Výška vodorovné části** je bez zadání těsně pod kleštinami krovu, bez kleštin 2 500.
98. **Pod krovem** je mezera od střechy k líci šikminy: rošt a desky skladby, jde přepsat.
99. **Předstěny** jsou skutečné stěny z Z4 s vrškem na střeše. Přepnutí jinam je smaže a předměty vrátí na stěnu,
    předstěny postavené ručně nechá být. Skladba je
    rám s výplní i při 600 mm, vzduchovou vrstvu knihovna nemá. Jejich desky jsou ve výpisu stěn, ne podhledů.
100. **Kolínko** je nejvýš 1 800 mm, vyšší svislá plocha je stěna.
101. **Kontrola výšky** v podkroví: 2 300 mm má mít aspoň polovina plochy. Podíl pod 2 500 se tu nehlídá.
102. **Střešní okno** má v šikmině otvor, výpis pro rozpočet ho do 2 m² neodečítá.
103. **Zařízení na šikmině** visí v její výšce, výřez v desce se nedělá.
104. **IFC:** šikmina je část CEILING, kolínko CLADDING.
105. **Míry v řezu** (kolínko, zlomy) se kreslí samy v řezu po spádu, uvnitř místnosti; pod podlahou by kryly nižší podlaží.
     Kde by čára kolínka vedla přes číslo (1 : 100), stojí blíž ke stěně a číslo ustoupí; do užšího místa se kolínko nekótuje.
     Popis hranice 1 300 se tam zkrátí na „h = 1 300 mm“.
106. **Předloha s úrovněmi** a podkroví se při založení vylučují, úrovně jdou přidat potom.
107. **Druhý klik** na stisknutý obrázek podhled narovná. Obrázky se ukážou jen v místnosti pod šikmou střechou.
117. **Podkroví pryč (kontrola 30. 12. 2026).** Smazání podhledu bere i předstěny, které založil, jedním krokem, i klávesou
    Delete. Předstěna s otvorem, kótou nebo ruční úpravou (hloubka, výška, kraje, typ) zůstane jako obyčejná a hláška řekne
    proč; stejně při přepnutí jinam. Předměty přejdou na stěnu za ní, i to se řekne. Podhled založený pod krokvemi si
    pamatuje rovnou výšku: výchozí, sníženou, aby se vešel celý. Je-li střecha níž než 2 000, dostane výšku vodorovné části
    (2 500 nebo pod kleštinami) a hláška řekne, proč nekryje celou místnost.

118. **Strop jen nad částí místnosti (1. 1. 2027).** Upřesňuje bod 1: u výchozího vršku má každá část výšku po nejnižší desku
    nad sebou, objem je součet částí (`ceiling/slab-parts.ts`). Kde deska není, platí vršek místnosti nebo nejvyšší místo
    střechy. Desky ve stejné výšce jsou jeden strop. Otvor v desce a mezera do 100 mm u stěny patří k hlavnímu stropu. Deska
    níž než 2 000 nad částí místnosti je podesta, strop z ní není; vyšší galerie strop části pod sebou je a vzduch nad ní se
    nepočítá. Snížení *pod stropem* se dál měří podle bodu 1 (jedna deska nad polovinou), hotové podhledy se neposunou.
119. **Převažující výška** je v panelu místnosti jen údaj navíc. Razítko, výkaz i panel píšou rozsah podle bodu 2. Výchozí
    razítko v kresbě se u místnosti bez podhledu nemění. Lišta skříně se měří ke stropu nad skříní.
120. **Mez výšky vedle stropu (1. 1. 2027).** Bod 81 platí po místech: kryje-li strop jen část podhledu, jde světlá výška až
    30 mm pod podlaží nad. Pod stropem podhled končí a program to řekne (bod 84). Otvor ve stropě a mezera u stěny do
    100 mm patří ke stropu, mez nezvednou.

### P10: maketa × program

| Maketa (stav Podkroví) | Program | Proč se liší |
| --- | --- | --- |
| záhlaví, ikona, tři obrázky a jejich názvy | stejné | |
| míry ve třech sloupcích | po dvou | popisek *Vodorovná část* by se ořízl |
| Kolínko a Sklon jdou psát | jen ke čtení | berou se ze stěn a střechy, maketa to píše také |
| odsazení předstěny pevně 600 | pole, navíc *Pod krovem* | zadání P10 |
| Zlomy, dva výběry po třech | stejné | |
| Skladba | stejná | |
| Na metr délky pokoje | Výměry celého pokoje | skutečná čísla, navíc předstěny |
| řez: závěsy, 1 300, výška, úhel, kroužky | stejné | |
| kóty vlevo venku a pod podlahou | uvnitř místnosti | bod 105 |
| karty nejsou | Přidat a Nastavit | úrovně a zařízení jdou i v podkroví |
