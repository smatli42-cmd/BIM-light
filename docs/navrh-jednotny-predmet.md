# Návrh – jednotný předmět: model + uložení + funkce

Stav: **schváleno uživatelem 2026-12-18** („souhlasím, je to velký krok, že se to sjednotí“); Rozhodl Code
1–18 potvrzené, pořadí J1–J3, pak P2b PS2, pak zbytek. Práce: `docs/STAV-predmet.md`. Zadání: pokyn
uživatele 2026-12-18 (koordinátor). Navazuje na schválený `docs/navrh-p2b-sablony.md` (model předmětu) a mění jeho etapy PS2–PS8.

## 0. Zadání a jedna věta

Uživatel 2026-12-18 (shrnuto): doplňky k nábytku mají různé podoby a chování – jeden se položí na plochu,
druhý udělá díru do desky –, ale **možností chování není mnoho**. Chce **jeden univerzální editor**: on nebo
AI vytvoří model (třeba šuplík nebo el. zásuvku do desky) a modelu se **přiřadí funkce a chování**. Dnes
každá věc dělá něco jinak a jednotná koncepce chybí. Co nejjednodušší; rozdělaná práce smí počkat.

Doplnění uživatele 2026-12-18: s editorem se má „svézt všechno“ – zařizovací předměty, štafáž (lidé,
stromy, auta) i ostatní modely; **modelování společné**, chování a určení se volí u každého zvlášť.

**Doporučení v jedné větě:** každý model v programu (nábytek, doplněk, spotřebič, zařizovací předmět,
štafáž, kování…) je **Předmět** složený ze tří nezávislých částí –
**model** (šablona P2b: míry, vzorce, díly; díl s rolí „výřez“ vyřízne hostitele), **uložení** (jedno ze
4 chování k hostiteli: volně, na ploše, v přihrádce, na čele) a **funkce** (nábytek, spotřebič, el. přístroj,
zařizovací předmět, kování, doplněk a štafáž – určuje výkaz, IFC, značku ve výkresu a napojení na elektro).
Geometrie modelu má tři zdroje (díly šablony, import GLB, vlastní 2D značka po pohledech) – editor je jeden.

> Pozor na slovo „zásuvka“: v nábytku je to **šuplík** (výsuvná zásuvka), v elektru **el. zásuvka**.
> V tomto dokumentu píšu vždy „šuplík“ nebo „el. zásuvka“.

## 1. Soupis dnešního stavu

Cesty od `packages/core/src/`. **Hostitel** = prvek, ke kterému je věc přichycená a který ji nese (deska,
skříň, stěna). Všechny přepočty po příkazu běží v jedné funkci `commands/follow.ts › followAll`, ale každá
věc v ní má vlastní přepočet.

### 1.1 Tabulka

| Věc | Kde je uložená | Vazba na hostitele / co při jeho změně | Co dělá s hostitelem | Kresba | Výkaz / IFC |
|---|---|---|---|---|---|
| Předmět volně (nábytek) | `Item` + `ItemType` (`item/types.ts`), `m.items` | žádná: bod, natočení, `elevation` | nic | půdorys `item/draw-view.ts` (3 podrobnosti, vlastní značka), řez / pohled / 3D z kvádrů šablony | výkaz nábytku; IFC jen údaj |
| Spotřebič v přihrádce | `Item` + `ItemType.appliance` (`appliance/types.ts`) | **uložené** `Item.host {cabinetId, path, space}`; `followAppliances`: jde se skříní, zaniklá přihrádka → volně + hláška | přihrádce nastaví čelo `none` / `integrated` a 0 polic; kontrola niky (hláška) | jako předmět + zkratka; rámeček niky `cabinet/niche-marks.ts` | výkaz spotřebičů; IFC jen údaj |
| Dřez, varná deska | `Item` + `ItemType.cutout: CutoutSpec` | **neuložená**, hledá se po každém příkazu podle bodu (`cutout/follow.ts`: deska pod středem, jinak horní dílec skříně) | zapíše `Cutout {source: item.id}` do `Worktop.cutouts` / `Board.cutouts` | předmět + výřez kreslí hostitel | s předměty |
| Digestoř | `Item` (šablona `hood`) | **jen při vložení** 650 nad desku (`appliance/hood.ts`), pak nic | nic | jako předmět | jako předmět |
| Ruční výřez (+ sifon) | `Cutout` v `Worktop.cutouts` / `Board.cutouts` | patří hostiteli; při vkládání `CutoutHostRef` | průchozí otvor (`cutout/plate.ts`) | deska / dílec, kóty `cabinet/dim-cutouts.ts` | popisek v přířezu |
| Pracovní deska | `Worktop` (`worktop/types.ts`) | `cabinetIds[]`; obrys a výška ze skříněk | nese výřezy | `worktop/*` | přířez; IFC jen údaj |
| Doplňky stolu (průchodka, blok el. zásuvek, šuplík pod deskou, kabelový žlab) | `TableAccessory` v `Cabinet.accessories` (`cabinet/accessories.ts`) | bod `x, y` v půdorysu stolu, kontrola `accessoryOutside` | **vlastní** výřez `acc-<id>` (`withAccessoryCutouts` při přestavbě stolu) + těleso `accessoryBox` | tělesa skříně `cabinet/solids.ts` | řádek kování |
| Úchytka | `CabinetHandleSpec` v přihrádce (`cabinet/handles.ts`) | odvozená z čela (`place`, `edge`, `side`) | nic | **natvrdo** kvádry `LocalBox` | řádek kování |
| Kování na dílci (konzole, trny, háček, lišta, úchyt zrcadla) | `CabinetFitting` v `Cabinet.fittings` (`cabinet/fittings.ts`) | id dílce + `x`, `z`, `count` | nic | `LocalBox` | řádek kování |
| Závěsy, výsuvy | neukládá se (`cabinet/front-hardware.ts`) | z čel | nic | – | řádky výpisu |
| Otvor ve stěně + okno / dveře | `Opening` + `OpeningFill` | `hostId` + `offset` po ref. čáře; smazaná stěna smaže otvor | vyřízne stěnu (základ 19) | `opening/*`, `window/*` | výkaz oken; **IFC zapisuje** (Voids + Fills) |
| Otvor v desce / střeše, střešní okno | `SlabOpening` (`slab-opening/types.ts`) | `hostIds[]` + obrys; `roofPlace` | vyřízne desku | `slab-opening/*`, `roof-window/*` | **IFC zapisuje** |
| Elektro (el. zásuvka, vypínač, svítidlo) | `ElectroElement` + `ElectroType` (`electro/types.ts`) | `{wall, wallId, offset, side}` / `{free}`; `electro/follow.ts` (kopie logiky otvoru, při zániku stěny přejde na jinou) | nic | jen půdorys, značka ČSN v mm papíru; **bez 3D** | legenda elektro; IFC jen údaj |

