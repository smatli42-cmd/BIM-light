# Návrh – 3D tvary parametrických předmětů (vana, umyvadlo, WC)

Stav: **průzkum a návrh k rozhodnutí** (2026-12-21), zatím žádný kód. Zadání: uživatel 2026-12-21 přes
koordinátora. Navazuje na `docs/navrh-p2b-sablony.md` (šablony předmětů, etapy PS1–PS8, `docs/STAV-p2b.md`),
`docs/navrh-jednotny-predmet.md` (jeden model předmětu, import GLB jako díl `mesh`) a `docs/navrh-znacky-2d.md`, `docs/STAV-znacky.md`
(zařizovací předměty se značkou a osou odpadu).

## 0. Shrnutí

**Co je potřeba.** Na vanu, umyvadlo a WC v podrobnosti katalogových BIM objektů výrobců stačí **tři nové
operace** nad dnešními šablonami: **rotace profilu** (kulaté a oválné umyvadlo, sifon, nožička),
**přechod mezi obrysy** (loft – tělo WC, vana, obdélníkové umyvadlo; obrysy smí mít různý počet bodů) a
**prohlubeň** (vnitřní přechod shora dolů: vnitřek vany, mísa umyvadla a WC). K tomu **obrysové funkce**
(zaoblený obdélník, elipsa, superelipsa, „D“ s rovnými zády) a **zaoblení okraje a dna** jako parametr –
zaoblení keramiky se tak řeší v profilu a obrysu, ne obecným zaoblením hran ve 3D. Pod tím jedna změna
jádra: díl může být **síť trojúhelníků** (dnes jen konvexní hranoly) a řez, pohled, 3D a IFC ji umí kreslit.

**Co není nutné hned.** Obecné odečítání těles (Void v Revitu, CUTPOLY v Archicadu), obecné zaoblení hran a
skořepina. Prohlubeň je zapsaná přímo do tělesa (uzavřené už z konstrukce), překrývající se díly sjednotí
řez ve 2D jako dnes. Odečítání se hodí na otvor pro baterii, přepad a výřezy – to je **fáze B** s knihovnou
**manifold-3d** (WASM, Apache-2.0, ~0,6 MB), +2 dny.

**Jak složité.** Fáze A (vlastní kód v TypeScriptu, bez nové knihovny): **≈ 5,5 dne** do použitelných
parametrických předmětů přes AI a vestavěné šablony, **+1 den** IFC předmětů (dnes se předměty do IFC vůbec
nezapisují). Ruční modelování v editoru šablony je v plánu PS6–PS7 (2,5 dne) a přidá **+0,5–1 den** pro nové
operace. Fáze B (odečítání, zjemnění hran) **+2 dny**. Import GLB z 3ds Max (P5) **1–1,5 dne** – po fázi A
levnější, protože síť v jádru už bude.

**Doporučené pořadí.** T1 síť v jádru → T2 rotace → T3 přechod → T4 prohlubeň → T5 vestavěné zařizovací
předměty (náhled ke schválení vzhledu) → T6 IFC předmětů → PS6/PS7 editor s novými díly → fáze B podle
odpovědi → import GLB. Rohová vana: obrys z Editoru 2D nebo PDF + prohlubeň odsazením (pevný půdorys,
parametrická výška a hloubka) – bez další práce.

**Otázka pro uživatele (jediná):** kap. 9.

![Vana, umyvadlo a WC z navrhovaných operací](navrh-3d-tvary-schema.svg)

## 1. Zadání

Uživatel 2026-12-21 (shrnuto): chce dělat použitelné parametrické objekty, proto musí být modelování ve 3D
„na nějaké rozumné úrovni“. Obyčejná souměrná vana má být parametrická, rohová nemusí; totéž umyvadla; WC
má jít vymodelovat. Modely ze 3ds Max jdou importovat, ale lepší je zkusit to nejdřív v BIM. Zjistit, jaké
nástroje jsou potřeba a jak složité to bude.

## 2. Dnešní stav (ověřeno v kódu 2026-12-21)

