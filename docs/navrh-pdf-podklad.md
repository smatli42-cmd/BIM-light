# Návrh – AI čte PDF výkres a podle něj postaví nábytek (schváleno)

Stupeň **Velká věc – návrh** (2026-12-18, přepracováno týž den podle upřesnění uživatele). **[R] 2026-12-18
schváleno celé** („PDF schvaluji“) včetně Rozhodl Code 1–14 (část 10); otázka z části 12 zodpovězena.
Navazuje na základy 6, 9, 13, 15, 22, 28, 32, na most MCP (`packages/mcp`), na „ukázat místo popsat“ u
schodiště (`input.shapes`, `stair.setStep › shapeId`), na atyp nábytku (A1–A3d, `navrh-atyp-nabytek-2.md`)
a na Editor 2D (`navrh-editor-2d-1.md`, `-2.md`). Značení: **[R]** rozhodl uživatel, **(Code)** podle
praxe, k potvrzení v části 10.

**Obsah:** 0 zadání · 1 průzkum praxe · 2 knihovna · 3 co je dnes v kódu · 4 pojetí · 5 nástroje MCP ·
6 postup AI a porovnání model × výkres · 7 import do programu (později) · 8 co se použije u skici ·
9 etapy · 10 Rozhodl Code · 11 rizika · 12 otázka · zdroje.

---

## 0. Zadání a proč

- **[R] 2026-12-18 – kdo s PDF pracuje:** při tvorbě nábytku se PDF **do programu primárně neimportuje**.
  S PDF pracuje **AI**: přes MCP přečte jeho vektory a podle nich nábytek navrhne a postaví. Uživatel jen
  řekne, který soubor; nic ručně neimportuje ani nekalibruje. Měřítko a výběr pohledu určuje AI.
- **[R] 2026-12-18 – trénink před skicou:** vektorové PDF jsou téměř dokonalá data, na kterých se ověří, že
  AI podle podkladu staví správně. Pak přijde **ruční skica** (fotka, sken) – hlavní případ v praxi. Návrh
  proto odděluje „odkud čáry jsou“ (PDF, později skica) od „co se s nimi dělá“ (měřítko, pohledy, obrysy,
  kóty, tabulka „co jsem přečetl“, porovnání model × podklad).
- **[R] 2026-12-18 – import jako podklad je vedlejší a později;** i ten dělá AI příkazem s parametry. Myš
  ano kvůli základu 6, ale není to hlavní cesta (část 7, etapa PM6 volitelná).
- **Rozhodnutí** `rozhodnuti-platforma-ui-vystupy.md` kap. 20 upraveno ve stejném duchu (s datem).
- **Proč:** při druhém testu pultu recepce přes MCP dostala AI z PDF jen obrázek stránky a vytažený text,
  ne čáry. Tvar odhadla a model výkresu neodpovídal. Testovací výkres (reálná zakázka, do repa nejde) je
  přitom datový: stovky vektorových cest, nábytek barevně, kóty jako čáry + text (rozbor v 1.8 bez dat
  klienta).

---

## 1. Průzkum praxe

### 1.1 Jak to řeší programy

| Program | Podklad (zobrazit, přichytávat) | Převod na čáry | Měřítko |
|---|---|---|---|
| **AutoCAD** | `PDFATTACH` – podklad s přichycením | `PDFIMPORT` – čáry, oblouky, šrafy, texty; **hladiny z PDF** (`PDFIMPORTLAYERS`: hladiny PDF, po druzích objektů, nebo aktuální); texty SHX jsou v PDF jen čáry → `PDFSHXTEXT` je rozpozná (často s dočištěním) | při vložení; pak `SCALE` s referencí |
| **Archicad** | Externí výkres (PDF) | **Rozložit do aktuálního pohledu** – čáry, výplně, jednořádkové texty; jen vektorové PDF; doporučené **sloučení čar a výplní** kvůli rozsypaným kouskům | při umístění |
| **Revit** | Import PDF (stránka, DPI pro obrázek), **přichycení** k vektorům | nepřevádí, obkresluje se | **dvoubodově** (RE): dva body přes známou vzdálenost + skutečná hodnota |
| **Bluebeam Revu** (výkazy z PDF) | práce přímo nad PDF | – | **Kalibrovat** dvěma body s přichycením, **ověřit druhou kótou**; měřítko po výřezech, delší základna = menší chyba |
| **Výrobní programy nábytku** (Cabinet Vision, Polyboard) | DXF jako půdorys místnosti | tvar desky z DXF | z jednotek DXF |

