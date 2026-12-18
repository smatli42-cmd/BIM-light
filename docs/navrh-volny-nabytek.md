# Návrh: volný nábytek – parametrické předměty (židle, pohovky, stoly, postele, komody…)

Průzkum a návrh k rozhodnutí (2026-12-12), zatím bez kódu. Rozhodnutí v `docs/` se nemění; kde návrh
navazuje na schválený `docs/navrh-vykres-interieru.md` (4.5 Doplňky I2, 4.6 Zařizovací předměty I3), je to
řečeno výslovně. Nábytek na míru (skříně) je jinde: `docs/navrh-nabytek-na-miru.md`, `docs/STAV-nabytek.md`.

## 0. Zadání

- Uživatel rozhodl: **„nejdříve parametricky nábytek“**, import 3D modelů až později.
- Směr odsouhlasený s uživatelem (přes koordinátora): **jeden prvek Předmět** jako společný základ pro volný
  nábytek, doplňky (I2) a zařizovací předměty (I3); **parametrické šablony** (židle, křeslo, pohovka rovná
  i rohová s lehátkem, stůl, postel, komoda, noční stolek…); z parametrů vznikne **zjednodušené 3D i 2D
  značky**; značka je 2D kresba v **mm skutečné velikosti** ve **třech podrobnostech** (hrubá = obrys,
  střední = zjednodušená, jemná = podrobná) a má **půdorys, pohled zepředu a z boku**; AI zadání slovy,
  výkaz nábytku, IFC `IfcFurniture`, export pro 3ds Max podle rozhodnutí 14.

Pojmy: **šablona** = předpis tvaru v jádře (funkce „parametry → 3D tělesa + 2D značky“); **typ předmětu**
= šablona + hodnoty parametrů + materiály (položka projektu, jako typ stěny); **předmět** = jeden kus
v půdorysu (bod, natočení, podlaží).

## 1. Co program už má

| Mechanismus | Kde | Použití |
|---|---|---|
| Kategorie `furniture` → `IfcFurniture` | `packages/core/src/model/categories.ts` | Kategorie, vrstva a třída IFC existují; prvek pro volný nábytek zatím ne. |
| Skříň: druh v registru, editor, 3 podrobnosti, 3D tělesa, materiály podle role | `packages/core/src/cabinet/` | Vzor celé cesty: příkazy `cabinet.*`, dotaz `cabinet.list`, scénář AI, barva podle materiálu role, info box. |
| Doplněk I2 (schváleno, neuděláno): symbol s kresbou **shora / zepředu / z boku** v mm skutečné velikosti, pohled vybere stranu podle natočení | `docs/navrh-vykres-interieru.md` 4.5 | **Stejný princip značky** – Předmět ho přebírá; doplněk = předmět se symbolem místo šablony. |
| Zařizovací předmět I3 (schváleno, neuděláno): symbol + 3D kvádrová obálka, vlastnosti výšek | tamtéž 4.6 | Totéž – předmět kategorie zařizovací předmět. |
| Tři podrobnosti podle pohledu a stylu (základ 5) | `view/effective.ts` (`detailOf`) | Hrubá / střední / jemná značka. |
| Funkce grafiky (základ 11), typy čar ISO 128 | `style/`, `line-type/` | Pero a čára podle **role čáry** značky, ne pevné mm. |
| Výkazy (základ 8), IFC export, glTF / USD (rozhodnutí 14) | `schedule/`, `packages/ifc/src/` | Výkaz nábytku = nový zdroj; IFC přes `IfcFurniture` + `IfcFurnitureType`. |
| Registr příkazů a most k AI | `commands/`, `packages/mcp` | Příkaz + dotaz šablon s rozsahy → AI zadá „rohová pohovka 2600 × 1800, lehátko vlevo“. |

## 2. Průzkum praxe

### 2.1 Programy

