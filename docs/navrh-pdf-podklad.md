# Návrh – PDF výkres jako 2D podklad, ze kterého AI postaví nábytek (k odsouhlasení)

Stupeň **Velká věc – návrh** (2026-12-18). Zatím bez kódu. Navazuje na základy 6, 9, 13, 15, 20, 22, 28,
29, 31, 32, na Editor 2D (`navrh-editor-2d-1.md`, `-2.md`, ED1–ED5), na „ukázat místo popsat“ u schodiště
(`input.shapes`, `stair.setStep › shapeId`) a na atyp nábytku (A1–A3d, `navrh-atyp-nabytek-2.md`).
Značení: **[R]** rozhodl uživatel, **(Code)** podle praxe, k potvrzení v části 9.

**Obsah:** 0 zadání · 1 průzkum praxe · 2 knihovna pro čtení PDF · 3 co je dnes v kódu · 4 pojetí ·
5 data · 6 příkazy, dotazy a MCP · 7 co se znovu použije u ruční skici · 8 etapy · 9 Rozhodl Code ·
10 rizika · 11 otázka · zdroje.

---

## 0. Zadání a proč

- **[R] 2026-12-18:** vektorový podklad se zapracuje jako „trénink“ na téměř dokonalých datech, aby se
  ověřilo, že AI podle podkladu staví správně. Až to s vektorem půjde, přijde na řadu **ruční skica** (fotka
  nebo sken), což je hlavní případ v praxi. Návrh proto odděluje „odkud čáry jsou“ (PDF, později skica) od
  „co se s nimi dělá“ (měřítko, výřezy, obrysy, kóty, vazba tvaru na prvek) – druhá polovina je společná.
- **[R] 2026-12-18:** mění se rozhodnutí `rozhodnuti-platforma-ui-vystupy.md` kap. 20: PDF podklad =
  **vektory, kde jsou, jinak obrázek** (dřív „obrázek pod kresbu“). Zapsáno tamtéž s datem.
- **Důvod:** při druhém testu pultu recepce přes MCP dostala AI z PDF jen obrázek stránky a vytažený text,
  ne čáry. Tvar odhadla a model výkresu neodpovídal. Testovací výkres (reálná zakázka, do repa nejde) je
  přitom datový: stovky vektorových cest (úsečky, Bézierovy křivky, obdélníky), nábytek barevně, kóty jako
  čáry + text. Ověřeno lokálně (PyMuPDF `get_drawings()`), výsledek rozboru v 1.8 bez dat klienta.

---

## 1. Průzkum praxe

### 1.1 Jak to řeší programy

| Program | Podklad (jen zobrazit, přichytávat) | Převod na čáry | Měřítko |
|---|---|---|---|
| **AutoCAD** | `PDFATTACH` – podklad, přichycení k jeho geometrii | `PDFIMPORT` – čáry, oblouky, šrafy, texty; **hladiny z PDF** (`PDFIMPORTLAYERS` 0 = hladiny PDF s předponou, 1 = po druzích objektů, 2 = aktuální hladina); texty SHX jsou v PDF jen čáry → `PDFSHXTEXT` je rozpozná (práh 95 %, často s dočištěním) | při vložení měřítko a natočení; pak `SCALE` s referencí |
| **Archicad** | Umístit externí výkres (PDF) jako Výkres | **Rozložit do aktuálního pohledu** – čáry, výplně, jednořádkové texty, ne stěny; jen vektorové PDF; doporučené **sloučení čar a výplní** (Linework / Fill Consolidation) kvůli nadbytečným kouskům | měřítko výkresu při umístění |
| **Revit** | Vložit › Import PDF (stránka, DPI pro obrázek), **Povolit přichycení** k vektorům | nepřevádí; obkresluje se čarami | **dvoubodově:** Měřítko (RE) – dva body přes známou vzdálenost, pak skutečná hodnota; nebo vodorovné / svislé měřítko ve vlastnostech; kóty na PDF nefungují |
| **Bluebeam Revu** (výkazy z PDF) | práce přímo nad PDF | – | **Kalibrovat:** dva body na známé kótě, „přichytit k obsahu“, Shift = vodorovně; **ověřit druhou kótou**; měřítko po stránkách / výřezech, delší základna = menší chyba |
| **Výrobní programy nábytku** (Cabinet Vision, Polyboard) | DXF jako půdorys místnosti, přichycení k bodům | tvar desky z DXF / CAD; časté potíže s jednotkami | z jednotek DXF |

Společné: (1) **dva režimy** – podklad k obkreslení a přichycení, nebo rozložení na čáry; (2) měřítko se
**ověřuje**, ne jen zadá; (3) rozložené PDF je „rozsypané“ a potřebuje sloučení; (4) nikdo nepřevádí PDF
rovnou na prvky – to je u nás práce AI nad daty.

### 1.2 Kalibrace měřítka
1. **Z popisu měřítka** na listu („M 1:25“ v razítku nebo titulku pohledu) – rychlé, ale list může mít
   pohledy v různých měřítkách a razítko lže, když se tiskne „přizpůsobit stránce“.
2. **Dvoubodově podle kóty** (Revit, Bluebeam): klik na dva body, zadat skutečnou délku. Nejspolehlivější.
3. **Ověření** jinou kótou (Bluebeam): odchylka nad toleranci = chyba měřítka nebo tisk nepřesně.
4. **Po výřezech:** Bluebeam umí víc měřítek na jedné stránce (Viewports).