Společné: (1) PDF se buď jen podloží, nebo rozloží na čáry; (2) měřítko se **ověřuje**, ne jen zadá;
(3) rozložené PDF je „rozsypané“ a potřebuje sloučení; (4) nikdo nepřevádí PDF rovnou na prvky – to je
u nás práce AI nad daty. **PDF jako data pro AI nedává žádný z nich** – tady jdeme vlastní cestou; z praxe
bereme kalibraci s ověřením, sloučení čar a obrys kliknutím dovnitř.

### 1.2 Kalibrace měřítka
1. **Z popisu měřítka** („M 1:25“ v razítku nebo titulku pohledu) – rychlé, ale list může mít pohledy
   v různých měřítkách a razítko lže při tisku „přizpůsobit stránce“.
2. **Podle kóty** (Revit, Bluebeam): dva body přes kótu, skutečná délka. Nejspolehlivější.
3. **Ověření** jinou kótou (Bluebeam); odchylka = chyba měřítka nebo výkresu.
4. **Po výřezech** (Bluebeam Viewports) – víc měřítek na jedné stránce.

### 1.3 Pohledy na listu
List nese půdorys, pohledy, řezy, legendu a razítko vedle sebe. Programy to nerozlišují (uživatel ořízne
nebo kreslí výřez). Pro AI je rozdělení nutné: jinak neví, že čára vpravo je pohled, ne kus půdorysu.

### 1.4 Hladiny a barvy
- PDF z AutoCADu / Archicadu umí nést **hladiny** (volitelný obsah, OCG – skupina, kterou jde v prohlížeči
  zapnout a vypnout); při tisku „s hladinami“ zůstanou názvy CAD hladin.
- Bez hladin zbývá **barva a tloušťka** čáry. Přerušované čáry tiskárna často rozseká na kousky.

### 1.5 Oblouky z Bézierových křivek
PDF nezná oblouk; tiskárna ho zapíše jako **kubické Bézierovy křivky** (kružnice = 4 křivky, koeficient
≈ 0,5523) nebo jako lomenou čáru z krátkých úseček. Zpětně: střed leží na normálách v koncových bodech,
poloměr = vzdálenost ke koncům, shoda se ověří v polovině křivky. Nesedí-li, lomená čára nebo dvojice
tečně navazujících oblouků (biarc).

### 1.6 Spojení čar do uzavřených obrysů
Tiskárna kreslí skoro každou úsečku jako samostatnou cestu. Praxe: **sloučení** navazujících úseček
(Archicad konsolidace, AutoCAD `JOIN` s tolerancí) a **obrys kliknutím dovnitř** (AutoCAD `BOUNDARY`,
Archicad Kouzelná hůlka) – nejmenší uzavřená oblast i přes T-styky a křížení.

### 1.7 Texty a kóty
- Text je buď **skutečný** (TrueType – čte se s polohou, natočením, výškou), nebo **čáry písmen** (SHX).
- **Kóta v PDF není objekt:** čára, značky, pomocné čáry a text. Rozpoznání = spárovat číslo s rovnoběžnou
  čárou pod ním a se značkami / pomocnými čarami na jejích koncích.

### 1.8 Co ukázal rozbor testovacího výkresu (bez dat klienta)
- PDF z AutoCADu, jedna stránka A3, měřítko 1:25, **hladiny zachované** (asi 15, názvy podle kancelářského
  standardu: nábytek v půdorysu, nábytek v pohledu, typový nábytek, konstrukce, kóty, texty, elektro…).
- Nábytek modře, kóty a konstrukce jinou barvou; **všechny čáry plné** (přerušované jsou kousky); skoro
  **každá úsečka je samostatná cesta**, žádná cesta není uzavřená; Bézierovy křivky v desítkách.
- Texty skutečné (TrueType), vodorovné i svislé; čísla kót se dají přečíst.
- **Měřítko z kót:** číslo ÷ délka kótovací čáry dává 1:22–1:24 (čára přesahuje za značky!); číslo ÷
  vzdálenost **mezi značkami / pomocnými čarami** dává u většiny kót 1:24,9 → řada měřítek 1:25. Pár kót
  nesedí (překryté texty) – medián je spolehlivý, jednotlivá kóta ne.
