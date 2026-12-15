# BIM-light – Editor 2D, část 2: pojetí, specifikace a etapy (návrh ke schválení)

Stupeň **Velká věc – návrh** (2026-12-15). Zatím bez kódu. Zadání uživatele k náhledu editoru profilu A3a:
plné 2D kreslení „jako v AutoCADu“ ve **všech** částech programu (zaoblit, oříznout, prodloužit, tečna,
oblouk…), kóta kruhu a kóta k bodu vložení, **velké** okno a nápad jednoho **okna pro 2D kreslení**, které
se otevře, kdykoli je potřeba něco nakreslit (razítko, profil, půdorysná značka, symbol do pohledů), a uloží
podle toho, co se kreslí; k tomu import DXF. Koordinátor nápad schválil. Je to stejný princip jako **blokový
editor AutoCADu**, **editor rodin** (detailní komponenta, profil, razítko) v Revitu a **2D symbol** objektu
v Archicadu.

Navazuje na základy 6 a 15 (každá úprava je příkaz z registru, AI dělá totéž), 20 (interakce je jedna
služba), 21 (typ = kopie s odkazem na knihovnu), 22 (2D kresba je jedno jádro), 28 (kresba patří podlaží
a skupině anotací), 32 (tloušťka jen číslem pera) a na `standard-rucni-kresleni.md` (pomůcky každé plochy).
Značení: **[R]** rozhodl uživatel, **(Code)** podle praxe, k potvrzení v části 9.

**Obsah:** v `navrh-editor-2d-1.md`: 1 průzkum praxe · 2 co je dnes v kódu (plochy × co chybí); zde: 3 pojetí · 4 sada nástrojů · 5 data · 6 symboly do
pohledů · 7 DXF · 8 etapy · 9 Rozhodl Code · 10 později a mimo rozsah · otázka.

---

## 3. Pojetí

### 3.1 Jedna sada nástrojů, dvě místa
1. **Jedna sada 2D nástrojů** (část 4) v jádře a ve službě `interaction`. Platí **všude, kde je 2D kresba**:
   půdorys, řez a pohled, výkres, **Editor 2D**. Žádná druhá implementace; nástroj, který přibude, je hned
   všude (hlídač 4.6).
2. **Editor 2D** = samostatné okno pro kresbu, která není „ve výkrese“, ale je **definicí** (blokem):
   symbol do pohledů, profil, půdorysná značka typu předmětu, razítko, později grafika na dílci (A6).
   V půdorysu a řezu se kreslí přímo jako dnes; Editor 2D se otevře, když se upravuje definice.

### 3.2 Okno Editoru 2D
- **Přes celé pracovní okno** (místo oken pohledů E a Obsahu F, horní lišta A s Uložit / Zpět zůstává),
  ne plovoucí okénko. Zoom jako v půdorysu (od celé recepce po detail drážky 1 mm).
- Vzhled podle AutoCADu v našem stylu (`koncepce-rozhrani.md`): paleta vlevo, info box, lišta příkazů
  nahoře, **příkazový řádek** a spodní lišta s přepínači dole.

```
┌ A  BIM-light · Projekt │ ↶ ↷ │ Uložit ──────────────────────────────────────────────────────────┐
│ Editor 2D · Profil „Vlys 70“  │ účel: Profil │ kontrola: ✓ uzavřený obrys │  [Hotovo] [Zahodit] │
├ B  Posun Kopie Otočit Zrcadlit Měřítko Protáhnout │ Odsadit Oříznout Prodloužit Zaoblit Zkosit │ … │
├──┬────────────┬────────────────────────────────────────────────────────────────┬──────────────┤
│C │ D Info box │                                                                │ Blok         │
│╱ │ nástroj /  │                plocha (mm, osa y nahoru)                       │ název, účel  │
│⌒ │ výběr:     │                        ⊕ bod vložení                           │ jednotky     │
│○ │ pero, typ, │                                                                │ výstup       │
│▭ │ role čáry  │                                                                │ (náhled 3D / │
│⬡ │            │                                                                │ v pohledu)   │
│⊾ │            │                                                                │ hladiny DXF  │
├──┴────────────┴────────────────────────────────────────────────────────────────┴──────────────┤
│ Příkaz: ZAOBLIT  Vyber první objekt nebo [Poloměr 10 / Křivka / Bez oříznutí / Opakovaně]:    │
│ G  přichycení F3 · ortho F8 · polární 15° F10 · vodítka F11 · rastr F7 · krok 1 mm · pero 2   │
└────────────────────────────────────────────────────────────────────────────────────────────────┘
```

- **Otevření:** dvojklik na položku knihovny (symbol, profil, razítko), tlačítko „Upravit v Editoru 2D“
  v info boxu (profil tyče, značka typu předmětu, razítko listu), příkaz `editor2d.open` (AI). Nový blok:
  „Nový symbol / profil…“ v knihovně nebo **Vytvořit blok z výběru** v půdorysu (AutoCAD BLOCK).
- **Ukládání:** každá úprava je příkaz z registru hned v modelu (jeden krok Zpět); okno nic nedrží bokem.
  **Hotovo** okno zavře; **Zahodit** vrátí model do stavu při otevření (Zpět až ke značce otevření).
  Esc okno nezavírá (Esc patří nástrojům).
- **Pravý panel okna:** vlastnosti bloku (název, účel, jednotky papír / model, bod vložení číslem) a
  **výstup podle účelu**: u profilu kontrola obrysu a 3D náhled tažení, u značky náhled v půdorysu ve třech
  podrobnostech, u symbolu náhled ve zvoleném měřítku, u razítka seznam polí.