| Co | Kde | Stav |
|---|---|---|
| Vestavěné zařizovací předměty | `item/templates/sanitary.ts` (umyvadlo, WC, vana) | 3D jen kvádry (`boxes`); značka 2D po podrobnostech a osa odpadu (Z3) hotové |
| Vlastní šablony | `item-template/` (`custom-types.ts`, `parts.ts`, `shapes.ts`) | díly `box`, `roundedBox`, `cylinder`, `extrusion` (obrys: body s oblouky, profil knihovny, `$sheet` z PDF), `pathProfile`; `when`, `repeat`, `mirror`; vzorce, míry, vztahy, `flex`; nejvýš 200 dílů a 500 těles |
| Tvar tělesa | `shapes.ts` › `SolidPiece` | **jen konvexní hranoly** (dvě podstavy se stejným počtem bodů); nekonvexní obrys se rozloží na konvexní kusy |
| 3D | `item/solids.ts`, `apps/web/src/view3d/item-solids.ts` | stěny hranolů po materiálech role |
| Řez a pohled | `item/section.ts` → `section/convex-solids.ts` | průřez konvexních těles rovinou, sjednocení ve 2D po materiálu; pohled = obálka průmětu tělesa, zakrývání podle hloubky |
| Půdorys | `item/draw-view.ts`, `symbol.ts` | značka, 3D se do půdorysu nepromítá |
| IFC | `packages/ifc/src/export.ts` | **předměty se nezapisují**; `IfcTriangulatedFaceSet` už umí `roof-window.ts`, `IfcFacetedBrep` `brep.ts` |
| Díl „výřez“ | `CUT_ROLE` | vyřízne otvor v **hostiteli** (deska, stěna), ne v předmětu |
| Ruční editor šablony | – | v plánu PS6 (strom, vlastnosti, náhled) a PS7 (kóty měr, obrys dílu v Editoru 2D) |
| Import modelu | – | v plánu P5: GLB jako díl `mesh` (`navrh-volny-nabytek.md` 4.11) |

Závěr: obal (vzorce, míry, kontrola, AI cesta, sdílení) je hotový a dobrý; chybí **tvary** a **reprezentace
nekonvexního tělesa**. Konvexní hranoly nestačí na nic zaobleného s prohlubní.

## 3. Praxe – jak to dělají jiné programy a výrobci

### 3.1 Archicad (GDL)

Předmět je skript GDL s parametry. Tvary keramiky se skládají z příkazů (Graphisoft, GDL Reference Guide):
`REVOLVE` (profil rotovaný kolem osy, i část kruhu), `RULED` / `RULEDSEGMENTED` (plocha mezi dvěma obrysy =
loft), `SWEEP` (profil po dráze se změnou měřítka), `TUBE` (profil po prostorové dráze), `EXTRUDE`,
`PRISM_`, `COONS`; odečtení `CUTPOLY`, `CUTPLANE`, `CUTFORM` (ořízne následující tělesa), transformace
`ADDZ`, `MULX -1` (zrcadlení), `RESOL` / `TOLER` (hustota oblouků). Viditelnost hran řídí maska (které hrany
jsou ostré, které hladké) – tím se řeší čisté čáry pohledu. Morph je přímé modelování (tažení ploch,
zaoblení, zjemnění), ale **není parametrický**. Knihovní umyvadla a WC jsou GDL s desítkou parametrů
(rozměry, typ, baterie, sifon) a 2D symbolem podle podrobnosti.

### 3.2 Revit (rodiny)

Rodina se staví z pěti tvarů – **Extrusion, Blend, Revolve, Sweep, Swept Blend** – a jejich **Void** verzí
(odečtení). Blend spojí dva obrysy v rovnoběžných rovinách, i s různým počtem vrcholů (spojení vrcholů jde
upravit, tím se řídí zkroucení). Rozměry se váží na referenční roviny a kóty s parametry, vzorce, „Flex“
zkouška rodiny. Viditelnost tvarů podle podrobnosti (Coarse / Medium / Fine) a symbolické čáry v půdorysu.
Velikosti výrobku přes typový katalog. Zařizovací předměty nesou **přípojky** (konektory potrubí) na vodu a
odpad. Obecné zaoblení hran Revit nemá – oblé hrany se dělají obloukem v profilu nebo voidem po dráze.