- Na listu **dva shluky kresby** (půdorys, pohled / řez) + razítko; dělí se podle mezer.

---

## 2. Knihovna pro čtení PDF

| Knihovna | Licence | Co umí | Pro nás |
|---|---|---|---|
| **pdf.js** (`pdfjs-dist`, Mozilla) | Apache-2.0 | operace stránky (`getOperatorList`: cesty `constructPath`, barvy, tloušťky, transformace), text s polohou (`getTextContent`), hladiny (`getOptionalContentConfig`, značky OC), vykreslení do obrázku; prohlížeč i Node | **ano** |
| MuPDF.js | AGPL | vše | ne – AGPL by „nakazila“ program |
| PDFium (WASM) | BSD / Apache | vše | zbytečně velké |
| pdf-lib | MIT | PDF vytváří, obsah nevykládá | jen na vymyšlené testovací PDF |

- Hlavní cesta běží **v mostu MCP (Node)** – do webové aplikace se pdf.js nedostane vůbec. Až s importem
  (PM6) se načte dynamicky při prvním importu (~1–1,5 MB), start programu beze změny.
- **Formát operací se mezi verzemi mění** → verze zamčená, čtení operací v jednom souboru s testem.

---

## 3. Co je dnes v kódu (`main`, SCHEMA 122)

- **Most MCP** (`packages/mcp`, Node): čte a píše soubory sám (`files.ts`, `project_open`), s programem
  mluví přes `app_use` a `command_run`; `drawing_render` a `app_capture` dělají PNG; `ai_batch` = jeden
  krok Zpět; instrukce AI v `instructions.ts`; eval v `packages/mcp/eval`.
- **Jádro** je knihovna bez souborů – most ho volá jako funkce (tak `project_open` čte .bim).
- **2D kresba** (`drafting/`): čára, křivka s oblouky (`bulges`), kóta 2D s pevným textem, vlastník
  podlaží / řez / výkres / blok Editoru 2D; Spojit slučuje konce do 0,1 mm.
- **„Ukázat místo popsat“:** `input.shapes` a `stair.setStep › shapeId` – AI tvar nepřekresluje.
- **Nábytek:** `cabinet.setBoardOutline › contour` (body + oblouky), dráha profilového dílce a ohýbané
  desky z bloku (`blockId`), `addLedge`, `addSlats`, `addBentBoard`; dotazy `cabinets`, `cabinet-parts`,
  `outline-dims`.
- **Import DXF** je navržený (`navrh-editor-2d-1.md` kap. 7) – import PDF (PM6) ho napodobí.

---

## 4. Pojetí

### 4.1 PDF zůstává mimo projekt, AI se na něj ptá
- Uživatel: „Postav pult podle `D:\…\recepce.pdf`.“ AI zavolá nástroj mostu, most soubor přečte (Node,
  pdf.js), výsledek drží **v paměti mostu** jako **list** s id (klíč cesta + datum změny souboru). Do
  projektu se nic neukládá; formát projektu se nemění.
- AI se na list **ptá po částech** (pohled, hladina, barva, druh) – nikdy nedostane stovky surových cest
  najednou. Odpovědi jsou ve **skutečných mm** a v souřadnicích pohledu, jakmile AI zvolí měřítko a počátek.

### 4.2 List – neutrální formát mezi zdrojem a rozborem
- **Čtečka** (pdf.js, jen v mostu) převede stránku na **list**: JSON s cestami (úsečky, Bézierovy křivky),
  u každé hladina, barva, tloušťka v mm papíru; texty s polohou, natočením a výškou; velikost stránky.
  Souřadnice v mm papíru, počátek vlevo dole, osa y nahoru.
- **Rozbor** = čisté funkce v jádře (`packages/core/src/sheet/`): čištění, oblasti pohledů, kóty a měřítko,
  obrysy, fakta, porovnání. Testované na JSON bez PDF, bez souborů (základy 9, 13); most je jen volá.
- **Proč takto:** stejný list později vyrobí **vektorizace skici** – jen s mírou jistoty u každé čáry.
  Všechno za čtečkou zůstane (část 8). A stejný rozbor použije import do programu (část 7).

### 4.3 Čištění při čtení (Archicad „sloučení“)
Vždy, s hlášením počtů; každý krok jde parametrem vypnout:
1. **Duplicity** (hrana kreslená dvakrát) pryč.
2. **Spojení** navazujících úseček a křivek na stejné hladině a barvě (tolerance 0,05 mm papíru =
   1,25 mm ve skutečnosti při 1:25); souosé úseky do jedné.