| Program | Jak to dělá | Poučení |
|---|---|---|
| **Archicad** (objekty GDL) | Každý objekt je skript: parametry řídí 2D i 3D. 2D má volbu podrobnosti: **podle měřítka** (různá kresba v různých měřítkách), nebo pevně *Detailní / Jednoduchá*, u některých *Symbolická* s výběrem typu symbolu. Parametry jsou u každého kusu (oblíbené = uložené předvolby). | Šablona = skript s parametry; podrobnost i podle měřítka; parametry u kusu. |
| **Revit** (rodiny Furniture) | 3D geometrie + **symbolické čáry** jen pro půdorys (ve 3D nejsou), viditelnost po podrobnostech Coarse / Medium / Fine. Doporučení z praxe: 3D jednoduše, v půdorysu kreslit 2D čárami. Katalog výrobce (Knoll): **hrubá = obrys** (jen půdorysná stopa), **střední = prvky, podle kterých kus poznáš** (dělení, čela), **jemná = plná podrobnost**. Parametry typové i instanční. | Přesně náš návrh 3 podrobností; 2D značka oddělená od 3D tělesa; typ + instance. |
| **Ardit Designer** | Veřejné informace o knihovně nábytku nenalezeny. | Případně screenshot od uživatele (nepovinné). |
| Knihovny bloků (CADforum, Room Arranger) | Statické bloky DWG / 2D symboly, tisíce kusů. | Pozdější import (etapa P5), ne základ. |

### 2.2 Výkresové značky v české praxi

| Měřítko | Obvyklá praxe kanceláří | Podrobnost v BIM-light |
|---|---|---|
| 1:100 | Nábytek jen obrysem nebo vůbec (dispozice). | **hrubá** |
| 1:50 | Zjednodušená značka: sedák + opěradlo + područky, u postele polštáře, u stolu židle. | **střední** |
| 1:20 / 1:25 (interiér) | Podrobná: polštáře, švy sedáku, nohy pod deskou čárkovaně, přikrývka. | **jemná** |

- ČSN 01 3420 (výkresy pozemních staveb) podle diskusí kreslířů obsahuje značky zařizovacích předmětů, ale
  **neurčuje jejich velikost ani závislost na měřítku**; v praxi se kreslí skutečnou velikostí (bloky).
  Novější ČSN 01 3421 (platná od 2024-10) nalezena v katalogu; **znění tabulek značek neověřeno** (placená norma).
- Přiřazení měřítko → podrobnost je výchozí nastavení stylu (dnes už podrobnost řídí pohled a styl), ne pevné pravidlo.

### 2.3 Rozměry (ergonomie) – výchozí hodnoty šablon

Ověřeno: kancelářská židle výška sedu **420–520**, hloubka sedu **380–470** (český katalog kancelářského
nábytku); pracovní stůl **720** (článek o ergonomii kanceláře); norma pro základní rozměry lůžek
**ČSN 91 1010**, pro stoly **EN 527-1**, pro kancelářské židle **EN 1335-1** (tabulky neověřeny – placené);
výška lůžka po horní hranu matrace u bezbariérového pokoje **550–650** (tzb-info). Ostatní hodnoty v kap. 4.3
jsou **obvyklé katalogové rozměry** – jsou to jen výchozí hodnoty, uživatel je mění.

## 3. Doporučení v jedné větě

Jeden prvek **Předmět** s typem, který tvar bere buď z **šablony** (parametry → 3D + 2D značky ve třech
podrobnostech a třech směrech), nebo ze **symbolu** knihovny (doplňky I2, zařizovací předměty I3), později
z **importu**; vše ostatní (výběr, kresba, výkaz, IFC, 3ds Max, AI) je pro všechny zdroje stejné.

## 4. Návrh

### 4.1 Datový model

```
ItemType {                        // typ předmětu – položka projektu (základy 1, 21)
  id, name, mark,                 // „Pohovka rohová P1“, označení do výkazu a popisky
  kind: 'furniture' | 'accessory' | 'fixture',   // nábytek / doplněk (I2) / zařizovací předmět (I3)
  ifcClass, ifcPredefined,        // IfcFurniture + SOFA / CHAIR / TABLE / BED / …
  source:
    | { template: 'sofa-corner', params: { width: 2600, depth: 1800, chaise: 'left', … } }
    | { symbol: 'postava-muz' }   // I2 / I3 – pevná kresba shora / zepředu / z boku + obálka
    | { import: … }               // později (P5)
  materials: { upholstery: 'latka-seda', legs: 'dub', … },  // role → materiál knihovny
  instanceParams: ['width'],      // které parametry smí kus přepsat (Revit „instance parameter“)
}
Item {                            // předmět – jeden kus
  id, typeId, storeyId, roomId?,  // místnost dopočítaná (jako I2)
  point, rotation, mirrored,      // zrcadlení = lehátko vlevo ↔ vpravo, závěsy komody…
  elevation,                      // nad podlahou (police, nástěnná lampa); výchozí 0
  overrides?: { width: 2800 },    // jen parametry z instanceParams
  phase / status / variant,       // základ 2
}
```