### 3.3 Účel bloku = co se z kresby uloží

| Účel | Kdo ho otevře | Jednotky | Co se z kresby vezme | Kontrola |
|---|---|---|---|---|
| **Symbol** (do pohledů) | knihovna Symboly, Vytvořit blok z výběru, import DXF | papír (velikost jako text, Revit Generic Annotation) nebo model (Revit Detail Component) | celá kresba + bod vložení + body přichycení | – |
| **Profil** | knihovna Profily, profil tyče / dílce | model (mm průřezu) | uzavřený obrys a otvory (role Obrys) + bod vložení (osa tažení) + řídicí kóty | obrys uzavřený, bez křížení (Revit) |
| **Značka typu předmětu** | typ předmětu › podrobnost | model, natahovací (P2: z velikosti nakreslení na rozměr kusu) | kresba podle rolí (obrys, vnitřní, zakrytá, výplň) pro podrobnost | – |
| **Razítko** | výkres › razítko, knihovna razítek | papír | kresba, pole (texty s údaji projektu), logo, kotva v rohu | – |
| *Grafika na dílci* (A6) | dílec skříně | model (plocha dílce) | kresba na ploše dílce | uvnitř dílce |

Účel určuje jen **výstup a kontrolu**; nástroje jsou vždy všechny (uživatel: „musím být schopný nakreslit
jakýkoliv tvar“).

### 3.4 Ikona profilu a místo v rozhraní
- **Ikona Profil** (uživatel: „to není ikona profilu“ – A3a použil nosník): **průřez lišty** – uzavřený obrys
  s oblým nosem a vybráním (drážkou) a malý křížek bodu vložení; podle pravidel ikon 6a, kontrola v galerii.
  Ikona **Symbol**: šipka severu v kroužku; **Editor 2D**: pravítko s tužkou; **Blok z výběru**: čárkovaný
  obdélník se znakem ⊕.
- **Místo:** sekce v pravém panelu zůstává [R: „zatím to tam nech“], ale jako jedna sekce **Knihovna 2D**
  se záložkami Symboly · Profily · Značky · Razítka (dnes jsou razítka u výkresů a značky u typu předmětu –
  ty zůstanou i tam, knihovna je jen druhý vstup). Přetažením symbolu do pohledu se vloží.
- **Proč dnes vpravo:** profil je položka knihovny projektu jako materiály a typy, a knihovny jsou v pravém
  panelu. Hlavní vstupy ale budou dva jiné: **z místa použití** (tyč › Profil › Upravit…, typ předmětu ›
  Značka, list › Razítko) a **z panelu Knihovna 2D uvnitř Editoru 2D** (přepnutí na jiný blok bez zavření
  okna). Sekce v pravém panelu pak jen zrcadlí totéž; zda zůstane, rozhodne revize ovládání (část 10).
- **Revize ovládání celého programu** (uživatel to zmínil) je **samostatný budoucí bod** (část 10), ne
  součást této práce.

---

## 4. Sada nástrojů (co přesně umí)

### 4.1 Kreslení
- **Oblouk** – metody: 3 body; střed–počátek–konec; počátek–konec–poloměr; **tečný** z konce poslední
  nakreslené (nebo vybrané) čáry / oblouku – AutoCAD „Pokračovat“. Tracker: poloměr, středový úhel, tětiva.
- **Kružnice** – střed + poloměr / průměr; 2 body; 3 body; **tečná ke dvěma tvarům s poloměrem** (TTR);
  **tečná ke třem tvarům** (TTT). Ze dvou řešení se vezme to blíž kliknutí (AutoCAD).
- **Tečna:** úchop Tečna u prvního bodu je **odložený** – bod na kružnici se dopočítá podle druhého bodu,
  takže jde tečna mezi dvěma kružnicemi (AutoCAD TAN TAN).
- **Obdélník** – 2 rohy / šířka × výška, natočení, volitelně zaoblené nebo zkosené rohy (poloměr, zkosení).
- **Mnohoúhelník** – počet stran 3–64, vepsaný / opsaný kružnici nebo hranou; ukládá se jako uzavřená křivka.
- **Elipsa** – střed + konec poloosy + druhá poloosa, nebo osa dvěma body; eliptický oblouk. Nový tvar
  `ellipse` (formát dat).
- **Volná křivka** – body, kterými prochází (AutoCAD SPLINE Fit), uzavřená / otevřená. Nový tvar `spline`;
  kreslí se rozložená na krátké úseky (jádro vrátí body), úpravy jako na křivce.
- **Pomocná přímka** – nekonečná (vodorovná, svislá, úhel, osa úhlu, odsazená). Role **Pomocná**: vidět jen
  v editoru / pohledu při kreslení, netiskne se, přichytává se k ní.
- **Šrafa** – obrys křivkou, **klikem do uzavřené oblasti** (AutoCAD HATCH výběr bodu, Archicad kouzelná
  hůlka), ostrůvky myší; maskovací plocha = výplň barvou pozadí.
- **Text** – jeden i víc řádků, natočení, zarovnání; **pole** (údaje projektu, list) v razítku a symbolu.

### 4.2 Úpravy
Všechny nad výběrem (okno zleva / zprava, Shift přidá, Ctrl ubere – standard 2.7a), s přichycením,
trackerem a číslem (standard 2.4), jedna akce = jeden krok Zpět.
- **Odsadit** – vzdálenost číslem nebo bodem, strana kliknutím; čára, oblouk, kružnice, elipsa (aproximace),
  **křivka s oblouky jako celek**; rohy ostré (prodloužení úseků, AutoCAD výchozí), volba „zaoblené“.
  Opakovaně, dokud Esc. Vlastnosti z originálu.