### 3.3 SketchUp, Vectorworks

SketchUp: Push/Pull a Follow Me (profil po dráze = i rotace), parametry jen omezeně (Dynamic Components) –
keramika se tam modeluje ručně nebo stahuje. Vectorworks (jádro Parasolid): Extrude, Sweep, Loft, Shell,
Fillet Edge, Subtract a parametrické objekty (plug-in objekty, Marionette) – nejbohatší sada, ale B-rep
jádro je velké komerční řešení.

### 3.4 Objekty výrobců

Ideal Standard, Geberit, Laufen, Jika a další dávají objekty pro Revit (u Geberitu vlastní plug-in) a
Archicad přes portály (BIMobject, NBS Source, weby výrobců). Typicky (podle zkušenosti, ověří se na
konkrétních souborech): **jeden objekt = jeden výrobek**, velikosti jako typy, **málo parametrů** (montážní
výška, zobrazit baterii / sifon / instalační prvek), geometrie **LOD 300** – věrný tvar keramiky, mísa,
zaoblení, otvor pro baterii a přepad jen někdy, žádné vnitřní kanály; přípojky vody a odpadu; 2D značka po
podrobnostech. Geometrie často převzatá z výrobního CAD jako síť – soubory bývají těžké (statisíce
trojúhelníků).

### 3.5 Rozumná úroveň (návrh)

| Prvek | Rozumná úroveň (LOD 300) | Navíc, nepovinné |
|---|---|---|
| Vnější tvar | silueta v pohledu ±5 mm, zaoblení rohů a okraje viditelné | přesná kopie výrobku |
| Vnitřek | mísa / vnitřek vany jako prohlubeň se zaobleným dnem | spád dna k odtoku, opěrka zad tvarem |
| Detaily | odtok a přepad jako kotouč, baterie jako jednoduchý předmět | otvor pro baterii (fáze B) |
| Parametry | hlavní rozměry, výška osazení, okraj, hloubka, zaoblení, strana odtoku | tvarové parametry křivek |
| Kresba | značka v půdorysu (Z3), pohled = silueta + okraj + mísa, řez přesný | skryté hrany uvnitř |
| Data | funkce zařizovací předmět, osa odpadu, IFC | přípojky MEP |

## 4. Předměty rozložené na operace

| Předmět | Parametrický? | Jak se postaví |
|---|---|---|
| **Vana obdélníková** (souměrná) | ano | tělo = **přechod s prohlubní**: vnější obrys zaoblený obdélník L × Š (dole i nahoře), vnitřek shora zaoblený obdélník L − 2·okraj, dno menší a posunuté k nohám (sklon zad), zaoblení dna a okraje parametrem; panel = dnešní kvádr / obrys; odtok a přepad = válce (kotouče) |
| **Vana rohová / asymetrická** | ne (jen výška, hloubka, okraj) | vnější obrys z Editoru 2D nebo PDF (`$sheet`, existuje), vnitřní obrysy = **odsazení** vnějšího o okraj a o další míru u dna; stejná prohlubeň |
| **Umyvadlo na desku** kulaté / oválné | ano | **rotace profilu** stěny keramiky (profil s tloušťkou a zaobleným okrajem), ovál = měřítko v ose y; výřez v desce = dnešní díl `výřez` |
| **Umyvadlo závěsné** obdélníkové | ano | **přechod s prohlubní**: vnější superelipsa / zaoblený obdélník (nahoře plný, dole užší), mísa = superelipsa → elipsa; deska pro baterii = součást obrysu; sifon = **trubka po dráze** |
| **Umyvadlo tvarové** (asymetrické) | ne | obrysy z Editoru 2D + přechod, nebo import |
| **WC závěsné** | ano | tělo = **přechod po výšce** 3–4 obrysy tvaru „D“ (rovná záda u stěny, vpředu půlelipsa) – nahoře plný obrys sedátka, uprostřed užší, u stěny malý; mísa = prohlubeň (elipsa → malá elipsa); sedátko a víko = tenký přechod / vytažení obrysu D |
| **WC kombi / stojící** | ano | jako závěsné, spodní obrys na podlaze (noha), nádržka = zaoblený kvádr |
| **Bidet, pisoár, dřez** | ano | bidet = WC bez sedátka; dřez = přechod s prohlubní (dvojdřez = dva díly, Rozhodl Code 6) |