### 1.3 Výběr oblasti nebo pohledu na listu
List obvykle nese půdorys, pohledy, řezy a razítko vedle sebe. Programy to nerozlišují – uživatel vloží
celou stránku a ořízne (Revit, AutoCAD ořez podkladu) nebo kreslí výřez (Bluebeam Viewport). Pro AI je
rozdělení na výřezy nutné: jinak neví, že čára vpravo je pohled, ne kus půdorysu.

### 1.4 Hladiny a barvy
- PDF z AutoCADu / Archicadu umí nést **hladiny** (volitelný obsah, OCG – skupina, kterou jde v prohlížeči
  zapnout a vypnout). Při tisku „s informací o hladinách“ zůstanou názvy CAD hladin.
- Bez hladin zbývá **barva a tloušťka** čáry (AutoCAD `PDFIMPORTLAYERS 1` tvoří hladiny po druzích, my
  po barvách). Přerušované čáry tiskárna často rozseká na kousky (v PDF bez vzoru čáry).

### 1.5 Oblouky z Bézierových křivek
PDF nezná oblouk ani kružnici; tiskárna je zapíše jako **kubické Bézierovy křivky** (kružnice = 4 křivky,
čtvrtkruh s koeficientem ≈ 0,5523), nebo jako **lomenou čáru** z krátkých úseček. Zpětně: střed leží na
normálách v koncových bodech, poloměr = vzdálenost ke koncům; shoda se ověří v polovině křivky (tolerance).
Nesouhlasí-li, křivka se nahradí lomenou čárou nebo dvojicí oblouků (biarc – dva tečně navazující oblouky).

### 1.6 Spojení čar do uzavřených obrysů
Tiskárna kreslí skoro každou úsečku jako samostatnou cestu, uzavřených cest je málo. Programy proto mají:
- **sloučení** navazujících úseček (Archicad Linework Consolidation, AutoCAD `JOIN` / `PEDIT › Join`
  s tolerancí),
- **obrys kliknutím dovnitř** – AutoCAD `BOUNDARY` (BO), Archicad Kouzelná hůlka: najde nejmenší uzavřenou
  oblast kolem bodu i z čar, které se jen kříží nebo dotýkají (T-styky).

### 1.7 Texty a kóty
- Texty v PDF jsou buď **skutečný text** (TrueType – dá se přečíst s polohou, natočením a velikostí), nebo
  **čáry písmen** (SHX – potřebují rozpoznání, AutoCAD `PDFSHXTEXT`).
- **Kóta v PDF není objekt:** je to čára, značky (šikmé čárky nebo šipky), pomocné čáry a text. Rozpoznání
  = spárovat číslo s rovnoběžnou čárou pod ním a se značkami / pomocnými čarami na jejích koncích.

### 1.8 Co ukázal rozbor testovacího výkresu (bez dat klienta)
- PDF z AutoCADu, **jedna stránka A3** (= 2 × A4), měřítko 1:25, **hladiny z AutoCADu zachované** (asi
  15 OCG s názvy podle kancelářského standardu: nábytek v půdorysu, nábytek v pohledu, typový nábytek,
  konstrukce, kóty, pomocné kóty, texty, elektro, razítko).
- Nábytek kreslený modře, kóty a konstrukce jinou barvou; **všechny čáry plné** (přerušované nejsou
  vzorem, ale kousky), skoro **každá úsečka je samostatná cesta**, žádná cesta není uzavřená.
- Bézierovy křivky v desítkách (oblouky nábytku a typové židle), kruhy i jako krátké úsečky.
- Texty jsou skutečný text (TrueType), vodorovné i svislé; čísla kót se dají přečíst.
- **Měřítko z kót:** číslo kóty ÷ délka kótovací čáry dává 1:22–1:24 (čára přesahuje za značky!);
  číslo ÷ vzdálenost **mezi značkami / pomocnými čarami** dává u většiny kót **1:24,9** → zaokrouhleno na
  řadu měřítek 1:25. Pár kót nesedí (překryté texty) – medián je spolehlivý, jednotlivá kóta ne.
- Na listu jsou **dva shluky kresby** (půdorys, pohled / řez) + razítko; dělí se podle mezer v kresbě.

---

## 2. Knihovna pro čtení PDF

| Knihovna | Licence | Co umí | Pro nás |
|---|---|---|---|
| **pdf.js** (`pdfjs-dist`, Mozilla) | Apache-2.0 | čte obsah stránky jako seznam operací (`getOperatorList`: cesty `constructPath`, barvy, tloušťky, transformace), text s polohou (`getTextContent`), hladiny (`getOptionalContentConfig`, značky `beginMarkedContentProps` OC), vykreslí stránku do obrázku; běží v prohlížeči i v Node | **ano** |
| MuPDF.js | AGPL | vše, výborné cesty | ne – AGPL by „nakazila“ program |
| PDFium (WASM) | BSD / Apache | vše, velké | zbytečně velké, horší API pro JS |
| pdf-lib | MIT | PDF vytváří a upravuje, obsah stránky nevykládá | jen na vymyšlené testovací PDF (viz 8, PD1) |

