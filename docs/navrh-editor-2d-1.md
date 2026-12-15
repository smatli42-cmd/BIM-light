# BIM-light – Editor 2D, část 1: průzkum praxe a stav kódu

Návrh ke schválení (2026-12-15), stupeň **Velká věc – návrh**. Pojetí, sada nástrojů, data, symboly, DXF,
etapy a Rozhodl Code jsou v `navrh-editor-2d-2.md`. Tato část je podklad: co dělají AutoCAD, Revit,
Archicad a LibreCAD a co z toho dnes BIM-light umí na které ploše.

## 1. Průzkum praxe

Zdroje: nápověda AutoCAD LT a Revit (help.autodesk.com), Archicad (help.graphisoft.com), LibreCAD
(docs.librecad.org) – z obecné znalosti těchto programů, bez nového ověření na webu; čtečky DXF ověřené
vyhledáním (`-2`, část 7). DraftSight se chová jako AutoCAD (stejné příkazy i zkratky), proto zvlášť není.

### 1.1 Jak programy řeší „okno pro 2D“

| Program | Kde se kreslí symbol / profil / razítko | Bod vložení | Kóty v editoru | Co z toho bereme |
|---|---|---|---|---|
| **AutoCAD** | **Blokový editor** (BEDIT) přes celé okno, stejné nástroje jako výkres, nahoře lišta „Zavřít editor bloků“ | základní bod bloku (BASE), při vložení bod + měřítko + natočení | běžné kóty; v plném AutoCADu parametry dynamického bloku | okno přes celou plochu, stejné nástroje, bod vložení jako samostatný bod |
| **Revit** | **Editor rodiny** podle šablony: detailní komponenta, profil, razítko, obecná poznámka (symbol) | průsečík dvou referenčních rovin „Definuje počátek“ | kóty k referenčním rovinám, zámek, EQ, kóta jako parametr | šablona = **účel** (co se kreslí), kóta k bodu vložení, kontrola „obrys musí být uzavřený“ |
| **Archicad** | **2D symbol** v editoru objektu; profil ve **Správci profilů** (kreslí se šrafou) | počátek a **hotspoty** (body přichycení) | kóty; u profilu **modifikátory** (pásy, které se natahují) | hotspoty = body přichycení symbolu, natahování profilu (máme z A3a) |
| **LibreCAD** | jen výkres a bloky (DXF je jeho formát) | základní bod bloku | lineární, zarovnaná, poloměr, průměr, úhel, odkaz | „nemusí být sofistikované“: ~60 příkazů stačí na jakýkoli tvar |

**Společné:** symbol / profil / razítko se kreslí **stejnými nástroji jako výkres**, jen v jiné soustavě
souřadnic, s bodem vložení a s „účelem“, podle kterého program ví, co z kresby udělá (blok k vložení,
průřez k tažení, razítko s poli). Revit navíc hlídá, že profil je uzavřený obrys.

### 1.2 Příkazy – co dělá a kdy ho bereme

Zkratky: AutoCAD (ACAD), Revit (RVT), Archicad (AC). **Dnes** = stav kódu (část 2): ✓ je, ½ částečně, – chybí.
Etapy ED1–ED9 jsou v `navrh-editor-2d-2.md`, část 8.

**Kreslení**