- **Šablona** je čistá funkce v jádře (nová složka `packages/core/src/item/templates/<šablona>.ts`):
  `parametry → { solids: Těleso[] (s rolí materiálu), plan / front / side: { coarse, medium, fine }: Primitivum2D[] (s rolí čáry) }`.
  Šablona zná jen mm a role; pero, barvu a typ čáry dá funkce grafiky (základy 11, 32).
- **Popis šablony** (pro UI i AI, základ 15): název, parametry s jednotkou, výchozí hodnotou, **rozsahem**
  (min / max) a českým popisem, volby (`chaise: left | right`), role materiálů, `ifcPredefined`.
- Neplatné parametry (sedák hlubší než pohovka, lehátko delší než hloubka) příkaz **odmítne česky** – jako
  u skříně.
- **Symbol** (I2 / I3) je táž struktura jako výstup šablony, jen uložená jako data v knihovně (kresba
  shora / zepředu / z boku + obálka). Předmět se symbolem se kreslí stejnou cestou.

### 4.2 Kresba

| Kde | Pravidlo |
|---|---|
| Půdorys | Kreslí se **pohledem shora** (nábytek se rovinou řezu neřeže – Revit / Archicad, shodně se skříní, STAV-nabytek RC 3). Podrobnost z pohledu / stylu. Rozměry jsou skutečné (mm modelu), měřítko mění jen tloušťky čar (základ 29). |
| Pohled, řez, pohled stěny místnosti | Vybere se strana **zepředu / z boku / zezadu** podle natočení předmětu k rovině pohledu (zezadu = zrcadlo zepředu, druhý bok = zrcadlo boku) – stejně jako doplněk I2. Předmět protnutý rovinou řezu se kreslí také pohledem (nábytek se v řezu nešrafuje). |
| 3D | Zjednodušená tělesa ze šablony (kvádry, válce nohou), barva podle materiálu role. |
| Čáry | Role čáry: **obrys** (tenká), **vnitřní hrana** (sedák / opěradlo / polštář, tenčí), **skrytá** (nohy pod deskou, čárkovaně), **pomocná** (přehyb přikrývky). Pero podle role přes funkci grafiky. |
| Sady a vrstvy | Vrstva **Nábytek** (už je); sada Nábytek ji ukáže, v Projektu hrubě nebo skrytě podle stylu. |

### 4.3 Šablony první etapy (P1 + P2)

Rozměry v mm; **š** = šířka (po čele), **h** = hloubka, **v** = výška. Výchozí hodnoty = obvyklé
katalogové rozměry (kap. 2.3).

| Šablona | `ifcPredefined` | Parametry (výchozí) | Role materiálů |
|---|---|---|---|
| Židle | CHAIR | š 450, h 520, v 850, výška sedu 450, područky ano / ne, nohy 4 / ližina | sedák, rám |
| Křeslo | CHAIR | š 800, h 850, v 800, sed 420, područka š 150, opěradlo h 180 | čalounění, nohy |
| Pohovka rovná | SOFA | š 2000, h 900, v 800, sed 420, područky 0 / 1 / 2 × š 200, opěradlo h 200, počet sedáků 2–4 | čalounění, nohy |
| Pohovka rohová s lehátkem | SOFA | š 2600, h 1800 (lehátko), hloubka sedu 900, lehátko vlevo / vpravo (= zrcadlení), ostatní jako rovná | čalounění, nohy |
| Stůl | TABLE | š 1600, h 900, v 750, deska obdélník / ovál / kruh, tl. desky 30, nohy 4 / podnož, židle kolem 0–8 (jen značka) | deska, podnož |
| Konferenční stolek | TABLE | š 1000, h 600, v 400 | deska, podnož |
| Psací stůl | DESK | š 1400, h 700, v 740 | deska, podnož |
| Postel | BED | matrace 1600 × 2000 (900 / 1400 / 1800), rám +50 po obvodu, v po matraci 500, čelo v 900, polštáře 1 / 2 | rám, matrace, lůžkoviny |
| Noční stolek | USERDEFINED („noční stolek“) | š 450, h 400, v 500, zásuvky 1–2 | korpus, čela |
| Komoda | USERDEFINED („komoda“) | š 1200, h 450, v 800, zásuvky 3–5 (řady) × 1–2 (sloupce), sokl / nohy | korpus, čela |

### 4.4 Pravidla značek (šablona × podrobnost, půdorys)