- **Velikost:** balíček `pdfjs-dist` je rozbalený desítky MB (všechny sestavení), do aplikace jde jen
  sestavení s workerem, řádově 1–1,5 MB. **Rozhodl Code 2:** načítá se až při prvním importu (dynamický
  import), start programu se nezpomalí.
- **Formát operací se mezi verzemi mění** (pdf.js 5 skládá cesty jinak než starší) → verze zamčená a čtení
  operací jen v jednom souboru s testem na vymyšleném PDF.

---

## 3. Co je dnes v kódu (`main` 09d0319d, SCHEMA 122)

- **2D kresba** (`packages/core/src/drafting/`): čára, křivka s oblouky (`bulges`), oblouk, kružnice,
  šrafa, text, popiska, kóta 2D (s pevným textem `text`); vlastník podlaží / řez / výkres / razítko /
  **blok Editoru 2D**; pero číslem, barva, skupina anotací (hladina ED2b), role čáry (obrys, vnitřní…).
- **Editor 2D** (ED1–ED5): okno přes celou plochu, hladiny à la AutoCAD, úpravy (Spojit, Rozložit, Odsadit,
  Zaoblit…), kóty 2D, úchopy F3. Spojit už slučuje navazující konce do 0,1 mm.
- **Import DXF** je navržený (`navrh-editor-2d-1.md` kap. 7: vlastní čtečka v jádře, tabulka hladina ×
  tloušťka × barva × importovat, nastavení jako JSON) – PDF ho napodobí.
- **„Ukázat místo popsat“:** dotaz `input.shapes` (tvary z 2D kresby s id, body, plochou) a
  `stair.setStep › shapeId` – AI tvar nepřekresluje, předá id.
- **Nábytek:** obrys dílce `cabinet.setBoardOutline › contour` (body + oblouky), dráha profilového dílce
  a ohýbané desky z bloku Editoru 2D (`blockId`), `cabinet.addLedge`, `addSlats`, `addBentBoard`.
- **Platform** (`persistence/platform.ts`) umí jen textové soubory (`readText`); PDF je binární.
- **Most MCP** čte soubory z cesty (Node), s programem mluví přes `app_use`; `drawing_render` kreslí
  pohledy do PNG.

---

## 4. Pojetí

### 4.1 List podkladu – neutrální formát mezi zdrojem a jádrem
- **Čtečka** (pdf.js) převede stránku na **list podkladu**: JSON s cestami (úsečky, Bézierovy křivky,
  uzavření), u každé hladina PDF, barva, tloušťka v mm papíru; texty s polohou, natočením a výškou;
  velikost stránky; volitelně obrázek stránky. Souřadnice v **mm papíru**, počátek vlevo dole, osa y
  nahoru (jako PDF i naše kresba).
- **Jádro** dostane jen list podkladu (základy 9, 13): čištění, výřezy, měřítko, kóty, obrysy a rozbor jsou
  čisté funkce v `packages/core/src/underlay/`, testované na JSON bez PDF.
- **Proč:** stejný list podkladu později vyrobí **vektorizace skici** (AI nebo trasování z obrázku) – jen
  s mírou jistoty u každé čáry. Všechno za čtečkou zůstane (část 7).

### 4.2 Podklad = samostatná položka projektu s vlastní 2D kresbou
- Podle praxe (AutoCAD podklad, Revit / Archicad výkres) je PDF **jedna věc**, kterou jde umístit, zamknout,
  skrýt nebo smazat najednou, a uvnitř má čáry. U nás:
  - **Podklad** (`underlay`) = položka projektu: zdroj (název souboru, stránka), hladiny PDF s rolí,
    výřezy s měřítkem a umístěním, volitelně obrázek.
  - **Čáry podkladu** = běžná 2D kresba (základ 22) s novým vlastníkem `{ kind: 'underlay' }` v mm papíru –
    stejně jako blok Editoru 2D. Fungují na ně všechny nástroje ED1–ED4 (Spojit, Rozložit, Měřit, kóty,
    úchopy) a dotazy; nic se neprogramuje podruhé.
- **Zobrazení:** podklad se otevře v **Editoru 2D** (účel „Podklad“: celý list, panel hladin a výřezů,
  kalibrace). **Výřez půdorysu** se umístí na podlaží (bod, natočení) a kreslí se v půdorysu jako
  **polotón** pod modelem (Revit „Underlay“, Archicad podklad), s přichycením F3. Umístění patří podlaží
  a skupině anotací „Podklad“ (základ 28), takže jde vypnout jako ostatní anotace.
- **Grafika:** barva a tloušťka z PDF se drží jako data čáry (pero = nejbližší ISO 128, základ 32); polotón
  a „jen obrysy nábytku“ dělá funkce grafiky novou kategorií *Podklad* (základy 11, 30) – žádné pevné barvy
  v generátorech.
- **PDF bez vektorů** (sken, fotka uložená do PDF) → podklad jen s obrázkem stránky; kalibrace, výřezy
  a umístění fungují stejně (část 7).

### 4.3 Výřezy listu (pohledy na listu)
- Import navrhne výřezy **sám**: shluky kresby oddělené mezerou (1.8), razítko podle hladiny / polohy
  v rohu; titulky pohledů („PŮDORYS“, „POHLED A“, „ŘEZ B–B“) z nejbližšího většího textu.
