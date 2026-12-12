# Návrh – povrchové šrafy materiálů (modelové vzory)

Stav: **schváleno uživatelem 2026-12-11** – k otázce ve stylech uživatel napsal: „povrchové šrafy i ve studii
i v projektu. Případně půjdou vypnout v nastavení zobrazení.“ Etapy P1–P5 běžely za přepínačem
`?flags=povrchove-srafy` v náhledu `nahledy/povrchove-srafy`.
Sjednocení povrchů (Rozhodl Code 24–28) **schválil uživatel 2026-12-12** („Povrchy jsou v poradku“); přepínač
`povrchove-srafy` je zapnutý natrvalo.

Zadání uživatele: povrchová šrafa materiálu jako v Revitu, např. dřevěná fasáda nebo podlaha terasy.
Rozměr vzoru se zadává ve skutečných mm, stejně jako u spárořezu, aby byl na povrchu vždy stejný. Návrh
popisuje i to, jak se šrafa přiřadí konkrétní ploše.

Navazuje na: katalog šraf a materiálů („Šrafa řezu a šrafa povrchu zvlášť“, pokyn uživatele 2026-11-28),
základy 11, 14, 16, 29, 30, 32, 34, spárořez (`STAV-povrchy.md`, `STAV-3d.md`) a dělení ploch
(`navrh-deleni-ploch.md`).

## 0. Pět hlavních bodů

1. **Materiál dostane druhou šrafu – povrchovou.** Je to položka ze stejné knihovny šraf jako šrafa řezu
   (základ 34), jen **modelová**: rozměry jsou ve skutečných mm, například prkna 140 mm nebo dlažba
   600 × 600. Materiál k ní přidá natočení, pero a barvu čar. Šrafa řezu zůstává **kreslicí** (mm na papíře).
2. **Vzor „dílec“ se zadá jako formát dlaždice** (šířka × výška, vazba, natočení). Čáry počítá **tatáž funkce
   jako spárořez** (`tileLayout`). Počátek, křížek počátku, přichytávání a 3D čáry jsou také ze spárořezu.
   Nic se nepíše znovu.
3. **Kreslí se na viditelných plochách:** v pohledech a fasádách, v řezu za rovinou řezu, v půdorysu na
   plochách viditelných shora (terasa, střecha, nízká zídka) a ve 3D (Materiály, Bílý model, Skryté hrany).
   Kde se kreslí, určují **položky kresby stylu** a volba 3D pohledu, stejně jako u spárořezu.
4. **Počátek vzoru se dědí z prvku.** U stěny je to levý dolní roh líce, u desky začátek nejdelší hrany,
   u střechy začátek okapu. Na jedné ploše jde vzor **posunout a otočit**. Takový přepis je zamčený
   (základ 16), drží se logicky (základ 14) a jde vrátit tlačítkem „Automaticky“.
5. **Přetření plochy** (Revit Paint) změní materiál jedné plochy bez tloušťky. Vnější plocha se přetře
   materiálem, plocha v místnosti dostane úpravu povrchu, jak to umíme dnes. Rozdělení plochy na díly
   dodá dělení ploch. Šest etap: data, pohledy, půdorys, 3D, ukotvení s přetřením a pak rozšíření.

## 1. Průzkum praxe

### Revit