3. **Oblouky** z Bézierových křivek a z řad krátkých úseček (1.5); kružnice ze 4 křivek.
4. **Rozsekané přerušované čáry** → jedna čárkovaná (zakrytá hrana nábytku je pro AI důležitá).

### 4.4 Oblasti pohledů a měřítko – navrhuje rozbor, rozhoduje AI
- Rozbor navrhne **oblasti** (shluky kresby oddělené mezerou; razítko a legenda podle hladiny, polohy
  a textů) s titulkem z nejbližšího většího textu („PŮDORYS“, „POHLED A“, „ŘEZ B–B“) a odhadem druhu.
- U každé oblasti nabídne **kandidáty měřítka s důkazy**: z kót (medián „číslo ÷ vzdálenost značek“
  zaokrouhlený na řadu 1:1–1:500, počet souhlasících kót), z textu „1:xx“ v titulku nebo razítku.
  Ověření: všechny kóty oblasti se přeměří → „1:25 · 12 kót souhlasí, 1 nesouhlasí o 50 mm“.
- **AI zvolí** oblast, druh, měřítko a počátek (u pohledu bod ±0 a levý konec) a předává je dalším
  dotazům jako **rámec** (`frame`). Uživatel nic nekalibruje; nesouhlasící kóty AI uvede v tabulce
  „co jsem přečetl“ (část 6) – bývá to chyba výkresu, kterou má architekt vidět.
- Rámec obsahuje i **umístění do modelu** (podlaží, bod, natočení u půdorysu; u pohledu strana prvku),
  takže dotazy umí vrátit souřadnice rovnou v souřadnicích podlaží.

### 4.5 Obrysy – „tvar se nepřekresluje“
- Rozbor najde **uzavřené obrysy** (nejmenší oblasti z čar vybraných hladin / barev, i přes T-styky)
  s plochou, obalem a vnořením; a na dotaz **obrys kolem bodu** (AutoCAD `BOUNDARY`).
- Každý obrys má id a vrací se **rovnou ve formátu příkazu**: `contour` (body + `bulges`) pro
  `cabinet.setBoardOutline`, dráha pro `addBentBoard` / `addProfilePart` – v rámci zvoleném AI.
- **Odkaz místo opisování (Code 6):** AI do argumentu příkazu napíše `{ "$sheet": "<listId>/<obrysId>" }`
  a most ho před `command_run` nahradí přesnými daty. AI tak neopisuje desítky bodů a oblouků (chyby
  při opisu, tokeny). Odkaz i nahrazení jsou vidět v odpovědi (`resolved`), výsledek v modelu je kopie.

### 4.6 Fakta pro rozpoznání desky, boků, lamel a párování pohledů
Jádro nic „nevykládá“, dá fakta s čísly; rozhodnutí dělá AI (Code 11):
1. **Hladiny a barvy** s návrhem role podle názvu (nábytek / pohled / kóty / konstrukce / text / razítko;
   slovník českých a anglických kořenů jako data, základ 30) a statistikou. Bez hladin po barvách.
2. **Obrysy** (4.5); největší vnější obrys nábytku v půdorysu = kandidát pracovní desky.
3. **Dvojice rovnoběžek** 8–60 mm (skutečných) = tloušťka desky; v pohledu svislé = boky, vodorovné = desky.
4. **Řady** – n stejných tvarů se stejnou roztečí = lamely, příčky, nohy (počet, rozteč, šířka).
5. **Texty u obrysu** a **legenda** (materiály, „LTD 18“, „lamely“) – nejbližší text, text u popisky,
   tabulka legendy jako řádky (značka / šrafa + text).
6. **Párování pohledů** podle promítání (pohled pod / vedle půdorysu, shoda šířky v jedné ose, stejné
   kóty), značka řezu v půdorysu ↔ titulek řezu.
7. **Kóty**: vytištěné číslo, změřená délka, rozdíl, přilehlá hrana obrysu („hrana 3 má podle výkresu
   2 000, změřeno 1 998“).

---

## 5. Nástroje MCP (soubor čte jen most, rozbor jádro)