- **Oříznout / Prodloužit** – dnešní rychlý režim (kliknutí na kus); navíc táhnutím čáry přes víc kusů
  (AutoCAD „plot“) a Shift přepne Oříznout ↔ Prodloužit (AutoCAD). Hranice = vše viditelné v ploše.
- **Zaoblit** – dvě čáry / oblouky / úseky jedné křivky; poloměr číslem (pamatuje si poslední); volby
  **Křivka** (všechny rohy křivky), **Bez oříznutí**, **Opakovaně**; R = 0 → ostrý roh (Oříznout do rohu);
  dvě rovnoběžky → půlkruh. Výsledek u křivky zůstane jednou křivkou.
- **Zkosit** – dvě vzdálenosti nebo vzdálenost + úhel; stejné volby jako Zaoblit.
- **Rozdělit** – v bodě (čára → dvě položky) nebo vyříznout kus mezi dvěma body; kružnice → oblouk.
- **Spojit** – navazující čáry a oblouky (konce do 0,1 mm) → jedna křivka; souosé úsečky → jedna; oblouky
  se společným středem a poloměrem → oblouk / kružnice.
- **Rozložit** – křivka a obdélník → úsečky a oblouky; šrafa → obrys křivkami; symbol → kresba (ED6).
- **Měřítko** – střed + poměr, nebo **reference** (klik na dvě body = stará délka, pak nová délka – AutoCAD
  SC R). Texty mění výšku. Platí pro kresbu; stěny dál vlastním `wall.scale`.
- **Protáhnout** – okno zprava doleva; body uvnitř se posunou o vektor, tvary celé uvnitř se posunou.
- **Otočit** – úhel číslem nebo **reference** (úhel čáry → nový úhel). **Zrcadlit** – osa, kopie / na místě
  (text se nezrcadlí, AutoCAD MIRRTEXT 0).
- **Pole** – v řadě (dnes), **mřížka** (řady × sloupce, rozteče), **polární** (střed, počet, úhel, otáčet
  kopie).
- **Zarovnat**, **Kopírovat vlastnosti** (pipeta), **Měřit** (vzdálenost, úhel, plocha a obvod uzavřeného
  tvaru, i s otvory).

### 4.3 Kóty
- Lineární (vodorovná, svislá), zarovnaná, **poloměr**, **průměr**, **úhel** (dvě čáry nebo vrchol + dva
  body), délka oblouku, řetězová a od základny.
- Konce kóty se odkazují na body a úseky kresby (dnešní `outline: 'draft'`), **na bod vložení** a na pomocné
  přímky. Kóta se s kresbou hýbe (základ 4).
- **V Editoru 2D je každá kóta řídicí** (číslo změní tvar – rozšíření A3a na všechny druhy): délka →
  protažení (posunou se body za středem kóty na straně druhého konce), poloměr / průměr → změní oblouk
  nebo kružnici, úhel → otočí stranu druhého ramene kolem vrcholu. Zámek kóty (Revit) drží rozměr při
  dalších změnách jen tím, že ho jiná kóta nesmí přepsat (hláška); úplné geometrické vazby jsou až později.
- V půdorysu, řezu a výkrese jsou kóty na kresbu jako dnes (měří; číslo posune vybraný tvar – základ 25).

### 4.4 Příkazový řádek a klávesy
- **Příkazový řádek** (dole v Editoru 2D): ukazuje výzvu nástroje a jeho volby `[Poloměr / Křivka …]`
  – volba jde **kliknout** (levé tlačítko [R]) nebo napsat písmenem; historie posledních řádků; psaní
  zkratky AutoCADu + Enter / mezerník spustí nástroj (seznam v 1.2). Zkratky jsou v registru (pole
  `alias` u nástroje), takže je Ctrl+K i AI najdou.
- Čísla dál jdou do trackeru u kurzoru (standard 2.4). Písmena v Editoru 2D jdou do příkazového řádku;
  jednopísmenné zkratky programu (M, K, L…) tam neplatí, platí aliasy AutoCADu. V půdorysu se nemění nic.
- **F3 / F7 / F8 / F10 / F11** přepínají přichycení, rastr, ortho, polární úhly, vodítka – v Editoru 2D
  i v celém programu (spodní lišta G je dnes má jen myší).

### 4.5 Role čar v bloku
Každá kresba v bloku má **roli** (Revit podkategorie v rodině): Obrys, Vnitřní, Zakrytá, Výplň, Pomocná
(netiskne se), Text. Vzhled role určí funkce grafiky z kategorie, do které blok vkládám (značka předmětu má
pera předmětů, symbol pera anotací) – pero položky se použije, jen když je zadané (AutoCAD ByBlock / ByLayer).
Tím se dodrží základy 11 a 32 (žádná pevná tloušťka v bloku).

### 4.6 Hlídač „všude stejně“
Rozšíření `tools/kresleni-plochy.test.mjs`: každý hostitel 2D kresby (půdorys, řez, výkres, razítko,
Editor 2D) musí nabízet **celou sadu** z jednoho seznamu `DRAFT_TOOLSET` (nástroje kreslení, úprav a kót).
Plocha, která nějaký nástroj nemá, test shodí s odkazem sem. Výjimky jen v JSON se souhlasem uživatele.

---

## 5. Data (formát)

Ve vývojové fázi bez migrací, jen `SCHEMA_VERSION` +1 v etapě, která formát mění.