- Materiál má **Surface Pattern** (pohledová plocha) a **Cut Pattern** (řezaná plocha). Každý má popředí
  a pozadí, každé se svým vzorem a barvou
  ([Autodesk – Change the Graphics Properties of a Material](https://help.autodesk.com/cloudhelp/2024/ENU/Revit-Customize/files/GUID-5DFA9F47-B6FF-4D79-A240-FA27BEA7C7AB.htm)).
- Vzory jsou dvou druhů: **Drafting** (velikost pevná na papíře) a **Model** (velikost pevná vůči modelu,
  vypadá jako skutečné cihly nebo obklad)
  ([About Drafting Patterns and Model Patterns](https://help.autodesk.com/cloudhelp/2024/ENU/Revit-Customize/files/GUID-660B35A8-190C-465A-BEC9-217A60FA28AC.htm)).
  Modelový vzor smí být jen **popředí pohledové plochy**. Řez přijímá jen kreslicí vzor
  ([Revit API CutForegroundPatternId](https://help.autodesk.com/cloudhelp/2026/ENU/Revit-API-MainReference/files/html/9f03bba4-bdb1-5a2e-065e-c1d6ac04bb95.htm)).
- Šrafy jsou jen grafika výkresu, render je neovlivní. „Texture Alignment“ srovná texturu renderu
  s modelovým vzorem
  ([About Fill Patterns for Material Graphics](https://help.autodesk.com/cloudhelp/2024/ENU/Revit-Customize/files/GUID-EBD9E8E6-AF83-4579-8D9A-9B9E23DCAA52.htm)).
- **Zarovnání na ploše:** najeď na čáru vzoru, tabulátorem ji vyber a pak Move / Rotate / Align. Na šikmé
  ploše jde zvolit, zda platí pro celou plochu, nebo jen pro tuto
  ([Align the Surface Pattern on a Model Element](https://help.autodesk.com/cloudhelp/2024/ENU/Revit-Customize/files/GUID-C2FC3823-56EB-4F21-A3EC-56CD15250AB0.htm),
  [Align Surface Patterns](https://help.autodesk.com/cloudhelp/2024/ENU/Revit-WhatsNew/files/GUID-BA15EAD2-5EC0-450C-8B71-0458BAD612C5.htm),
  [Arkance – Move and rotate surface patterns](https://ukcommunity.arkance.world/hc/en-us/articles/21565900130706-Revit-Move-and-rotate-surface-patterns)).
- **Slabiny podle uživatelů:** počátek ani osy vzoru nejsou na ploše vidět, takže se zarovnává zkoušením.
  Na oblých plochách to jde špatně. Vzor materiálu uvnitř rodiny nejde posunout
  ([fórum – Material pattern not aligned](https://forums.autodesk.com/t5/revit-architecture-forum/material-pattern-is-not-aligned-to-element/m-p/6239475),
  [Revit Ideas – Surface pattern alignment](https://forums.autodesk.com/t5/revit-ideas/surface-pattern-alignment/idi-p/7331622)).
- **Paint** (Upravit › Geometrie) přiřadí jiný materiál jedné ploše bez tloušťky. **Split Face** plochu
  nejdřív rozdělí. **Remove Paint** vrátí materiál. Pohledová plocha se kreslí v pohledech, řezech za
  rovinou, v půdorysu na plochách shora (podlaha) a ve 3D. Ve Viditelnosti / grafice jde vzor přepsat nebo
  skrýt po kategorii.

### Archicad

- Stavební materiál má **Cut Fill** (řez) a **Surface**. Surface má texturu a **Vectorial 3D Hatching**:
  vzor ve skutečných rozměrech, kreslený na plochách ve 3D, v řezu a pohledu.
- Řezy, pohledy a pohledy interiéru kreslí vektorové šrafování jen se zapnutou volbou Model Display ›
  „Vectorial 3D Hatching“. Počátek a směr se nastaví ve 3D příkazem **Align 3D Texture › Set Origin** a platí
  i pro řez. Na polygonální stěny podle uživatelů nepůsobí a výsledek závisí na směru kreslení stěny
  ([fórum – Vectorial hatching origins in section/elevation](https://community.graphisoft.com/t5/Modeling/Vectorial-hatching-origins-in-section-elevation/td-p/38180),
  [fórum – Vectorial 3D hatching positioning](https://community.graphisoft.com/t5/Modeling/Vectorial-3D-hatching-positioning/td-p/221684)).
- **Cover Fill** v půdorysu (deska, střecha, síť terénu) je výplň horní plochy. Volba **„Use Fill from
  Surface“** místo ní ukáže vektorové šrafování povrchu
  ([Graphisoft – Assign a Cover Fill](https://help.graphisoft.com/AC/22/INT/_AC22_Help/070_Documentation/070_Documentation-7.htm)).
  Orientace má tři možnosti: k počátku projektu, k počátku výplně, nebo vlastní (posun, natočení,
  zkosení). Uživatelé hlásí, že od verze 23 posun výplně v půdorysu nepohne texturou ve 3D
  ([fórum – Slab textures do not align](https://community.graphisoft.com/t5/Modeling/BUG-in-23-Slab-and-Roof-Surface-Textures-in-3D-do-not-align-with/m-p/290061),
  [fórum – Cover fill orientation 3D / 2D](https://community.graphisoft.com/t5/Modeling/Cover-fill-orientation-3D-2D/td-p/646869),
  [Graphisoft – Fill Orientation Methods](https://helpcenter.graphisoft.com/?p=55364)).
- Jednu plochu jde přepsat materiálem (Override Surface, Surface Painter). Tloušťka se nemění.

### Co z toho bereme

| Praxe | U nás |
|---|---|
| Řez jen kreslicí vzor, pohledová plocha smí být modelový | stejně: `units: 'paper' \| 'model'` u šrafy |
| Rozměry modelového vzoru ve skutečných jednotkách | dílec šířka × výška + vazba (= formát spárořezu) |
| Počátek není vidět, zarovnává se zkoušením (slabina Revitu) | **křížek počátku a úchyt jako u spárořezu**, přichytávání |
| 2D a 3D se rozcházejí (slabina Archicadu) | jeden výpočet čar pro půdorys, pohled, řez, 3D a dotazy |
| Paint, Split Face, Remove Paint | Přetřít, dělení ploch (hotové u místností), Automaticky |
| Zapnutí po pohledu nebo kategorii | položky kresby stylu (základ 30) + volba 3D pohledu |
| Popředí a pozadí | popředí = šrafa; pozadí = barva povrchu z funkce grafiky (`surfaceColor`, už existuje) |

## 2. Inventura – co máme a co použijeme

| Co | Kde | Použití |
|---|---|---|
| Knihovna šraf, rodiny čar / značek / motivů / pás, mm na papíře | `hatch/types.ts`, `hatch/library/` | stejná knihovna, nový příznak `units` |
| Materiál: `hatchId`, `hatchPen`, `lineColor`, `fillColor` | `material/types.ts` | přidat povrchovou šrafu vedle |
| Efekt grafiky `hatch: 'material' \| 'none' \| HatchEffect`, 6 pater | `style/types.ts`, `style/graphics.ts` | přidat `surfaceHatch` stejného tvaru |
| Položky kresby a významy čar | `style/items/`, `<druh>/draw-items.ts` | nové položky „povrchová šrafa“ a význam `pattern` |
| Spárořez: mřížka, vazba, natočení, počátek, `pin` | `covering/tiling.ts`, `tile-grid.ts`, `tile-frame.ts` | **generátor čar dílcového vzoru** |
| Ořez čar plochou s dírami | `covering/clip-line.ts` | generátor čar obecného vzoru (rodiny čar) |
| Rámec plochy (u, v) → 3D, rovina i válec | `covering/frame.ts` | plochy prvků (líc stěny, deska, rovina střechy) |
| Počátek jako posun vůči bodu zarovnání, klíč plochy | `room.coverings.tileOrigins`, `covering.setOrigin` | stejný tvar u ploch prvku |
| Body k přichycení počátku | `room-elevation/origin-snaps.ts`, `covering.originPoints` | rozšířit na plochy prvku |
| Křížek počátku a úchyt v okně | `ui/room-elevation/origin-overlay.ts`, `origin-input.ts` | znovu v pohledu, půdorysu a 3D |
| Spáry v půdorysu podle stylu | `covering/draw-joints.ts` (`showsTileJoints`) | vzor pro zapnutí podle stylu |
| Spáry ve 3D jako čáry 2 mm před lícem, volba pohledu | `apps/web/src/view3d/joint-lines.ts`, `View3d.tileJoints` | **stejný kód** pro čáry šraf |
| Pohledové plochy v řezu a pohledu (`ProjItem`, zakrytí) | `section/projection.ts`, `section/draw.ts` | dnes jen **obrys prvku**, viz níže |
| Dělení ploch na díly | `division/`, `navrh-deleni-ploch.md` | přetření části vnější plochy (etapa P6) |

**Hlavní nová věc v jádře:** pohled a řez dnes promítají prvek jako obrys (`Projected.shapes`) a nevědí,
který líc a materiál je vidět. Povrchová šrafa potřebuje **viditelné plochy po lících**: plochu, rámec
(u, v), materiál a klíč plochy. Plochy už počítá 3D (tělesa vrstev v `view3d/solids.ts`) i povrchy místností
(`covering/faces.ts`). Etapa P2 z nich udělá jednu funkci jádra `elementFaces` (bez DOM), kterou bude
používat pohled, řez, půdorys i 3D.

## 3. Pojmy

- **Kreslicí šrafa** (`units: 'paper'`, dnešní šrafy): rozměry v mm na papíře, stejné v každém měřítku
  (základ 29), natočení vůči výkresu. Násobí ji „Šrafy ×“ stylu. Používá se v řezu.
- **Modelová šrafa** (`units: 'model'`, nová): rozměry v mm skutečnosti. Leží na ploše prvku, natočená
  podle plochy, a s měřítkem se zmenšuje jako prvek. „Šrafy ×“ ji nemění. Používá se na pohledové ploše.
- **Povrchová šrafa materiálu**: šrafa (obvykle modelová) + natočení + pero + barva čar. Kreslí se na
  pohledových plochách materiálu.
- **Plocha prvku**: líc nebo čelo prvku s logickým klíčem. Stěna: `ref`, `opp`, `start`, `end`, `top`.
  Deska: `top`, `bottom`, `edge`. Střecha: `plane:<i>` a `soffit:<i>` (i = okapová hrana roviny). Klíč se
  neodvozuje ze souřadnic (základ 14).
- **Ukotvení**: počátek a natočení vzoru na ploše. Automatické se dědí z prvku, ruční je přepis se zámkem.
- **Přetření**: jiný materiál jedné plochy bez tloušťky. Mění barvu ve 3D, povrchovou šrafu a výkaz ploch.

Kreslicí šrafu jde zvolit i jako povrchovou (Revit to dovoluje, např. šedá tečkovaná plocha ve Studii).
Pak se kreslí rovnoběžně s výkresem v mm papíru a ve 3D se nekreslí.

## 4. Data (jádro)

### 4.1 Šrafa

```
Hatch {
  …dnešní pole…
  units?: 'paper' | 'model'          // chybí = 'paper' (dnešní šrafy beze změny)
  module?: {                         // jen modelová dílcová šrafa; čáry pak počítá tileLayout
    width: number; height: number;   // mm skutečnosti (prkno 140 × 4000, dlažba 600 × 600, cihla 240 × 71)
    joint: number;                   // šířka spáry v mm (0 = jen čára); kreslí se osa spáry
    bond?: 'stack' | 'half' | 'third'
    align?: 'corner' | 'center' | 'axis'
  }
}
```

- Modelová šrafa **s dílcem** = obklady, prkna, dlažba, tašky, cihelný obklad. Čáry dává `tileLayout`
  (formát `TileFormat` ze šrafy + natočení). Je to tentýž výpočet, který dnes kreslí dlažbu v půdorysu.
- Modelová šrafa **bez dílce** = rodiny čar (`lines`), jejichž rozteč, čárkování a posun jsou v mm skutečnosti
  (diagonální prkna, rýhování, trapézový plech). Čáry ořízne `clip-line.ts`. Značky a motivy v mm skutečnosti
  (kačírek, kámen) přijdou v etapě P6.
- **Nové modelové šrafy v knihovně** (skupina „Povrchy“): Prkna 140 svisle · Palubky 96 · Terasová prkna
  145 (spára 7) · Dlažba 300 × 300 · Dlažba 600 × 600 · Dlažba 300 × 600 na půl · Cihelný obklad
  240 × 71 na půl (spára 10) · Krytina – taška 300 × 330 na půl · Plech falcovaný 500 · Trapézový plech 200 ·
  Fasádní desky 1200 × 600.

### 4.2 Povrch a materiál (pokyn uživatele 2026-12-11: knihovna povrchů je čistě grafická)

> „Chci, aby to bylo strukturované do kategorií … Šrafy v řezu mají již udělané materiály i s jejich
> vlastnostmi. Povrchové jsou jenom pro grafické znázornění.“ (uživatel 2026-12-11)

```
Appearance („povrch“, samostatná položka knihovny jako šrafa – základ 34; display.appearances) {
  id: string                         // stabilní slug „povrch.modrin-prkna-140“
  name: string; category: kategorie  // strom kategorií, viz 4.6
  color: string; colorRef?: string   // barva (hex) a odkaz RAL / NCS, kde dává smysl
  hatchId: string | null             // modelová šrafa (formát, spára, vazba); null = jen barva
  angle: number                      // natočení vzoru (°)
  pen?: number; lineColor?: string   // chybí = položka kresby / tmavší barva povrchu
  texture?: { url, source, license: 'CC0' }  // jen odkaz na volnou texturu, v repu nic
  version; source?: LibraryRef       // kopie v projektu jako u šraf
}
Material { …dnešní pole (hatchId = šrafa řezu, fyzikální vlastnosti)…
  appearanceId?: string              // výchozí povrch; chybí = bez povrchové šrafy }
```

Povrch nemá šrafu řezu ani fyzikální vlastnosti – ty zůstávají u konstrukčního materiálu. Knihovna povrchů
je v programu (jako knihovna šraf) a vidí ji každý projekt, i nový; projekt drží kopie použitých povrchů
a vlastní povrchy. Převzít nastavení má část **Povrchy**.

### 4.3 Grafika (základ 11, 30)

- `GraphicEffect.surfaceHatch?: 'material' | 'none' | HatchEffect` je obdoba dnešního `hatch`. Pravidlo
  nebo přepis prvku tak povrchovou šrafu skryje nebo vymění (např. bourání bez šraf).
- Nový **význam čáry `pattern`**: pero 1, plná čára. Tloušťka je vždy číslo pera (základ 32).
- **Položky kresby** (`<druh>/draw-items.ts`): `wall.surfacePattern` (pohled, řez, půdorys koruny zídky),
  `slab.surfacePattern` (půdorys shora, podhled v řezu, čelo v pohledu), `roof.surfacePattern`,
  `covering.surfacePattern` (úpravy místností bez formátu dlaždice). Každá jde zapnout zvlášť pro půdorys,
  pohled a řez (pole `views`).
- Funkce grafiky umí „proč“ (základ 11). U plochy bez vzoru řekne důvod: styl, pravidlo, materiál bez
  šrafy, nebo „vzor je v tomto měřítku hustší než 0,5 mm“.

### 4.4 Plocha prvku – přepisy (ukotvení a přetření)

```
Element (stěna, deska, střecha) {
  surfaces?: Record<klíč plochy, {
    appearanceId?: string            // přetření povrchem z knihovny; chybí = povrch materiálu krajní vrstvy
    origin?: { x: number; y: number } // posun počátku vůči automatickému bodu (mm v u, v), jako tileOrigins
    angle?: number                   // natočení navíc k natočení materiálu (°)
  }>
}
```

- Plochy v místnosti už mají své úložiště: úpravy, zóny, díly a `tileOrigins` v `room.coverings`. Tam se nic
  nezdvojuje. Úprava bez formátu dlaždice bere povrchovou šrafu svého materiálu a počátek z `tileOrigins`
  pod tímtéž klíčem.
- Uložený záznam je **přepis se zámkem** (základ 16). Prvek se smí měnit (prodloužit, posunout, znovu
  vygenerovat deska ze stěn), přepis zůstane, protože je vztažený k automatickému bodu plochy. „Automaticky“
  záznam smaže.
- Formát dat se mění (nepovinná pole). Ve vývojové fázi bez migrace jen `SCHEMA_VERSION` +1 (pokyn
  2026-12-09).

### 4.5 Odkud má plocha materiál a vzor (pořadí, první vyhrává)

1. **Úprava povrchu místnosti s formátem dlaždice** → spárořez (dnešní). Povrchová šrafa se nekreslí, aby
   na ploše nebyly dvě mřížky.
2. **Úprava povrchu místnosti bez formátu** → povrchová šrafa jejího materiálu (palubkový obklad, parkety).
3. **Přetření plochy prvku** → povrch z knihovny povrchů.
4. **Krajní vrstva skladby** na té straně (líc stěny, horní vrstva desky, krytina střechy) → výchozí povrch
   jejího materiálu.

Pak rozhodne funkce grafiky (pravidlo, přepis prvku, položka stylu).

### 4.6 Knihovna povrchů (pokyn uživatele 2026-12-11)

Asi 50 povrchů s českými názvy ve stromu kategorií: Dřevo – fasády · Dřevo – podlahy a terasy · Beton ·
Zdivo a obklady z cihel · Omítky · Dlažby · Obklady · Kámen · Střešní krytiny · Kov · Sklo · Terén a zeleň ·
Vlastní. Výběr povrchu (výchozí povrch materiálu, přetření plochy) je strom s vyhledáváním. Barvy podle RAL /
NCS, rozměry formátů z veřejných údajů výrobců jako fakta (lícovka 240 × 71, dlažba 600 × 600, zámková dlažba
200 × 100, taška 300 × 330, šindel 1000 × 333). Textury jen odkazem na CC0 (ambientCG, Poly Haven), nic
z komerčních programů.

### 4.7 Přetažení povrchu na plochu ve 3D (pokyn uživatele 2026-12-11)

„Povrchový materiál se dá myší přetáhnout ze seznamu přímo na plochu ve 3D.“ Praxe: Twinmotion táhne
materiál z knihovny na objekt, Archicad Surface Painter a Revit Paint zvýrazní plochu pod kurzorem a přetřou
jednu plochu; Archicad má „All Similar Faces“, SketchUp Ctrl / Shift pro sousední a stejné plochy.
Odkud: panel **Povrchy** (strom s hledáním) a řádek v panelu **Materiály** (táhne výchozí povrch materiálu).
Při tažení nad 3D: plocha pod kurzorem se podbarví a orámuje, štítek „povrch → plocha“ (nebo proč sem ne).
Puštění = `surface.paint` (jeden krok Zpět, stejný výsledek z info boxu i AI). Esc nebo puštění mimo nic nemění.

## 5. Kde se kreslí

| Kde | Které plochy | Položka / volba | Výchozí Projekt | Výchozí Studie |
|---|---|---|---|---|
| Pohled, fasáda | líce a čela natočená k divákovi, po zakrytí bližšími | `*.surfacePattern` › pohled | ano | ano |
| Řez | pohledové plochy za rovinou řezu (řezaná plocha má dál šrafu řezu) | › řez | ano | ano |
| Výkres obkladu | úpravy bez formátu (dřevěný obklad stěny) | `covering.surfacePattern` | ano | ano |
| Půdorys | plochy viditelné shora pod rovinou řezu: deska bez místnosti (terasa), střecha, koruna zídky | › půdorys | ano | ano |
| Půdorys – podlahy místností bez formátu | podlaha s úpravou bez dlaždice | `covering.surfacePattern` › půdorys | ne | ne |
| 3D | všechny viditelné plochy | volba 3D pohledu, jinak styl | ano | ano |
| Elektro | – | – | ne | – |

- **Pohled a řez:** pro každou viditelnou plochu se spočítají čáry v (u, v). Pak se přes rámec a promítnutí
  přenesou do výkresu a oříznou viditelnou částí plochy. Zakrytí řeší dnešní funkce (`difference` jako
  u barevných pohledových ploch). Šikmý líc tak má vzor zkrácený jako v Revitu.
- **Půdorys:** horní plocha desky, koruny nebo roviny střechy minus řezané a vyšší prvky. Rovina střechy se
  promítne shora, takže řady tašek jsou rovnoběžné s okapem a zhuštěné podle sklonu.
- **3D:** čáry jako spáry (`joint-lines.ts`): úsečky 2 mm před lícem, jedna síť na plochu, počítané jen při
  změně modelu. Režimy jsou stejné jako u spár: **Materiály, Bílý model a Skryté hrany ano**, Čárový a Skica
  ne. Ořezový kvádr a rovina řezu ořízne i čáry.
- **Hustota:** vyjde-li rozteč vzoru na papíře pod 0,5 mm (cihly 81 mm v 1 : 200 = 0,4 mm), plocha se
  nešrafuje, aby se z ní nestala černá skvrna. Funkce grafiky řekne proč. Ve 3D se při velkém oddálení
  čáry skryjí stejně (rozteč na obrazovce pod 3 px).
- **Export:** primitivum je soběstačná úsečka. PDF a DXF (i 3D na výkrese, jen vektorově, rozhodnutí
  uživatele) je dostanou bez další práce.

## 6. Ukotvení vzoru na ploše

### 6.1 Automaticky (dědí se z prvku)

| Plocha | Osa u | Počátek | Proč |
|---|---|---|---|
| Líc stěny (`ref`, `opp`) | vodorovně po líci, zleva při pohledu na líc | levý dolní roh líce (spodní hrana stěny) | řady obkladu a prken od soklu; Archicad bere začátek stěny |
| Čelo stěny (`start`, `end`) | vodorovně | levý dolní roh čela | jako líc |
| Oblouková stěna | délka po líci (válcový rámec, základ 23) | jako líc | rámec už máme |
| Koruna stěny (`top`) | po referenční čáře | začátek referenční čáry | |
| Deska – horní a spodní plocha | podél nejdelší hrany obrysu | začátek nejdelší hrany | terasová prkna podél hrany; natočení 90° je jedno pole |
| Deska – čelo (`edge`) | po obvodu | začátek první hrany, dole | |
| Rovina střechy (`plane:i`) | podél okapové hrany | začátek okapu, v roste po spádu | krytina se klade od okapu celou řadou |
| Podhled střechy (`soffit:i`) | podél okapu | začátek okapu | |
| Plocha v místnosti | dnešní pravidla spárořezu (zarovnání roh / střed / osa, navázání přes roh) | `tileOrigins` | beze změny |

Zarovnání dílcové šrafy (`module.align`) posune počátek jako u dlaždic: roh, střed plochy, nebo osa.
Natočení = natočení materiálu + natočení plochy, kolem počátku (`rotateAbout` z `tile-frame.ts`).

### 6.2 Ručně na jedné ploše (přepis se zámkem)

- **Klik na plochu** ve fasádě, řezu, půdorysu nebo 3D vybere plochu, ne celý prvek. Ve 3D a pohledu je to
  Tab, jako u výběru části v Revitu. Info box › **Plocha povrchu** ukáže materiál (z vrstvy / přetřeno),
  povrchovou šrafu, natočení, ikonu zámku a tlačítko **Automaticky**.
- **Posunout počátek:** na ploše je vidět bílý kroužek s křížkem jako u spárořezu (na rozdíl od Revitu).
  Táhne se s přichycením k rohům, hranám, osám a hranám otvorů, k parapetu a nadpraží (`origin-snaps.ts`
  rozšířené na plochy prvku). Číslo do trackeru je posun od automatického bodu.
- **Natočit:** pole ve stupních. Tlačítko **Podle hrany** natočí vzor podle kliknuté hrany plochy (Revit
  Align). Natočení drží úchyt i ve 3D.
- **Zarovnat na čáru vzoru:** klik na čáru vzoru a pak na hranu nebo bod plochy. Vzor se posune tak, aby
  čára ležela na hraně (Revit Align). V jádře je to výpočet posunu, ne nový druh dat.

### 6.3 Přetření (Paint)

- Nástroj **Přetřít** (štětec) je paleta materiálů. Klik na plochu = přetřít, Esc konec. Ovládá se stejně
  jako dnešní štětec typů úprav ve výkresu obkladu.
- **Vnější plocha** (fasáda, terasa, střecha, čelo desky) dostane `surfaces[klíč].materialId`.
- **Plocha v místnosti** dostane úpravu povrchu, jak to umíme dnes: štětec vybere typ úpravy, případně
  založí typ „Nátěr – <materiál>“ bez tloušťky. Druhé úložiště materiálu uvnitř místnosti nevznikne.
- **Část plochy** (sokl fasády jiným obkladem) přetře **dělení ploch**. Díly už umí líc stěny v místnosti.
  Etapa P6 je rozšíří na vnější plochy prvků (klíč plochy je stejný).
- **Zrušit přetření** = Automaticky (materiál z vrstvy). Přetření nemění tloušťku, skladbu ani priority
  spojování. Výkaz materiálů dostane řádek „přetřeno m²“.

## 7. Ovládání (princip Arditu: výběr klikem, vlastnosti v info boxu)

| Kde | Co |
|---|---|
| Editor typů › Materiály › detail | dvě sekce: **Šrafa řezu** (dnešní) a **Povrchová šrafa** (výběr ze šraf, modelové nahoře; natočení; pero; barva čar). Náhled vzorku 1 × 1 m s kótou dílce |
| Knihovna šraf | přepínač **Kreslicí (mm na papíře) / Modelová (mm skutečnosti)**. U modelové pole **Dílec**: šířka, výška, spára, vazba, zarovnání. Jsou to tatáž pole jako formát dlaždice (`TILE_FIELDS`, SchemaForm). Náhled kreslí dílec ve skutečném měřítku s kótou |
| Info box prvku | řádek „Povrchy: 2 přepsané“ s tlačítkem Automaticky vše |
| Info box › Plocha povrchu | materiál a zdroj, šrafa, natočení, Posunout počátek, Podle hrany, zámek, Automaticky |
| Panel Povrchy (vpravo) | strom povrchů s hledáním; povrch se táhne na plochu ve 3D (4.7) |
| Lišta 3D okna | vedle tlačítka Spáry tlačítko **Šrafy povrchů** (volba pohledu, jinak styl) |
| Nastavení zobrazení | položky „povrchová šrafa“ u Stěn, Desek, Střech a Úprav povrchů (půdorys / pohled / řez), význam čáry „vzor povrchu“ |

## 8. Příkazy, dotazy a krok AI (základy 6, 15)

Všechny zápisy jsou pojmenované příkazy s JSON a jedním krokem Zpět. Parametry popisuje schéma, z něj se
generuje formulář, kontrola i nástroj AI.

| Příkaz | Parametry | Co dělá |
|---|---|---|
| `hatch.create` | `name`, `units`, `module?`, `families?`, `group?` | nová šrafa v knihovně projektu (dílec = jen rozměry) |
| `hatch.update` | `id` + totéž | úprava šrafy (projeví se u všech materiálů, základ 34) |
| `material.update` (rozšíření) | `appearanceId` | výchozí povrch materiálu; totéž `material.create` a `createMany` |
| `surface.paint` | `elementId`, `face`, `appearanceId \| null`, `similar?` | přetření plochy prvku povrchem (null = zrušit; `similar` = i plochy prvku se stejným povrchem, přetažení se Shiftem). Plocha v místnosti → odkaz na `covering.setZone` |
| `appearance.create / update / delete` | povrch (název, kategorie, barva, odstín, šrafa, `format`, `scale`, barva spár, natočení, textura) | vlastní povrch; mazání s náhradou přepíše materiály, typy úprav a přetřené plochy |
| `appearance.own` | `appearanceId`, `materialId \| coveringTypeId` | vlastní kopie sdíleného povrchu pro jeden materiál nebo typ úpravy (bod 26) |
| `appearance.fromMaterial` | `materialId` | povrch z barvy materiálu bez povrchu (bod 27) |
| `coveringType.create / update` | `appearanceId`, `align` (bez formátu a odstínu) | typ úpravy odkazuje na povrch (bod 24) |
| `surface.setPattern` | `elementId`, `face`, `origin?`, `at?` (bod na ploše), `angle?`, `alignEdge?` | ruční ukotvení (přepis se zámkem) |
| `surface.reset` | `elementId`, `face?`, `what: 'paint' \| 'pattern' \| 'all'` | Automaticky (bez `face` = všechny plochy prvku) |
| `view3d.setSurfacePatterns` | `viewId`, `visible \| null` | volba 3D pohledu (null = podle stylu) |
| `display.setItems` (beze změny) | položky `*.surfacePattern` | kde se kreslí, pero, typ čáry |

| Dotaz | Vrací |
|---|---|
| `hatch.list` (rozšíření) | `units`, `module`, kolik materiálů šrafu používá jako řez a jako povrch |
| `material.list` (rozšíření) | výchozí povrch |
| `appearance.list` | povrchy projektu a knihovny: kategorie (strom), barva, šrafa, formát, textura; hledání `q` |
| `surface.faces` | plochy prvku: klíč, m², materiál a zdroj (vrstva / přetření / úprava místnosti), šrafa, počátek (automatický / zamčený), natočení |
| `surface.patternLines` | úsečky vzoru jedné plochy v (u, v) a jejich počet (jako `covering.joints`), pro kontrolu AI |
| `surface.originPoints` | body k přichycení počátku (jako `covering.originPoints`) |
| `element.graphics` (beze změny) | „proč“ se šrafa (ne)kreslí |

**Krok AI scénáře** (`ai/scenario-surface-patterns.test.ts`): „Severní fasádu obloží modřínovými prkny 140
svisle, terasu prkny 145 kolmo k domu a střechu pálenou taškou.“
1. `hatch.list` → modelové šrafy;
2. `appearance.list` (q „modřín prkna“) najde povrch Modřín – prkna svisle 140 (hatch.prkna-140);
3. `surface.paint` na `wall:opp` severní stěny;
4. `surface.setPattern` desky terasy `top`, `angle: 90`;
5. `surface.faces` a `surface.patternLines` → počet prken odpovídá délce / 140.
Stejné kroky musí jít myší se stejným výsledkem (hlídají `ai/tools.test.ts` a `tools/ui-commands.test.mjs`).

## 9. Etapy (P1–P5 vznikaly za přepínačem `?flags=povrchove-srafy`, dnes zapnutým natrvalo)

| Etapa | Obsah | Co uživatel uvidí |
|---|---|---|
| **P1 Data a knihovna** | `units`, `module`, modelové šrafy v knihovně, povrchová šrafa materiálu, editor šraf (Dílec) a materiálu, `hatch.create / update`, `SCHEMA_VERSION` +1 | v detailu materiálu sekci Povrchová šrafa s náhledem prken 140 mm a kótou; v knihovně šraf přepínač Kreslicí / Modelová |
| **P2 Pohledy, fasády, řez** | `elementFaces` v jádře (líce stěn, desek, střech s materiálem a rámcem), čáry přes `tileLayout` a `clip-line`, zakrytí, položky stylu, hustota, automatický počátek | fasáda ukázkového domu s dřevěným obkladem a cihelným soklem, krytina ve štítovém pohledu, totéž v řezu za rovinou |
| **P3 Půdorys shora** | horní plochy desek bez místnosti, střechy, koruny zídek, úpravy místností bez formátu (volba) | terasa s prkny a dlažba chodníku v půdorysu, střecha s taškami ve výkresu střechy |
| **P4 3D** | čáry šraf stejným kódem jako spáry, volba 3D pohledu, režimy | prkna, tašky a cihly ve 3D v režimu Materiály i Skryté hrany |
| **P5 Ukotvení a přetření** | výběr plochy (klik, Tab), info box Plocha povrchu, křížek počátku, natočení, Podle hrany, Přetřít, Automaticky, `surface.*` | posun prken tak, aby spára vyšla na hraně okna; přetření štítu jiným obkladem; zámek a Automaticky |
| **P6 Rozšíření** (na pokyn) | dělení vnějších ploch (díly z `division/`), navázání přes roh na fasádě, značky a motivy v mm skutečnosti, trámy a schodiště, m² přetření ve výkazu | sokl fasády jiným obkladem bez nové stěny; kačírek v půdorysu |

Ke každé etapě: test pravidla s odkazem na zdroj („navrh-povrchove-srafy 6.1: …“), ukázková scéna
`?ukazka=povrchove-srafy` (dům s dřevěnou fasádou, terasou a pálenou střechou), odstavec nápovědy
`docs/napoveda/prvky/povrchove-srafy.md`, krok AI a jedna `kontrola-rozdilu`. Nábytek (`cabinet/`) ani
výkresové listy (`sheet/`) se nemění. Trám a skříně se připojí později přes `elementFaces`.

## 10. Rozhodl Code (k potvrzení se schválením návrhu, vše nastavitelné)

1. **Jedna knihovna šraf, příznak `units`** (Revit Drafting / Model). Žádná druhá knihovna „vzorů“, šrafa
   zůstává samostatnou položkou (základ 34).
2. **Šrafa řezu smí být jen kreslicí** (jako Revit), aby se řezaný detail nezmenšoval do skvrny. Povrchová
   smí být obojí. Kreslicí povrchová se ve 3D nekreslí.
3. **Dílcový vzor = formát dlaždice bez barvy** (šířka, výška, spára, vazba, zarovnání). Počítá ho
   `tileLayout`. Prkna jsou dílec 140 × 4000 na třetinu, protože praxe střídá spoje prken.
4. **Popředí jen jedno.** Pozadí je dnešní barva povrchu z funkce grafiky. Dvě vrstvy vzoru (Revit
   foreground + background) zatím ne.
5. **Spárořez vyhrává nad povrchovou šrafou** na téže ploše (pořadí v 4.5).
6. **Počátky podle tabulky 6.1.** Deska bere nejdelší hranu, ne osu x projektu: terasa natočená k domu má
   vzor rovnoběžně s domem bez nastavování. Střecha bere okap.
7. **Ruční ukotvení je posun vůči automatickému bodu**, ne pevný bod v prostoru. Při změně prvku jde vzor
   s ním (jako `tileOrigins`).
8. **Přetření v místnosti = úprava povrchu**, venku = `surfaces[].materialId`. Jeden nástroj, data podle
   vlastníka plochy (základ 14).
9. **Klíč roviny střechy = index okapové hrany.** Příkazy, které mění obrys střechy, klíče přečíslují (jako
   dnes přesahy hran).
10. **Výchozí zapnutí (rozhodnutí uživatele 2026-12-11):** Studie i Projekt ano (pohled, řez, půdorys teras
    a střech, 3D), Elektro ne; podlahy místností bez formátu ne (zahltily by půdorys). Vše jde vypnout
    v položkách kresby (Nastavení zobrazení).
11. **Pero 1** (0,13 mm), barva odvozená z barvy materiálu jako u šrafy řezu.
12. **Mez hustoty 0,5 mm na papíře** pod tím se nešrafuje. Mez šraf řezu je 0,7 mm, tady je nižší, protože
    čáry vzoru jsou méně podstatné.
13. **Ve 3D režimy jako spáry** (Materiály, Bílý model, Skryté hrany). Pero se ve WebGL nese jen v datech
    (čáry 1 px), silné čáry až s exportem.
14. **Výběr plochy Tabem** ve 3D a pohledu (Revit). Klik bez Tabu vybírá dál celý prvek.
15. **Výchozí povrchové šrafy jen u jednoznačných materiálů** (krytiny a nové obkladové materiály). Zdivo,
    beton a dřevo konstrukční zůstanou bez, aby se fasády bez obkladu nezačaly šrafovat.

16. **Povrch = samostatná položka (`Appearance`, jako Revit „Appearance asset“), v `display` vedle šraf**:
    je to grafika (základ 11), převzít jde se zobrazením. Materiál na něj odkazuje `appearanceId` (výchozí
    povrch), přetření plochy ukládá `appearanceId`. Pole `surfaceHatch*` u materiálu zrušena (vývojová fáze).
17. **Knihovna povrchů je v kódu jako knihovna šraf**, projekt drží jen kopie použitých a vlastní povrchy.
    Nový projekt ji tak „má“ celou bez stovek záznamů v souboru; Převzít nastavení › Povrchy přenese vlastní.
18. **Úprava povrchu v místnosti** bere povrch přes svůj materiál (výchozí povrch); přímý výběr povrchu
    v typu úpravy přijde s etapou covering.surfacePattern. *Nahrazeno bodem 24 (typ úpravy odkazuje na povrch).*
19. **Smazání povrchu** chce náhradu, když ho drží materiál nebo přetření; bez použití se smaže hned.
20. **Plocha pod kurzorem ve 3D** podle bodu a normály zásahu (`elementFaceAt`): normála odliší líc od ostění,
    čela a horní hrany, vzdálenost do 15 mm od roviny a obdélník plochy odliší roviny střechy. Ostění,
    čela a plochy jiných prvků (okna, schody) se přetažením nepřetírají – štítek řekne proč.
21. **Shift při puštění = i ostatní plochy prvku se stejným povrchem** (Archicad All Similar Faces): obě roviny
    sedlové střechy, obě strany příčky. Jeden příkaz `surface.paint › similar`, jeden krok Zpět.
22. **Tažení jen do 3D okna**; půdorys a pohled přijdou s nástrojem Přetřít (klik místo tažení, fronta PS-2),
    protože tam je třeba vybrat stranu stěny a plochu v 2D jinak než paprskem.
23. **Barvu plochy ve 3D určuje povrch** (pokyn uživatele přes koordinátora 2026-12-12; Revit Paint,
    Archicad Surface Painter): přetřený povrch, jinak výchozí povrch materiálu, jinak barva materiálu.
    Těleso vrstvy má barvu výchozího povrchu, přetřená plocha tenkou plochu své barvy 1 mm před lícem
    (jako povrchy místností, jen v režimu Materiály). Barvu z pravidla grafiky to nepřepíše.

**Sjednocení povrchů** (pokyn uživatele 2026-12-12 přes koordinátora: „u všech materiálů chci mít možnost je
editovat v editoru typů… barvu a velikost šrafy“; Archicad Stavební materiál › Povrch, Revit Surface Pattern):

24. **Vzhled má jen povrch.** Povrch nese barvu, odstín NCS / RAL (`colorRef`), šrafu, **formát dílce**
    (`format`: šířka, výška, spára, vazba – přebíjí dílec šrafy), **měřítko čárové šrafy** (`scale`), barvu
    spár (`lineColor`) a natočení. Typ úpravy povrchu nemá vlastní formát ani odstín: `appearanceId`
    (prázdné = výchozí povrch materiálu, pak barva materiálu) a `align`. V místnosti zůstává jen spárořez
    (počátek, navázání). Obklad, dlažba a sokl potřebují povrch s dílcem; nový typ bez povrchu dostane
    výchozí povrch druhu z knihovny. Kazetový podhled = povrch s dílcem (rastr a profil), bez něj hladký.
25. **Úprava z kontextu.** Sekce Povrch u materiálu i u typu úpravy ukáže přímo pole jeho povrchu (zápis
    `appearance.update` do jednoho povrchu). Záložka **Povrchy** v editoru typů je přehled celé knihovny,
    dosavadní záložka typů úprav se jmenuje **Úpravy povrchů**. Panel Povrchy vpravo je výběr a tažení
    s tlačítkem „Upravit v editoru typů“.
26. **Sdílený povrch:** editor ukáže „Používá: 3 materiály, 2 úpravy, 1 plocha“ a nabídne **Vlastní kopii**
    (`appearance.own`: kopie povrchu „Název (materiál)“ a přepojení jen tohoto materiálu nebo typu, jedno Zpět).
    Změna sdíleného povrchu se tak nepropíše bez upozornění.
27. **Každý materiál má povrch.** Knihovna materiálů, úprav, střech a trámů odkazuje na povrchy kategorie
    „Materiály a úpravy“ (barva shodná s materiálem). Materiál bez povrchu nabídne „Vytvořit povrch“
    (`appearance.fromMaterial`: povrch z barvy materiálu, bez šrafy).
28. **Šrafa řezu zůstává u materiálu** (základ 34); povrch je jen vzhled plochy. Formát dat: `SCHEMA_VERSION` 89 → 90 bez migrace (vývojová fáze).

## 11. Otázka pro uživatele – zodpovězeno

**Mají se povrchové šrafy kreslit i ve stylu Studie (fasády a 3D), nebo jen v Projektu?**
Uživatel 2026-12-11: i ve Studii, i v Projektu; vypnout půjdou v Nastavení zobrazení (bod 10).