| Nástroj | Co vrací |
|---|---|
| `pdf_open { path, page? }` | id listu; stránky, velikost, program, varování (texty jsou čárami, PDF bez vektorů); hladiny a barvy (počty, navržená role); **oblasti** (rámeček, titulek, odhad druhu, kandidáti měřítka s ověřením); texty razítka a legendy; hlášení čištění |
| `pdf_query { sheet, region?, frame?, layers?, colors?, kinds?, bbox?, limit?, cursor? }` | položky (čáry, oblouky, kružnice, texty) filtrované a stránkované; se `frame` ve skutečných mm a souřadnicích pohledu / podlaží |
| `pdf_outlines { sheet, region, frame, layers?, colors?, at?, minArea? }` | uzavřené obrysy s id, plochou, obalem, vnořením a `contour`; s `at` jen obrys kolem bodu |
| `pdf_facts { sheet, region, frame }` | fakta 4.6: tloušťky, řady, texty u obrysů, legenda, párování pohledů |
| `pdf_dims { sheet, region, frame? }` | kóty: číslo, změřeno, rozdíl, přilehlá hrana; souhrn měřítka |
| `pdf_render { sheet, region, highlight? }` | PNG oblasti (pro oči AI a pro uživatele), zvýrazněné obrysy / kóty podle id |
| `pdf_compare { sheet, frame, elementIds, view }` | porovnání model × výkres (6.2) |

- Výstupy drží limit velikosti (jedna odpověď < ~30 kB), větší jsou stránkované (`cursor`).
- Most čte soubor svou souborovou vrstvou (Node, `files.ts`, nově binárně); jádro soubor nevidí.
- Nástroje nic nemění v modelu ani formátu → **bez přepínače** `?flags=`; „schválení“ = výsledek evalu
  a třetího pokusu (Code 12). Hlídají testy mostu, eval a scénář AI.

---

## 6. Postup AI a porovnání model × výkres

### 6.1 Postup (do instrukcí AI v `packages/mcp/src/instructions.ts`)
1. `pdf_open` → zvolit oblasti, druh a měřítko; nesouhlas kót si poznamenat.
2. `pdf_outlines`, `pdf_dims`, `pdf_facts` (+ `pdf_render` pro kontrolu očima).
3. **Tabulka „co jsem přečetl“** uživateli: pohledy (měřítko, kolik kót souhlasí), díly s rozměry
   (deska 3 000 × 700, tl. 25; boky 2× 18; lamely 14 × 40 / rozteč 80…), materiály z legendy, výšky
   z pohledu, **nejasnosti a otázky** (nesouhlasící kóta, chybějící pohled, nečitelný text).
4. Stavba v `ai_batch` (jeden krok Zpět): nábytkové příkazy s obrysy přes odkaz `$sheet` (4.5).
5. Kontrola: `pdf_compare` (čísla) + `app_capture` / `drawing_render` vedle `pdf_render` (oči).
   Nejvýš tři kola oprav, pak stav a zbylé odchylky uživateli.

**[R] 2026-12-18:** AI po bodu 3 nečeká – staví rovnou; tabulku ukáže spolu s výsledkem a `pdf_compare`,
na potvrzení čeká jen při nejasnosti (část 12).

### 6.2 Kontrolní dotaz `pdf_compare` – model a výkres číselně
- **Model:** nový dotaz jádra `element.outline2d { elementIds, view: plan | front | back | left | right }`
  vrátí obrysy prvků v půdorysu nebo pohledu z téže geometrie, ze které se kreslí výkresy (dílce zvlášť,
  s id dílce). Most ho zavolá v připojeném programu (`command_run`) nebo nad souborem.
- **Výkres:** obrysy z oblasti v rámci `frame` (stejné souřadnice).
- **Porovnání** (čistá funkce jádra): spárování obrysů (překryv), pak pro každý pár **největší odchylka**
  hran (vzdálenost hrany modelu od nejbližší čáry výkresu a naopak), rozdíl obalu (šířka, hloubka,
  výška) a **chybějící / přebývající** díly.
- **Výstup:** `{ pairs: [{ partId, outlineId, maxDev: 2, width: [3000, 3000], depth: [700, 702] }],
  missing: [obrys 7: „obdélník 18 × 585 vlevo“], extra: [díl…], worst: „bok vlevo 40 mm (hrana 3)“ }`.
  Tolerance (výchozí 3 mm) parametrem; kóta výkresu má přednost před čarou, když se liší.

---

## 7. Import do programu jako podklad (vedlejší, později – PM6)