- Výřez má **druh** (půdorys, pohled, řez, detail, jiné, ignorovat), **měřítko**, **počátek** (u pohledu
  a řezu bod ±0 = levý konec čáry podlahy) a u půdorysu **umístění** na podlaží.
- Uživatel výřez opraví tažením rohu v Editoru 2D, AI příkazem `underlay.setRegion` (stejný výsledek).

### 4.4 Měřítko
Pořadí (Code, podle 1.2 a 1.8), u každého výřezu zvlášť:
1. **Z kót** – medián poměru „číslo ÷ vzdálenost značek“ zaokrouhlený na řadu měřítek (1:1, 2, 5, 10, 20,
   25, 50, 100, 200, 250, 500). Platí, když souhlasí aspoň 3 kóty a ≥ 70 % rozpoznaných kót.
2. **Z textu** „1:xx“ / „M 1:xx“ v titulku výřezu nebo v razítku.
3. **Dvoubodově** (Revit, Bluebeam): dva body s přichycením, skutečná délka.
- Vždy **ověření:** všechny rozpoznané kóty se přeměří; info box ukáže „měřítko 1:25 · 14 kót souhlasí,
  1 nesouhlasí (o 38 mm)“. Nesouhlasící kóta se zvýrazní – často je to chyba výkresu, kterou má architekt
  vidět, a AI se podle ní řídit nesmí bez dotazu.
- Kalibrace mění **jen měřítko výřezu**; čáry zůstávají v mm papíru (žádné přepočítávání dat, základ 29
  obdobně).

### 4.5 Čištění při importu (Archicad „sloučení“)
Výchozí zapnuté, každé jde vypnout v dialogu (a parametrem příkazu):
1. **Duplicity** – stejné úsečky přes sebe (tiskárna kreslí hrany dvakrát) se smažou.
2. **Spojení** navazujících úseček a křivek **na stejné hladině a barvě** do křivek (tolerance 0,05 mm
   papíru = 1,25 mm ve skutečnosti při 1:25); souosé úseky do jedné.
3. **Oblouky** z Bézierových křivek a z řad krátkých úseček (1.5) do 0,05 mm papíru; kružnice ze 4 křivek.
4. **Rozsekané přerušované čáry** (řada krátkých souosých úseků se stejnými mezerami) → jedna čára s typem
   čáry „čárkovaná“ (zakrytá hrana nábytku je pro AI důležitá).
- Hlášení (vymyšlený pult): „Načteno 640 cest → 214 položek: 120 křivek, 38 oblouků, 6 kružnic, 41 kót, 9 výřezů textu;
  smazáno 23 duplicit.“

### 4.6 Obrys kliknutím dovnitř (AutoCAD BOUNDARY)
- Nástroj **Obrys** v Editoru 2D i v půdorysu: klik dovnitř oblasti → uzavřená křivka po nejbližších
  čarách vybraných hladin, i přes T-styky a křížení; náhled před klikem (standard ručního kreslení).
  Výsledek je nová položka kresby podkladu (role Obrys) s id.
- Totéž příkazem `underlay.boundary { underlayId, at | seed }` a dotazem, který obrysy jen najde (část 6).
- Obecný: bude se hodit i v půdorysu bez podkladu (obrys místnosti z 2D čar, šrafa kliknutím).

### 4.7 Kóty podkladu
- Rozpoznaná kóta (1.7) se uloží jako **kóta 2D** (`kind: 'dim'`, body = značky, `text` = vytištěné
  číslo). Jádro tak má zároveň **vytištěnou hodnotu** a **změřenou délku** – rozdíl je kontrola měřítka
  i výkresu.
- Kóta nese, ke kterým čarám podkladu přiléhá (nejbližší rovnoběžné hrany na pomocných čarách), takže AI
  dostane „tato hrana obrysu má podle výkresu 2 000“.

### 4.8 Jak AI pozná desku, bok, lamely a spáruje půdorys s pohledy
Jádro AI nic „nevykládá“, jen připraví **fakta** (dotaz `underlay.analyze`); rozhodnutí dělá AI a zapíše
ho příkazy (role hladin, druh výřezu, párování). Fakta:
1. **Hladiny s rolí** – návrh role podle názvu (nábytek / pohled / kóty / konstrukce / text / razítko;
   slovník českých a anglických kořenů jako data, základ 30) a statistiky (počet čar, barvy, uzavřené
   obrysy). Bez hladin role po barvách.
2. **Uzavřené obrysy** v každém výřezu (4.6 bez kliknutí: všechny nejmenší oblasti z čar nábytku) s plochou,
   obalem a vnějším / vnitřním vztahem. Největší vnější obrys nábytku v půdorysu = **pracovní / horní
   deska** (kandidát).
3. **Dvojice rovnoběžek** ve vzdálenosti 8–60 mm (skutečných) = **tloušťka desky** (bok, čelo, police);
   v pohledu svislé dvojice = boky, vodorovné = desky.
4. **Řady** – n stejných tvarů nebo rovnoběžek se stejnou roztečí = **lamely**, příčky, nohy (počet,
   rozteč, šířka).