- **Blok** `model.blocks: Record<Id, Block2D>` (IFC: IfcTypeProduct s IfcShapeRepresentation „Annotation“;
  AutoCAD BLOCK). Pole: `id`, `name`, `purpose` ('symbol' | 'profile' | 'itemSymbol' | 'titleBlock' |
  'boardGraphic'), `units` ('paper' | 'model'), `base` (bod vložení), `hotspots?` (body přichycení), `dims?`
  (kóty bloku), `source?` (odkaz na knihovnu, základ 21).
- **Kresba bloku** = obyčejné `DraftItem` s vlastníkem `{ kind: 'block', blockId }` a volitelnou `role`.
  Jedna kresba, jedno jádro: všechny nástroje fungují bez úprav, protože kreslí `DraftItem`.
- **Razítko** zůstane `TitleBlock` s vlastníkem `titleBlock` (už dnes jsou jeho čáry 2D kresba) – Editor 2D
  ho otevře jako blok s účelem Razítko; `BlockDim` razítka se stane obecnou kótou bloku.
- **Profil** (A3a `ProfileDef`): parametrický tvar zůstává; kreslený tvar = `{ kind: 'drawn', blockId }`.
  Obrys a otvory se **odvodí** z kresby role Obrys (`blockContour`, s pamětí výsledku); uložený `Contour`
  z A3a odpadne. Kontrola (neuzavřeno, křížení, víc obrysů) vrací hlášky s místem chyby.
- **Značka typu předmětu** (P2 `CustomSymbol` po podrobnostech) → odkaz na blok účelu Značka pro každou
  podrobnost; role z P2 (obrys, vnitřní, zakrytá, výplň) se převedou na role kresby.
- **Kóta bloku** `BlockDim`: druh (lineární x / y, zarovnaná, poloměr, průměr, úhel, délka oblouku), odkazy
  (`{ draftId, vertex }`, `{ draftId, segment }`, `'base'`, pomocná přímka), poloha, `locked?`.
- **Symbol v pohledu** – nový prvek `SymbolInstance` (část 6).
- **Nové tvary kresby:** `ellipse` (střed, poloosy, natočení, počáteční a koncový úhel), `spline` (body,
  uzavřená), `xline` (bod, směr; role Pomocná). Mnohoúhelník a obdélník zůstanou uzavřenou křivkou.

---

## 6. Symboly do pohledů

Nová položka knihovny **Symbol** (blok účelu Symbol) a prvek **Symbol v pohledu** (`SymbolInstance`, IFC
IfcAnnotation s odkazem na typ): vlastník jako 2D kresba (podlaží, řez / pohled, výkres), bod, natočení,
zrcadlení, měřítko, skupina anotací (základ 28), zámek, hodnoty polí.

- **Velikost:** symbol „papír“ má velikost v mm na papíře a v modelu se násobí měřítkem pohledu (jako text,
  základ 29 – Revit obecná poznámka); symbol „model“ má skutečnou velikost (strom, auto, detail spoje –
  Revit detailní komponenta). Navíc volitelný poměr u vložení.
- **Vložení:** nástroj Symbol v paletě (půdorys, řez, výkres) nebo přetažení z Knihovny 2D; bod, pak úhel
  (tracker) – AutoCAD INSERT. Úpravy výběrem jako ostatní kresba (posun, otočit, zrcadlit, pole, smazat),
  **Rozložit** udělá z vloženého symbolu obyčejnou kresbu.
- **Přichycení:** bod vložení symbolu (úchop Bod vložení), body přichycení bloku a konce jeho čar.
- **Úprava bloku** v Editoru 2D změní všechny jeho výskyty; „Duplikovat a upravit“ pro odlišnou variantu.
- **Grafika:** kategorie Symboly (anotace) s rolemi; styl pohledu, přepisy a pravidla jako u 2D kresby.
- **Výchozí knihovna** (vlastní kresba, ne převzatá): šipka severu, šipka sklonu, značka výškového bodu
  terénu, strom (2 velikosti), osoba, osobní auto, značka detailu, řez kótou; další přinese uživatel DXF
  importem.
- **AI:** `symbol.place`, `symbol.update`, `symbol.explode`, dotaz `block.list` (symboly s náhledem obrysu).

---

## 7. Import a export DXF

### 7.1 Čtečka – vlastní, ne knihovna
- Prověřené knihovny: `dxf-parser` (MIT, „většina 2D entit“, podle Snyk bez nových verzí přes 12 měsíců),
  `dxf` (MIT), `@dxfjs/parser` (HATCH zatím nemá). Licence by vyhověla, ale žádná neřeší vše, co
  potřebujeme (souřadnice OCS u zrcadlených oblouků, kódová stránka 1250 ve starých českých souborech,
  šrafy, vnořené bloky), a přidaly by závislost do jádra.
- **Rozhodl Code: vlastní čtečka** v jádře `packages/core/src/dxf/` (ASCII DXF je jednoduchý seznam dvojic
  „kód skupiny – hodnota“). Malé soubory: tokeny, hlavička, tabulky (hladiny, typy čar), bloky, entity,
  převod na kresbu. Jádro dostane text; soubor čte aplikace přes `Platform` (základ 13).
- **Nepodporujeme:** binární DXF a **DWG** (uzavřený formát; jediné svobodné čtečky jsou GPL – do
  programu nejdou). Uživateli hláška „Ulož výkres jako DXF“.