| Příkaz | ACAD / RVT / AC | Co dělá | Dnes | Etapa |
|---|---|---|---|---|
| Úsečka | LINE (L) / Line / Čára | jedna úsečka (Archicad), délka a úhel číslem | ✓ | – |
| Křivka (řetězová čára) | PLINE (PL) / – / Lomená čára | navazující úseky, přepínání úsečka ↔ oblouk | ✓ | – |
| Oblouk 3 body | ARC 3P / – / Oblouk 3 body | počátek, bod na oblouku, konec | ✓ | – |
| Oblouk středem | ARC CSE, SCE / Center-ends / Oblouk středem | střed, počátek, konec (i úhlem, délkou tětivy) | ½ jen střed–počátek–konec | ED3 |
| Oblouk počátek–konec–poloměr | ARC SER / Start-end-radius / – | dva konce a poloměr (nebo bod) | – | ED3 |
| **Tečný oblouk** | ARC Continue, PL A / Tangent end arc / Tečný oblouk | navazuje tečně na konec předchozí čáry / oblouku | ½ jen uvnitř řetězu | ED3 (i samostatně z konce libovolné čáry) |
| Kružnice | CIRCLE (C) CR, CD, 2P, 3P / Circle / Kružnice | střed + poloměr / průměr, 2 body, 3 body | ½ střed, 3 body | ED3 (+ průměr, 2 body) |
| **Kružnice tečná** | CIRCLE TTR, TTT / – / Kružnice tečná | tečná ke dvěma čarám s poloměrem, ke třem čarám | – | ED3 |
| **Tečna** (úsečka tečná ke dvěma kružnicím) | LINE + úchop TAN TAN | úsečka mezi dvěma tečnými body | – (tečna jen z pevného bodu) | ED3 |
| Obdélník | RECTANG (REC) / Rectangle / Obdélník | 2 rohy, šířka × výška, natočení, zaoblené / zkosené rohy | ½ bez natočení a rohů | ED3 |
| Mnohoúhelník | POLYGON (POL) / Inscribed / Circumscribed polygon / Mnohoúhelník | n stran, vepsaný / opsaný, nebo hranou | – | ED3 |
| Elipsa a eliptický oblouk | ELLIPSE (EL) / Ellipse, Partial ellipse / Elipsa | střed + 2 poloosy, osa + poloosa, oblouk | – | ED3 |
| Volná křivka (spline) | SPLINE (SPL) / Spline / Křivka | hladká křivka body | – | ED3 |
| Pomocná přímka | XLINE (XL), RAY / Reference line / Pomocná čára | nekonečná čára, netiskne se; vodorovná, svislá, úhel, osa úhlu, odsazená | – | ED3 |
| Šrafa a výplň | HATCH (H) / Filled region / Šrafa | obrys, **klik do oblasti**, ostrůvky | ½ bez kliku do oblasti a ostrůvků myší | ED3 |
| Maskovací plocha | WIPEOUT / Masking region / Šrafa s výplní pozadí | zakryje kresbu pod symbolem | – | ED6 |
| Text a odstavec | TEXT, MTEXT (T) / Text / Text | jeden i víc řádků, zarovnání, natočení | ½ jeden řádek, bez natočení | ED3 |
| Popiska | MLEADER / Text s odkazem / Popiska | odkazová čára + text | ✓ | – |
| **Bod vložení** | BASE / Defines origin / Počátek | bod, kterým se tvar vkládá a táhne | ½ jen v A3a (bez kót) | ED2 |
| Bod přichycení (hotspot) | – / – / Hotspot | vlastní bod, ke kterému se přichytává vložený symbol | – | ED6 |

**Úpravy**

| Příkaz | ACAD / RVT / AC | Co dělá | Dnes | Etapa |
|---|---|---|---|---|
| Posun, Kopie | MOVE (M), COPY (CO) / MV, CO / Posunout, Kopírovat | základní bod → cíl nebo délka | ✓ (půdorys, řez); ½ výkres | ED1 všude |
| Otočit | ROTATE (RO) + Reference / RO / Otočit | střed + úhel, i „referenčním úhlem“ | ✓ půdorys | ED1 všude + reference |
| Zrcadlit | MIRROR (MI) / MM, DM / Zrcadlit | osa dvěma body, kopie nebo na místě | ✓ půdorys | ED1 všude |
| **Měřítko** | SCALE (SC) + Reference / RE / Změnit velikost | střed + poměr, nebo délka → nová délka | – (jen stěny) | ED1 |
| Protáhnout | STRETCH (S) / – / Protáhnout | body v okně se posunou, tvary se natáhnou | – | ED1 |
| **Odsadit** | OFFSET (O) / OF / Odsadit, Odsadit všechny hrany | rovnoběžná kopie o vzdálenost nebo bodem; i křivka s oblouky | – (jen stěny) | ED1 |
| **Oříznout** | TRIM (TR) rychlý režim / TR / Upravit, Oříznout | odstraní kus mezi průsečíky | ✓ půdorys, řez | ED1 výkres, razítko |
| **Prodloužit** | EXTEND (EX) / Trim/Extend / Upravit k hraně | konec k nejbližší hranici | ✓ půdorys, řez | ED1 výkres, razítko |
| Oříznout do rohu | FILLET R=0 / TR to corner / Průsečík | dvě čáry do rohu | – (jen stěny) | ED1 (Zaoblit s R 0) |
| **Zaoblit** | FILLET (F): poloměr, celá křivka, bez oříznutí, opakovaně / Fillet arc / Zaoblit | tečný oblouk mezi dvěma čarami / oblouky, rovnoběžky půlkruhem | – | ED1 |
| **Zkosit** | CHAMFER (CHA): dvě vzdálenosti, vzdálenost + úhel / – / Zkosit | úsečka místo rohu | – | ED1 |
| Rozdělit | BREAK (BR), BREAKATPOINT / SL / Rozdělit | v bodě, nebo vyříznout mezi dvěma body | – (jen stěny) | ED1 |
| Spojit | JOIN (J), PEDIT / – / Sloučit | navazující úseky v křivku, souosé čáry v jednu, oblouky v kružnici | – | ED1 |
| Rozložit | EXPLODE (X) / – / Rozložit | křivku na úsečky a oblouky, symbol na kresbu | – | ED1 (symbol ED6) |
| Pole | ARRAY (AR) obdélníkové, polární, po dráze / AR / Násobit | kopie v řadě, v mřížce, kolem středu | ½ jen v řadě | ED1 (+ polární, mřížka) |
| Zarovnat | ALIGN (AL) / AL / Zarovnat | hrana na hranu | ½ (půdorys) | ED1 všude |
| Úchopy | grips (konec, střed úseku, střed oblouku) / úchopy / uzly | tah bodu, středu úseku, vyboulení oblouku | ½ jen body | ED3 |
| Kopírovat vlastnosti | MATCHPROP (MA) / Match type / Pipeta | pero, typ čáry, barva, šrafa z jiného tvaru | – | ED1 |
| Měřit | DIST, AREA, MEASUREGEOM / – / Měřit | vzdálenost, plocha, obvod | – | ED1 |
| Smazat duplicity | OVERKILL / – / – | sloučí překryté čáry (po importu) | – | ED8 |