### 4.1 Operace × předmět – co je nezbytné

| Operace | Vana | Umyvadla | WC | Nezbytná? | Náhrada, když chybí |
|---|---|---|---|---|---|
| Rotace profilu | – | ● kulaté | sifon | **ano** | přechod přes elipsy (horší okraj) |
| Přechod mezi obrysy (různý počet bodů) | ● | ● | ● | **ano** | žádná rozumná |
| Prohlubeň (vnitřní přechod) | ● | ● | ● | **ano** | odečtení tělesa (fáze B) |
| Obrysové funkce (zaobl. obdélník, elipsa, superelipsa, D) | ● | ● | ● | **ano** (pro AI a parametry) | body obrysu ve vzorcích – dlouhé a křehké |
| Odsazení obrysu | rohová | tvarové | – | ano (levné) | ruční druhý obrys |
| Zaoblení v profilu / obrysu | ● | ● | ● | ano – oblouky už jsou (`bulges`) | – |
| Zaoblení okraje a dna přechodu | ● | ● | ● | ano | víc obrysů ručně |
| Trubka po dráze (kruh) | – | sifon | – | levné | `pathProfile` s kruhovým profilem knihovny (už jde) |
| Zrcadlení, pole | – | – | – | **už je** (`mirror`, `repeat`) | – |
| Odečtení těles (void) | otvory | otvor baterie, přepad | – | ne (fáze B) | kotouč jiné barvy / role |
| Obecné zaoblení hran 3D | – | – | – | ne | zaoblení v profilu a obrysu; fáze B „zjemnit“ |
| Skořepina | – | – | – | ne | prohlubeň nebo profil s tloušťkou |

## 5. Technika

### 5.1 Reprezentace: síť trojúhelníků

Nový díl dá **uzavřenou síť trojúhelníků** (body + trojice indexů, normály ven) v soustavě kusu; dnešní
konvexní hranoly zůstávají beze změny. Síť se **neukládá** – počítá se z parametrů jako dnes (základ 4);
uloží se jen u importu. Hustota: kruh 48 dílků, obrys přechodu 64 bodů, nastavitelné `segments` v dílu,
limit trojúhelníků na kus (návrh 20 000, kontrola jako `MAX_SOLIDS`). Síť se počítá jednou na typ a sadu
hodnot (mezipaměť podle typu a měr) – sto WC v hotelu = jedna síť a sto transformací.

**Proč vlastní kód ve fázi A:** rotace, přechod a prohlubeň jsou **uzavřené z konstrukce** (vnější plášť,
spodní víko, prstenec okraje, vnitřní plášť, dno) – nepotřebují booleovské operace, jsou synchronní a
deterministické, testují se snadno (uzavřenost, objem > 0, žádné křížení) a běží v jádru bez DOM (základ 9)
i v budoucí desktopové verzi. Odhad ~150–250 řádků na operaci včetně testů.

**Přechod s různým počtem bodů:** každý obrys se převzorkuje na N bodů. Obrysové funkce se vzorkují podle
úhlu od středu (body si odpovídají a nic se nekroutí), obecný obrys podle délky obvodu se začátkem na ose
souměrnosti (zadní střed). Zaoblení okraje a dna = automaticky vložené mezilehlé obrysy po čtvrtkruhu
(3–4 kroky), odsazené dovnitř.

### 5.2 Knihovny pro fázi B (odečtení, zjemnění)