### 7.2 Co se načte
| Entita | Převod | Poznámka |
|---|---|---|
| LINE, LWPOLYLINE, POLYLINE (2D) | čára, křivka (vyboulení se převezme 1 : 1) | šířka křivky se ignoruje (hlášení) |
| ARC, CIRCLE, ELLIPSE | oblouk, kružnice, elipsa | OCS: výtažení (0, 0, −1) = zrcadlení |
| SPLINE | volná křivka (body proložení), jinak rozložení na křivku | |
| TEXT, MTEXT, ATTRIB, ATTDEF | text (MTEXT bez formátování, `\P` = nový řádek, `%%c` Ø, `%%d` °, `%%p` ±) | výška → mm na papíře podle měřítka importu |
| HATCH, SOLID | šrafa (obrysy z úseků čar / oblouků / elips); vzor ANSI31 ap. → nejbližší šrafa knihovny, SOLID → výplň | ostrůvky z vnitřních obrysů |
| INSERT + BLOCK | vnořené bloky se **rozloží** do kresby (výchozí), nebo volbou „bloky jako symboly“ | MINSERT jako pole |
| DIMENSION, LEADER, MLEADER | rozloží se na čáry a texty (kóta neasociativní) | |
| POINT, 3D entity, IMAGE, OLE | přeskočí se | v hlášení počet po druzích |

### 7.3 Dialog importu
- **Kam:** do otevřeného Editoru 2D (do bloku), jako **nový symbol**, nebo do půdorysu / řezu / výkresu
  jako 2D kresba (podklad k obkreslení).
- **Jednotky:** z hlavičky `$INSUNITS` (mm, cm, m, palce); chybí-li, odhad podle rozměru výkresu a volba
  uživatele. Bod vložení: počátek DXF, střed nebo levý dolní roh.
- **Hladiny → pera:** tabulka hladina × pero × typ čáry × role × importovat ano / ne. Výchozí pero z tloušťky
  čáry hladiny (kód 370 → nejbližší pero ISO 128), jinak z barvy (tabulka ACI → pero jako tiskový styl CTB).
  Nastavení se uloží jako přenositelný JSON (základ 31) a příště se nabídne.
- **Kódování:** `$DWGCODEPAGE` (ANSI_1250 → windows-1250), od verze 2007 UTF-8.
- **Hlášení:** „Načteno 1 234 položek, 12 přeskočeno (3DSOLID 10, IMAGE 2)“; volba Smazat duplicity.
- Celý import = **jeden krok Zpět**, příkaz `dxf.import` (AI dostane stejný výsledek; most MCP přečte soubor
  z cesty).

### 7.4 Export
- Z Editoru 2D (blok) a později z pohledu a výkresu: DXF **AC1015 (AutoCAD 2000)** – nejstarší verze s
  LWPOLYLINE a HATCH, otevře ji každý program. Hladiny podle rolí a pera, tloušťky z tabulky per, texty
  s `\U+XXXX` (čeština bez kódových stránek). Vlastní zapisovač ve stejné složce (`dxf/write.ts`).
- Export celých pohledů a výkresů patří k exportu PDF (po nábytku); tady jen blok (ED9).

---

## 8. Etapy

Každá etapa jde **zvlášť na web** jako funkce za přepínačem `?flags=` (formát dat → náhled
`nahledy/<jméno>`), s akceptačním listem, ukázkovou scénou, nápovědou, kontrolou rozdílu, příkazy pro AI
a krokem ve scénáři AI. Odhady jsou dny práce Code.

**Pořadí podle užitku:** nejdřív chybějící úpravy tam, kde uživatel kreslí už dnes (ED1), souběžně okno
(ED2); pak dokreslení a kóty (ED3, ED4); pak napojení ploch (profil, symboly, značka a razítko); nakonec DXF.

| Etapa | Obsah | Formát | Odhad | Souběžně s |
|---|---|---|---|---|
| **ED1** | úpravy: odsadit, zaoblit, zkosit, rozdělit, spojit, rozložit, měřítko, protáhnout, polární pole a mřížka, reference u otočit / měřítka, kopírovat vlastnosti, měřit – v půdorysu, řezu, výkrese a razítku | ne | 3 dny | ED2 |
| **ED2** | okno Editor 2D, blok (`model.blocks`), bod vložení + úchop + kóta k němu, příkazový řádek, F-klávesy, Vytvořit blok z výběru, účel Symbol | ano | 3 dny | ED1 |
| **ED3** | kreslení a úchopy: oblouky (všechny metody, tečný samostatně), kružnice 2 body / TTR / TTT, tečna–tečna, obdélník s natočením a rohy, mnohoúhelník, elipsa, volná křivka, pomocná přímka, šrafa klikem do oblasti a ostrůvky, víceřádkový a natočený text, úchopy prodloužení / rovnoběžně / od bodu / střed mezi body / těžiště, úchop středu úseku a vyboulení | ano | 3–4 dny | – |
| **ED4** | kóty: zarovnaná, poloměr, průměr, úhel (čáry, 3 body), délka oblouku, řetězová a od základny – všude; kóty k bodu vložení všech druhů | ne | 2 dny | ED6 |
| **ED5** | profil v Editoru 2D (A3a předělaný): kreslený profil = blok, odvozený obrys s kontrolou, řídicí kóty všech druhů, šablony a profil tyče z A3a, ikona Profil, sekce Knihovna 2D | ano | 2–3 dny | – |
| **ED6** | symboly do pohledů: `SymbolInstance`, nástroj Symbol, papír / model, rozložit, body přichycení (hotspoty), maskovací plocha, výchozí knihovna | ano | 3 dny | ED4 |
| **ED7** | značka typu předmětu a razítko v Editoru 2D: role čar, natahovací značka, pole razítka jako atributy; zrušení `SymbolCanvas` a vlastní plochy razítka (výjimka RK5 a část RK1 ze standardu zmizí) | ano | 2–3 dny | – |
| **ED8** | import DXF: čtečka, dialog (kam, jednotky, hladiny → pera), hlášení, smazat duplicity | ne | 3 dny | – |
| **ED9** | export DXF bloku (AC1015) | ne | 1 den | – |

