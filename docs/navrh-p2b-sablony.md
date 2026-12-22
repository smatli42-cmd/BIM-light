# Návrh P2b – vlastní parametrické šablony volného nábytku

Stav: **schváleno** uživatelem 2026-12-18 („Schvaluji, sdílení“); Rozhodl Code 1–15 potvrzené. Pojetí rozhodnuté v
`docs/navrh-volny-nabytek.md` kap. 4.10 (uživatel 2026-12-12) zde rozpracováno do dat, příkazů a etap.
Stav práce: `docs/STAV-p2b.md`.
Jednotný předmět (model + uložení + funkce, mění PS2–PS8): `docs/navrh-jednotny-predmet.md`.

## 0. Zadání a jedna věta

Uživatel (a hlavně AI) si složí **vlastní parametrický kus nábytku** – obdobu rodiny v Revitu bez kreslení
referenčních rovin myší: **míry** (pojmenované parametry s rozsahem), **vztahy** (vzorce), **díly** (kvádr,
zaoblený kvádr, válec, vytažený profil) s polohou a rozměrem ze vzorců a rolí materiálu. Šablona je **data**
v projektu, přenositelná; vestavěné šablony P1 / P2 zůstávají.

**Doporučení v jedné větě:** šablona je JSON, který AI sestaví z popisu / fotky / výkresu, jádro ho
**ověří vyzkoušením rozsahů** (flex) a předvede náhledem; uživatel jen ladí čísla měr – ruční editor umí
totéž přes stejné příkazy, ale je druhá cesta.

Priorita od 2026-12-18: nábytek a jeho tvorba přes AI (MCP). Dlouhodobý cíl: fotka ruční skici → AI →
model. P2b je pro to „cílový formát“: AI nekreslí čáry, ale skládá míry, vzorce a díly.

## 1. Průzkum praxe (krátce, s odkazy)

### 1.1 Revit – rodiny