| Knihovna | Licence | Velikost | Co umí | Hodí se? |
|---|---|---|---|---|
| **manifold-3d** | Apache-2.0 | npm balíček ~625 kB rozbalený, WASM | rychlé a robustní booleovské operace s **zaručeně uzavřeným** výsledkem, extrude, revolve, 2D průřezy s odsazením, `smoothOut` + `refine` (zjemnění hran), `slice` / `project` (řez a průmět), hull; běží v prohlížeči, Workeru, Node; má i C++ a Python (desktop) | **doporučená** |
| opencascade.js | LGPL-2.1 | plná WASM ~49 MB, vlastní sestavení ~7 MB (2,4 MB komprimovaně) | plné B-rep: skutečné zaoblení hran, skořepina, STEP | ne teď – velikost, pomalý start, licence; zvážit jen pro desktop |
| three-bvh-csg | MIT | malá | booleovské operace nad sítěmi three.js | ne – závislost jádra na three.js, výsledek nemusí být uzavřený (řez by se rozpadl) |
| JSCAD (`@jscad/modeling`) | MIT | ~200 kB, čistý JS | extrudeRotate, extrudeFromSlices (loft), booleovské operace (BSP), synchronní | záloha, kdyby WASM vadilo; pomalejší u tisíců trojúhelníků |
| vlastní booleovské operace | – | – | – | ne – robustnost jsou měsíce práce |

Napojení manifold-3d: WASM se načítá asynchronně, jádro je synchronní. Jádro proto dostane **rozhraní
`SolidKernel`** (odečti, sjednoť, zjemni) a aplikace, most MCP a testy ho při startu naplní. Bez načtené
knihovny se díl „odečíst“ vynechá a předmět nahlásí upozornění (bezpečný start, základ 35). Import
`manifold-3d` s cestou k `.wasm` patří do `apps/web` (Vite) a `packages/mcp`, ne do jádra.

### 5.3 Kresba: řez, pohled, půdorys, 3D

- **3D:** síť jde přímo do three.js (dnes se stěny hranolů stejně dělí na trojúhelníky). Hladké stínování
  podle úhlu mezi plochami (keramika nemá vypadat jako mnohostěn).
- **Řez:** nová funkce rovina × síť → úsečky → uzavřené smyčky → mnohoúhelníky s otvory (sudé / liché) →
  dnešní sjednocení po materiálu a šrafa (`convexCut` vedle, `item/section.ts` volá obě). ~100 řádků.
- **Pohled:** dnešní pohled kreslí obálku průmětu konvexního tělesa. Pro síť: **silueta** = sjednocení
  průmětů pásů přechodu / rotace (pás mezi dvěma konvexními obrysy má konvexní průmět → malý počet
  mnohoúhelníků) a **vyznačené hrany** – obrysy označené v šabloně `edge: true` (okraj, hrana mísy, sedátko).
  To je stejný princip jako maska hran v GDL. Zakrývání podle hloubky jako dnes. Úplný výpočet skrytých čar
  (HLR) se nedělá.
- **Půdorys:** beze změny – značka (Z3); podklad v editoru značky dostane průmět siluety a vyznačených hran.
- **Osa odpadu, výška osazení, uložení, funkce:** beze změny (předmět zůstává předmětem).

### 5.4 IFC

Předměty dnes do IFC nejdou vůbec – patří sem etapa T6 (platí pro všechen nábytek): `IfcSanitaryTerminal` /
`IfcFurniture` + typ, tělo **`IfcTriangulatedFaceSet`** (IFC4, už v `roof-window.ts`), kvádry dál jako
dnes u ostatních prvků. Procedurální `IfcRevolvedAreaSolid` / `IfcExtrudedAreaSolid` by šly jen u čisté
rotace bez prohlubně a `IfcBooleanResult` prohlížeče zvládají hůř (`STAV-strechy.md`) – jedna cesta přes
síť je jednodušší a výrobci to dělají stejně.

### 5.5 Jazyk šablon pro AI (náčrt, upřesní etapa)

Nové druhy tvaru dílu v `PartShape` a nové zdroje obrysu v `ContourSrc`:

```json
{ "kind": "revolve", "axis": "z", "angle": 360, "segments": 48, "scale": [1, "D/W"],
  "profile": { "points": [[0, 0], ["R", 0], ["R+8", "H"], ["R-t", "H"], [0, "t"]], "bulges": [0, 0.3, 0.6, 0, 0] } }

{ "kind": "loft", "axis": "z",
  "sections": [
    { "at": 0,   "contour": { "roundRect": ["L", "W", "r"] } },
    { "at": "H", "contour": { "roundRect": ["L", "W", "r"] }, "edge": true } ],
  "hollow": {
    "sections": [
      { "at": "H",   "contour": { "roundRect": ["L-2*o", "W-2*o", "r+20"] }, "edge": true },
      { "at": "H-T", "contour": { "superellipse": ["L-2*o-300", "W-2*o-150", 4] }, "shift": [-80, 0] } ],
    "bottomFillet": 60 },
  "rimFillet": 15 }
```

Obrysové funkce: `roundRect [š, h, r]`, `ellipse [š, h]`, `superellipse [š, h, n]` (n = 2 elipsa, 4–6
„polštář“ typický pro umyvadla), `dShape [š, h, záda]` (rovná záda + půlelipsa – WC, závěsná umyvadla),
`offset { contour, by }` (rohová vana), dnešní body s oblouky a `$sheet`. `itemTemplate.evaluate` hlásí
chyby s cestou („parts[0].shape.hollow.sections[1]: vnitřní obrys přesahuje vnější o 12 mm“), `flex` ověří
uzavřenost a tloušťku stěny v celém rozsahu měr. Krok scénáře AI: „závěsné umyvadlo 600 × 450“.

### 5.6 Formát dat

Každá etapa s novým druhem tvaru přidá volitelná pole do vlastní šablony → `SCHEMA_VERSION` +1 v jednom
commitu (vývojová fáze, bez migrací). Kód je za přepínačem `?flags=tvary3d`; změna formátu a nový výchozí
vzhled vestavěných předmětů (T5) přepínač neschová → T5 jde do náhledu `nahledy/tvary3d-zp`.

## 6. Ovládání pro člověka

Kde se modeluje: v **editoru šablony** (PS6: strom dílů, vlastnosti, 3D náhled) – nový díl má druh
„Rotace“, „Přechod“, „Přechod s prohlubní“. Obrysy a profil:

1. **Obrysovou funkcí** se zadanými mírami (seznam + pole, míry jako vzorce) – nejčastější případ, nic se
   nekreslí.
2. **Kreslením v Editoru 2D** (PS7 „obrys dílu v Editoru 2D“): blok účelu „Obrys dílu“ se všemi pomůckami
   standardu ručního kreslení (`docs/standard-rucni-kresleni.md`: zaoblit, odsadit, oblouk, zrcadlit,
   oříznout). U rotace je osa svislá čára bloku; u přechodu má každý obrys výšku. Postup jako Revit
   Revolve / Blend a GDL REVOLVE / RULED: nakreslit → „Rotovat“ / „Přechod“.
3. **Přes AI**: popis + míry („závěsné WC, vyložení 530, sedátko 400 nad podlahou“) → šablona z obrysových
   funkcí → `evaluate` → `create` (geometrie ručně, konstrukce a vzhled promptem – směr AI v programu).

Parametry tahem: úchopy měr v 3D náhledu a kóty v pohledech (PS7) – tah mění míru, ne geometrii. Vzhled
editoru navrhne Fable maketou podle principů Arditu (před etapou si vyžádat screenshot, viz paměť).

## 7. Etapy a odhad

Každá etapa je funkce (~1 den) s akceptačním listem, testem, krokem scénáře AI, nápovědou a ukázkou.