- Když je podklad potřeba vidět a kreslit po něm (obkreslit stěny, ukázat uživateli), **AI** zavolá
  příkaz `underlay.import { sheet, regions, frame }` – most pošle list (JSON) do programu; čtení i rozbor
  jsou stejné jako v hlavní cestě. Myší totéž: Soubor › Importovat › PDF podklad (základ 6), druhotně.
- **Vektory, kde jsou, jinak obrázek** (sken uložený do PDF). Podklad = samostatná položka projektu
  s vlastní 2D kresbou (nový vlastník `underlay`, mm papíru), oblast půdorysu umístěná na podlaží jako
  polotón pod modelem s přichycením F3, ve skupině anotací „Podklad“ (základ 28); vzhled přes funkci
  grafiky, kategorie *Podklad* (základy 11, 30, 32).
- Data (SCHEMA +1, bez migrací): `m.underlays[id] = { name, source { kind pdf | image, file, page, size },
  layers[{ name, color, role, visible }], regions[{ rect, kind, scale, origin, placement? }], image? }`;
  kresba s vlastníkem `{ kind: 'underlay', underlayId }`, pole `srcLayer?`. Kóty výkresu jako kóty 2D
  s vytištěným číslem.
- Pak dává smysl `shapeId` z kresby podkladu v nábytkových příkazech (jako u schodiště) a nástroj **Obrys**
  v Editoru 2D (obecný, hodí se i bez podkladu).

---

## 8. Co se znovu použije u ruční skici

| Část | PDF (teď) | Skica (fotka / sken, později) |
|---|---|---|
| Zdroj → list | pdf.js: přesné cesty a text | AI (vidění) nebo trasování obrázku: čáry s **mírou jistoty**, kóty z rukopisu |
| Nástroje `pdf_*` | ✔ | ✔ stejné nástroje nad jiným listem (název obecně `sheet_*`, Code 3) |
| Oblasti a rámec | ✔ | ✔ |
| Měřítko | z kót, z textu | **jen z kót** – skica měřítko nemá; ověření kótami je hlavní |
| Čištění, oblouky, spojení | ✔ | ✔ s větší tolerancí + **vyrovnání** (téměř svislé → svislé) |
| Obrysy, odkaz `$sheet`, fakta | ✔ | ✔ |
| Tabulka „co jsem přečetl“ | ✔ | ✔ – u skici důležitější (víc nejasností) |
| `pdf_compare` | s čarami výkresu | **s kótami** – skica se nekreslí přesně, kóta řídí tvar |

Navíc u skici: oprava perspektivy fotky (4 rohy listu), vektorizace, „kóta řídí tvar“ (jako řídicí kóty A1).
Samostatný návrh po PM5.

---

## 9. Etapy

Vymyšlený testovací výkres: **„pult recepce“** z `navrh-atyp-a3d.md` (3 000 × 1 700, výška 750, oblouk
R 1 000, lamely) jako PDF 1:25 na A3 – půdorys, čelní pohled, řez, legenda, kóty, hladiny, nábytek modře,
oblouky Bézierovými křivkami, jedna rozsekaná přerušovaná čára. Vyrábí ho skript v testech (pdf-lib, jen
`devDependencies`) jako tiskárna AutoCADu: samostatné úsečky, duplicity, kóty jako čáry + text. Varianty:
bez hladin; s jedním pohledem 1:20; s přepsanou kótou (2 000 místo 2 050); jen obrázek.

### PM1 – čtení listu v mostu (~1,5 dne)
pdf.js v `packages/mcp`, list, čištění (jádro `sheet/`), `pdf_open`, `pdf_query`, `pdf_render`.
1. `pdf_open` pultu → 9 hladin s navrženou rolí, 4 oblasti s titulky (půdorys, pohled, řez, razítko).
2. Hlášení čištění: duplicity smazané, úsečky spojené; oblouk R 1 000 = jeden oblouk (± 1 mm), kružnice
   ze 4 křivek = kružnice; rozsekaná čára = jedna čárkovaná.
3. `pdf_query` oblast půdorysu, hladina nábytku → jen modré čáry, odpověď < 30 kB, další stránka `cursor`.
4. Varianta bez hladin → hladiny „barva …“; obrázek → varování „PDF bez vektorů“ a `pdf_render` funguje.
5. Stejný soubor podruhé → stejné id listu (paměť mostu); změněný soubor → nové.