MCP / AI: vlastní nástroje nemají, vše přes `command_find` / `command_run` nad registrem příkazů. **IFC export**
(`packages/ifc/src/export.ts`) dnes zapisuje jen stěny, desky, otvory a okna; předměty, skříně, desky linky
ani elektro nezapisuje – `ifcClass` je u nich zatím jen údaj.

### 1.2 Co se řeší vícekrát

1. **Výřez v desce třemi cestami:** od předmětu (`Cutout.source`, `cutout/follow.ts`), od doplňku stolu
   (id `acc-*`, vlastní funkce při přestavbě stolu) a sifon (ruční výřez vložený šablonou skříně). Hostitel
   výřezu má dva zápisy (`CutoutHostRef` a textové klíče `w:` / `b:` ve `follow.ts`).
2. **Předmět k hostiteli třemi způsoby:** spotřebič má uložený hostitel, dřez se hledá podle bodu po každém
   příkazu, digestoř dostane výšku jednou. Výšku na hostiteli tedy počítají tři funkce (`hostedPose`,
   `followCutouts`, `hoodElevation`).
3. **Soustava plochy** (kde je roh, kam míří osy) se počítá po svém v `cutout/place.ts`, `cutout/follow.ts`,
   `cabinet/accessories.ts`, `appliance/host.ts` i `cabinet/fittings.ts`.
4. **Kování ve skříni čtyřmi mechanismy** (úchytka u přihrádky, kování s id dílce, doplňky s bodem stolu,
   odvozené závěsy); každý má vlastní tělesa a řádky, sjednotí je až výpis (`cabinetFittings`).
5. **Tvar doplňků natvrdo v kódu** (`accessoryBox`, kvádry úchytek a kování) – nejdou upravit editorem ani
   AI a nejsou v knihovně jako předměty.
6. **Prvek na stěně dvakrát:** posun po referenční čáře a přenos na jinou stěnu je v `opening/` i (kopií)
   v `electro/follow.ts`. (Mimo rozsah tohoto návrhu – patří k elektru, kap. 9.)
7. **Mapování druh → IFC třída** na třech místech (`commands/item/place.ts`, `queries/items.ts`,
   `model/categories.ts`).
8. Šablona předmětu dnes nese chování k hostiteli jen dvěma háčky (`cutout()`, `appliance.niche`); samotnou
   vazbu dělá kód mimo šablonu. **P2b šablony výřez ani hostitele vůbec neznají.**

### 1.3 Zařizovací předměty, štafáž a ostatní modely

| Věc | V kódu | Plán v dokumentech |
|---|---|---|
| Zařizovací předměty | jen jako předmět: dřez a radiátor (`kind: 'fixture'`, radiátor `IfcSpaceHeater`), tiskárna jako doplněk – **bez duplicity**, už jdou cestou `Item` | I3 (`navrh-vykres-interieru.md` 4.6): umyvadlo, WC, vana… jako symbol se 3 pohledy + kvádrová obálka; P4 sloučí I2 / I3 do předmětu |
| Štafáž (postava, strom, auto), ruční doplňky (ramínko, boty, kufr) | **nic** (slova „silueta“ v kódu jsou jen obrys střechy) | I2 4.5: prvek Doplněk se symbolem shora / zepředu / z boku v mm skutečné velikosti, postava černá silueta v sadě Nábytek; P2 `navrh-volny-nabytek.md` 4.6: doplněk = předmět `kind: 'accessory'` se zdrojem `symbol` |
| Vlastní značka | P2: `ItemType.planSymbols` – **jen půdorys**, po podrobnostech, natahuje se na rozměr kusu | I2 chce i pohled zepředu a z boku |
| Import modelu | nic | P5 4.11: GLB (glTF 2.0) v metrech, jeden soubor = jeden typ, obrys se vygeneruje |
| Automatický obsah skříně (ramínka z tyče, boty na polici) | nic | I2 4.5: kreslí se ze skříně, neukládá se |

Duplicita zde zatím nevznikla – **hrozí**: I2 plánuje vlastní „symbol“ jako druhý zdroj tvaru vedle šablony
a P5 třetí. Koncepce je proto zařadí jako zdroje geometrie jednoho modelu (3.5), ne jako další druhy prvků.

## 2. Průzkum praxe

Kde je zdrojem jen fórum, je to u bodu napsané.

### 2.1 Revit – hostitel se volí šablonou rodiny