| Etapa | Obsah | Výsledek | Dny |
|---|---|---|---|
| **T1 Síť v jádru** | typ síťového dílu, 3D, řez (rovina × síť), pohled (silueta + vyznačené hrany), mezipaměť, limit trojúhelníků | zkušební díl „koule“ v řezu a pohledu | 1 |
| **T2 Rotace** | `revolve` (body s oblouky / profil knihovny, úhel, dílky, měřítko kolmo), `tube` po dráze | kulaté a oválné umyvadlo na desku, sifon | 1 |
| **T3 Přechod** | `loft` 2–8 obrysů, různé počty bodů, obrysové funkce, odsazení, zaoblení okraje | tělo WC, sedátko, mýdlenka | 1 |
| **T4 Prohlubeň** | `hollow` (vnitřní obrysy, dno, zaoblení dna, posun dna), kontrola tloušťky stěny | vana, závěsné umyvadlo, mísa WC, dřez | 1 |
| **T5 Zařizovací předměty** | vestavěné šablony v jazyku šablon místo kvádrů: vana obdélníková, umyvadlo závěsné, umyvadlo na desku, WC závěsné, WC kombi; ukázková koupelna | **náhled ke schválení vzhledu** | 1,5 |
| **T6 IFC předmětů** | všechny předměty do IFC (třída podle funkce, typ, síť / kvádry, materiály) | vana a WC v prohlížeči IFC | 1 |
| PS6 + PS7 (v plánu) | editor šablony, kóty měr, obrys dílu v Editoru 2D | ruční modelování | 2,5 |
| **T7 Nové díly v editoru** | druhy Rotace / Přechod / Prohlubeň v PS6, obrysy z bloků Editoru 2D | umyvadlo nakreslené rukou | 0,5–1 |
| **B Odečtení a zjemnění** | manifold-3d, `SolidKernel`, díl „odečíst“ v předmětu, `smooth` dílu, kontrola uzavřenosti | otvor pro baterii, přepad, oblé organické tvary | 2 |
| **P5 Import GLB** (v plánu) | GLTFLoader v aplikaci, síť v projektu, díl `mesh`, obrys shora, řez přes T1, kontrola uzavřenosti; OBJ +0,25 dne; FBX ne (uzavřený formát, 3ds Max exportuje glTF) | katalogový výrobek | 1–1,5 |

**Součty:** fáze A (T1–T5) **5,5 dne**; s IFC **6,5**; ruční modelování +0,5–1 (nad 2,5 dne PS6/PS7 už
v plánu); fáze B +2; import +1–1,5. Nejvíc hned dá **T1–T4 (4 dny)**: od té chvíle AI postaví vanu,
umyvadlo i WC v dobré podobě, vestavěné šablony (T5) jsou pak jen data.

### 7.1 Rizika

| Riziko | Opatření |
|---|---|
| Pohled ze sítě bez skrytých čar bude místy chudší než u výrobce | vyznačené hrany v šabloně (jako maska hran GDL); HLR až kdyby nestačilo |
| Přechod se při divných obrysech zkroutí nebo protne | vzorkování podle úhlu u funkcí, začátek na ose souměrnosti, `evaluate` / `flex` hlásí protnutí a tloušťku |
| Výkon u mnoha kusů | síť jednou na typ a míry; limit trojúhelníků |
| Importované sítě z Maxu nebývají uzavřené → řez nejde | kontrola uzavřenosti; neuzavřená síť = jen pohled a 3D, v řezu obálka + upozornění |
| WASM ve fázi B (asynchronní start, Worker, CI) | rozhraní `SolidKernel`, bez knihovny předmět bez odečtení, ne pád; záloha JSCAD |
| Velikost souborů (základ 33) | nové soubory po operacích (`item-template/shapes-revolve.ts`, `-loft.ts`, `section/mesh-cut.ts`) |

## 8. Rozhodl Code (k potvrzení)

1. **Fáze A bez nové knihovny** – rotace, přechod a prohlubeň vlastním kódem, uzavřené z konstrukce;
   booleovské operace až fáze B (manifold-3d).
2. **Síť trojúhelníků** jako nová reprezentace dílu vedle konvexních hranolů; síť se neukládá, počítá se
   z měr (základ 4), mezipaměť podle typu a měr.
3. **Zaoblení keramiky** = oblouky v profilu, zaoblené rohy obrysu, parametry „zaoblení okraje“ a „zaoblení
   dna“; obecné zaoblení hran 3D se nedělá (fáze B jen „zjemnit“ přes `smoothOut`).