5. **Texty u obrysu** (popisky materiálu, „LTD 18“, „lamely“) – nejbližší text a text spojený popiskou.
6. **Párování výřezů** – pohled a půdorys se na výkrese kreslí v promítání: pohled leží pod / vedle
   půdorysu a jeho šířka odpovídá rozměru půdorysu v jedné ose. Jádro spočítá kandidáty: osa, posun,
   shoda šířky (mm), shoda kót se stejnou hodnotou; značka řezu v půdorysu (písmeno) ↔ titulek řezu.
7. **Kóty** s hodnotou, změřenou délkou a přilehlou hranou (4.7).
- Výstup je stránkovaný po výřezech a hladinách (velký list nesmí zahltit AI).

### 4.9 Vazba tvaru na prvek – „tvar se nepřekresluje“
- Nábytkové příkazy, které berou obrys nebo dráhu (`cabinet.setBoardOutline`, dráha `addProfilePart`
  a `addBentBoard`, `addLedge`, nově i `cabinet.add` s půdorysem z obrysu), dostanou parametr
  **`shapeId`** (položka kresby podkladu, bloku nebo podlaží) – jako `stair.setStep › shapeId`.
- Jádro přepočte mm papíru → mm skutečné (měřítko výřezu) → souřadnice podlaží (umístění výřezu) nebo
  roviny pohledu (počátek výřezu: u = podél pohledu, z = výška). AI nikdy nepočítá měřítko ani posun.
- Obrys se při použití **zkopíruje** do prvku (kresba se pak dá smazat, podklad odstranit) a prvek si
  pamatuje `fromShape` jen jako informaci (Code 7).
- **Kontrola zpět:** dotaz `underlay.compare { elementId, regionId }` změří největší odchylku obrysu
  prvku (půdorys nebo pohled) od čar podkladu → „pracovní deska: max. odchylka 2 mm; bok vlevo: 40 mm
  (hrana 3)“. To je ověřovací smyčka AI místo odhadu z obrázku.

---

## 5. Data (SCHEMA +1, bez migrací – vývojová fáze)

```ts
interface Underlay {                      // m.underlays[id]
  id: Id; name: string;
  source: { kind: 'pdf' | 'image'; file: string; page: number; size: Vec2 /* mm papíru */ };
  layers: UnderlayLayer[];                // hladiny PDF (nebo „barva #0080FF“)
  regions: UnderlayRegion[];              // výřezy listu
  image?: { data: string; dpi: number };  // obrázek stránky (PDF bez vektorů; později skica)
  locked: boolean;
}
interface UnderlayLayer { id: Id; name: string; color: string | null; role: UnderlayRole; visible: boolean }
type UnderlayRole = 'furniture' | 'furnitureView' | 'construction' | 'dims' | 'text' | 'titleBlock' | 'other' | 'ignore';
interface UnderlayRegion {
  id: Id; name: string; rect: Rect;       // mm papíru
  kind: 'plan' | 'elevation' | 'section' | 'detail' | 'other' | 'ignore';
  scale: number;                          // 25 = 1:25
  scaleFrom: 'dims' | 'text' | 'points' | 'manual';
  origin: Vec2;                           // mm papíru; u pohledu ±0 a levý konec
  side?: 'front' | 'back' | 'left' | 'right'; pairedWith?: Id;   // pohled ↔ výřez půdorysu
  placement?: { storeyId: Id; at: Vec2; rotation: number };      // jen půdorys
}
// 2D kresba: nový vlastník { kind: 'underlay'; underlayId: Id }, nové volitelné pole
// Draft.srcLayer?: Id (hladina podkladu). Kóty podkladu = 'dim' s text = vytištěné číslo.
```

- Obrázek stránky v projektu jako JPEG (data URL, ~150 DPI, A3 ≈ 0,3–0,8 MB); propojený soubor až
  s ukládáním příloh (Code 8).
- List podkladu (4.1) se **neukládá** – je to jen vstup importu.

---

## 6. Příkazy, dotazy a MCP (základy 6, 15 – myš i AI stejný výsledek)

| Příkaz / dotaz | Co dělá | Myší |
|---|---|---|
| `underlay.import { sheet, name, clean?, regions? }` | z listu podkladu vytvoří podklad, čáry, kóty a navržené výřezy; jeden krok Zpět | Soubor › Importovat › PDF podklad (dialog: stránka, náhled, hladiny × role × importovat, čištění) |
| `underlay.setLayer { id, layerId, role?, visible? }` | role / viditelnost hladiny | panel Hladiny podkladu |
| `underlay.setRegion { id, regionId, rect?, kind?, scale?, origin?, side?, pairedWith? }` | upraví výřez | tažení rohu, info box |
| `underlay.addRegion` / `removeRegion` | ruční výřez | nástroj Výřez |
| `underlay.calibrate { id, regionId, a, b, length }` | dvoubodová kalibrace (pak ověření kótami) | nástroj Kalibrovat |
| `underlay.place { id, regionId, storeyId, at, rotation }` | umístí výřez půdorysu na podlaží | Umístit na podlaží (bod, natočení jako Otočit) |
| `underlay.boundary { id, at }` | obrys kliknutím dovnitř (4.6) | nástroj Obrys |
| `underlay.delete` | smaže podklad i čáry | Del |
| dotaz `underlay.list` | podklady, výřezy, měřítka, kontrola kót | – |
| dotaz `underlay.analyze { id, regionId?, layer? }` | fakta 4.8 (stránkovaně) | panel Rozbor (náhled pro uživatele) |
| dotaz `underlay.shapes { id, regionId, closedOnly? }` | jako `input.shapes`, souřadnice ve skutečných mm výřezu | – |
| dotaz `underlay.compare { elementId, regionId }` | odchylka prvku od podkladu (4.9) | barevné zvýraznění odchylek |