Celkem asi 22–25 dní. ED1 + ED2 souběžně ve dvou sessions (jiné soubory: ED1 jádro `drafting/ops` a nástroje,
ED2 nové `block/` a `ui/editor2d/`); ED4 a ED6 také. Profil (ED5) je první, co uživatel uvidí jako náhradu
A3a; po ED5 se pokračuje atypem A3b.

### ED1 – Úpravy 2D kresby všude
**Akceptační příklady**
1. Dvě čáry v pravém úhlu, Zaoblit, R 20 → tečný oblouk R 20, čáry zkrácené k němu; jeden krok Zpět.
2. Zaoblit s volbou Křivka na obdélníku 600 × 400, R 50 → čtyři oblouky, pořád jedna uzavřená křivka.
3. Zaoblit dvě rovnoběžky 40 mm od sebe → půlkruh R 20 na jejich koncích.
4. Odsadit křivku s obloukem o 18 mm ven → nová křivka s ostrými rohy a soustředným obloukem R + 18.
5. Zkosit roh 30 / 30 → úsečka délky 42,4; Zkosit 30 a 45° → stejný výsledek.
6. Rozdělit čáru 1000 v bodě 400 → dvě položky 400 a 600; kružnice mezi dvěma body → oblouk.
7. Spojit 4 čáry, které na sebe navazují → uzavřená křivka; Rozložit ji → zase 4 čáry.
8. Měřítko s referencí: úsečka 2 400, „nová délka“ 3 000 → celý výběr × 1,25.
9. Polární pole 6 kopií kolem středu → kopie po 60° (otočené).
10. Totéž v řezu, na výkrese a v razítku (hlídač 4.6).

**Soubory:** jádro `packages/core/src/drafting/ops/` (offset, fillet, chamfer, break, join, explode, stretch,
measure), `transform/` (měřítko pro kresbu), `commands/draft/ops-*.ts`, `commands/edit/` (selection.scale,
selection.stretch, polární pole); web `interaction/tools/commands/` (nové nástroje), `ui/layout/tool-defs.ts`,
`tools/kresleni-plochy.*`.
**AI:** `draft.offset {id, distance, side | through}`, `draft.fillet {a, b, radius, trim, polyline}`,
`draft.chamfer {a, b, d1, d2 | angleDeg}`, `draft.break {id, at, at2?}`, `draft.join {ids}`,
`draft.explode {ids}`, `draft.matchProps {from, ids}`, `selection.transform › scale {center, factor}`,
`selection.stretch {box, vector}`, `selection.copyArray › polar | grid`; dotaz `draft.measure {ids | points}`.

### ED2 – Okno Editor 2D a blok
**Akceptační příklady**
1. Knihovna 2D › Symboly › Nový symbol → okno přes celé pracovní okno, zoom kolečkem, všechny nástroje
   z ED1 a dnešní kreslení; Hotovo zavře, Zahodit vrátí stav při otevření.
2. Bod vložení: nástroj ⊕ klikem nebo číslem; úchop „bod vložení“; **lineární kóta od bodu vložení** k rohu
   obrysu, přepis 120 → 150 posune roh.
3. Příkazový řádek: `O` Enter → Odsadit, výzva „Vzdálenost <10>“, volby se dají kliknout; `F` Enter →
   Zaoblit. F8 přepne ortho, F3 přichycení.
4. V půdorysu vybrat kresbu → Vytvořit blok z výběru → bod vložení klikem → vznikne symbol, kresba v
   půdorysu zůstane (vložení až v ED6).
5. Okno nad 8 m dlouhou kresbou recepce: celek i detail 1 mm čitelný (zoom 0,02–200 px/mm).

**Soubory:** jádro `packages/core/src/block/` (types, base, dims, commands `commands/block/`), `drafting/types.ts`
(vlastník `block`, role), `model/types.ts` (+ `blocks`, SCHEMA +1); web `ui/editor2d/` (okno, paleta, příkazový
řádek, spodní lišta), `interaction/editor2d-host.ts` (hostitel plochy: mm bloku, osa y nahoru – vyroste z plochy tvarů A3a
`interaction/shape-surface/`: `ShapeViewport`, motor 2D kresby, výběr, tah vrcholu, kóta, bod vložení), registr nástrojů
(`alias`), `keys/key-table.ts` (F-klávesy).
**AI:** `block.create {name, purpose, units}`, `block.update`, `block.duplicate`, `block.delete`,
`block.setBase`, `block.fromSelection {ids, base}`, `block.addDim`, `block.setDimValue`, `editor2d.open
{blockId}`; dotazy `block.list`, `block.get` (kresba, kóty s hodnotou, kontrola).

### ED3 – Kreslení a úchopy
**Akceptační příklady**
1. Dvě kružnice R 100 a R 60, úsečka úchopem Tečna – Tečna → vnější tečna obou.
2. Kružnice TTR R 30 mezi dvěma čarami svírajícími 60° → kružnice se dotýká obou.
3. Z konce úsečky Oblouk › Tečný → oblouk navazuje tečně, konec klikem nebo poloměr + úhel číslem.
4. Mnohoúhelník 6 stran opsaný kružnici R 50 → šestiúhelník s hranou 57,7.
5. Elipsa 400 × 250 natočená o 30°; eliptický oblouk 0–180°.
6. Šrafa klikem do oblasti ohraničené čtyřmi čarami a kružnicí uvnitř → šrafa s ostrůvkem.
7. Pomocná přímka svisle přes střed kružnice → přichytává se k ní, netiskne se.
8. Úchop „Od bodu“: základní bod roh, Δ 50 / 30 → první bod čáry.