| Šablona | Hrubá | Střední | Jemná |
|---|---|---|---|
| Židle | obrys š × h | sedák + opěradlo (pás h 60 vzadu) | + područky, zaoblení rohů sedáku, nohy pod sedákem čárkovaně |
| Křeslo | obrys | sedák, opěradlo, područky | + polštář sedáku (odsazení 30), švy |
| Pohovka rovná | obrys | sedák, opěradlo, područky | + dělení sedáků, opěrné polštáře |
| Pohovka rohová | obrys tvaru L | sedák, opěradlo, područka(y), hranice lehátka | + dělení sedáků, polštáře, přehyb lehátka |
| Stůl | obrys desky | obrys desky + židle (hrubá značka židle) | + nohy / podnož čárkovaně, židle střední |
| Konf. / psací stůl | obrys | obrys + podnož čárkovaně | + tloušťka hrany desky (u psacího zásuvky čárkovaně) |
| Postel | obrys rámu | rám, matrace, polštáře | + přikrývka s přehybem (úhlopříčný roh), čelo |
| Noční stolek, komoda | obrys | obrys + líc čel (čára 20 od čela) | + dělení zásuvek v půdorysu čárkovaně, úchytky |

**Pohled zepředu / z boku** (pro pohledy, řezy a pohledy stěn): hrubá = obrys siluety; střední = sedák,
opěradlo, područky, nohy (židle, pohovka), deska + nohy (stůl), rám + matrace + čelo (postel), čela
zásuvek (komoda); jemná = + polštáře, tloušťka desky, úchytky, výplň čel podle materiálu.

### 4.5 Náčrty značek (ASCII, půdorys, čelo předmětu dole)

```
ŽIDLE            hrubá        střední       jemná
                 +-------+    +-------+     +-------+
                 |       |    |=======|     |=======|      = opěradlo
                 |       |    |       |    ||       ||     || područky
                 |       |    |       |    ||  : :  ||     : nohy čárkovaně
                 +-------+    +-------+     +-------+

POHOVKA ROVNÁ    hrubá                 střední               jemná
                 +-----------------+   +-----------------+   +-----------------+
                 |                 |   |=================|   |=================|
                 |                 |   ||               ||   ||  (  )  |  (  )||  ( ) opěrné polštáře
                 |                 |   ||               ||   ||       |       ||  | dělení sedáků
                 +-----------------+   +-----------------+   +-----------------+

POHOVKA ROHOVÁ   hrubá                 střední               jemná
(lehátko vlevo)  +-----------------+   +-----------------+   +-----------------+
                 |                 |   |=================|   |=================|
                 |                 |   ||    |           |   ||    |     |     |
                 |      +----------+   ||    +-----------+   ||    +-----+-----+
                 |      |              ||    |               ||   /|
                 +------+              +=----+               +=--/-+   / přehyb lehátka

STŮL + ŽIDLE     hrubá                 střední               jemná
                 +-------------+        [ ]   [ ]            [=]   [=]
                 |             |      +-------------+      +-------------+
                 |             |      |             |      | :         : |   : nohy čárkovaně
                 +-------------+      +-------------+      +-------------+
                                        [ ]   [ ]            [=]   [=]

POSTEL           hrubá                 střední               jemná
                 +-------------+       +=============+       +=============+   = čelo
                 |             |       | [___] [___] |       | [___] [___] |   polštáře
                 |             |       | +---------+ |       | +---------+ |
                 |             |       | |         | |       | |\        | |   \ přehyb přikrývky
                 |             |       | |         | |       | | \       | |
                 +-------------+       +-+---------+-+       +-+--\------+-+

KOMODA           hrubá                 střední               jemná
                 +-------------+       +-------------+       +-------------+
                 |             |       |             |       |      :      |   : dělení zásuvek
                 +-------------+       +-------------+       +------:------+
                                       +-------------+       +-----o-o-----+   líc čel, úchytky

ŽIDLE zepředu    hrubá      střední     jemná          z boku   hrubá   střední    jemná
                 +-----+    +-----+     +=====+                 +--+    |          |\
                 |     |    |     |     |     |                 |  |    |          | \
                 |     |    +-----+     +-----+                 |  |    +---+      +---+
                 |     |    |     |     ||   ||                 |  |    |   |      |   |
                 +-----+    |     |     ||   ||                 +--+    |   |      |   |
```