- Rodina je **stěnová, stropní, podlahová, střešní, na plochu (face-based)**, nebo volná. Hostitele určuje
  šablona, ze které rodina vznikla – tedy **chování je vlastnost modelu**, ne kusu.
  [Revit – Family templates](https://help.autodesk.com/cloudhelp/2024/ENU/Revit-Customize/files/GUID-E36987A9-A68F-4121-A391-907306BAA60A.htm)
- Posun hostitele posune hostované kusy. **Smazání hostitele:** stěnové / stropní rodiny zmizí s ním
  (el. zásuvka ve zdi), rodina **na plochu zůstane bez hostitele** a jde přichytit znovu (Pick New Host).
  [AUGI – To host or not to host](https://augi.com/articles/detail/to-host-or-not-to-host)
- **Prázdné těleso (void)** s volbou „Cut with Voids When Loaded“ vyřízne hostitele v projektu (stěnu,
  desku, nábytek, skříň). Tvar výřezu tedy nese rodina.
  [Revit – Cut Geometry in a family](https://help.autodesk.com/cloudhelp/2024/ENU/Revit-Customize/files/GUID-7C940A08-1F62-465F-89BF-3800E3446FC3.htm)
- **Sdílená vnořená rodina** se ve výkazu počítá jako samostatný kus (madlo ve skříni), bez „Shared“ je celek
  jeden kus. [Revit – Shared components in schedules](https://help.autodesk.com/cloudhelp/2016/ENU/Revit-Model/files/GUID-47B43A68-AA39-4D6D-A833-613C1A29915B.htm)
- **Elektro zásuvka** se v půdorysu kreslí vnořenou 2D značkou (Generic Annotation) v hrubé a střední
  podrobnosti, 3D tvar v jemné – viditelnost nastavuje rodina.

### 2.2 Archicad – objekt bez hostitele, výřez operací těles

- GDL objekt = parametry + 2D skript (značka) + 3D skript + data výkazu; ručně kreslený 2D symbol se
  nenatahuje. [GDL – Components of a library part](https://gdl.graphisoft.com/gdl-basics/components-of-a-libpart/)
- Objekty kromě oken a dveří **hostitele nemají**. Dřez do pracovní desky se řeší **operací těles (SEO)**:
  těleso operátor odečte z desky; vazba je trvalá, posun operátoru přepočte výřez. Praxe na fórech je
  nejednotná (skryté řezné těleso v dřezu, skrytá deska ve vrstvě). [Archicad – SEO](https://help.graphisoft.com/AC/23/INT/_AC23_Help/120_UserInterfaceControls/120_UserInterfaceControls-18.htm)
- **Nástroj Otvor** (od AC 23) patří jednomu prvku a pohybuje se s ním; „Create Openings from Selection“
  udělá otvor z tělesa. [AC 23 – Opening tool](https://help.graphisoft.com/AC/23/INT/_AC23_Help/005_NewFeatures/005_NewFeatures-10.htm),
  [AC 27 – Openings from Selection](https://help.graphisoft.com/AC/27/INT/_AC27_Help/040_ElementsVB/040_ElementsVB-267.htm)

### 2.3 SketchUp – komponenta = model + chování (nejblíž zadání)

- Komponenta má v definici **Glue To** (Any / Horizontal / Vertical / Sloped) – na jakou plochu se lepí
  a po ní se posouvá – a **Cut Opening** – při vložení vyřízne otvor do plochy. **Always Face Camera** pro
  ploché 2D (postavy). [SketchUp – Creating a component](https://help.sketchup.com/en/sketchup/creating-basic-component)
- Posun plochy (Push/Pull) vezme přilepenou komponentu s sebou; Unglue nebo smazání plochy vazbu zruší
  (fórum: [Unglue](https://forums.sketchup.com/t/unglue-feature/32635)). Slabina: řeže jen jednu plochu.

### 2.4 IFC

- Třídy: `IfcFurniture` (nábytek), `IfcSanitaryTerminal` SINK (dřez), `IfcElectricAppliance`
  (ELECTRICCOOKER, DISHWASHER…), `IfcOutlet` POWEROUTLET / DATAOUTLET (el. zásuvka, počet v
  `Pset_OutletTypeCommon.NumberOfSockets`). [IfcOutletTypeEnum](https://ifc43-docs.standards.buildingsmart.org/IFC/RELEASE/IFC4x3/HTML/lexical/IfcOutletTypeEnum.htm)
- **Výřez = otvor hostitele, předmět ho vyplní:** deska ← `IfcRelVoidsElement` → `IfcOpeningElement` ←
  `IfcRelFillsElement` → dřez / blok el. zásuvek (stejně jako stěna – otvor – dveře); průchodka bez vložky
  je jen otvor. [IfcRelVoidsElement](https://ifc43-docs.standards.buildingsmart.org/IFC/RELEASE/IFC4x3/HTML/lexical/IfcRelVoidsElement.htm),
  [Element Filling](https://ifc43-docs.standards.buildingsmart.org/IFC/RELEASE/IFC4x3/HTML/concepts/Object_Connectivity/Element_Filling/content.html)
- Sestava (kuchyňská linka, stůl + kontejner) = `IfcRelAggregates`; uspořádané vnoření `IfcRelNests`.
  [IfcRelNests](https://ifc43-docs.standards.buildingsmart.org/IFC/RELEASE/IFC4x3/HTML/lexical/IfcRelNests.htm)

### 2.5 Výkres nábytku × výkres elektro

- **Výkres nábytku (truhlářský):** doplněk skutečným obrysem výřezu, kóta polohy od hran desky a rozměr
  výřezu (šablonu výřezu dává výrobce) – obecná praxe.
- **Výkres elektro:** el. zásuvka je **značka IEC 60617 / ČSN EN 60617** (obecná S00457, s ochranným
  kontaktem S00460), výšku montáže píše popiska.
  [IEC S00457](https://library.iec.ch/grasymb/grasymb.nsf/(SysSymbol)/S00457),
  [IEC S00460](https://library.iec.ch/grasymb/grasymb.nsf/(SysSymbol)/S00460)
- **Jeden prvek, dva výkresy:** výrobní výkres geometrií, elektro značkou – přesně Revit (značka v hrubé /
  střední, 3D v jemné).

### 2.6 Co z toho plyne

Chování k hostiteli je v praxi **pár voleb modelu** (na jakou plochu, vyřízne-li – Revit, SketchUp), tvar
výřezu nese model (void, Cut Opening), smazaný hostitel kus nechá stát (face-based), výřez je otvor hostitele
vyplněný předmětem (IFC), elektro kreslí značku a nábytek tvar. Z toho kap. 3.

## 3. Koncepce: předmět = model + uložení + funkce

```
            ┌──────────── PŘEDMĚT (typ + kus) ────────────┐
            │  MODEL        co to je za tvar               │  šablona: míry, vzorce, díly (P2b)
            │               díl „výřez“ = co vyřízne       │  vestavěná (kód) nebo vlastní (data)
            │  ULOŽENÍ      k čemu a jak se drží           │  volně / na ploše / v přihrádce / na čele
            │  FUNKCE       čím je pro projekt             │  výkaz, IFC, značka, přípojky
            └──────────────────────────────────────────────┘
```

Tři části jsou **nezávislé**: stejný model (kvádr 420 × 130) může být výklopný blok el. zásuvek v desce
stolu i krabička na stole; stejné uložení „na ploše“ má lampa na stole i šuplík pod deskou; stejná funkce
„el. přístroj“ má blok v desce i el. zásuvka v boku skříňky. Editor (ruční i AI) proto řeší jen model;
uložení se volí při vkládání (kus) a funkce v typu.

### 3.0 Rozsah

Všechny modely – volný nábytek (P1 / P2), doplňky, spotřebiče, zařizovací předměty (I3, P4),
štafáž (lidé, stromy, auta), kování a doplňky nábytku i cokoli dalšího (radiátor, tiskárna). Modelování je
**společné** (jeden formát, jeden editor, jedna AI cesta); uložení a funkce se volí u každého zvlášť.
Mimo rozsah zůstávají prvky s vlastním jádrem: stěny, desky, okna a dveře, schodiště, skříně a atypy
(výroba, dílce), elektro na stěnách. **Okna, dveře a otvory ve stěnách, deskách a střechách se touto
koncepcí nemění** – zůstávají svým mechanismem (základ 19); v soupisu (kap. 1) a v 3.2 jsou jen pro srovnání.

### 3.1 Model

- **Jeden formát:** rozhraní `ItemTemplate` (dnes `item/templates`) – vestavěné šablony v kódu a vlastní
  šablony P2b jako data přes adaptér (P2b Rozhodl Code 1). Nic jiného tvar vkládané věci nepočítá.
- **Importovaný model (P5, GLB) je díl tvaru `mesh`** (odkaz na soubor v projektu, rozměry v mm). Import tedy
  není jiný druh předmětu: v editoru se k importovanému dřezu přidá díl výřez nebo míra, jako k šabloně.
- **Nová role dílu `výřez`** (obdoba prázdného tělesa v Revitu a „Cut opening“ ve SketchUpu): díl, který se
  nekreslí jako těleso, ale **vyřízne se z hostitele**, když kus leží na ploše. Tvar výřezu tedy dává model
  (kvádr = obdélník se zaoblením, válec = kruh, vytažený obrys = libovolný tvar). Dnešní `CutoutSpec` v typu
  (dřez, varná deska) a výřezy doplňků stolu (`acc-*`) se nahradí tímto dílem.
- **Počátek modelu = plocha uložení:** `z = 0` je plocha, na které kus leží (horní líc desky); díly smí jít
  pod nulu (vana dřezu, těleso bloku el. zásuvek). Proto „zapuštěný“ není zvláštní chování – je to „na ploše“
  s modelem, který má díly pod nulou a díl výřez.
- **Údaje funkce v typu** zůstávají daty typu (nika spotřebiče, přípojky, výrobce, zkratka) – nejsou tvarem.

### 3.2 Uložení (pevný seznam 4 chování)

| Uložení | Příklady | Hostitel | Co udělá s hostitelem | Při změně hostitele | Při smazání hostitele |
|---|---|---|---|---|---|
| **Volně** | židle, pohovka, lednice samostatně, komínová digestoř | žádný (podlaží) | nic | – | – |
| **Na ploše** – nahoře | lampa na stole, kávovar na desce, **dřez, varná deska, průchodka, blok el. zásuvek** | vodorovná plocha nahoru: pracovní deska, deska stolu, horní dílec skříně, police, jiný předmět | **výřez**, má-li model díl výřez; jinak nic | jde s plochou (posun, otočení, změna výšky); změna tvaru plochy → zůstane na místě vůči rohu plochy; mimo plochu = chyba příkazu (jako dnes A4 RC 6) | zůstane volně stát na původním místě, výřez zmizí, příkaz to ohlásí (nikdy potichu) |
| **Na ploše** – zespodu | **šuplík pod deskou**, kabelový žlab, vestavná digestoř pod skříňkou | vodorovná plocha dolů: deska stolu, spodní dílec horní skříňky | výřez (výjimečně) | jako nahoře | jako nahoře |
| **Na ploše** – svisle | věšák, zrcadlo na boku, el. zásuvka v boku skříňky, paravan na hraně stolu | svislá plocha dílce (později stěna) | výřez (el. zásuvka v boku) | jako nahoře | jako nahoře |
| **V přihrádce** (nika) | trouba, myčka, lednice vestavná, mikrovlnka | přihrádka skříně (stálé id) | nic – přihrádka je nika; kontrola rozměrů niky (hláška) | poloha a natočení z přihrádky (střed šířky, spodek na dně, líc v líci korpusu) | zůstane volně stát, hláška (jako dnes S2) |
| **Na čele** | madlo, knoflík, úchytková lišta | pole čel skříně (všechna jeho čela) | nic (otvory pro šrouby až výroba) | kus se **odvodí na každém čele pole** podle pravidla polohy (40 mm od hrany, nahoře / uprostřed / dole) | zaniká s polem čel |

- **Jedno uložení „na ploše“ se třemi směry** místo zvláštních „leží“, „visí pod“, „zapuštěný“: liší se jen
  natočením modelu k ploše (SketchUp „Glue to: Horizontal / Vertical / Any“, Revit rodina na plochu).
- **Na čele** je jediné uložení, kde kus není uložený jednotlivě: je to **pravidlo pole čel** („madlo typu
  M160 svisle, 40 od hrany“), kusy se odvodí (základ 4 – geometrie k hostiteli). Výpis je spočítá.
- **Okna, dveře, otvory ve stěnách a deskách** zůstávají svým mechanismem (základ 19) – jsou to také
  „model + uložení s výřezem“, ale mají vlastní editory, ostění, IFC. Výřez od předmětu ale **jde stejným
  mechanismem otvoru v hostiteli** (dnešní `Cutout` v desce / dílci se `source`).
- **Elektro na stěnách** (el. zásuvky, vypínače, svítidla) zůstávají prvkem Elektro (sloty rámečku,
  legenda ČSN, výšky). S předmětem se potkají přes funkci (3.3). Pozdější „na ploše stěny“ (police, zrcadlo
  na stěně) je jen další hostitel uložení na ploše, ne nové chování.

**Data kusu** (nahradí `Item.host`, `Item.elevation` a `Cabinet.accessories`):

```ts
Item.mount:
  | { kind: 'free' }                                         // point, rotation, elevation jako dnes
  | { kind: 'face', host: FaceHost, side: 'top' | 'bottom' | 'side', u: number, v: number, angle: number }
  | { kind: 'slot', cabinetId: Id, space: string }           // dnešní ApplianceHost
FaceHost = { worktop: Id } | { board: [cabinetId: Id, boardId: string] } | { item: Id }
// Na čele: CabinetHandleSpec → { typeId: Id, place?, orient?, side?, edge? } u pole čel (kus se neukládá)
```

`u, v` = poloha středu kusu v soustavě plochy (od rohu plochy, jako dnes výřez v rovině dílce), `angle` =
natočení v ploše. Jedna funkce jádra `faceFrame(model, host, side)` vrátí soustavu plochy pro všechny hostitele
– dnes ji každá věc počítá po svém (kap. 1.2).

### 3.3 Funkce (kategorie předmětu)

Funkce je **řádek v tabulce pravidel** (data, základ 30 – pravidla grafiky jsou data; obdoba základu 7
„pravidlo × typ prvku“), ne kód v každé věci. Dnešní `ItemKind` se rozšíří ze 4 na 6:

| Funkce | Příklady | IFC | Výkaz / výpis | Značka ve výkresu | Napojení |
|---|---|---|---|---|---|
| **Nábytek** | židle, stůl, postel | IfcFurniture | výkaz nábytku (P3) | model (3 podrobnosti) | – |
| **Spotřebič** | trouba, myčka, varná deska, digestoř | IfcElectricAppliance | výkaz spotřebičů, výpis sestavy | model + zkratka (T, MV…) | přípojky 230 V / 400 V / voda / odpad → elektro a ZTI |
| **El. přístroj** | blok el. zásuvek v desce, el. zásuvka v boku skříňky, USB nabíječka | IfcOutlet (POWEROUTLET, DATAOUTLET) | **legenda elektro** + kování výpisu atypu | nábytek: model; **elektro styl: značka ČSN z elektro typu** | odkaz na elektro typ (`electroTypeId`) |
| **Zařizovací předmět** | dřez, umyvadlo, WC | IfcSanitaryTerminal | výkaz ZTI předmětů | model | voda, odpad |
| **Kování** | madlo, knoflík, průchodka, kabelový žlab, šuplík pod deskou (koupený) | IfcDiscreteAccessory | řádek kování ve výpisu atypu | model jen od jemné / ve výkresu atypu | – |
| **Doplněk a štafáž** | váza, lampa, ramínko, boty; postava, strom, auto | neexportuje se | žádný | silueta / značka (3.5), vrstva Doplňky | – |

- **Výkaz bere předmět podle funkce**, ne podle toho, kde je uložený: blok el. zásuvek v desce stolu je
  v legendě elektro i ve výpisu kování stolu (atyp), protože je hostovaný na atypu.
- **El. přístroj v nábytku** nese `electroTypeId` – typ z elektro knihovny (el. zásuvka, dvojzásuvka,
  USB). Elektro styl ho kreslí **značkou ČSN EN 60617 z elektro typu** v poloze kusu (a výšku popíše podle
  plochy), legenda elektro ho počítá; ve stylu Studie / Projekt a ve výkresu nábytku se kreslí model.
  Elektro se tak nezdvojí: značky, legenda a sloty jsou dál jen v `electro/`.
- **Přípojky** spotřebiče (dnes údaj typu) jsou vlastnost funkce – elektro (K2) a ZTI je jednou převezmou.
- **IFC třída je výchozí z funkce, typ ji smí upřesnit** (radiátor = zařizovací předmět s `IfcSpaceHeater`,
  tiskárna = doplněk s `IfcCommunicationsAppliance`) – jak je to dnes v šablonách.

### 3.4 Kresba ve 3 podrobnostech a v elektro stylu

| Výstup | Hrubá | Střední | Jemná | Elektro styl |
|---|---|---|---|---|
| Půdorys – nábytek, spotřebič, zař. předmět | obrys (P2b 4.5) | viditelné hrany dílů | + skryté díly čárkovaně | šedě (podklad) jako dnes |
| Půdorys – předmět na ploše s výřezem | obrys lemu | + obrys výřezu čárkovaně, je-li těleso pod plochou | + díly pod plochou čárkovaně | el. přístroj: **značka ČSN** z elektro typu |
| Půdorys – kování (na čele, pod deskou) | nekreslí se | nekreslí se | obrys | nekreslí se |
| Pohled, řez, 3D | z těles modelu (P2 – `convexProjection`, řez se šrafou materiálu role) | | | |
| Výkres atypu (nábytku) | kování a doplňky v pohledu i řezu vždy; výřez = otvor v dílci s kótou k hraně | | | – |

Viditelnost podle funkce a podrobnosti je **položka kresby ve stylu** (data, základy 11, 26–27), ne podmínka
v generátoru; pera, typy čar a barvy jen z funkce grafiky (základy 11, 32).

### 3.5 Zdroje geometrie a štafáž

Jeden předmět má **jeden model** (obálka, 3D, výřez, kolize) a kresbu bere z prvního zdroje, který pro daný
**směr × podrobnost** existuje:

| Pořadí | Zdroj | Co dává | Příklad |
|---|---|---|---|
| 1 | **vlastní značka typu** – 2D kresba v mm skutečné velikosti pro směr **shora / zepředu / z boku** a podrobnost (rozšíření P2 `planSymbols` o pohledy podle I2) | kresbu jen toho pohledu; natahuje se na rozměr kusu | silueta postavy zepředu, korunka stromu shora, umyvadlo podle zvyklosti ČSN |
| 2 | **díly modelu** (šablona P2b nebo vestavěná) | obrys / hrany z dílů (P2b 4.5), pohled a řez z těles | stůl, šuplík, blok el. zásuvek |
| 3 | **díl `mesh`** (import GLB, P5) | vygenerovaný obrys shora, pohled z průmětu sítě | katalogové křeslo výrobce |

**Štafáž s jedním modelem:** model postavy je jednoduchá obálka (válec ø500 × 1750 nebo GLB), kresba je
značka. Hrubá podrobnost = obálka (kruh), střední = silueta obrysem, jemná = silueta s výplní (sada Nábytek
černou výplní podle I2). Ve 3D se kreslí model; plochá silueta natočená k pohledu (SketchUp „Always face
camera“) je pozdější možnost. Zezadu = zrcadlo zepředu, druhý bok = zrcadlo boku (jako I2). Štafáž má
uložení volně (auto, strom, postava) nebo na ploše (váza na stole, boty na polici) – žádné vlastní chování.

Vlastní značka je tak **přepis kresby u typu**, ne jiný druh předmětu: smazáním se vrátí kresba z dílů.
Automatický obsah skříně z I2 (ramínka z tyče, boty na polici) zůstává kresbou skříně, ale bere značky
stejných typů předmětů z knihovny.

## 4. Co se převede a co se smaže

Vývojová fáze: bez migrací, jen `SCHEMA_VERSION` +1 v jednom commitu (CLAUDE.md, pokyn 2026-12-09).

Uložené projekty starší verze se při otevření odmítnou s hláškou (jako u každé změny formátu ve vývojové
fázi); ukázkové scény a dům se přegenerují z receptů (příkazy), takže se převedou samy.

| Pořadí | Dnes | Nově | Smaže se |
|---|---|---|---|
| 1 | `Item.host` (spotřebič), `Item.elevation`, šablona `elevation` | `Item.mount` (`free` / `face` / `slot`) | `ApplianceHost` jako zvláštní pole; `followAppliances` → obecný `followMounts` |
| 2 | dřez / varná deska: hostitel hledaný podle bodu | `mount: face top` uložený při vkládání (klik vybere plochu jako dnes) | hledání hostitele v `cutout/follow.ts` (výřez se počítá z mount, ne z bodu); `hoodElevation` (vestavná digestoř = face bottom, komínová = free s výchozí výškou) |
| 3 | `ItemType.cutout: CutoutSpec`, `ItemTemplate.cutout()` | díl s rolí `výřez` v modelu | `CutoutSpec`, `itemType.setCutout` (nahradí úprava dílu výřez) |
| 4 | `Cabinet.accessories` + `TableAccessory` | 4 vestavěné šablony předmětů (průchodka, blok el. zásuvek, šuplík pod deskou, kabelový žlab) s výchozími rozměry z A4 RC 8, kus `mount: face` na desce stolu | `TableAccessory`, `withAccessoryCutouts`, předpona `acc-`, `accessoryBox`, `accessoryRows`, příkazy `cabinet.addAccessory / updateAccessory / removeAccessory` |
| 5 | `ItemKind` 4 druhy + mapování na IFC na 3 místech | funkce (6 druhů) jako tabulka dat, jedno mapování | `ifcClass` u kusu (odvodí se z funkce), dvě ze tří mapování |
| 6 | `CabinetHandleSpec.kind` (bar / knob / edge / push) + kvádry v kódu | pravidlo pole čel `{typeId, place, orient, side, edge}`; tvar = vestavěné šablony madlo, knoflík, lišta | natvrdo kreslené úchytky; `push` (bez úchytky) = pravidlo bez typu |
| později | `CabinetFitting` (konzole, trny, háčky…) | předmět `face` s **řadou** (počet × rozteč, jako `repeat` v P2b) | `Cabinet.fittings` – až v etapě J7 |

**Zůstává beze změny:** ruční výřez (`Cutout` bez `source` – kreslí ho uživatel jako dnes), výřez pro sifon
(je to ruční výřez dílce), pracovní deska, odvozené závěsy a výsuvy, otvory / okna / dveře (základ 19),
elektro prvky na stěnách.

Pravidlo převodu: **každá etapa převede jednu věc celou a starou smaže ve stejné změně** – nikdy dvě cesty
vedle sebe (jinak by duplicita z kap. 1.2 jen přibyla).

## 5. Dopad na P2b a na A5 sestavy

### 5.1 P2b (vlastní šablony)

P2b zůstává **jediným modelem** a jediným editorem. Přidá se mu to, co dnes chybí (kap. 1.2 bod 8):

| Etapa P2b | Změna |
|---|---|
| PS1 jazyk vzorců | beze změny |
| PS2 šablona jako data | šablona navíc nese **funkci** (`kind`, 6 druhů) a **povolená uložení** (`mounts: ['free', 'faceTop', …]`); role dílu `výřez`; adaptér na `ItemTemplate` převezme výřez z dílů. +0,5 dne (etapa J6) |
| PS3 tvary | válec a vytažený obrys platí i pro díl výřez (kruh, libovolný obrys) – beze změny práce |
| PS4 půdorys z dílů | díl výřez se nekreslí jako těleso; obrys výřezu čárkovaně podle 3.4 |
| PS5 AI cesta | AI zakládá šablonu s funkcí a uložením a vkládá `item.place {mount}`; krok scénáře „blok el. zásuvek do desky stolu“ |
| PS6 editor | dvě pole navíc: **Funkce** (seznam) a **Uložení** (zaškrtnout povolená); náhled ukáže výřez v kousku desky; záložka **Značka** (shora / zepředu / z boku, 3.5). Tím je to „jeden univerzální editor“ pro všechny modely |
| PS7 kóty v editoru | beze změny |
| PS8 sdílení | sdílí se i funkce a uložení (jsou v šabloně) |

Hranice P2b („atyp = výroba, šablona = zařízení“, P2b RC 9) platí dál: doplňky a kování jsou předměty
(šablony), deska stolu, na které leží, je atyp.

### 5.2 A5 sestavy (`docs/navrh-atyp-nabytek-2.md`)

- **Členem sestavy může být i předmět** (kontejner jako předmět, lampa), nejen atyp – `memberIds` beze změny.
- **Předměty uložené na ploše jdou se svým hostitelem samy** (uložení), sestava je nemusí vyjmenovávat:
  posun stolu posune průchodku, blok el. zásuvek i paravan.
- **Stůl + kontejner + paravan** (pokyn uživatele pro A5): stůl je atyp, kontejner atyp nebo předmět volně
  pod deskou, paravan = předmět **na ploše desky stolu** (nahoře, u zadní hrany).
- **„Uložit sestavu do knihovny“** uloží i předměty hostované na členech (s uložením vůči hostiteli), takže
  vložená sestava je přijde s průchodkou i blokem el. zásuvek.
- Odhad A5 se nemění; A5 má začít **až po J3**, aby sestava nepracovala se starými doplňky stolu.
- **Fronta po PS6 a A5 (pokyn 2026-12-18):** kuchyňská linka jako sestava v editoru nábytku; pak znovu
  posoudit uložení kusů na pracovní desce (`docs/STAV-predmet.md`).

### 5.3 I2 doplňky, I3 / P4 zařizovací předměty, P5 import

| Plán | Dnes v dokumentech | Nově |
|---|---|---|
| I2 ruční doplňky | nový lehký prvek Doplněk se symbolem | **žádný nový prvek**: předmět s funkcí „doplněk a štafáž“ a značkou po pohledech (3.5) – etapa J8 |
| I2 automatický obsah skříně | kresba skříně | beze změny, jen značky bere z knihovny předmětů |
| I3 / P4 zařizovací předměty | symbol + kvádrová obálka; P4 sloučí s předmětem | vestavěné šablony (umyvadlo, WC, vana…) s funkcí zařizovací předmět; výšky os a vývodů = míry šablony; P4 jako samostatná etapa **odpadá** (zbude knihovna šablon v J8) |
| P5 import GLB | typ předmětu ze souboru | díl `mesh` v modelu; editor, uložení a funkce stejné jako u šablony; požadavky na modely 4.11 platí |

## 6. Rozdělaná práce: co zastavit, co nechat

| Práce | Rozhodnutí | Proč |
|---|---|---|
| P2b PS1 jazyk vzorců (`packages/core`, nová složka) | **běží dál** | nezávislý na předmětu, nemění formát dat |
| PDF přes MCP (PM2) | **běží dál** | jiná oblast |
| Opravy skříní a posuvné dveře (`cabinet/`) | **dokončit**; J3 a J5 začnou až po jejich sloučení | J3 maže `cabinet/accessories.ts`, J5 mění `cabinet/handles.ts` – kolize souborů |
| P2b PS2 šablona jako data | **počkat** na schválení tohoto návrhu (otázka kap. 10) | mění `item/types.ts` stejně jako J1–J3; jinak by se data šablony psala dvakrát |
| A5 sestavy | **nezačínat** před J3 | viz 5.2 |
| „Budoucí rozšíření stolů (výřezy, doplňky)“ z A4 | **ruší se jako samostatná práce** | vznikne samo: nový doplněk = nová šablona předmětu |
| I2 ruční doplňky, P4 sloučení I2 / I3 (nezačaté) | **nezačínat samostatně**, přejdou do J8 | jinak by vznikl druhý prvek se symbolem |
| Elektro, stěny, střechy, schodiště | beze změny | mimo rozsah |

## 7. Etapy

Každá etapa ~1 den, za přepínačem `?flags=predmet`. J1–J3 mění formát dat (`SCHEMA_VERSION` +1 jednou, v J1)
a nejdou schovat přepínačem → jeden náhled `nahledy/predmet` po J3, uživatel ho zkontroluje jednou.

| Etapa | Obsah | Hotovo, když | Odhad |
|---|---|---|---|
| **J1 Uložení jako data** | `Item.mount`; obecný `followMounts` místo `followAppliances`; `faceFrame` pro pracovní desku, desku stolu, horní / spodní líc dílce; příkaz `item.place / update {mount}`; dotaz `items` vrací uložení | spotřebič v přihrádce a předmět na desce jdou se skříní / deskou; smazaný hostitel = volně + hláška; scénář AI | 1 den |
| **J2 Výřez z modelu** | role dílu `výřez` ve vestavěném `ItemTemplate`; dřez a varná deska přes ni; `followCutouts` počítá výřez z uložení; smazat `CutoutSpec`, hledání hostitele podle bodu, `hoodElevation` | dřez na desce, posun desky, dřez mimo desku = chyba příkazu; výřez v řezu a 3D jako dnes (zlaté snímky beze změny) | 1 den |
| **J3 Doplňky stolu jako předměty** | 4 vestavěné šablony (funkce kování / el. přístroj); výpis kování atypu čte předměty hostované na atypu; smazat `Cabinet.accessories` a spol. (kap. 4 ř. 4); nástroj vkládání v editoru stolu přes `item.place` | stůl s průchodkou a blokem el. zásuvek vypadá a vypisuje se jako dnes; ukázková scéna; **náhled** | 1 den |
| **J4 Funkce** | tabulka funkcí jako data (IFC třída, výkaz, viditelnost ve stylu); `electroTypeId` u el. přístroje – elektro styl kreslí značku ČSN, legenda ho počítá; jedno mapování na IFC | blok el. zásuvek v desce je v legendě elektro a ve výpisu kování; ve stylu Elektro značka | 1–1,5 dne |
| **J5 Úchytky z modelu** | vestavěné šablony madlo, knoflík, lišta; pravidlo pole čel `{typeId, …}`; smazat kvádry úchytek v kódu | skříň s madly vypadá a vypisuje se jako dnes; jiné madlo = jiný typ | 1 den |
| **J6 Do P2b PS2** | funkce + povolená uložení + díl výřez ve vlastní šabloně (5.1) | vlastní šablona AI „el. zásuvka do boku skříňky“ udělá výřez | +0,5 dne k PS2 |
| J7 (později) | kování na dílci (`Cabinet.fittings`) jako předmět na ploše s řadou | – | 1 den |
| **J8 Značky po pohledech, štafáž a zařizovací předměty** (po P2b PS4) | `planSymbols` → značka typu po směru (shora / zepředu / z boku) × podrobnost; pořadí zdrojů 3.5; vestavěná knihovna: postava muž / žena / dítě, strom, auto, ramínko, boty, umyvadlo, WC, vana; vrstva Doplňky | postava v půdorysu i pohledu siluetou, v Projektu skrytá; umyvadlo s výškou osy v pohledu; nahrazuje I2 ruční doplňky a P4; **značka typu = blok účelu „Značka“ v okně Editoru 2D** (ED2), malý editor značek zanikne (pokyn 2026-12-18) | 1–1,5 dne |
| P5 (později) | import GLB jako díl `mesh` | – | podle P5 |

**J8, 3.5, 5.3 (I2) a RC 17–18 mění pokyn uživatele 2026-12-20** (značka vždy jen z jednoho pohledu,
štafáž = 2D značky): platí návrh `navrh-znacky-2d.md` (kap. 13, etapy Z1–Z7).

**Celkem J1–J5 ≈ 5–5,5 dne**, pak P2b PS2–PS8 jako dosud (+0,5 dne J6), J8 po PS4. Každá etapa: test, který starou
cestu nahradí, smazání staré cesty ve stejné změně, příkaz + dotaz + krok scénáře AI (základy 6, 15),
`kontrola-rozdilu` jednou.

## 8. Rozhodl Code (potvrzeno uživatelem 2026-12-18)

1. **4 uložení** (volně, na ploše ve 3 směrech, v přihrádce, na čele) – nic dalšího; nový případ = nový
   hostitel, ne nové chování.
2. **Zapuštění = na ploše + díly pod nulou + díl výřez**; zvláštní uložení „zapuštěný“ nebude.
3. **Výřez nese model** (role dílu `výřez`), ne typ (`CutoutSpec` zaniká) ani hostitel.
4. **Hostitel je uložený u kusu** (`Item.mount`), nikdy se nehledá podle bodu po každém příkazu.
5. **Smazaný nebo zmenšený hostitel:** kus zůstane volně stát, výřez zmizí, hláška (Revit face-based, dnes S2).
6. **Mimo plochu = chyba příkazu**, ne tiché přesunutí (jako A4 RC 6).
7. **Na čele je pravidlo pole čel**, kusy se odvodí a neukládají; „push“ = pravidlo bez typu.
8. **Funkce v typu** (6 druhů) určuje IFC třídu, výkaz, viditelnost a napojení; kus `ifcClass` nenese.
9. **El. přístroj v nábytku odkazuje na elektro typ**; značky a legenda zůstávají jen v `electro/`.
10. **Okna, dveře, otvory a elektro na stěnách zůstávají svým mechanismem** (základ 19, katalog elektro);
    sjednocení `opening/` × `electro/follow.ts` (kap. 1.2 bod 6) je samostatná úklidová drobnost.
11. **Ruční výřez a sifon zůstávají** ručním výřezem hostitele (nejsou předmět).
12. **Závěsy a výsuvy zůstávají odvozené** (výpis), nejsou předmět.
13. **Digestoř:** komínová = volně s výchozí výškou 650 nad deskou při vložení, vestavná = na ploše zespodu.
14. **J1–J3 jedním náhledem** `nahledy/predmet`, `SCHEMA_VERSION` +1 jednou v J1.
15. **IFC export předmětů a výřezů** (Voids + Fills) není v J1–J7 – funkce dává třídu, zápis je samostatná
    práce IFC (dnes export předměty nezapisuje vůbec).
16. **Společné modelování pro všechny modely** (3.0); prvky s vlastním jádrem (stěny, okna, schodiště,
    skříně a atypy, elektro na stěnách) do předmětu nepřecházejí.
17. **Tři zdroje geometrie jednoho modelu** v pořadí vlastní značka → díly → mesh (3.5); vlastní značka je
    přepis kresby typu po směru × podrobnosti, ne zvláštní druh předmětu.
18. **Štafáž = funkce „doplněk a štafáž“** (bez výkazu a IFC, vrstva Doplňky), uložení volně nebo na ploše;
    I2 nový prvek Doplněk a P4 jako samostatná etapa odpadají.

## 9. Rizika

| Riziko | Opatření |
|---|---|
| Převod rozbije dnešní kresbu stolů a kuchyní | zlaté snímky a e2e stolu / kuchyně se nesmí měnit (`Snímky:` jen s důvodem); etapa končí stejným výsledkem |
| Kolize s rozdělanou prací v `cabinet/` | J3 a J5 až po sloučení oprav skříní a posuvných dveří (kap. 6) |
| `faceFrame` pro všechny hostitele je nové jádro | J1 začne testy soustav (deska, dílec nahoře / dole / bok, otočená skříň) dřív než kód |
| Výkon: přepočet uložení po každém příkazu | `followMounts` jen pro kusy, jejichž hostitel se změnil (jako dnes výřezy) |
| Silueta v jemné podrobnosti s výplní zakryje kóty a popisky | výplň štafáže je pozadí (patro grafiky pod anotacemi); test v J8 |
| P2b PS2 se o 3–4 dny posune | PS1 běží dál souběžně; PS2 pak píše data šablony jen jednou |
| Elektro legenda počítá el. přístroj dvakrát (prvek i předmět) | předmět nese jen odkaz na typ; legenda sčítá podle typu z obou zdrojů jedním dotazem (test v J4) |
| Uživatel v uložení nenajde, co čeká (pojmy „plocha“, „na čele“) | v nabídce vkládání česky po praxi: „Na desku“, „Pod desku“, „Na bok“, „Do přihrádky“, „Na čela“; výběr podle šablony jen z povolených |

## 10. Otázka pro uživatele (rozhodnuto 2026-12-18)

Nejdřív převést dnešní věci (J1–J3), nebo nejdřív P2b PS2? Uživatel: **„Nejdřív převést dnešní věci na
jednotný předmět, pak ostatní“** – pořadí J1–J3, pak PS2 (s J6), pak zbytek.

## 11. Osazení do nábytku (zadání a schválení uživatele 2026-12-22)

Předmět, který jde zapustit do nábytku, má u **typu** volbu Osazení: na desku / zapuštěné (kolik mm zůstane nad
deskou) / pod desku. Otvor se počítá z tvaru tělesa v rovině desky, u „pod desku“ z vnitřku mísy. Žádná nová
kategorie, předmět zůstává umyvadlem i ve výkazu a IFC.

### 11.1 Jak je to v praxi a v programech

| Předmět | Způsoby osazení | Co z toho plyne |
|---|---|---|
| Umyvadlo | na desku (mísa, v desce jen odpad; vyšší baterie) · shora s lemem, který kryje výřez · pod desku (jen kámen a masivní materiály, hrana otvoru je vidět) · polozápustné přes přední hranu desky | otvor je třikrát jiný: odpad, tělo mísy, vnitřek mísy |
| Dřez | shora s lemem (asi 1 mm u tenkých, víc u litých) · do roviny do mělké polodrážky (asi 1,5 mm, spára 2–3 mm) · pod desku (deska aspoň asi 30 mm, laminát se nehodí) | nad deskou zůstává 0–10 mm |
| Varná deska | shora se sklem 4–6 mm nad deskou · do roviny s polodrážkou | pod desku nejde |

- **Revit:** dutina v rodině a „Cut with Voids When Loaded“, nebo rodina na plochu; způsob osazení bývá
  parametr typu nebo samostatný typ. Převzato: osazení patří typu.
- **Archicad:** operace s tělesy (odečtení s vytažením nahoru). U dřezu pod deskou vyřízne i lem, obchází se to
  pomocným menším tělesem. Tady to řeší otvor z vnitřku mísy.

Zdroje: architecturelab.net (types of bathroom sinks), archipro.com.au (types of bathroom sinks),
designingbuildings.co.uk (Selecting a kitchen sink), help.reformcph.com (sinks), help.autodesk.com (Cut Geometry in
a Family), forums.autodesk.com (sink cut out), centralinnovation.com (cutting a hole in a benchtop),
community.graphisoft.com (cutouts for undermount sinks, semi-recessed sink).

### 11.2 Soupis předmětů (hlídá `item/seating/rule.test.ts`)

| Předmět | Osazení, první je výchozí | Nad deskou | V rozhraní |
|---|---|---|---|
| Umyvadlová mísa | na desku, zapuštěné, pod desku | 0 až výška mísy − 5, výchozí 20 | volba i míra |
| Dřez | zapuštěné, pod desku | 0–10, výchozí 10 (jako dosud) | volba i míra |
| Varná deska | zapuštěné | 0–6, výchozí 6 (jako dosud) | jen míra |
| Průchodka kabelů, blok zásuvek (elektro) | zapuštěné | pevné | nic, beze změny |
| Vlastní šablona | podle `seating` šablony; bez něj upozornění | vzorec `above` | podle šablony |

**Netýká se:** závěsné umyvadlo, WC a vana (stojí na podlaze nebo visí na stěně), spotřebiče v přihrádce, zásuvka
pod deskou a kabelový žlab (visí, neřežou), digestoř, zásuvka v boku skříňky (svislý líc, elektro).
**Elektro přístroje v nábytku** se nemění, uživatel k nim připravuje vlastní popis.

## Zdroje

Odkazy průzkumu jsou u bodů kap. 2. Kód: soupis kap. 1 (stav `main` 2026-12-18). Navazující dokumenty:
`docs/navrh-p2b-sablony.md`, `docs/STAV-p2b.md`, `docs/navrh-atyp-nabytek-2.md`, `docs/STAV-nabytek-atyp.md`,
`docs/STAV-predmety.md`, `docs/katalog-elektro.md`, `docs/rozhodnuti-bim-light.md` (základy 4, 19, 30).