### PM2 – měřítko a kóty (~1 den)
`pdf_dims`, kandidáti měřítka, rámec v `pdf_query`.
1. Půdorys pultu → „1:25 z kót · 12 souhlasí“; text „M 1:25“ jako druhý důkaz.
2. Přepsaná kóta → „1 nesouhlasí o 50 mm“, kóta s id a polohou.
3. Pohled 1:20 na stejném listu → oblast má své měřítko.
4. `pdf_query` s rámcem → délka hrany desky 3 000 (± 1 mm) a souřadnice podlaží po natočení 90°.
5. Kóta s přilehlou hranou: „hrana 3 = 2 050“.

### PM3 – obrysy, fakta a odkaz `$sheet` (~1 den)
`pdf_outlines`, `pdf_facts`, nahrazení odkazu v mostu.
1. Obrysy půdorysu → deska (rovný úsek, oblouk R 1 000, rovný úsek) jako jeden obrys i přes T-styky lamel.
2. `at` uvnitř desky → týž obrys.
3. Fakta: dvojice rovnoběžek 25 = tloušťka desky, řada lamel (počet, rozteč 80), legenda jako řádky,
   pohled ↔ půdorys v ose x se shodou šířky 3 000, řez A–A ↔ značka řezu.
4. `cabinet.setBoardOutline { contour: { "$sheet": … } }` → deska přesně na obrysu; `resolved` v odpovědi.
5. Neznámý odkaz → chyba s návrhem („obrys 12 neexistuje, oblast má 1–9“), nic se nezapíše.

### PM4 – porovnání, postup AI a eval (~1–1,5 dne)
`element.outline2d`, `pdf_compare`, instrukce, eval, scénář AI, nápověda.
1. Postavený pult → `pdf_compare` všechny díly ≤ 1 mm, nic chybějícího.
2. Záměrně posunutý bok → „bok vlevo 40 mm (hrana 3)“; po opravě 0.
3. Smazané lamely → `missing` se 14 obrysy lamel.
4. Eval v `packages/mcp/eval`: AI z vymyšleného PDF udělá tabulku „co jsem přečetl“ (pohledy, díly,
   přepsaná kóta jako otázka), postaví pult a `pdf_compare` ≤ 5 mm, nejvýš tři kola oprav.
5. Krok ve scénáři AI (`element.outline2d`), nápověda `docs/napoveda/` › AI a PDF výkres.