Náčrty ukazují **myšlenku** (co přibývá s podrobností), ne přesný vzhled; přesná kresba se odsouhlasí na
ukázkové scéně (`?ukazka=predmety`) před zapnutím přepínače.

### 4.6 Vazba na I2 a I3 (schválený výkres interiéru)

| Schválený návrh říká | Tento návrh | Změna chování |
|---|---|---|
| I2: lehký prvek **Doplněk** se symbolem (shora / zepředu / z boku), nepočítá se do výkazů, bez IFC, ve 3D zatím ne | Doplněk = **Předmět** s `kind: 'accessory'` a `source: symbol` | Žádná; jen jeden prvek místo dvou. |
| I2 / 4.5: „prvek Doplněk je zároveň základ zařizovacích předmětů v I3“ | Zařizovací předmět = Předmět `kind: 'fixture'` (symbol nebo později šablona umyvadla, WC) | Žádná; výšky os a vývodů = parametry typu. |
| Příkazy `accessory.*`, `fixture.*` | Společné `item.*` (viz 4.7); `accessory.library` a `fixture.library` zůstanou jako **dotazy** (filtr knihovny) | Názvy příkazů – k potvrzení koordinátorem (I2 ještě není v kódu). |

Pořadí: kdo začne dřív (I2, nebo P1), založí prvek Předmět; druhý ho jen rozšíří. Doporučuji **P1 dřív**,
protože šablona je obecnější než symbol (symbol = šablona bez parametrů).

### 4.7 Příkazy, dotazy, AI

| Příkaz / dotaz | Co dělá |
|---|---|
| `itemType.create { template, params, materials, name? }` | Nový typ ze šablony; kontrola rozsahů, česká chyba. Stejné parametry → vrátí existující typ (žádné duplicity). |
| `itemType.update / duplicate / delete` | Úprava typu (mění všechny kusy), kopie, smazání nepoužitého. |
| `item.place { typeId \| template+params, point, rotation, mirrored, storeyId }` | Vložení; s `template` založí typ sám (jedna akce, jeden krok Zpět). |
| `item.update { id, point?, rotation?, mirrored?, overrides?, typeId? }`, `item.delete` | Úprava kusu, výměna typu. |
| dotaz `item.templates` | Seznam šablon s popisem parametrů, rozsahy a volbami – podklad pro AI. |
| dotaz `item.list { storeyId?, roomId? }`, `item.describe { id }` | Kusy, rozměry, materiály, obálka (pro rozmístění a kolize). |

AI („rohová pohovka 2600 × 1800, lehátko vlevo, ke stěně pod oknem“): `item.templates` → `sofa-corner`
s `width 2600, depth 1800, chaise left` → `room` / stěna z dotazů → `item.place` v `ai_batch` (jeden krok
Zpět). Krok ve scénáři `ai/scenario-items.test.ts`.

### 4.8 Výkaz, IFC, 3ds Max

- **Výkaz nábytku** (základ 8, nový zdroj `items`): označení, název, šablona, rozměry š × h × v, materiály,
  místnost, počet; seskupení podle typu (+ přepsaných rozměrů). Doplňky (`accessory`) se nepočítají (I2).
- **IFC:** `IfcFurniture` + `IfcFurnitureType` (`PredefinedType` z šablony, u nočního stolku a komody
  `USERDEFINED` + `ElementType`), vlastnosti parametrů v sadě vlastností projektu; geometrie z těles.
- **3ds Max** (rozhodnutí 14, `navrh-nabytek-na-miru.md` 3c): jméno objektu `{označení}-{šablona}-{pořadí}`
  (např. `P1-pohovka-rohova-01`), jméno materiálu = kód materiálu knihovny pro AI v Maxu.

### 4.9 Teď ne (vědomě)

Import 3D modelů (glTF, OBJ, IFC) a **„Uložit 2D kresbu jako značku“** (P5); zaoblené a organické tvary ve 3D
(jen kvádry a válce); automatické rozmístění nábytku; kolize s okny a dveřmi (později hlášení jako
u schodiště). Skládání vlastní šablony uživatelem je etapa P2b (kap. 4.10).

### 4.10 Vlastní šablony předmětů (rozhodnutí uživatele 2026-12-12)

Pořadí: **parametrický nábytek má přednost**; vlastní šablony (P2b) po P2, import modelů (P5) až potom –
modely si uživatel připraví jinde (3ds Max) a import se doladí s nimi.