- **Postup:** referenční roviny → kóty → parametry na kótách → geometrie přichycená k rovinám →
  „flexování“ (zkouška, že se rodina při změně čísel chová správně). Autodesk radí stavět po jednom dílu
  a flexovat průběžně; přeurčení vazeb (over-constraint) dělá rodinu křehkou.
  [Autodesk – Understanding Revit Families](https://www.autodesk.com/blogs/aec/2018/08/27/understanding-revit-families/),
  [Novedge – constraints and flexing](https://novedge.com/blogs/design-news/revit-tip-troubleshooting-revit-family-constraints-and-flexing-issues)
- **Vzorce:** `+ − * /`, `IF(podmínka, a, b)`, jen `<`, `>`, `=` a `AND / OR / NOT`; Autodesk radí
  podmínek málo, jinak rodina zpomalí a špatně se ladí.
  [Revit – Conditional Statements](https://help.autodesk.com/cloudhelp/2023/ENU/Revit-Model/files/GUID-A0FA7A2C-9C1D-40F3-A808-73CD0A4A3F20.htm),
  [Revit – Formulas](https://help.autodesk.com/cloudhelp/2015/ENU/Revit-Model/files/GUID-BA812528-8000-44A5-B53F-137B3F642107.htm)
- **Katalog typů:** textová tabulka velikostí; při načtení si uživatel vybere jen typy, které chce.
  [Revit – Type Catalogs](https://help.autodesk.com/cloudhelp/2024/ENU/Revit-Customize/files/GUID-FFA71D72-D4C5-416D-BF65-1757657C3CE9.htm),
  [Revit – Load from Type Catalog](https://help.autodesk.com/cloudhelp/2023/ENU/Revit-Model/files/GUID-5DB0797C-B0CA-4C3F-B72A-84176738AEC5.htm)
- **Kresba:** viditelnost geometrie podle podrobnosti (hrubá / střední / jemná) a podle pohledu
  (půdorys / pohled); v půdorysu se často kreslí symbolické čáry místo řezu těles.
- **Výkaz:** parametry rodiny a typu jsou sloupce výkazu (název rodiny, typ, šířka…).

### 1.2 Archicad – GDL

- Objekt je program ve skriptovém jazyce GDL (skripty hlavní, 2D, 3D, parametry, rozhraní). Mocné, ale
  architekt ho sám většinou nepíše – knihovní objekty dělá specialista.
  [Archicad – GDL Object Editor](https://help.graphisoft.com/AC/26/INT/_AC26_Help/140_UserInterfaceDialogBoxes/140_UserInterfaceDialogBoxes-54.htm)
- 2D kresba se mění s měřítkem (`GLOB_SCALE`) a s „podrobností 2D“ (zjednodušená / podrobná).
  [GDL – Scale sensitivity](https://gdl.graphisoft.com/gdl-basics/scale-sensitivity/),
  [Archicad – 2D Detail level](https://help.graphisoft.com/AC/17/INT/AC17Help/03_Virtual_Building/03_Virtual_Building-340.htm)
- Častá potíž: ručně nakreslený 2D symbol se nepřizpůsobí změně šířky – musí se psát skriptem.
  [Graphisoft Community](https://community.graphisoft.com/t5/Libraries-objects/2D-Symbol-Insertion-Point-using-GDL-scripting/m-p/254771/highlight/true)

### 1.3 SketchUp – dynamické komponenty

- Atributy a vzorce jako v tabulce (`LenX`, `CURRENT("LenX")`), funkce `SMALLEST / LARGEST` k omezení
  rozsahu, `NEAREST` k přichycení na řadu velikostí, kopie dílů (`Copies`).
  [SketchUp – Supported Functions](https://help.sketchup.com/sketchup/dynamic-component-supported-functions)
- Potíže z praxe: nástroj Měřítko rozbije parametry (lepší vlastní atributy šířka / hloubka / výška),
  nulové rozměry rozbijí výpočet, vzorce se špatně ladí.
  [SketchUp Forum – stable setup, pitfalls](https://forums.sketchup.com/t/parametric-sketchup-dynamic-component-stable-setup-common-pitfalls-and-solutions/345817)

### 1.4 Vectorworks

- **Hybridní symbol:** 3D tělesa + zvlášť 2D kresba pro půdorys (Top/Plan), případně další 2D pro pohledy.
  [Vectorworks – Hybrid symbols](https://blog.vectorworks.net/store-and-convey-multiple-representations-with-hybrid-symbols)
- Ručně nakreslené 2D části parametrického objektu se **nepřizpůsobí** změně parametrů.
  [Vectorworks 2025 – 2D components](https://app-help.vectorworks.net/2025/eng/VW2025_Guide/Symbols/Creating_2D_components_for_symbol%20definitions_and_plug-in.htm)
- Marionette: vizuální skript z uzlů → „styl objektu“ s parametry.
  [Vectorworks 2025 – Marionette](https://app-help.vectorworks.net/2025/eng/VW2025_Guide/Marionette/Saving_and_exporting_Marionette_networks.htm)

### 1.5 Co z toho plyne pro BIM-light

| Co architekt u vlastního kusu potřebuje | Co ho v praxi zdržuje | Jak to řešíme |
|---|---|---|
| 3–8 měr, které opravdu mění (šířka, výška sedu, počet polic) | kreslení rovin, zamykání, přeurčené vazby | žádné roviny – poloha dílu je vzorec |
| poznat, že se kus „neláme“ | ruční flexování | **automatická zkouška rozsahů** (min / výchozí / max každé míry) |
| řadu velikostí (katalog) | tabulka typů zvlášť | typy = pojmenované sady měr (už máme `itemType`) |
| půdorys ve 3 podrobnostech, který se natahuje | ručně kreslený 2D symbol se nemění (GDL, Vectorworks) | půdorys **odvozený z dílů** + volitelný vlastní symbol, který se natahuje (P2) |
| výkaz s názvem a rozměry | jen co rodina výslovně publikuje | šablona, typ, míry a obálka jdou do výkazu automaticky |
| aby to nedělal „specialista na GDL“ | učit se jazyk | jazyk jen pro vzorce (jako Excel); celou šablonu sestaví AI |

## 2. Pojetí: AI je hlavní cesta

1. Uživatel řekne / ukáže: „konferenční stolek 1200 × 600, deska 40 mm s polodrážkou, 4 nohy 50 × 50,
   police 150 nad zemí“, nebo pošle fotku, skicu, výkres PDF.
2. AI si vyžádá popis jazyka, tvarů a vzorovou šablonu (`itemTemplate.language`), případně podobnou
   vlastní šablonu projektu (`itemTemplate.get`) k úpravě.
3. AI složí definici a pošle ji **na zkoušku** `itemTemplate.evaluate` (nic neuloží): vrátí míry, díly
   s čísly, obálku, chyby s cestou (`parts[3].dz: neznámá míra „vyska_desky“`).
4. `itemTemplate.flex` vyzkouší rozsahy; AI opraví, co se láme (záporný rozměr, díl mimo obálku,
   neplatná kontrola). Nejvýš tři kola, pak předá stav uživateli (jako u schodiště).
5. V `ai_batch` založí šablonu (`itemTemplate.create`), typ a vloží kus (`item.place`); `app_capture` /
   `drawing_render` ukáže 3D, půdorys a pohled.
6. Uživatel ladí čísla měr na kusu (vlastnosti) nebo slovy („nohy tenčí, 40“). Změna šablony = příkaz.

**Z výkresu PDF** (`docs/navrh-pdf-podklad.md`): `pdf_dims` (plán PM2+) dá změřené míry → výchozí hodnoty
a rozsahy; obrys desky / boku z `pdf_outlines` jde přes odkaz `{ "$sheet": "<listId>/<obrysId>" }` přímo
do dílu „vytažený profil“ v režimu **natažení** (obrys se při změně míry natáhne, viz 4.3). AI tak tvar
nepřepisuje po bodech. **Skica později** dává stejný formát listu (vektorizace s jistotou, měřítko jen
z kót) – šablona se na ni napojí beze změny.

**Fotka:** AI odhadne díly a poměry, rozměry si vyžádá od uživatele (nebo použije ergonomické výchozí hodnoty
z `navrh-volny-nabytek.md` 2.3) – z fotky se míry nevymýšlejí.

## 3. Návaznost: co se sdílí a co ne

| Oblast | Sdílí se | Nesdílí se / proč |
|---|---|---|
| **Vestavěné šablony** `item/templates` | rozhraní `ItemTemplate` (`params`, `check`, `build`) – vlastní šablona se na něj **přeloží adaptérem**, takže vkládání, kresba, 3D, řezy, symbol typu (P2) a AI fungují jednou cestou | vestavěné zůstávají kódem; převod do dat je volitelný a pozdější |
| **Profily** `model.profiles` (atyp A3) | díl „vytažený profil“ bere profil z knihovny (parametrický `rect / round / tube / rhs…` i kreslený); díl „profil po dráze“ (noha, rám) používá výpočet `profilePartSolids` z atypu – **jen importem, beze změny** `cabinet/` | knihovna profilů ani jejich editor se nezdvojují |
| **Plocha kreslení** (Editor 2D, standard ručního kreslení) | obrys vytaženého dílu se kreslí stejnou plochou jako profil (účel Profil) | žádný druhý kreslicí nástroj |
| **Materiály a role** | role materiálu jako P1 (`seat`, `frame`, `top`…), materiál určuje typ | – |
| **Řezy a pohledy** | tělesa → konvexní kusy → `convexCut` / `convexProjection` (P2), šrafa podle materiálu | – |
| **Rozklad na konvexní kusy** | `convexOf` / `platePieces` z `cutout/plate.ts` pro nekonvexní obrysy | – |
| **Řídicí kóty atypu** (A1) | myšlenka „číslo v náhledu = míra, klik = změna“ | atyp mění rozměry dílců skříně, šablona míry – jiná data |
| **Atyp stůl A4 / skříně** | – | **výroba** (dílce, hrany, kování, výpis dílců) zůstává atypu; šablona je **rychlé zařízení** bez výroby (navrh-atyp-nabytek-2, Rozhodl Code 9) |
| **Knihovna „Moje atypy“** (A5) | stejný mechanismus uložení do knihovny programu, až vznikne: přibude druh „šablona“ | do té doby export / import souboru JSON |
| **Základ 21** (typ = kopie s odkazem na knihovnu) | šablona nese `source: LibraryRef` jako profily | – |

Hranice atyp × šablona jednou větou: **když se má kus vyrábět (dílce, výpis), je to atyp; když se má jen
zařídit a ukázat, je to šablona.** Přechod šablona → atyp není v P2b.

## 4. Data

### 4.1 Tvar šablony

Nová kolekce modelu `itemTemplates: Record<Id, CustomTemplate>` (formát dat → `SCHEMA_VERSION` +1, ve
vývojové fázi bez migrace). Typ odkazuje `source: { custom: <id> }` (vedle dnešního `{ template }`).

```ts
CustomTemplate {
  id, name,                 // „Konferenční stolek s policí“
  markPrefix,               // značka kusů, např. „ST“
  ifcPredefined,            // IfcFurniture… (jako vestavěné)
  kind?, description?,      // druh (sedací, stolový…) a popis pro AI a výkaz
  params:  ParamDef[],      // míry
  derived: { key, label?, formula }[],   // vztahy (odvozené míry, jen čtení)
  checks:  { formula, message }[],       // kontroly („police pod deskou“)
  roles:   { key, label }[],             // role materiálu
  parts:   PartDef[],                    // díly
  plan?:   PlanRules,                    // volby půdorysu (4.5)
  grips?:  { width?, depth?, height? },  // která míra se mění úchopem / natažením kusu
  source?: LibraryRef                    // základ 21
}
ParamDef { key, label, unit: 'mm' | 'ks' | '°' | 'ano/ne', default, min?, max?, options?, step? }
```

- **Míra** (`ParamDef`): `key` je jméno ve vzorcích – písmena včetně českých, číslice, podtržítko, bez
  mezer (`výška_sedu`, `pocet_polic`). `label` je text ve vlastnostech. `step` = přichycení na řadu
  (obdoba `NEAREST`), např. 10 mm.
- **Parametry jsou u kusu** (rozhodnutí 2026-12-12 platí): typ dává výchozí sadu měr a materiály rolí;
  typy jedné šablony = katalog velikostí (obdoba katalogu typů v Revitu).
- **Obálka** (šířka × hloubka × výška kusu pro rámeček výběru, natažení symbolu, info a výkaz) se
  **spočítá z dílů** – žádná povinná míra `width`. `grips` jen říká, kterou míru úchop mění.

### 4.2 Díl

```ts
PartDef {
  id, name, role,                   // role materiálu
  shape: Box | RoundedBox | Cylinder | Extrusion | PathProfile,
  x, y, z,  dx, dy, dz,             // vzorce (text) nebo čísla; osy jako ItemBox v P1
  when?,                            // vzorec ano/ne – díl jen někdy (obdoba Visible v Revitu)
  repeat?: { count, dx?, dy?, dz? },// kopie; ve vzorcích dílu je k dispozici index i (0…count−1)
  mirror?: 'x' | 'y',               // přidat zrcadlovou kopii podle osy kusu
  plan?:   { show?: 'auto'|'outline'|'hidden'|'none', from?: 'medium'|'fine' }
}
Box         { kind: 'box' }
RoundedBox  { kind: 'roundedBox', r }          // zaoblené svislé hrany (polštář, deska) – r vzorec
Cylinder    { kind: 'cylinder', axis: 'x'|'y'|'z' }   // průměr = menší z rozměrů kolmo k ose
Extrusion   { kind: 'extrusion', axis, contour: ContourSrc, fit: 'stretch'|'exact' }
PathProfile { kind: 'pathProfile', profileId, path: [{x,y,z}…] }  // noha / rám z profilu po dráze
ContourSrc  = { profileId } | { points: [[vzorec, vzorec]…], bulges? } | { $sheet } (jen při zápisu AI)
```

- Osy jako u `ItemBox` v P1: `x` podél šířky od levé hrany, `y` od zadní hrany dopředu, `z` od podlahy.
- **Vytažený profil** `fit: 'stretch'` natáhne obrys do obdélníku `dx × dz` (bok křesla, deska atypického
  tvaru z PDF); `fit: 'exact'` drží skutečný tvar (madlo, lišta). Body obrysu mohou být vzorce
  (`[šířka/2, 0]`) – pak se natahovat nemusí.
- **Profil po dráze** = noha, rám, podnož z profilu knihovny (A3); dráha jsou body se vzorci.
- **Natočení dílu** (šikmé opěradlo, rozkročené nohy) je až po P2b – první verze jen osové díly; šikmé
  opěradlo jde přiblížit vytaženým bokem.

### 4.3 Příklad (vymyšlený)

```json
{ "name": "Konferenční stolek s policí", "markPrefix": "ST",
  "params": [
    { "key": "šířka", "label": "Šířka", "unit": "mm", "default": 1200, "min": 600, "max": 2000, "step": 10 },
    { "key": "hloubka", "label": "Hloubka", "unit": "mm", "default": 600, "min": 400, "max": 1000 },
    { "key": "výška", "label": "Výška", "unit": "mm", "default": 420, "min": 300, "max": 600 },
    { "key": "deska", "label": "Tloušťka desky", "unit": "mm", "default": 40, "min": 18, "max": 60 },
    { "key": "noha", "label": "Průřez nohy", "unit": "mm", "default": 50, "min": 30, "max": 80 },
    { "key": "police", "label": "Police", "unit": "ano/ne", "default": 1 } ],
  "derived": [ { "key": "z_police", "formula": "150" } ],
  "checks": [ { "formula": "z_police + 2*deska < výška", "message": "Police musí být pod deskou." } ],
  "roles": [ { "key": "top", "label": "Deska" }, { "key": "frame", "label": "Nohy" } ],
  "parts": [
    { "id": "d", "name": "Deska", "role": "top", "shape": { "kind": "roundedBox", "r": "10" },
      "x": "0", "y": "0", "z": "výška - deska", "dx": "šířka", "dy": "hloubka", "dz": "deska" },
    { "id": "n", "name": "Noha", "role": "frame", "shape": { "kind": "box" }, "mirror": "x",
      "repeat": { "count": 2, "dy": "hloubka - noha" },
      "x": "30", "y": "0", "z": "0", "dx": "noha", "dy": "noha", "dz": "výška - deska" },
    { "id": "p", "name": "Police", "role": "top", "shape": { "kind": "box" }, "when": "police",
      "x": "30 + noha", "y": "noha", "z": "z_police",
      "dx": "šířka - 2*(30 + noha)", "dy": "hloubka - 2*noha", "dz": "deska / 2" } ] }
```

### 4.4 Co se děje při změně šablony

Změna šablony je příkaz s Undo (základ 6) a **přepočítá všechny kusy** (jako načtení rodiny v Revitu):
nová míra → výchozí hodnota; zrušená míra → z kusu zmizí; hodnota mimo nový rozsah → oříznuta na rozsah
a **nahlášena** ve `findings` (kus, míra, stará → nová). Kus, který po změně neprojde kontrolou, zůstane
se starými tělesy a nese chybu (jako dnes neplatné parametry) – nic se tiše nesmaže.

### 4.5 Půdorys (pravidla, ne kresba)

`PlanRules` je výchozí; každý díl smí mít `plan.show`:

- **hrubá:** obrys sjednocení půdorysných průmětů dílů (kruh zůstane kruhem), jedna čára obrysu;
- **střední:** viditelné hrany dílů shora; díl schovaný pod vyšším dílem se nekreslí (`auto`);
- **jemná:** jako střední + schované díly čárkovaně (`hidden`), např. nohy pod deskou;
- `show: 'none'` díl v půdorysu vůbec (drobnosti), `from: 'fine'` až od jemné.

Pero, typ čáry a barva vždy z funkce grafiky (základy 11, 32) – generátor nese jen roli čáry
(`outline / inner / hidden` jako P1). Vlastní symbol typu (P2, `itemType.setSymbol`) dál přebíjí
vygenerovaný půdorys a natahuje se podle obálky.

## 5. Vzorce bez `eval`

`eval` = spuštění libovolného textu jako programu; u dat z cizího souboru nebo od AI nebezpečné, proto ne.

### 5.1 Jazyk

- Čísla s desetinnou tečkou, jména měr, `+ − * / ( )`, `^` mocnina, unární minus.
- Porovnání `< <= > >= = <>`, logika `a`, `nebo`, `ne` i anglicky `and / or / not` (AI píše anglicky
  častěji; obojí platí). Ano/ne = 1/0.
- Funkce: `if(podmínka, a, b)`, `min`, `max`, `clamp(x, od, do)`, `round`, `floor`, `ceil`,
  `roundTo(x, krok)`, `abs`, `sqrt`, `sin / cos / tan / atan` ve **stupních**, `pi`.
- V díle s `repeat` je navíc `i` (pořadí kopie) a `n` (počet kopií).
- Žádné řetězce kromě hodnot `options` (`typ = "kulatý"`), žádné proměnné, cykly ani volání ven.

### 5.2 Vyhodnocení

1. **Rozklad** (tokenizer → strom výrazu): vlastní malý parser s přednostmi operátorů (Pratt parser =
   jednoduchá metoda, jak správně číst `a + b * c`). Strom se uloží do mezipaměti podle textu vzorce.
2. **Pořadí:** odvozené míry se seřadí podle závislostí; kruh (`a = b + 1`, `b = a − 1`) = chyba
   s výpisem kruhu.
3. **Výpočet** procházením stromu; dělení nulou, `sqrt` záporného čísla, výsledek `NaN` nebo nekonečno =
   **chyba dílu**, ne pád programu.
4. **Limity:** vzorec ≤ 500 znaků, hloubka stromu ≤ 32, díly ≤ 200, `repeat` ≤ 100, celkem těles ≤ 500,
   míry ≤ 60. Překročení = česká chyba.
5. **Chyby česky s cestou:** `parts[2].dx: neznámá míra „šířkaa“ – myslel jste „šířka“?` (návrh podle
   podobnosti jmen pomůže AI i člověku).

### 5.3 Zkouška rozsahů (flex)

`itemTemplate.flex` dosadí pro každou míru **min, výchozí a max** (ostatní výchozí) a navíc všechny
míry najednou na min a na max. Hlásí: záporný nebo nulový rozměr dílu, díl pod podlahou (`z < 0`), nesplněnou kontrolu, chybu vzorce. Výsledek je tabulka „míra × hodnota → v pořádku / co se
láme“. Je to automatické flexování z Revitu – AI ho volá vždy před uložením, editor má tlačítko
„Zkouška rozsahů“.

## 6. Příkazy a dotazy (AI i ruční editor stejnou cestou)

### 6.1 Příkazy (registr, JSON, Undo; základy 6, 15)

| Příkaz | Co dělá |
|---|---|
| `itemTemplate.create { definition }` | ověří (rozklad, pořadí, flex na výchozích) a založí šablonu; vrátí id a nálezy flexu |
| `itemTemplate.update { id, definition }` | nahradí celou definici; přepočet kusů (4.4) |
| `itemTemplate.setParam / removeParam { id, param }` | míra |
| `itemTemplate.setFormula { id, path, formula }` | jeden vzorec (`parts.n.dz`, `derived.z_police`) |
| `itemTemplate.setPart / removePart { id, part }` | díl |
| `itemTemplate.duplicate { id, name? }` | kopie („Název (2)“) |
| `itemTemplate.rename { id, name }` | přejmenování |
| `itemTemplate.delete { id }` | jen nepoužitá (jako profily); jinak česká chyba se seznamem typů |
| `item.place { template, … }` | beze změny; `template` smí být i id vlastní šablony – založí / najde typ |

Velká změna od AI jde jedním `update` v `ai_batch` (jeden krok Zpět „AI: …“); drobné příkazy slouží
editoru a ladění slovy.

### 6.2 Dotazy (`queries/`, `defineQuery`)

| Dotaz | Co vrátí |
|---|---|
| `item.templates` | vestavěné **i vlastní** šablony s mírami a rozsahy (rozšíření dnešního) |
| `itemTemplate.get { id }` | celá definice vlastní šablony |
| `itemTemplate.evaluate { definition \| id, params? }` | na zkoušku: hodnoty měr, díly s čísly, obálka, chyby s cestou; nic neuloží |
| `itemTemplate.flex { definition \| id }` | tabulka zkoušky rozsahů (5.3) |
| `itemTemplate.language` | stručný popis jazyka vzorců, tvarů dílů, os a limitů + jeden příklad (pro AI) |
| `itemTemplate.usage { id }` | typy a kusy, které šablonu používají |

### 6.3 MCP

Žádné nové speciální nástroje – stačí `command_find` / `command_run`, `ai_batch`, `app_capture`,
`drawing_render` (náhled bez programu). Do pokynů AI (`instructions.ts`) přibude odstavec „Vlastní kus
nábytku“: language → evaluate → flex → create v ai_batch → place → capture; nejvýš tři kola oprav.
Odkaz `$sheet` v obrysu dílu dosadí most stejně jako jinde (PDF podklad 4.4) – změna mostu je mimo
`packages/mcp/src/pdf/` (jen dosazení v obecné cestě zápisu, pokud už tam není).

## 7. Editor šablony (druhá cesta)

Okno „Šablona předmětu“ (otevře se z typu předmětu: **Upravit šablonu**, nebo z knihovny šablon):

```
┌ Šablona: Konferenční stolek s policí ─────────────────────────────── [Zkouška rozsahů] [Hotovo] ┐
│ Strom            │  Náhled: [Půdorys] [Zepředu] [Z boku] [3D]          │ Vlastnosti         │
│ ▾ Míry           │                                                      │ Díl: Police        │
│    Šířka   1200  │      ├────────── šířka = 1200 ──────────┤            │ Tvar: kvádr        │
│    Hloubka  600  │      ┌──────────────────────────────────┐ ┬          │ Role: Deska        │
│    …             │      │                                  │ výška      │ x  30 + noha  = 80 │
│ ▾ Vztahy         │      └┬──┬────────────────────────┬──┬─┘ │ = 420     │ z  z_police  = 150 │
│ ▾ Kontroly       │       │  │════════ police ════════│  │   ┴          │ dz deska / 2 = 20  │
│ ▾ Role           │                                                      │ Kdy: police        │
│ ▾ Díly (3)       │                                                      │                    │
└──────────────────┴──────────────────────────────────────────────────────┴────────────────────┘
```

- **Strom** vlevo: Míry, Vztahy, Kontroly, Role, Díly; přidat / smazat / přesunout.
- **Náhled** z těles (stejná kresba jako ve výkresu) s **kótami měr**; klik na číslo kóty = změna
  hodnoty míry na zkoušku (flexování rukou); vybraný díl zvýrazněný.
- **Vlastnosti** vpravo: pole vzorců s vypočtenou hodnotou za `=`; chyba červeně s českou zprávou.
  Nabídky otevírá levý klik (pravidlo programu).
- **Obrys vytaženého dílu** se kreslí na existující ploše Editoru 2D (účel Profil, standard ručního
  kreslení) – po návratu se natáhne podle `fit`.
- Každá úprava je příkaz z 6.1 (co jde myší, jde příkazem se stejným výsledkem).
- Grafická podoba okna podle pravidla „Grafika od Fable“: maketa Fable před kódem PS6.

## 8. Kresba ve 3 podrobnostech

| Výstup | Hrubá | Střední | Jemná |
|---|---|---|---|
| **Půdorys** | obrys sjednocení dílů | viditelné hrany dílů shora | + schované díly čárkovaně (nohy pod deskou) |
| **Pohled / řez** | obrys průmětu těles | hrany těles (`convexProjection`) | + zaoblení a dělení dílů |
| **Řez kusem** | jako pohled (nábytek se rovinou řezu neřeže, P1) | | volitelně řez s šrafou materiálu (P2, Rozhodl Code 10) |
| **3D** | tělesa, barva materiálu role | | |

Tělesa: kvádr a zaoblený kvádr jsou konvexní; válec = 24stěnný hranol (počet stěn nastavitelný);
nekonvexní vytažený obrys se rozloží `convexOf`. Tím jdou všechny díly dnešní cestou P2 (`solids.ts`,
`section.ts`) beze změny řezů.

## 9. Výkaz a sdílení

- **Výkaz:** výkaz nábytku (etapa P3 výstupy) zatím neexistuje. P2b připraví pole, která převezme:
  šablona (název), typ, značka, obálka š × h × v, hodnoty všech měr, materiály rolí. Sloupce míry se
  nabídnou podle šablony (obdoba parametrů rodiny ve výkazu Revitu). IFC: `IfcFurniture` +
  sada vlastností „BIM-light šablona“ s mírami – až s P3.
- **V projektu:** šablona je položka knihovny projektu (jako profily, materiály), `source: LibraryRef`
  (základ 21) – kopie s odkazem, ze které knihovny přišla.
- **Mezi projekty:** cestuje se svým typem ve schránce mezi projekty (`clipboard/pack`, „Název (2)“ při
  shodě jména s jiným obsahem), v šablonách projektu a v `project_applyStandards`.
- **Soubor:** export / import jedné šablony jako `.json` (dokud není knihovna programu „Moje …“ z A5);
  import ověří vše jako `create` – cizí soubor nemůže nic spustit (5.2).

## 10. Etapy (~1 den každá, přepínač `?flags=sablony`)

PS2 mění formát dat (`itemTemplates`, `source.custom`) → `SCHEMA_VERSION` +1 v jednom commitu, náhled
`nahledy/sablony` (…/nahled/sablony/). Ostatní etapy za přepínačem. Každá etapa: test ke každému
pravidlu, krok ve scénáři AI, odstavec nápovědy, `?ukazka=sablony`.

| Etapa | Obsah | Akceptační příklady (co má vyjít) | Odhad |
|---|---|---|---|
| **PS1 Jazyk vzorců** | parser, vyhodnocení, pořadí vztahů, limity, české chyby; jen jádro, bez formátu dat | `2 + 3*4` = 14; `if(police, 150, 0)`; kruh `a=b+1, b=a−1` → chyba s kruhem; `šířkaa` → „myslel jste šířka“; dělení nulou → chyba, ne pád; 501 znaků → chyba | 1 den |
| **PS2 Šablona jako data** | `model.itemTemplates`, adaptér na `ItemTemplate`, díly kvádr + zaoblený kvádr, `when`, `repeat`, `mirror`; příkazy create / update / delete / duplicate / rename; dotazy get / evaluate / usage; `item.place` s vlastní šablonou; přepočet kusů (4.4) | stolek z 4.3 vznikne `create` a `item.place` jedním krokem Zpět; změna `šířka` na kusu přepočte 3D; `update`, který zruší míru `police`, ji kusům odebere a nahlásí; smazání použité šablony odmítnuto | 1–1,5 dne |
| **PS3 Tvary a zkouška** | válec, vytažený obrys (`stretch / exact`, body ze vzorců), profil po dráze (import `profilePartSolids`); `itemTemplate.flex` | kulatý stůl s válcovou nohou; bok křesla z obrysu se natáhne s výškou; flex stolku najde, že při `výška = 300` a `z_police = 150` padá kontrola; noha z profilu knihovny `tube` | 1 den |
| **PS4 Kresba** | půdorys z dílů ve 3 podrobnostech (4.5), pohled a řez z těles, vlastní symbol typu dál přebíjí | hrubá = jeden obrys stolku; jemná = nohy pod deskou čárkovaně; kruhová deska = kruh; pohled zepředu ze `drawing_render`; čáry jen přes funkci grafiky (test hlídá) | 1 den |
| **PS5 AI cesta** | `itemTemplate.language`, odstavec v pokynech AI, scénář AI („konferenční stolek s policí z popisu“), `$sheet` v obrysu dílu, nápověda | scénář projde: language → evaluate → flex → create → place → capture v jednom `ai_batch`; obrys z PDF listu přes `$sheet` se vloží přesně; chybný vzorec od AI vrátí cestu a návrh | 1 den |
| **PS6 Editor šablony** (hotovo 2026-12-22) | okno: strom, vlastnosti se vzorci a hodnotami, náhled 4 pohledů, tlačítko Zkouška rozsahů; maketa Fable předem | v editoru se postaví stolek z 4.3 bez klávesnice mimo čísla a vzorce; každá úprava = příkaz (kontrola `ui-commands`); Undo vrátí krok | 1,5 dne |
| **PS7 Kóty a kreslení v editoru** (hotovo 2026-12-22) | kóty měr v náhledu, klik na číslo = změna míry, obrys dílu na ploše Editoru 2D | klik na kótu šířky → 1400 → náhled i kóty se překreslí; obrys boku nakreslený s pomůckami se po návratu natáhne | 1 den |
| **PS8 Sdílení** | export / import `.json`, schránka mezi projekty a šablony projektu, pole pro výkaz | stolek zkopírovaný do jiného projektu přinese šablonu; shoda jména s jiným obsahem → „Název (2)“; import upraveného souboru s `eval` textem ve vzorci → česká chyba | 0,5–1 den |
| **KOV Vlastní madla** (pokyn uživatele 2026-12-19, „Spustit KOV“) | uložení `front` („na čelo“): vlastní šablona kování jako úchytka čela skříně (obdoba vnořené sdílené rodiny kování v Revitu); pravidlo pole čel přijme její typ, poloha jako J5, výpis kování po typu, AI cesta; náhled `nahledy/vlastni-madla` | oblé třmenové madlo z popisu přes AI na dvířkách v 3D, pohledu i řezu; vodorovně / nahoře / od hrany jako madlo J5; řádek kování „Třmen oblý 128 … 3 ks“; smazání použité šablony odmítnuto | 1 den |

**Celkem ~8–9 dní.** Po PS5 je P2b použitelná přes AI (cíl priority); PS6–PS8 doplní ruční cestu
a sdílení. **Pozdější (mimo P2b):** natočení dílu kolem osy (šikmé opěradlo, rozkročené nohy), převod
vestavěných šablon do dat (`fromBuiltin`), sestavy (stůl + židle jako jedna šablona), výkaz nábytku a IFC
(P3), knihovna programu (A5).

## 11. Rozhodl Code (potvrzeno uživatelem 2026-12-18)

1. **Šablona je JSON v modelu** (`itemTemplates`), typ na ni odkazuje `source.custom`; adaptér ji přeloží
   na dnešní `ItemTemplate`, takže vkládání, kresba, 3D, řezy a symbol typu mají jednu cestu.
2. **Žádné referenční roviny ani vazby** – poloha a rozměr dílu jsou vzorce. Odpadá přeurčení vazeb,
   nejčastější potíž rodin Revitu.
3. **Jména měr smí být česky** (`výška_sedu`), bez mezer; logické spojky česky i anglicky.
4. **Obálka kusu se počítá z dílů**; povinné míry šířka / hloubka / výška nejsou, `grips` určí, co mění
   úchop.
5. **Parametry u kusu** (rozhodnutí 2026-12-12); typy jedné šablony = katalog velikostí.
6. **Změna šablony přepočte všechny kusy** a nahlásí oříznuté hodnoty; kus, který neprojde, si ponechá
   tělesa a nese chybu.
7. **Vlastní parser bez `eval`**, s limity (vzorec 500 znaků, 200 dílů, 500 těles) – nastavitelné
   konstantou jádra.
8. **Zkouška rozsahů je povinná při `create`** (na výchozích hodnotách blokuje, na min / max jen hlásí).
9. **Půdorys se odvozuje z dílů** ve 3 podrobnostech; ručně kreslený symbol jen jako přebití v typu
   (P2) – aby se nestalo, co v GDL / Vectorworks (2D se nenatahuje).
10. **Válec = 24stěnný hranol**, počet stěn nastavitelný v šabloně.
11. **Atyp = výroba, šablona = zařízení**; šablona nemá dílce, kování ani výpis dílců.
12. **Profily z knihovny A3 a výpočet dílu po dráze se jen používají** (import), `cabinet/` se nemění.
13. **Natočení dílu až po P2b**; první verze jen díly v osách.
14. **Sdílení:** knihovna projektu + schránka + export JSON; knihovna programu až s A5.
15. Přepínač `?flags=sablony`, náhled `nahledy/sablony` od PS2.

## 12. Rizika

| Riziko | Dopad | Opatření |
|---|---|---|
| AI píše vzorce s chybami / láme rozsahy | kus se rozpadne při změně míry | `evaluate` + povinný `flex`, chyby s cestou a návrhem jména, tři kola oprav |
| Přepočet mnoha kusů po změně šablony zpomalí | prodleva při úpravě | mezipaměť stromů vzorců; přepočet jen kusů dané šablony; limit těles |
| Nekonvexní obrysy (oblouky) vytvoří moc kusů | pomalé řezy | `convexOf` + slučování (`mergeConvex`), limit těles, hlášení |
| Střet s atypem („kde mám dělat stůl?“) | dvojí práce uživatele | jasná hranice (kap. 3), v nabídce vkládání popis „rychlé zařízení / výroba“ |
| Formát se po zkušenosti změní | přepisy šablon | vývojová fáze: bez migrací, `SCHEMA_VERSION` +1; šablony jsou malé JSONy |
| Editor PS6–PS7 se protáhne | ruční cesta později | AI cesta je hotová po PS5; editor podle makety Fable |
| Bezpečnost cizího souboru | spuštění kódu | jazyk bez proměnných, volání ven a cyklů; jen čtení měr |

## 13. Otázka pro uživatele (rozhodnuto)

**Má být po AI cestě (PS1–PS5) nejdřív ruční editor (PS6–PS7), nebo sdílení šablon mezi projekty
(PS8)?** Doporučuji **sdílení dřív** – šablony bude stavět hlavně AI a hotový kus chcete přenést do dalších
zakázek; ruční editor potřebujete až ve chvíli, kdy budete šablony ladit sám víc než čísly měr ve
vlastnostech kusu.

**Rozhodnutí uživatele 2026-12-18: sdílení dřív.** Pořadí etap: PS1–PS5, pak PS8 sdílení, pak PS6–PS7
editor.

## Zdroje

Odkazy v kap. 1. V repu: `docs/navrh-volny-nabytek.md` (4.10, 5, 6), `docs/STAV-predmety.md`,
`docs/navrh-atyp-nabytek-2.md` (3.1, 3.2, 3.4, 3.10, 3.13, Rozhodl Code 9), `docs/navrh-pdf-podklad.md`
(4.1–4.6, 5, 8), kód `packages/core/src/item/` (`types.ts`, `templates/spec.ts`, `solids.ts`, `section.ts`),
`packages/core/src/profile/types.ts`, `packages/core/src/cutout/plate.ts`.