### PM5 – třetí pokus pult recepce přes MCP (~0,5 dne, jen lokálně)
Skutečný výkres se do repa nedostane: test v `D:\Claude\BIM-light_test\`, zpráva do sdílených poznámek
koordinátora **bez dat klienta** (jako pokusy 1 a 2): tabulka „co jsem přečetl“ (jen druhy a počty),
kola oprav, `pdf_compare` po dílech, co chybělo. Nálezy do fronty; pak návrh skici.

### PM6 – import do programu jako podklad (volitelné, později; ~1,5–2 dny, SCHEMA +1 → `nahledy/pm6`)
Část 7: `underlay.import` (AI i dialog), polotón na podlaží, přichycení, obrázek u PDF bez vektorů,
`shapeId` z podkladu, nástroj Obrys. Akceptační list se upřesní, až na něj dojde.

**Hlavní cesta PM1–PM5 ~5–5,5 dne, bez změny formátu.** PM2 a PM3 jdou prohodit. Souběh: PM1–PM3 jen
`packages/mcp` a nová složka jádra `sheet/`; PM4 přidává dotaz v `queries/` a instrukce – s ostatními
oblastmi se kryje jen v `instructions.ts`.

---

## 10. Rozhodl Code (potvrzeno uživatelem 2026-12-18; vše nastavitelné)

1. **Knihovna pdf.js** (Apache-2.0); MuPDF ne kvůli AGPL. Verze zamčená, čtení operací v jednom souboru.
2. **Čtečka jen v mostu MCP**, rozbor jako čisté funkce jádra (`packages/core/src/sheet/`) nad listem
   (JSON) – základy 9, 13. Webová aplikace pdf.js nenačítá, dokud nepřijde PM6.
3. **List drží most v paměti**, do projektu se neukládá. Nástroje se jmenují `pdf_*`; se skicou se
   přejmenují obecně (`sheet_*`), aby AI měla jednu sadu.
4. **Oblasti a kandidáty měřítka navrhne rozbor, volí AI** (rámec `frame`); měřítko z kót (vzdálenost
   značek, medián, řada měřítek) → z textu; vždy ověření všemi kótami, tolerance 1 % nebo 5 mm.
5. **Čištění vždy** (duplicity, spojení na stejné hladině a barvě, oblouky, rozsekané čáry), tolerance
   0,05 mm papíru; hlášení počtů.
6. **Odkaz `$sheet`** – obrysy předává most do příkazů sám; AI neopisuje body. Výsledek je kopie, prvek si
   pamatuje zdroj jen jako informaci; živá vazba ne.
7. **Porovnání `pdf_compare`** = největší odchylka hran, obaly, chybějící / přebývající díly; tolerance
   3 mm; kóta výkresu má přednost před čarou.
8. **Nový dotaz `element.outline2d`** z téže geometrie jako výkresy (pohled a půdorys) – hodí se i bez PDF.
9. **Role hladin ze slovníku** jako data (základ 30); AI je může přepsat v dotazech (`layers`).
10. **Texty SHX** (čáry písmen) se zatím nerozpoznávají – varování; bez čísel kót nejde měřítko z kót,
    AI si pak řekne o měřítko nebo jeden rozměr. Rozpoznání přijde se skicou (stejné jako rukopis).
11. **Rozbor jen fakta, ne výklad** – „tohle je bok“ rozhoduje AI, jádro dává čísla.
12. **Hlavní cesta bez přepínače** – nástroje mostu nic nemění v programu ani formátu; ověření evalem.
13. **Jedna stránka na `pdf_open`**; víc stránek = víc listů.
14. **Import do programu (PM6)** podle části 7: samostatná položka s vlastní kresbou, ne rozložení do
    půdorysu (list má pohledy a řezy, které do půdorysu nepatří; podklad jde smazat najednou).

---

## 11. Rizika a co se nepodařilo ověřit

- **Formát operací pdf.js** se mezi verzemi měnil; hladiny v operacích jsem ověřil jen z diskuse ke kódu,
  ne v aktuální verzi – PM1 začne malou zkouškou na vymyšleném PDF s hladinami.
- **PDF z jiných programů** nemusí mít hladiny ani skutečný text; zkouška jen na jednom reálném výkresu
  z AutoCADu. Proto role po barvách a varování.
- **Rozpoznání kót** je heuristika; u hustých kót se čísla překrývají. Medián a ověření drží měřítko,
  jednotlivá kóta může být špatně přiřazená – AI dostane i nejistotu.
- **AI a velký list:** bez dobrého filtrování se AI utopí v datech – limit odpovědi a fakta místo čar.
- **Výkon:** tisíce cest – spojování a obrysy přes prostorovou mřížku, cíl `pdf_open` < 2 s.

---

## 12. Otázka pro uživatele (zodpovězeno)

**Má AI po přečtení výkresu ukázat tabulku „co jsem přečetl“ a čekat na potvrzení, nebo stavět rovnou
a ptát se jen, když něco nesedí (nesouhlasící kóta, chybějící pohled)?** Doporučení: stavět rovnou
a tabulku ukázat spolu s výsledkem a `pdf_compare`; čekat jen při nejasnosti. Šetří to otázky; nastavitelné
v instrukcích.

**[R] 2026-12-18 – odpověď:** podle doporučení. AI staví rovnou, tabulku „co jsem přečetl“ ukáže spolu
s výsledkem a `pdf_compare`; čeká jen při nejasnosti (nesouhlasící kóta, chybějící pohled, nečitelný text).

---

## Zdroje

- AutoCAD, import PDF: https://help.autodesk.com/cloudhelp/2023/ENU/AutoCAD-LT/files/GUID-1202CC8A-364F-4E93-8E86-6F476CD83C72.htm ;
  `PDFIMPORTLAYERS`: https://help.autodesk.com/cloudhelp/2022/ENU/AutoCAD-Core/files/GUID-F5A62383-B2F2-4003-8BE2-5E3E5419593D.htm ;
  SHX texty: https://www.autodesk.com/blogs/autocad/how-to-translate-pdf-shx-into-mtext/
- Archicad, Rozložit do aktuálního pohledu: https://help.graphisoft.com/AC/27/INT/_AC27_Help/030_Interaction/030_Interaction-93.htm ;
  jen vektorové PDF: https://support.graphisoft.com/hc/en-us/articles/42189949226513-Cannot-explode-imported-PDF-into-2D-elements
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