Obdoba rodiny v Revitu (referenční roviny + kóty s parametry + geometrie přichycená k rovinám), ale bez
kreslení rovin myší:

- **Míry** = pojmenované parametry s rozsahem (`šířka`, `výška sedu`…), obdoba referenčních rovin
  a parametrů rodiny.
- **Vztahy** = vzorce mezi mírami (`výška opěradla = výška − výška sedu`), čitelné a opravitelné.
- **Díly** = kvádr, válec, vytažený profil, zaoblený kvádr; poloha a rozměr dílu jsou vzorce z měr; každý díl
  má roli materiálu.
- **Editor šablony:** náhled 3D a půdorysu s kótami měr; změna míry hned ukáže chování („flexování“).
- **AI:** šablonu sestaví z popisu slovy (míry, vzorce, díly), uživatel doladí čísla v editoru.
- Šablona je **data** (ne kód), uložená v projektu a přenositelná jako ostatní typy; vestavěné šablony
  P1 / P2 zůstávají.

Rozpracování (data, vzorce, příkazy, editor, etapy PS1–PS8): `docs/navrh-p2b-sablony.md`.

### 4.11 Požadavky na importované 3D modely (P5, rozhodnutí uživatele 2026-12-12)

Zadání pro modely z 3ds Max. Upraví se, kdyby při zkoušce něco nefungovalo. Cíl: čistý obrys v půdorysu,
správný řez, hladké 3D bez viditelné trojúhelníkové sítě, materiály vyměnitelné za knihovní, údaje pro výkaz
a IFC.

**Soubor a export**
- **GLB (glTF 2.0 binary)**, jeden soubor = jeden typ výrobku, textury uvnitř.
- Export glTF exportérem Maxu (nativní nebo Babylon), Y-up, s normálami a UV.
- Bez komprese Draco, meshopt a KTX2.
- Kontrola Khronos glTF-Validator (0 chyb) a prohlížečem glTF.
- Název souboru bez diakritiky a mezer `kategorie_vyrobce_nazev_SxHxV.glb`.

**Jednotky, osy, vkládací bod**
- **GLB je vždy v metrech** (specifikace glTF). V Maxu se modeluje v mm ve skutečné velikosti, exportér
  převede na metry, import převede zpět na mm.
- Kontrola po exportu: obálka v prohlížeči v metrech (židle 0,45 × 0,52 × 0,82). Vyjde-li 450 × 520 × 820,
  exportér jednotky nepřevedl (měřítko exportu 0,001).
- Reset XForm a Collapse; žádné nerovnoměrné ani záporné měřítko.
- Předek míří k pohledu Front (v Maxu −Y, v glTF +Z).
- **Vkládací bod** = střed zadní hrany půdorysné obálky na podlaze; spodek modelu na Z = 0. Výšku nad
  podlahou nastavuje BIM-light (`elevation`), ne model.
- Jeden soubor = jedna pevná velikost; model se v programu nenatahuje.

**Geometrie**
- **Uzavřená tělesa** (manifold) u všeho, co se může řezat (korpus, deska, sedák, opěradlo, nohy). Jinak
  program nesestaví obrys a výplň řezu; otevřené plochy jen u tenkých věcí (přehoz, záclona).
- Bez dvojitých a vnitřních ploch, otočených normál a degenerovaných trojúhelníků; modifikátory zhroutit.
- Rozpočet trojúhelníků: drobnost do 10 000, židle a stůl do 20 000, pohovka a postel do 50 000, strop
  100 000. Soubor do 5 MB (výjimečně 10 MB).
- Detaily neviditelné z 1–2 m vynechat nebo dát do normálové textury.

**Hladkost a hrany**
- Správné smoothing groups (oblé plochy jedna skupina, ostrá hrana skupinu přeruší; nebo Auto Smooth
  30–45°). Normály se exportují, nepočítají znovu.
- Program kreslí čáry jen na ostrých hranách (lom normály); na oblých plochách nic.

**Materiály**
- Jen Physical Material (PBR metallic-roughness), bez V-Ray, Corony a procedurálních map (zapéct).
- Mapy Base Color, Normal, Roughness / Metallic, volitelně AO; JPG nebo PNG, mocnina dvou, běžně 1024 px,
  nejvýš 2048 px.
- **UV v reálném měřítku: 1 jednotka UV = 1 m**, dřevo s vláknem podél delší strany dílu. Jinak knihovní
  materiál po výměně nesedí velikostí ani směrem.