**Soubory:** `drafting/types.ts` (ellipse, spline, xline; SCHEMA +1), `drafting/` (geometrie, draw, pick),
`snap/` (odložená tečna, prodloužení, rovnoběžně, od bodu, M2P, těžiště), `interaction/tools/draft/`
(metody oblouku, kružnice, polygon, elipsa, spline, xline), `hatch` (hledání oblasti).
**AI:** `draft.create` s novými tvary; konstrukční příkazy `draft.circleTangent {to: [id, id(, id)], radius?}`,
`draft.lineTangent {a, b}`, `draft.arcTangent {from, end | radius, angleDeg}`, `draft.polygon {center,
radius, sides, inscribed}`, `draft.hatchAt {point}`.

### ED4 – Kóty
**Akceptační příklady**
1. Kružnice → kóta Průměr „Ø 250“; oblouk → kóta Poloměr „R 40“ (v půdorysu, řezu, výkrese i v Editoru 2D).
2. Úhel mezi dvěma 2D čarami 37,5°; přepis na 45° otočí vybranou čáru.
3. Zarovnaná kóta šikmé hrany 707; délka oblouku „⌒ 314“.
4. V Editoru 2D souřadnicové kóty od bodu vložení ke třem rohům (řada od základny).
**Soubory:** `dimension/` (druhy, layout, draw), `commands/dimension/`, `block/dims.ts`, `interaction/tools/
dimension-tool.ts`, `angle-tool.ts` (zobecnit na kresbu). **AI:** `dimension.create › kind radius |
diameter | angle | aligned | arcLength`, `block.addDim` totéž.

### ED5 – Profil v Editoru 2D (nahrazuje A3a)
**Akceptační příklady** (A3a 1–8 platí dál), navíc:
1. Vlys 70 × 20, drážka 8 × 10, horní hrana zaoblená R 3 nástrojem Zaoblit, kóta R 3 a kóta k bodu vložení.
2. Obrys nakreslený čarami (ne křivkou) → kontrola „uzavřený obrys ✓“ (spojí se sám); mezera 0,5 mm →
   hláška s místem chyby, profil se nepoužije.
3. Profil 2 400 × 900 (recepce) v okně celý a čitelný.
4. Ikona Profil v Knihovně 2D; dvojklik otevře Editor 2D.
**Soubory:** převzít z `nahledy/atyp-a3a` jádro `profile/` (knihovna, šablony, parametrické tvary, tyč,
`profile.*` příkazy, `profile.list`), kreslený tvar přepsat na blok (`profile/contour.ts` → odvození z
kresby), řídicí kóty přes `block/dims.ts`; plocha tvarů A3a je už od ED2 hostitelem Editoru 2D, zahodí se
jen plovoucí okno profilu, `ui/shape-editor/` a rozhraní `ShapeDoc` (nahradí ho blok). **AI:** jako A3a + `block.*`.

### ED6 – Symboly do pohledů
**Akceptační příklady**
1. Šipka severu (papír, 20 mm) v půdorysu 1 : 100 i 1 : 50 má na papíře 20 mm; natočení 30° trackerem.
2. Strom (model, Ø 4 m) v půdorysu, kopie polárním polem; úprava bloku změní všechny stromy.
3. Symbol v řezu a na výkrese; Rozložit → 2D kresba.
4. Symbol s maskovací plochou zakryje šrafu pod sebou.
**Soubory:** `packages/core/src/symbol/` (typ, kresba, výběr, přichycení), registr druhů `rules/`,
`transform/movers-symbol.ts`, `commands/symbol/`, web `interaction/tools/symbol-tool.ts`, Knihovna 2D.
**AI:** `symbol.place {blockId, owner, at, angleDeg, scale, mirror}`, `symbol.update`, `symbol.explode`.

### ED7 – Značka předmětu a razítko
**Akceptační příklady**
1. Typ předmětu › Značka › Upravit v Editoru 2D (podrobnost Střední) → kreslí se všemi nástroji; kus
   v půdorysu se natáhne na svůj rozměr (P2).
2. Razítko listu › Upravit v Editoru 2D: čáry, pole „Název stavby“, kóty, logo; zavřít → razítko na listu
   aktualizované.
3. Hlídač: `SymbolCanvas` a vlastní plocha razítka zmizely, výjimka RK5 a výjimka `ui/sheet/` (razítko)
   z `tools/kresleni-plochy.json` odebrané.
**Soubory:** převod tvarů značky na kresbu z A3a (`item/symbol-draft.ts`, `ui/item/symbol-doc.ts`) – teď do
bloku; `ui/sheet/TitleBlockEditor.tsx` a `block-*.ts` nahradí Editor 2D.
**AI:** `itemType.setSymbol` přes blok, `titleBlock.*` beze změny jmen.

### ED8 – Import DXF
**Akceptační příklady**
1. Soubor s LINE, LWPOLYLINE s oblouky, ARC zrcadleným (výtažení −Z), CIRCLE, ELLIPSE, TEXT „Ø 25 ±0,5 °“
   v kódování 1250 a UTF-8 → shodná kresba, čeština správně.