- **MCP:** soubor čte most (Node + pdf.js) → nový nástroj **`underlay_import { path, page }`** udělá list
  podkladu a pošle `underlay.import` do připojeného programu (`app_use`) nebo do souboru. Ostatní přes
  `command_run`. `drawing_render` umí výřez podkladu a model přes sebe (PNG) jako druhou kontrolu.
- **Instrukce AI** (`ai-session/instructions.ts` a MCP): „Nábytek podle výkresu: `underlay_import` →
  `underlay.list` (měřítko a kontrola kót; nesouhlas řekni uživateli) → `underlay.analyze` → role hladin
  a párování výřezů → stavba s `shapeId` → `underlay.compare` → nejvýš tři kola oprav.“
- Krok ve scénáři `ai/scenario*.test.ts`, dotazy v `queries/`, hlídače `ai/tools.test.ts` a
  `tools/ui-commands.test.mjs`.

---

## 7. Co se znovu použije u ruční skici

| Část | PDF (teď) | Skica (fotka / sken, později) |
|---|---|---|
| Zdroj → list podkladu | pdf.js: přesné cesty a text | AI (vidění) nebo trasování obrázku: čáry s **mírou jistoty**, kóty přečtené z rukopisu |
| Podklad, hladiny, výřezy | ✔ beze změny | ✔ (hladiny podle barvy pera / jistoty) |
| Měřítko | z kót, textu, dvoubodově | **jen z kót a dvoubodově** – skica nemá měřítko; ověření kótami je tu hlavní |
| Čištění, oblouky, spojení | ✔ | ✔ s větší tolerancí + **vyrovnání** (téměř svislé → svislé, téměř stejné → stejné) |
| Obrys kliknutím, `underlay.boundary` | ✔ | ✔ |
| Kóty jako data (vytištěné × změřené) | ✔ | ✔ – u skici **kóta má přednost** před kresbou (nekreslí se přesně) |
| Rozbor pro AI, párování výřezů | ✔ | ✔ |
| `shapeId` v nábytkových příkazech, `compare` | ✔ | ✔ – `compare` porovná s kótami, ne s čarami |
| Obrázek podkladu | jen PDF bez vektorů | vždy (fotka pod vektorizací ke kontrole) |

Navíc u skici přijde: oprava perspektivy fotky (4 rohy listu), vektorizace, „kóta řídí tvar“ (řešení
rozměrů podle kót – jako řídicí kóty A1). To je samostatný návrh po PD5.

---

## 8. Etapy (funkce za přepínačem `pdf-podklad`; PD1 mění formát → `nahledy/pd1`)

Vymyšlený testovací výkres: **„pult recepce“** z `navrh-atyp-a3d.md` (3 000 × 1 700, výška 750, oblouk
R 1 000, lamely) jako PDF 1:25 na A3 – půdorys, čelní pohled, řez, kóty, hladiny, nábytek modře, oblouky
Bézierovými křivkami, jedna přerušovaná čára rozsekaná. Vyrábí ho skript v testech (pdf-lib, MIT, jen
`devDependencies`) – přesně jako tiskárna AutoCADu (samostatné cesty, duplicity, kóty jako čáry + text).
Druhá varianta bez hladin a třetí jen obrázek (sken).

### PD1 – čtení PDF, podklad, umístění (~1,5 dne, SCHEMA +1)
Čtečka pdf.js (`packages/pdf-read/`, web i most), `Platform.readBytes`, list podkladu, `underlay.import`
bez čištění, hladiny, umístění výřezu na podlaží, polotón a přichycení, PDF bez vektorů = obrázek.
1. Import pultu → podklad se 3 výřezy a 9 hladinami; čáry nábytku modré, kóty jinak; jeden krok Zpět.
2. Panel hladin: vypnu kóty → zmizí v Editoru 2D i v půdorysu.
3. Umístit výřez půdorysu na podlaží bodem a natočením 90° → pult v půdorysu polotónem pod stěnami;
   F3 přichytí roh desky.
4. PDF bez hladin → hladiny „barva …“ po barvách; sken → podklad jen s obrázkem, výřez a umístění jdou.
5. Stejný import z mostu MCP (`underlay_import` s cestou) → stejný počet položek a hladin jako myší.
6. Program se spustí bez načtení pdf.js (síťový záznam: pdf.js až po otevření dialogu).

### PD2 – měřítko, výřezy a kóty (~1 den)
1. Pult 1:25 → výřez půdorysu „1:25 z kót · 12 souhlasí“; žádná kóta neodchylná.
2. Ve výkrese ručně přepsaná kóta (2 000 místo 2 050) → „1 nesouhlasí (o 50 mm)“ a kóta zvýrazněná.
3. Dvoubodová kalibrace přes kótu 3 000 → měřítko 1:25 (zaokrouhlení nabídne, nenutí); ověření stejné.
4. Výřez pohledu v jiném měřítku (1:20 na stejném listu) → každý výřez má své.
5. Kóty podkladu jako kóty 2D s vytištěným číslem; `underlay.list` vrátí měřítko a kontrolu stejně jako
   info box.