- **Název materiálu = role:** `role_calouneni`, `role_drevo`, `role_kov`, `role_sklo`, `role_deska`,
  `role_nohy`, `role_plast`, `role_kamen`, `role_zrcadlo`, `role_textil`, `role_svetlo` (emissive).
  Stejná role = jeden měnitelný materiál; výchozí vzhled je z modelu.
- Průhlednost jen u skla (alpha nebo transmission).

**Části a scéna**
- Objekty pojmenované po částech bez diakritiky (`korpus`, `sedak`, `operadlo`, `nohy`, `polstar_01`…).
- Bez kamer, světel, helperů, spline, skrytých objektů, animací, skin a morph.

**Údaje pro BIM**
- Do extras kořenového uzlu, jinak do souboru `stejny_nazev.bimlight.json` vedle GLB.
- Pole: `nazev`, `kategorie`, `ifc { trida: IfcFurniture, predefinedType }`, `vyrobce`, `kod_vyrobku`,
  `popis`, `rozmery_mm { sirka, hloubka, vyska }`, volitelně `vyska_sedu_mm`, `role { role_x: popis }`,
  `verze`.
- `predefinedType` podle IFC 4: CHAIR, TABLE, DESK, SOFA, BED, SHELF, FILECABINET, TECHNICALCABINET,
  USERDEFINED.
- Import porovná obálku s `rozmery_mm`; rozdíl nad 2 mm, hlavně násobek 1000, ohlásí jako chybu.
- 2D značka se nedodává – program ji vygeneruje ze 3D a jde upravit v editoru značky.

**Zkušební sada** (každý model: GLB, případně JSON, výstup validátoru, snímek s rozměry obálky v metrech)
1. Jídelní židle (dřevo + čalouněný sedák, zaoblené hrany).
2. Pohovka (měkké tvary, polštáře, látka s normálovou mapou).
3. Konferenční stolek se skleněnou deskou a kovovou podnoží.

## 5. Rozhodl Code (k potvrzení)

1. **Parametry na typu, vybrané rozměry na kusu** (Revit typ + instance, základ 1): typ = šablona + parametry
   + materiály; kus smí přepsat jen parametry v `instanceParams` (u stolu a pohovky délka). Výkaz seskupí
   podle typu a rozměru. (Alternativa Archicad: vše u kusu – viz otázka.)
2. Lehátko vlevo / vpravo a strana závěsů se řeší **zrcadlením kusu**, ne zvláštním typem.
3. Nábytek se v půdorysu i řezu **neřeže**, kreslí se pohledem (shodně se skříní).
4. Výchozí přiřazení podrobnosti k měřítku: 1:100 hrubá, 1:50 střední, 1:20 a 1:25 jemná – jako výchozí
   hodnota stylu, uživatel ji v pohledu změní.
5. Židle kolem stolu jsou **součást značky stolu** (parametr počtu), ne samostatné předměty; samostatné židle
   jdou vložit zvlášť. Do výkazu se počítají jen samostatné židle.
6. Výška vložení `elevation` výchozí 0; předmět nesedí na desce automaticky (vazba na podlahu až s I3).

## 6. Etapy (přepínač `?flags=predmety`, náhled `nahledy/predmety` – nový prvek mění formát dat)

| Etapa | Obsah | Výsledek |
|---|---|---|
| **P1 – Předmět a 4 šablony** | Prvek Předmět + typ předmětu, druh v registru, nástroj v půdorysu (výběr šablony, parametry v info boxu, vložení, natočení, zrcadlení), šablony **židle, stůl, pohovka rovná, postel** – půdorys ve 3 podrobnostech, 3D tělesa, příkazy a dotazy 4.7, scénář AI, scéna `?ukazka=predmety`, nápověda. | Obývák a ložnice v půdorysu i 3D. |
| P2 – další šablony a pohledy | Křeslo, pohovka rohová, konferenční a psací stůl, noční stolek, komoda; kresba **zepředu / z boku** v pohledech, řezech a pohledech stěn místnosti. | Celý seznam 4.3, nábytek ve výkresu interiéru. |
| P2b – vlastní šablony | Šablona jako data: míry, vzorce, díly s rolí materiálu; editor šablony s náhledem a kótami měr; sestavení šablony AI z popisu (kap. 4.10). | Uživatel si udělá vlastní parametrický kus. |
| P3 – výstupy | Výkaz nábytku, IFC `IfcFurniture` s typem, export do 3ds Max se jmény (spolu s exportem modelu). | Výkaz a vizualizace. |
| P4 – sloučení s I2 / I3 | Doplňky a zařizovací předměty jako předměty se symbolem (podle pořadí 4.6). | Jeden prvek pro vše. |
| P5 – import a vlastní značka | Import GLB (požadavky na modely kap. 4.11), případně OBJ / IFC, jako typ předmětu (3D + vygenerovaný obrys), „Uložit 2D kresbu jako značku“. | Katalogový nábytek výrobců. |