2. `$INSUNITS` = cm → rozměry × 10; bez jednotek → dialog s odhadem.
3. Hladina „OBRYS“ s tloušťkou 0,50 → pero 0,5; hladina „POPIS“ vypnutá → nenačte se.
4. HATCH ANSI31 s ostrůvkem → šrafa šikmých čar s ostrůvkem; vnořený blok rozložený.
5. Jako nový symbol: bod vložení = počátek DXF; celý import jeden krok Zpět.
**Testovací soubory** jen vlastní, vytvořené pro testy (repo je veřejné), žádné stažené cizí symboly.
**Soubory:** `packages/core/src/dxf/` (tokens, header, tables, entities, ocs, to-drafts), `commands/dxf/`,
web `ui/editor2d/DxfImportDialog.tsx`, čtení souboru přes `Platform`. **AI:** `dxf.import {content, target,
units, layers}`; most MCP `dxf_import {path}`.

### ED9 – Export DXF bloku
1. Export symbolu → DXF AC1015 se otevře v AutoCADu / LibreCADu, oblouky v křivce zůstanou oblouky,
   texty česky. 2. Import vlastního exportu dá stejnou kresbu (test „tam a zpět“).
**AI:** `dxf.export {blockId}` (dotaz vrací text DXF).

---

## 9. Rozhodl Code (k potvrzení)

1. **Editor 2D je okno na definice** (symbol, profil, značka, razítko, grafika dílce); v půdorysu, řezu
   a na výkrese se kreslí dál přímo, ale **stejnou sadou nástrojů** (AutoCAD blokový editor, Revit editor
   rodin). Nic se nekreslí dvakrát.
2. **Blok = 2D kresba s vlastníkem „blok“**, ne zvláštní formát. Výstup podle účelu se **odvozuje** (obrys
   profilu, značka), takže tvar jde kdykoli znovu upravit všemi nástroji.
3. **Okno přes celé pracovní okno**, horní lišta zůstává; Hotovo / Zahodit; úpravy jsou hned příkazy
   v modelu (Zpět funguje, AI vidí totéž).
4. **Příkazový řádek a aliasy AutoCADu jen v Editoru 2D**; v půdorysu zůstávají jednopísmenné zkratky.
   F3 / F7 / F8 / F10 / F11 v celém programu.
5. **Každá kóta v Editoru 2D je řídicí**; plné geometrické vazby (rovnoběžnost, tečnost držená trvale,
   parametry s názvem) až později (část 10).
6. **Odsadit** dělá ostré rohy (AutoCAD výchozí), volba zaoblené; **Zaoblit** si pamatuje poslední poloměr;
   R 0 = ostrý roh; text se při zrcadlení nezrcadlí.
7. **Role čar** v bloku (Obrys, Vnitřní, Zakrytá, Výplň, Pomocná, Text) místo pevných per; pero položky jen
   když je zadané (ByBlock).
8. **Symbol papír / model** (Revit obecná poznámka / detailní komponenta); Rozložit symbol povolené.
9. **Vlastní čtečka i zapisovač DXF** v jádře; DWG a binární DXF ne. Vnořené bloky se při importu rozkládají,
   volbou zůstanou jako symboly. Export AC1015.
10. **A3a nejde na web samostatně** – jádro profilů a šablon se převezme do ED5, plocha malých tvarů se
    rozšíří na hostitele Editoru 2D (ED2), převod značky do ED7; zahodí se jen plovoucí okno a `ShapeDoc`
    (uživatel by jinak schvaloval dvakrát a malé okno by žilo do ED5).
11. **Ikona Profil** = průřez lišty s drážkou a křížkem bodu vložení; profily zůstanou v pravém panelu jako
    záložka sekce **Knihovna 2D** se Symboly, Značkami a Razítky.
12. **Úchop Tečna je odložený** (bod na kružnici se dopočítá podle druhého bodu); ze dvou řešení tečné
    kružnice se bere bližší kliknutí.
13. **Elipsa a volná křivka jsou nové tvary** kresby (export DXF je zachová), mnohoúhelník a obdélník
    zůstanou uzavřenou křivkou.
14. **Hlídač celé sady** (4.6): každá plocha s 2D kresbou nabízí všechny nástroje ze společného seznamu.
15. Po schválení se do `standard-rucni-kresleni.md` doplní odkaz na sadu nástrojů (část 4 tohoto návrhu)
    a etapy RK1 (razítko) a RK5 (značka) se přesunou do ED7 – změna dokumentu jen na pokyn uživatele.

---

## 10. Později a mimo rozsah

- **Revize ovládání celého programu** (pokyn uživatele 2026-12-15: „celou logiku ovládání celého programu
  nechat projít revizí“) – samostatná velká věc: rozložení lišt a panelů, kde jsou knihovny, zkratky,
  příkazový řádek i v půdorysu. Až po nábytku, s průzkumem a screenshoty (pravidlo Arditu).
- Parametrické vazby a pojmenované parametry bloku (Revit, dynamické bloky AutoCADu), viditelnost částí.
- **Detail 2D** (Revit kreslicí pohled): samostatný 2D výkres detailu na list – stejný Editor 2D, účel Detail.
- Elektro značky (`katalog-elektro.md`) jako symboly s účelem; grafika na dílci (A6) – účel připravený v ED2.
- Podklad DXF / PDF jako externí reference (nenačtený do modelu), Lengthen, Revcloud, Divide, Overkill
  v plné šíři, tabulky v razítku.
- Export DXF a PDF celých pohledů a výkresů (po nábytku, se stabilní verzí).

---

**Otázka k rozhodnutí:** Souhlasíš, že editor profilu A3a nepůjde na web samostatně a profil se postaví
znovu v Editoru 2D jako etapa ED5 (hned po ED1 + ED2, které poběží souběžně)?