4. **Skořepina** = prohlubeň nebo profil s tloušťkou; obecná skořepina se nedělá.
5. **Řez přesný** (rovina × síť), **pohled = silueta + vyznačené hrany**, zakrývání podle hloubky; bez HLR.
6. Jeden díl = jedna prohlubeň; dvojdřez = dva díly (překrytí sjednotí řez ve 2D).
7. **Půdorys zůstává značkou** (Z3); 3D se do půdorysu nepromítá.
8. **IFC přes `IfcTriangulatedFaceSet`**, ne procedurální tělesa ani `IfcBooleanResult`.
9. **Vestavěné zařizovací předměty se přepíší do jazyka šablon** (jeden mechanismus; AI i uživatel je
   zkopírují a upraví) a nahradí kvádry v `sanitary.ts`; změna vzhledu → náhled.
10. **Rohová a tvarová vana / umyvadlo**: obrys z Editoru 2D nebo PDF, vnitřek odsazením; parametrická jen
    výška, hloubka a okraj.
11. Výchozí hustota: kruh 48 dílků, přechod 64 bodů; limit 20 000 trojúhelníků na kus; nastavitelné.
12. Import: glTF / GLB (P5 beze změny), OBJ jako doplněk, FBX ne.
13. Pro fázi B **manifold-3d** (Apache-2.0); opencascade.js ne (velikost, LGPL), three-bvh-csg ne
    (závislost na three.js, neuzavřený výsledek).

## 9. Otázka pro uživatele

**Stačí pro začátek předměty v podrobnosti katalogových BIM objektů bez otvorů (tvar keramiky, mísa,
zaoblení – fáze A, 5,5 dne), nebo chcete hned i odečítání těles jako Void v Revitu – otvor pro baterii,
přepad, výřezy uvnitř předmětu (fáze B, +2 dny)?**

Doporučení Code: nejdřív fáze A, fázi B až podle toho, co bude po T5 chybět.

**Odpověď uživatele 2026-12-21:** „3D modelování i s odečítáním, ale až bude kompletní nábytek.“ → fáze A i B
jsou schváleny; start po dokončení nábytku.

## 10. Zdroje

- Graphisoft, GDL Reference Guide (Archicad 27): https://help.graphisoft.com/AC/27/INT/GDL.pdf
- Graphisoft, GDL – tvary z lomené čáry (REVOLVE, RULED, SWEEP, TUBE): https://gdl.graphisoft.com/?p=848
- Autodesk, Create a Swept Blend: https://help.autodesk.com/cloudhelp/2018/ENU/Revit-Model/files/GUID-324EA574-D601-4D41-AB9B-D32B8C73FE1C.htm
- Arkance, Revit 2023 – Family Geometry (pět tvarů a voidy): https://ukcommunity.arkance.world/hc/en-us/articles/21566278357906-Revit-2023-Family-Geometry
- Geberit, BIM obsah pro Revit: https://geberit-global.com/sanitary-piping-systems/planning-installation/bim-content/bim-downloadpage
- NBS Source, BIM objekty zařizovacích předmětů: https://source.thenbs.com/category/bim/plumbing-fixtures-and-accessories/plumbing-fixtures/washbasins-sinks-and-troughs/pRtWtz58LGpdhvpGxJHQze
- manifold-3d (npm, Apache-2.0): https://www.npmjs.com/package/manifold-3d; zdroj: https://github.com/elalish/manifold
- opencascade.js, velikost souborů: https://ocjs.org/docs/getting-started/file-size
- three-bvh-csg: https://github.com/gkjohnson/three-bvh-csg
- JSCAD: https://github.com/jscad/OpenJSCAD.org
- buildingSMART IFC 4.3: https://ifc43-docs.standards.buildingsmart.org/IFC/RELEASE/IFC4x3/HTML/lexical/IfcTriangulatedFaceSet.htm,
  https://ifc43-docs.standards.buildingsmart.org/IFC/RELEASE/IFC4x3/HTML/lexical/IfcRevolvedAreaSolid.htm