**Úchopy (přichycení)**

| Úchop | ACAD | Dnes | Etapa |
|---|---|---|---|
| Konec, střed úseku, průsečík, bod na čáře | END, MID, INT, NEA | ✓ všude kromě editoru značky (jen body) | – |
| **Kolmo, tečna** | PER, TAN | ✓ půdorys (z předchozího bodu) | ED3: i odložená tečna (tečna–tečna) |
| **Střed kružnice / oblouku, kvadrant** | CEN, QUA | ✓ půdorys | ED2 v okně, ED3 všude |
| Prodloužení, rovnoběžně | EXT, PAR | ½ vodítka 0/90/15° | ED3 |
| **Bod vložení** (symbolu, textu) | INS | – | ED2 |
| Od bodu (základní bod + odsazení), střed mezi dvěma body, těžiště obrysu | FROM, M2P, GCE | – | ED3 |

**Kóty**

| Kóta | ACAD / RVT | Dnes | Etapa |
|---|---|---|---|
| Lineární (vodorovná / svislá) | DIMLINEAR / Linear | ✓ půdorys, ½ razítko, ½ profil (jen mezi vrcholy) | ED2 v okně |
| Zarovnaná (šikmá) | DIMALIGNED / Aligned | ½ půdorys (délka úseku) | ED4 |
| **Poloměr, průměr** | DIMRADIUS, DIMDIAMETER / Radial, Diameter | ½ jen půdorys (2D kresba) | ED4 všude |
| **Úhel** | DIMANGULAR / Angular | ½ jen mezi stěnami | ED4 (čáry, 3 body) |
| Délka oblouku | DIMARC / Arc length | ½ jen AI | ED4 |
| Řetězová a od základny | DIMCONTINUE, DIMBASELINE | ✓ půdorys (řetěz) | ED4 všude |
| **Kóta k bodu vložení** | DIMORDINATE / kóta k počátku | – | ED2 (lineární), ED4 (ostatní) |
| Řídicí kóta (číslo změní tvar) | parametr bloku / zámek, parametr | ½ jen profil A3a (vodorovná, svislá) | ED5 (všechny druhy v bloku) |

**Bloky a soubory**

| Příkaz | ACAD / RVT / AC | Etapa |
|---|---|---|
| Vytvořit blok z vybrané kresby | BLOCK (B) / Group → Detail / Uložit výběr jako objekt | ED2 |
| Upravit blok | BEDIT (BE) / Edit family / Otevřít objekt | ED2 |
| Vložit blok (symbol) | INSERT (I): bod, měřítko, natočení / Place component / Objekt | ED6 |
| Atribut (proměnný text) | ATTDEF / Label / parametr GDL | ED7 (pole razítka už jsou) |
| Import / export DXF | DXFIN, DXFOUT / Import CAD / Otevřít DXF | ED8, ED9 |

**Klávesy AutoCADu** v okně, které uživatel zná: F3 přichycení, F7 rastr, F8 ortho, F10 polární úhly,
F11 vodítka; Enter nebo mezerník opakuje poslední příkaz; příkazový řádek se zkratkami (L, PL, A, C, REC,
O, TR, EX, F, CHA, BR, J, X, AR, M, CO, RO, MI, SC, S, DLI, DAL, DRA, DDI, DAN, H, T). Viz `-2`, 4.4.

---

## 2. Co je dnes v kódu

Čtení `main` (435358c9) a náhledu `nahledy/atyp-a3a` (8b5c8e57).