6. Výřezy: tři návrhy + razítko „ignorovat“; titulky „PŮDORYS“, „POHLED“, „ŘEZ A–A“ jako názvy.

### PD3 – čištění a obrysy (~1 den)
1. Import s čištěním → duplicity pryč, hlášení počtů; Rozložit + Spojit vrátí stejné křivky.
2. Oblouk R 1 000 pracovní desky z Bézierových křivek → jeden oblouk R 1 000 (± 1 mm); kružnice ze 4 křivek
   → kružnice.
3. Rozsekaná přerušovaná čára → jedna čárkovaná čára.
4. Nástroj Obrys klikem do desky → uzavřená křivka obrysu desky (rovný úsek, oblouk, rovný úsek) i přes
   T-styky s čarami lamel; náhled před klikem.
5. `cabinet.setBoardOutline { shapeId }` s obrysem podkladu → deska v půdorysu přesně na podkladu
   (`compare` 0 mm); podklad otočený o 90° → deska otočená taky.
6. Dráha ohýbané desky ze `shapeId` hrany obrysu v pohledu → výška a délka podle výřezu pohledu.

### PD4 – rozbor pro AI a MCP (~1–1,5 dne)
1. `underlay.analyze` u pultu: role hladin správně z názvů; největší obrys nábytku = deska; dvojice
   rovnoběžek 25 mm = tloušťka desky; řada lamel (počet, rozteč 40).
2. Párování: čelní pohled ↔ půdorys v ose x, shoda šířky 3 000; řez A–A ↔ značka řezu v půdorysu.
3. `underlay.compare` po záměrně posunutém boku → „bok: 40 mm“; po opravě 0.
4. Velký list (~3 000 cest) → odpověď stránkovaná, jedna stránka < 30 kB.
5. Případ v `packages/mcp/eval` s vymyšleným PDF: AI postaví pult s `shapeId` a `compare` ≤ 5 mm
   (nejvýš tři kola oprav); krok ve scénáři AI.
6. Nápověda `docs/napoveda/` › PDF podklad, ukázka `?ukazka=pd` (pult na podkladu).