## 7. Otázka pro uživatele

**Rozhodnutí uživatele 2026-12-12: „Ano, u kusu“.** Rozměry a parametry jsou u každého kusu (jako
Archicad). Typ dává výchozí předvolbu parametrů pro nové kusy, materiály podle role a styl. Změna rozměru
tažením nebo v info boxu nevytváří nový typ. Tím se mění Rozhodl Code 1 (`instanceParams` odpadá).

**Mají být rozměry nábytku vlastností každého kusu (jako Archicad – každou židli změníš zvlášť), nebo typu
(jako Revit – změna typu „Židle J1“ změní všechny stejné židle a výkaz je sečte)?** Návrh počítá s typem
a s výjimkou pro délku stolu a pohovky (Rozhodl Code 1).

## Zdroje

- Archicad: [Graphisoft – 2D and 3D Representation of Objects (AC17)](https://help.graphisoft.com/AC/17/INT/AC17Help/03_Virtual_Building/03_Virtual_Building-340.htm), [GDL Object Editor (AC26)](https://help.graphisoft.com/AC/26/INT/_AC26_Help/140_UserInterfaceDialogBoxes/140_UserInterfaceDialogBoxes-54.htm), [Community – 2D symbol podle podrobnosti](https://community.graphisoft.com/t5/Libraries-objects/2D-Symbol-Insertion-Point-using-GDL-scripting/m-p/254771/highlight/true)
- Revit: [Autodesk – About Creating 2D Geometry](https://help.autodesk.com/cloudhelp/2023/ENU/Revit-Model/files/GUID-4949A893-E556-4426-AE1D-0BC3C90BF672.htm), [Knoll – Revit Download User Guide (Coarse / Medium / Fine)](https://www.knoll.com/design-plan/resources/knoll-revit/fsl/docs/Knoll%20Web%20Revit%20Download%20User%20Guide.pdf), [Autodesk fórum – symbolic lines plan view](https://forums.autodesk.com/t5/revit-architecture-forum/family-symbolic-lines-plan-view/m-p/10764189), [Novedge – symbolic vs model geometry](https://novedge.com/blogs/design-news/revit-tip-symbolic-vs-model-only-geometry-in-revit-best-practices)
- ČSN: [tzb-info – ČSN 01 3420](https://www.tzb-info.cz/normy/csn-01-3420-2004-07), [tzb-info – normy třídy 01 34](https://www.tzb-info.cz/normy/trida-01-34), [CADforum – Bloky ČSN 01 3420](https://www.cadforum.cz/forum-archive/forum-posts/bloky-csn-01-3420-2532.html), [CADforum – Bloky a ČSN](https://www.cadforum.cz/forum-archive/forum-posts/bloky-a-csn-1287.html)
- Rozměry: [estav – kancelářský nábytek](https://www.estav.cz/cz/1435), [tzb-info – kancelář](https://www.tzb-info.cz/facility-management/16911-kancelar-ale-vleze-se-nam-to-sem-vsechno-dil-treti), [tzb-info – výška lůžka](https://www.tzb-info.cz/135125-bezbarierovy-hotelovy-pokoj-vyska-luzka-a-manipulacni-prostor-u-postele), [Mendelu – antropometrie sedacího a lehacího nábytku](https://acta.mendelu.cz/artkey/acu-201401-0009_utilization-of-anthropometry-in-the-sphere-of-sitting-and-bed-furniture.php), [EN 527-1](https://standards.iteh.ai/catalog/standards/cen/51738233-9403-492c-8739-fea851976f11/en-527-1-2011)
- IFC: [IfcFurnitureType (IFC4.3)](https://ifc43-docs.standards.buildingsmart.org/IFC/RELEASE/IFC4x3/HTML/lexical/IfcFurnitureType.htm)
- Knihovny bloků: [CADforum – katalog bloků](https://www.cadforum.cz/catalog/?cat=11), [Room Arranger – objekty](https://roomarranger.com/objectslibcz.html)