### 2.1 Jádro
- **`packages/core/src/drafting`** – položka 2D kresby `DraftItem` (vlastník, tvar, pero, typ čáry, barva,
  skupina anotací, zámek). Tvary: čára, křivka s obloukovými úseky (`DraftPath` = body + vyboulení, stejně
  jako DXF LWPOLYLINE a IFC IfcIndexedPolyCurve), oblouk, kružnice, šrafa (obrys + ostrůvky), text, popiska.
  Vlastník: podlaží, řez, výkres, razítko. Hotové: kreslení, výběr (`pick.ts`), posun / otočení / zrcadlení
  přes `transform/movers-draft.ts`, **Prodloužit / Oříznout** (`trim.ts`), body pro kóty (`dim-points.ts`),
  přichycení v řezu (`section-snap.ts`).
- **Příkazy:** `draft.create / update / delete / setVertex / list`, `element.trim / extend` (i kresba),
  `selection.move / copy / copyArray / transform` (otočit, zrcadlit), `dimension.*` (kóty v půdorysu
  i na 2D kresbu, `outline: 'draft'`), `titleBlock.addDim / setDimValue` (pomocné kóty razítka).
- **Přichycení `packages/core/src/snap`:** konec, střed, průsečík, kolmo, tečna, střed oblouku, kvadrant,
  bod na čáře, úhlové kroky, vodítka, zámek směru, papír (`paper-snap`).
- **Chybí v jádře:** odsadit, zaoblit, zkosit, rozdělit, spojit, rozložit, měřítko (jen stěny), protáhnout,
  polární pole, elipsa, mnohoúhelník, volná křivka, pomocná přímka, tečná kružnice, úhlová kóta mezi čarami,
  blok s bodem vložení, symbol do pohledu, DXF.

### 2.2 Služba `interaction` (web)
`DraftEngine` (`interaction/tools/draft/`) kreslí čáru, křivku (s tečným obloukem uvnitř řetězu), oblouk,
kružnici, obdélník, šrafu, text, popisku – s úhly, Shiftem, trackerem délka / úhel, Tab, Enter, Backspace,
Esc. Nástroje úprav v `interaction/tools/commands/` (posun, kopie, otočit, zrcadlit, pole, měřítko jen pro
stěny, prodloužit / oříznout). A3a přidal **plochu malých tvarů** `interaction/shape-surface/` (dokument
tvarů `ShapeDoc`: tvary, kóty x / y, bod vložení; nástroje jen řetěz, obdélník, kružnice, kóta, bod vložení).

### 2.3 Plochy × co chybí

✓ má, ½ částečně, – chybí, · nedává smysl. „Kreslení základ“ = čára, křivka, oblouk, kružnice, obdélník.

| Plocha (soubory) | Kreslení základ | Tečný oblouk, tečná kružnice | Polygon, elipsa, křivka | Posun, kopie, otočit, zrcadlit | Měřítko, protáhnout | Odsadit | Oříznout, prodloužit | Zaoblit, zkosit | Rozdělit, spojit, rozložit | Pole | Úchopy tečna, kolmo, střed, kvadrant | Kóty lin. / zarovn. | Kóta R / Ø, úhel | Šrafa, text | Bod vložení |
|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|
| Půdorys – 2D kresba (`canvas/`, `tools/draft`) | ✓ | ½ / – | – | ✓ | – | – | ✓ | – | – | ½ | ✓ | ✓ / ½ | ½ / – | ✓ | · |
| Řez a pohled – 2D kresba (`ui/section/`) | ✓ | ½ / – | – | ½ posun | – | – | ✓ | – | – | – | ½ vlastní | ½ výškové | – | ✓ | · |
| Výkres – kresba na listu (`ui/sheet/sheet-drafts.ts`) | ✓ | ½ / – | – | ½ tah, šipky | – | – | – | – | – | – | ½ papír | – | – | ✓ | · |
| Editor razítka (`ui/sheet/TitleBlockEditor.tsx`) | ✓ | ½ / – | – | ½ tah | – | – | – | – | – | – | ½ | ½ pomocné h / v | – | ✓ + pole | ½ kotva v rohu |
| Editor značky předmětu (`ui/item/SymbolCanvas.tsx`) | ½ čára, obdélník, oblouk, výplň | – | – | – | – | – | – | – | – | – | ½ body | – | – | ½ výplň | – |
| Editor profilu A3a (náhled, `ui/profile/`) | ½ křivka, obdélník, kružnice | ½ / – | – | – (jen smazat, tah bodu) | ½ řídicí kóta | – | – | – | – | – | ½ | ½ jen mezi vrcholy x / y | – | · | ½ bez kóty |

**Okno A3a:** plátno `height: min(28rem, 55vh)` v plovoucím okně – na recepci 8 m je malé [R: „udělej to
určitě větší“]. **Nejčastější díry:** odsadit, zaoblit, zkosit, rozdělit / spojit / rozložit a měřítko
chybí všude; editory (razítko, značka, profil) nemají ani oříznout / prodloužit; kóta kruhu a úhlu jen
v půdorysu nebo nikde; bod vložení nejde kótovat.