### PD5 – třetí pokus pult recepce přes MCP (~0,5 dne, jen lokálně)
Skutečný výkres se do repa nedostane: test v `D:\Claude\BIM-light_test\`, zpráva do sdílených poznámek
koordinátora **bez dat klienta** (jako pokusy 1 a 2): kolik kol oprav, `compare` po dílech, co chybělo.
Nálezy do fronty; teprve pak návrh skici.

**Celkem ~5–5,5 dne.** Pořadí PD1 → PD2 → PD3 → PD4 → PD5; PD2 a PD3 se dají prohodit (PD3 nepotřebuje
kóty). Souběh: PD1–PD4 sahají do nové složky `underlay/`, Editoru 2D (nový účel) a nábytkových příkazů
(jen parametr `shapeId`) – s A4 (stoly) se kryjí jen v `commands/cabinet/`, proto PD3 až po A4.

---

## 9. Rozhodl Code (k potvrzení; vše nastavitelné)

1. **Knihovna pdf.js** (Apache-2.0); MuPDF ne kvůli AGPL. Verze zamčená, čtení operací v jednom souboru.
2. **pdf.js se načítá až při importu** (dynamický import), start programu beze změny.
3. **Čtečka mimo jádro** v novém balíčku `packages/pdf-read/` (web i most MCP), jádro dostane list podkladu
   (JSON) – základy 9, 13. `Platform` dostane `readBytes`.
4. **Podklad je samostatná položka** s vlastní 2D kresbou (vlastník `underlay`, mm papíru); výřez půdorysu
   se umísťuje na podlaží a patří skupině anotací „Podklad“. Ne „rozložit rovnou do půdorysu“ (Archicad):
   list má pohledy a řezy, které do půdorysu nepatří, a podklad jde smazat najednou. Kdo chce čáry do
   půdorysu, zkopíruje je (Kopírovat z Editoru 2D).
5. **Výřezy navrhne import sám** (shluky + titulky); měřítko po výřezech: z kót → z textu → dvoubodově,
   vždy ověření všemi kótami; tolerance shody kóty 1 % nebo 5 mm.
6. **Čištění zapnuté** (duplicity, spojení na stejné hladině a barvě, oblouky z Bézierových křivek
   a krátkých úseček, rozsekané čárkované čáry); tolerance 0,05 mm papíru.
7. **`shapeId` obrys zkopíruje** do prvku; prvek si pamatuje `fromShape` jen jako informaci. Živá vazba
   (změna podkladu = změna desky) ne – podklad se nemění, mění se model.
8. **Obrázek stránky v projektu** jako JPEG ~150 DPI; propojený soubor až s přílohami projektu.
9. **Polotón a vzhled podkladu přes funkci grafiky** (nová kategorie *Podklad*, výchozí 50 % šedi, volba
   „původní barvy“); barvy PDF zůstávají v datech čar.
10. **Role hladin ze slovníku** (nábytek, mobiliář, furniture, kóty, dim, text, razítko…) jako data
    (základ 30); AI i uživatel je přepíšou.
11. **Rozbor jen fakta, ne výklad** – jádro nehádá „tohle je bok“, dá AI obrysy, tloušťky, řady, kóty
    a párování s čísly; rozhodnutí je příkaz (role, párování), takže je vidět a jde vrátit.
12. **Nástroj Obrys (BOUNDARY)** je obecný nástroj 2D kresby (půdorys, řez, Editor 2D), ne jen podkladu.
13. **Texty SHX** (čáry písmen) se v PD1–PD4 nerozpoznávají – hláška „texty jsou čárami, čísla kót
    nepřečtu, kalibruj dvoubodově“; rozpoznání přijde se skicou (stejný problém jako rukopis).
14. **Jen jedna stránka na import**; víc stránek = víc podkladů (Revit, Archicad).

---

## 10. Rizika a co se nepodařilo ověřit

- **Formát operací pdf.js** se mezi hlavními verzemi měnil; API pro hladiny (OCG) v operacích jsem ověřil
  jen z diskuse ke kódu, ne v aktuální verzi – PD1 začne malou zkouškou (vymyšlené PDF s hladinami).
- **PDF z jiných programů** (Archicad, Revit, skenovací služby) nemusí mít hladiny ani skutečný text;
  zkouška jen na jednom reálném výkresu z AutoCADu. Proto role po barvách a dvoubodová kalibrace.
- **Rozpoznání kót** je heuristika; u hustých kót se čísla překrývají (v testu pár kót nesedělo).
  Medián a ověření to drží, jednotlivá kóta může být špatně přiřazená – AI dostane i nejistotu.
- **Velikost projektu** s obrázkem stránky; u PDF s vektory obrázek není.
- **Výkon:** tisíce cest – spojování a obrysy přes mřížku (prostorový index), cíl import < 1 s.
- **Souběh s A4** v `commands/cabinet/` (jen PD3 a PD4).

---

## 11. Otázka pro uživatele

**Má se podklad umísťovat jen na podlaží (půdorys), nebo i do pohledu / řezu modelu jako podklad pod
pohled skříně?** Doporučení: v PD1–PD5 jen půdorys na podlaží; pohledy a řezy z listu slouží AI jako data
(výřez s počátkem, `shapeId`, `compare`) a uživatel je vidí v Editoru 2D. Podklad pod pohled skříně
(obkreslování v pohledu) by přidal ~1 den a hodí se spíš pro skicu.

---

## Zdroje

- AutoCAD, import PDF: https://help.autodesk.com/cloudhelp/2023/ENU/AutoCAD-LT/files/GUID-1202CC8A-364F-4E93-8E86-6F476CD83C72.htm ;
  `PDFIMPORTLAYERS`: https://help.autodesk.com/cloudhelp/2022/ENU/AutoCAD-Core/files/GUID-F5A62383-B2F2-4003-8BE2-5E3E5419593D.htm ;
  SHX texty: https://www.autodesk.com/blogs/autocad/how-to-translate-pdf-shx-into-mtext/ ;
  doporučení k PDF: https://www.autodesk.com/blogs/autocad/pdf-import-guidance-working-with-pdf-and-autocad-dwg-data/
- Archicad, Rozložit do aktuálního pohledu: https://help.graphisoft.com/AC/27/INT/_AC27_Help/030_Interaction/030_Interaction-93.htm ;
  jen vektorové PDF: https://support.graphisoft.com/hc/en-us/articles/42189949226513-Cannot-explode-imported-PDF-into-2D-elements ;
  rozsypané čáry: https://community.graphisoft.com/t5/Collaboration-with-other/File-broken-into-thousands-of-lines-after-exploding-into-current/m-p/616442
- Revit, PDF a přichycení: https://help.autodesk.com/cloudhelp/2023/ENU/Revit-Model/files/GUID-E9C27007-5B7F-44CA-B2F7-9E26762FF342.htm ;
  měřítko dvěma body: https://ukcommunity.arkance.world/hc/en-us/articles/21565753920146-Revit-2020-PDF-Import ;
  kurz Autodesk: https://www.autodesk.com/learn/ondemand/module/moving-from-2d-to-3d/unit/6UhJszdFes3VpgEjtkKdIZ
- Bluebeam, kalibrace a ověření: https://support.bluebeam.com/revu/how-to/set-the-page-scale-on-drawing.html ;
  https://support.bluebeam.com/online-help/revu2019/Content/RevuHelp/Menus/Tools/Measure/Calibrate--MV.htm
- Výrobní programy: Cabinet Vision + DXF https://www.thermwood.com/forums/viewtopic.php?p=56846 ;
  Polyboard DXF https://wooddesigner.org/forum/polyboard/how-to-import-and-use-dxf-hardware-files-in-polyboard/ ;
  TurboCAD podklad PDF https://docs.imsidesign.com/projects/TurboCAD-User-Guide/TurboCAD-User-Guide/Drawing-Aids/PDF-Underlays.html
- pdf.js: https://www.npmjs.com/package/pdfjs-dist ; hladiny v operacích https://github.com/mozilla/pdf.js/pull/12095 ;
  cesty `constructPath` https://github.com/mozilla/pdf.js/issues/10522
- Oblouk z Bézierovy křivky: https://spencermortensen.com/articles/bezier-circle/ ;
  biarc https://raw.org/math/computer-graphics/approximating-bezier-curves-with-circular-arcs/
