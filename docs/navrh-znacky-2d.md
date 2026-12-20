# BIM-light – Značky 2D: průzkum praxe a návrh systému (k schválení)

Stupeň **Velká věc – návrh** (2026-12-20). Zatím bez kódu. Upřesňuje a nahrazuje část 6 „Symboly do
pohledů“ a etapu ED6 v `navrh-editor-2d-2.md` a mění etapu J8 v `navrh-jednotny-predmet.md` (pokyn
uživatele 2026-12-20, kap. 13). Značení: **[R]** rozhodl uživatel, **(Code)** podle praxe, k potvrzení v kap. 15.

**Obsah:** 0 zadání · 1 průzkum praxe · 2 systém v jedné větě · 3 dva druhy značek · 4 kam se vkládá a komu
patří · 5 předměty × značky · 6 nástroj Značka · 7 knihovna · 8 Editor 2D · 9 import · 10 grafika · 11 data ·
12 příkazy pro AI · 13 co z J8 převzít a co zahodit · 14 etapy · 15 Rozhodl Code · 16 otázka.

---

## 0. Zadání

Připomínka uživatele k náhledu J8 (2026-12-20), shrnutá: musí v tom být **systém** – jak a kam se značky
vkládají, jak se importují; **dva druhy** – značky, které se mění s měřítkem, a značky s pevnou velikostí na
výkrese. **Značka nemá půdorys i pohled zároveň** (J8: vložím do půdorysu a v pohledu je na stejném místě) –
**vždy je to jedna značka z jednoho pohledu**; půdorysná značka v řezu vidět není.

Co uživatel odmítl: princip J8 „typ předmětu má značky po směrech (shora / zepředu / z boku) a každý pohled
si sám vezme tu svou“. Postava vložená do půdorysu se tak v J8 sama objevila v pohledu.

---

## 1. Průzkum praxe

### 1.1 Revit
- **Tři druhy 2D prvků vázaných na pohled** (view-specific): *Detail Lines* (čáry), *Detail Items* / *Detail
  Components* (rodina 2D kresby **ve skutečné velikosti** – mění se s měřítkem pohledu) a *Generic Annotation*
  / *Symbol* (rodina **ve velikosti na papíře** – šipka severu, značka sklonu; v každém měřítku stejně velká).
  Detail Items se podle nápovědy Autodesku vkládají do pohledů a **jsou vidět jen v pohledu, kam se vložily**.
- **Kreslicí pohled** (Drafting View) – pohled bez modelu jen z 2D prvků (u nás Detail 2D, ED6b).
- **Štafáž v praxi:** vestavěné rodiny *Entourage* / *Planting* jsou 3D (RPC) a kreslí se ve všech pohledech;
  v pohledech skrytých hran ale vypadají špatně (obdélník nebo hrubý obrys), proto kanceláře běžně vkládají
  **2D postavy, stromy a auta jako Detail Items přímo do pohledu fasády** – každou zvlášť do každého pohledu.
- **Rodina 3D prvku** (umyvadlo, WC) má v sobě *symbolické čáry* pro půdorys a zbytek kreslí z těles. Půdorysná
  značka je tak součást **3D prvku**, ne samostatná značka.
- **Import CAD:** volba *Current View Only* – zaškrtnuto = kresba jen v aktivním pohledu, chová se jako
  anotace (detailní čáry); nezaškrtnuto = modelová kresba ve všech pohledech. Knihovny výrobců: DWG vložený
  do rodiny Detail Item, nebo rovnou rodiny RFA.
- **Texty uvnitř detailní komponenty** neumí pevnou velikost; obchází se vnořenou Generic Annotation.

### 1.2 Archicad
- **2D kresba v okně řezu / pohledu patří jen tomu řezu / pohledu**; 2D kresba v půdorysu patří **podlaží**
  a vidí ji každý pohled podlaží, který ukazuje její vrstvu (jako náš základ 28).
- **Knihovna 2D Elements** – postavy, stromy a auta nakreslené **v pohledu**, určené pro vkládání do oken
  řezu, pohledu a interiérového pohledu (nápověda Graphisoft). Do půdorysu se vkládá jiný objekt (pohled
  shora). Pracovníci Graphisoftu to popisují jako 2D „záplaty“ na řez, které nejsou součástí modelu.
- **3D štafáž** (složka Visualization) je samostatný objekt pro 3D a vizualizace; v pohledech skrytých hran
  dává často jen obdélník (billboard). Uživatelé fóra si stěžují, že auto musí volbou přepínat shora / zepředu.
- **Velikost:** texty, značky a typy čar mají volbu *pevná velikost na papíře* nebo *podle měřítka*; značky
  (výškové, řezové) se zadávají v mm papíru. GDL objekt umí škálovat jen skriptem – kancelářské 2D objekty
  jsou proto většinou ve skutečné velikosti.
- **Vlastní 2D objekt:** nakreslit nebo importovat DWG, vybrat a *Uložit výběr jako objekt* – vznikne položka
  knihovny se 2D symbolem; knihovny se sdílí jako složky / balíky LCF.

### 1.3 AutoCAD
- **Blok ve skutečné velikosti** (strom ø 4 m, auto 4,5 m, postava 1,75 m) se kreslí v modelovém prostoru 1 : 1
  a ve výřezu se zmenší s měřítkem.
- **Anotativní blok** (šipka severu, značka řezu, výšková kóta) má velikost na papíře; ve výřezu s jiným
  měřítkem se zobrazí ve správné velikosti, pokud má to měřítko přidané. Druh (anotativní ano / ne) je
  vlastnost **definice bloku**.
- **Knihovny v praxi:** výrobci zařizovacích předmětů a nábytku dodávají DWG s **oddělenými bloky po
  pohledech** – „WC půdorys“, „WC pohled“, „WC bok“. Projektant vloží do půdorysu jeden blok a do pohledu
  druhý; nic je nespojuje. Přesně to uživatel popsal. Sdílení: Design Center, palety nástrojů, složka DWG
  na serveru kanceláře.

### 1.4 Formáty knihoven a import
- **DWG / DXF** jsou standard knihoven značek (výrobci, kanceláře, volné sbírky). DWG je uzavřený binární
  formát; DXF je textový a popsaný – proto ho čteme sami (ED8). DWG uživatel převede zdarma (ODA File
  Converter, LibreCAD, export z AutoCADu) na DXF.
- **SVG** je běžné u siluet postav a stromů pro prezentační výkresy (webové sbírky); Revit ani Archicad ho
  přímo nečtou (přes PDF / převod). Pro nás snadný: čáry, křivky a výplně se převedou na 2D kresbu.
- **PNG / JPG siluety** (bitmapy) se v CAD výkresech nepoužívají kvůli tisku a měřítku – zatím ne.

### 1.5 Co z toho plyne
1. Všechny tři programy mají **samostatnou 2D značku vázanou na jeden pohled** a rozlišují **skutečnou
   velikost** a **velikost na papíře** jako vlastnost definice.
2. Půdorys a pohled téže věci jsou **dvě různé značky**, vložené zvlášť (Archicad 2D Elements, AutoCAD bloky
   výrobců, Revit Detail Items). Automatický půdorys i pohled dává jen **3D prvek** (rodina, GDL objekt).
3. Štafáž v pohledech skrytých hran praxe dělá **2D**; 3D štafáž je pro 3D a vizualizace.
4. Import knihoven = DXF / DWG; vlastní značka = výběr kresby uložený jako značka.

---

## 2. Systém v jedné větě

**Značka 2D je položka knihovny (blok účelu Značka) ve skutečné velikosti nebo s pevnou velikostí na papíře;
vkládá se nástrojem Značka do jednoho místa – podlaží (půdorys), jednoho řezu / pohledu, interiérového
pohledu, detailu 2D nebo výkresového listu – a jinde se nikdy neukáže.** 3D předmět (nábytek, zařizovací
předmět, spotřebič) zůstává modelem: v půdorysu má svou půdorysnou značku typu, v řezu a pohledu se kreslí
z těles. Mezi značkou a předmětem ani mezi dvěma značkami není žádná vazba.

```
 KNIHOVNA 2D › Značky                    VLOŽENÍ (nástroj Značka)              KDE JE VIDĚT
 ┌──────────────────────────┐            ┌────────────────────────┐
 │ Strom – shora  (skut.)   │──vložit──▶ │ podlaží 1NP (+ skupina │──▶ všechny půdorysy 1NP
 │ Strom – pohled (skut.)   │            │ anotací)               │    (filtr stylem a skupinou)
 │ Muž – pohled   (skut.)   │──vložit──▶ │ řez / pohled „Jih“     │──▶ jen pohled „Jih“
 │ Sever          (papír)   │──vložit──▶ │ výkres A01             │──▶ jen list A01
 └──────────────────────────┘            └────────────────────────┘
        ▲ upravit v Editoru 2D (změní všechny výskyty) · import DXF / SVG · sdílení souborem
```

---

## 3. Dva druhy značek

| | **Ve skutečné velikosti** | **S pevnou velikostí na papíře** |
|---|---|---|
| Co to je | kresba v mm skutečnosti | kresba v mm výkresu |
| S měřítkem | mění se (1 : 50 dvakrát větší než 1 : 100) | stejně velká v každém měřítku |
| Příklad | postava 1 750, strom ø 4 000, auto 4 500, umyvadlo zepředu podle výrobce, detail kotvy | šipka severu 20 mm, šipka sklonu, značka výškového bodu, značka detailu, razítko výrobce |
| Vzor | Revit Detail Item, AutoCAD blok, Archicad 2D objekt | Revit Generic Annotation, AutoCAD anotativní blok, Archicad značka |
| Na výkresovém listu | vloží se v měřítku 1 : 1 (mm = mm papíru), poměrem jde zmenšit | přirozené místo (mm papíru) |

- **Druh je vlastnost definice** (blok `units: 'model' | 'paper'`, už je v ED2), ne kusu (AutoCAD, Revit).
  Kus má jen **poměr** (výchozí 1; např. menší strom ze stejné kresby). Změna druhu = „Duplikovat jako…“.
- **Tloušťky čar jsou u obou druhů na papíře** (pero, základ 32): značka ve skutečné velikosti se zmenší, ale
  čára 0,25 mm zůstane 0,25 mm. Měřítko mění tloušťky jen podle tabulky per (základ 29).
- **Text uvnitř značky ve skutečné velikosti** má výšku **na papíře** (základ 29, jako texty v Detailu 2D);
  volba textu „měnit s kresbou“ pro nápisy, které jsou součástí kresby (SPZ auta). Revit to umí jen oklikou.
- **Vzory šraf** ve značce mají hustotu na papíře (jako šrafy v programu); výplně barvou se jen zmenší.

---

## 4. Kam se značka vkládá a komu patří

| Kam (okno) | Vlastník značky | Kde je vidět | Souřadnice |
|---|---|---|---|
| **Půdorys** | **podlaží** + skupina anotací (základ 28) | každý půdorys toho podlaží, jehož styl ukazuje skupinu a kategorii značek; **ne** v řezu, pohledu, 3D | x, y podlaží |
| **Řez / pohled** (fasáda) | **ten jeden řez / pohled** | jen v něm (a na výkresech, kde je umístěný) | u po čáře řezu, z nad ±0,000 |
| **Interiérový pohled** (rozvinutý pohled místnosti) | **ten jeden pohled stěny** | jen v něm | jako 2D kresba pohledu (přibude, kap. 14 Z5) |
| **Detail 2D** (ED6b) | ten detail | jen v něm | mm detailu |
| **Výkresový list** | **ten list** | jen na něm (razítko výrobce, sever k situaci, legenda) | mm papíru |
| 3D pohled | – | značky se nekreslí | – |

- **Žádná značka nemá dva pohledy.** Strom v situaci a strom ve fasádě jsou **dvě značky** („Strom – shora“
  a „Strom – pohled“), vložené každá zvlášť; posun jedné nehne druhou. [R 2026-12-20]
- **Proč podlaží a ne jeden půdorysný pohled** (Revit váže na pohled): rozhodl to základ 28 a dnešní 2D
  kresba v půdorysu se chová stejně (Archicad). Když má být značka jen v jednom půdorysném pohledu (strom
  jen v prezentační situaci), dá se do vlastní skupiny anotací, kterou ostatní styly skryjí.
- **Nová značka jde do skupiny anotací podle kategorie** (Štafáž → skupina „Štafáž“, ostatní → „Kresba 2D“),
  v info boxu jde změnit (jako u 2D kresby, STAV-kresba-2d RC 3). Skupina se nastaví v šabloně projektu.
- **Vazba na model:** značka je anotace (Revit Detail Item) – stojí na svém místě, model se pod ní může
  změnit. Připnutí k prvku je pozdější volba (kap. 15 bod 10). Smazání řezu / pohledu / listu smaže jeho
  značky (jako dnes jeho 2D kresbu); smazat podlaží se značkami nejde stejně jako s kresbou.
- **Kopírovat do jiných podlaží / pohledů** (Revit *Copy to Clipboard › Paste Aligned to Selected Views*):
  výběr značek › Kopírovat do… – vznikne **nová nezávislá** značka v každém zvoleném místě. Žádné propojení.

---

## 5. Předměty × značky: co je 3D prvek a co 2D značka

Pravidlo: **co má výkaz, IFC, kolize nebo výšku, kterou je potřeba kótovat, je 3D předmět**; co je jen kresba
pro čitelnost výkresu, je **2D značka**.

| Věc | Dnes / J8 | Návrh | Půdorys | Řez / pohled |
|---|---|---|---|---|
| Nábytek, skříně, spotřebiče | 3D předmět | **3D předmět** (beze změny) | půdorysná značka typu nebo z dílů | z těles |
| Zařizovací předměty (umyvadlo, WC, vana) | J8: šablona + značky po směrech | **3D předmět** se šablonou z J8, výkaz zařizovacích předmětů, IfcSanitaryTerminal | půdorysná značka typu (ČSN zvyklost) | z těles + čerchovaná osa odpadu z parametru; hezčí kresbu lze **navíc** vložit 2D značkou „WC – pohled“ |
| Postava muž / žena / dítě | J8: předmět s obálkou ø 500 | **2D značky**: „Muž – pohled“, „Muž – shora“… | značka shora, vložená zvlášť | značka v pohledu, vložená zvlášť |
| Strom (2 velikosti), keř | J8: předmět | **2D značky** shora / pohled | značka shora | značka pohled |
| Auto | J8: předmět | **2D značky** shora / zepředu / z boku | značka shora | značka podle pohledu |
| Ramínko, boty v obsahu skříně | I2: kresba skříně | **beze změny** – generuje skříň (je to její obsah) | – | kresba skříně |
| Ramínko, boty, váza vložené ručně do výkresu atypu | J8: předmět | **2D značka** v pohledu / řezu atypu | – | značka |
| Doplněk s výkazem nebo 3D (tiskárna, lampa, radiátor) | předmět, funkce doplněk | **3D předmět** (funkce doplněk / spotřebič) | jako nábytek | z těles |
| Šipka severu, sklonu, výškový bod | – | **2D značka papír** | ano | ano (výškový bod) |
| Elektro značky ČSN | `electro/` (papír) | **beze změny** – patří elektro prvku (katalog elektro) | – | – |

- **Půdorysná značka typu předmětu** (`ItemType.planSymbols`, P2) **zůstává**: je to půdorys 3D prvku (Revit
  symbolické čáry rodiny, Archicad 2D symbol GDL objektu), ne volná značka. Má **jen pohled shora** ve třech
  podrobnostech a natahuje se na rozměr kusu. Upravuje se v Editoru 2D (ED7). Směry zepředu / z boku
  u typu **nebudou** – pohled a řez předmětu vždy z těles. [R 2026-12-20]
- **3D štafáž** (postava, strom pro 3D pohled a vizualizaci) je pozdější samostatná věc (import GLB, P5) a
  s 2D značkami není spojená (Archicad Visualization × 2D Elements).
- **Hezčí pohled 3D předmětu značkou** (Revit: skrýt prvek v pohledu a vložit Detail Item): v pohledu se
  vloží značka „Umyvadlo – pohled“ přes předmět; volba značky **Zakrýt podklad** (maskovací plocha) kresbu
  těles pod ní zakryje. Předmět dál existuje pro výkaz a ostatní pohledy.

---

## 6. Nástroj Značka (vkládání a úpravy)

**Kde:** paleta půdorysu, okna řezu / pohledu, interiérového pohledu, Detailu 2D a výkresu – jedna sada
nástrojů všude (hlídač `tools/kresleni-plochy.test.mjs`, `DRAFT_TOOLSET`). Zkratka **Shift+S** (Archicad
nemá, AutoCAD INSERT = I; I je u nás obsazené). Ikona: šipka severu v kroužku (návrh -2, 3.4).

**Postup (AutoCAD INSERT, Archicad Objekt):**
1. Info box nástroje: **výběr značky** – rozbalovací náhledy ze Knihovny 2D, nahoře naposledy použité,
   hledání podle názvu, **filtr podle okna**: v půdorysu nejdřív značky „shora“, v pohledu „pohled“, na listu
   značky na papíře (jen řazení, ne zákaz – kap. 7). Pod tím poměr, zrcadlit, skupina anotací.
2. Klik = bod vložení (přichycení, tracker, číslo – standard 2.4); **druhý klik nebo číslo = natočení**
   (Enter = 0°). Mezerník / písmeno Z zrcadlí před vložením. Nástroj zůstává aktivní (další kus), Esc končí.
3. **Přetažení** značky z Knihovny 2D do okna = totéž bez výběru v info boxu.

**V řezu a pohledu:** bod vložení postavy, stromu a auta je **dole uprostřed** (pata), takže se přichytí na
čáru terénu, úroveň podlaží nebo podlahu v řezu; výška se dá napsat jako kóta nad ±0,000.

**Vybraná značka – info box:** název značky (klik = výběr jiné → **Nahradit**, i pro víc kusů najednou),
druh (jen ke čtení), poměr, natočení, zrcadleno, skupina anotací, Zakrýt podklad (z bloku, lze vypnout
u kusu), zámek; tlačítka **Upravit značku v Editoru 2D** (změní všechny výskyty, upozornění „použito 14×“)
a **Rozložit** (z kusu se stane obyčejná 2D kresba; AutoCAD EXPLODE).

**Úpravy výběrem** jako ostatní 2D kresba: posun, kopie, otočit, zrcadlit, pole, měřítko (mění poměr), smazat,
Kopírovat do… (kap. 4); úchyt bodu vložení a úchyt natočení (Revit). Kóta na bod vložení a na body
přichycení značky (hotspoty bloku).

---

## 7. Knihovna značek

**Místo:** sekce **Knihovna 2D › Značky** (dnes záložky Symboly · Profily…; „Symboly“ se přejmenují na
**Značky**, slovo uživatele). Stromeček složek s náhledy, hledání, filtr Shora / Pohled / Papír.

**Tři zdroje:**

| Zdroj | Co to je | Úpravy |
|---|---|---|
| **Vestavěné** | dodané s programem, vlastní kresba (ne převzaté cizí) | jen ke čtení; Duplikovat a upravit |
| **Projektu** | značky uložené v projektu (vytvořené, importované, zkopírované z vestavěných) | Editor 2D, přejmenovat, složka, smazat (jen nepoužitou, jinak hláška s počtem) |
| **Kanceláře** | sada značek v šabloně projektu nebo v souboru sady | přenese se do projektu při použití |

- **Vložení vestavěné značky zkopíruje její definici do projektu** s odkazem na zdroj (základ 21 – typ =
  kopie s odkazem na knihovnu; Archicad knihovna projektu). Projekt tak jde otevřít kdekoli a značky se
  nezmění samy, když se změní program. „Aktualizovat z knihovny“ jen na pokyn.
- **Metadata značky** (jen pro hledání a řazení, nic se podle nich samo nevkládá): název, složka, **směr
  kresby** (shora / pohled / papír – výchozí odhad z druhu), rozměr (šířka × výška obálky), klíčová slova.
- **Vestavěná sada** (vlastní kresba): Štafáž – muž, žena, dítě (pohled, shora), strom listnatý a jehličnatý
  ve dvou velikostech (pohled, shora), keř, osobní auto (shora, zepředu, z boku), kolo; Orientace – šipka
  severu (2 varianty), šipka sklonu, značka výškového bodu terénu; Výkres – značka detailu, značka „viz
  řez“, logo místo. Siluety postav a aut se převezmou z J8 (kap. 13).
- **Sdílení:** Knihovna 2D › Exportovat sadu… = soubor **`.bimznacky.json`** (definice bloků, složky,
  metadata; JSON jako nastavení zobrazení, základ 31); Importovat sadu… je přidá (stejné jméno → dotaz
  Nahradit / Ponechat obojí). Kancelářská knihovna = značky uložené do **šablony projektu** (dnes
  `template_saveAs`), nový projekt je má. Export jedné značky do DXF = ED9.

---

## 8. Úprava v Editoru 2D

- Značka je **blok účelu Značka** (`purpose: 'symbol'`, ED2 – už existuje). Editor 2D má všechny nástroje
  (ED1–ED5), tloušťky v mm a barvy (4.5), bod vložení, kóty k němu.
- Pravý panel okna: název, složka, **druh** (Skutečná velikost / Na papíře), směr kresby, náhled **v měřítku**
  (1 : 50, 1 : 100, 1 : 200 vedle sebe – uvidí se, jestli je kresba čitelná), body přichycení, **maskovací
  plocha** (uzavřená šrafa s výplní barvou pozadí = Zakrýt podklad), počet použití.
- **Vytvořit značku z výběru** (AutoCAD BLOCK, Archicad Uložit výběr jako objekt): v půdorysu, řezu, detailu
  vybrat kresbu → bod vložení → název a druh → nová značka; volba „nahradit výběr značkou“.
- **Vnořená značka** (značka ve značce) zatím ne – při importu se vnořené bloky rozloží (ED8).

---

## 9. Import

### 9.1 DXF (ED8 + značky)
- **Kam:** Knihovna 2D › Importovat DXF… nebo v Editoru 2D. Čtečka podle ED8 (`navrh-editor-2d-1.md`, část 7):
  LINE, LWPOLYLINE s oblouky, ARC, CIRCLE, ELLIPSE, SPLINE, TEXT / MTEXT, HATCH, INSERT (rozložený),
  kódování 1250 i UTF-8.
- **Dialog:** jednotky (`$INSUNITS`, jinak odhad z rozměru – postava 1 750 = mm, 175 = cm), **druh značky**
  (odhad: kresba větší než 300 mm v mm → skutečná velikost; jinak dotaz), bod vložení (počátek DXF / dole
  uprostřed / střed / levý dolní roh), hladiny → tloušťky a barvy (ED8), vypnuté hladiny se nenačtou.
- **Soubor s více bloky** (knihovny výrobců: „WC_pudorys“, „WC_pohled“, „WC_bok“): dialog nabídne seznam
  bloků s náhledem a zaškrtnutím → **každý blok = samostatná značka** v jedné složce (název = jméno bloku),
  směr kresby se odhadne z názvu (pudorys / plan / top → shora; pohled / front / side / elev → pohled).
- **DWG** se nečte (uzavřený binární formát); hláška poradí převod na DXF (ODA File Converter, LibreCAD).
- Testovací soubory jen vlastní (repo je veřejné).

### 9.2 SVG (pozdější etapa Z7)
- Prvky `path` (M, L, H, V, C, Q, A, Z), `line`, `polyline`, `polygon`, `rect`, `circle`, `ellipse`; křivky
  Bézier převedené na oblouky / krátké úseky; `fill` → šrafa s výplní, `stroke` → čára (tloušťka na nejbližší
  ISO), transformace `transform` a `viewBox`.
- **Velikost:** SVG nemá skutečné jednotky – dialog chce **cílovou výšku nebo šířku** (postava 1 750 mm) a druh.
- Bitmapy, gradienty a text v SVG se vynechají s hlášením.

---

## 10. Grafika (pera a styly)

- **Čáry značky kreslí tloušťkou a barvou, jak byly nakresleny** (Editor 2D 4.5, číslo pera = tloušťka ISO,
  základ 32). Role čar z ED2b: Pomocná se netiskne, **Podle vložení** (AutoCAD ByBlock) vezme tloušťku
  a barvu z kusu / kategorie.
- **Kategorie grafiky „Značky 2D“** s podkategoriemi podle složky knihovny (Štafáž, Orientace, Výkres, Vlastní)
  – položky kresby ve stylu (základy 11, 26–27, 30). Styl smí značky **jen přepsat** (Studie vše šedě,
  Projekt štafáž skrytá) a funkce grafiky umí říct proč. Žádné pevné milimetry v generátorech.
- **Výchozí předvolby (Code, nastavitelné ve stylu):** Studie – štafáž vidět, šedě 50 %; Projekt – štafáž
  skrytá, Orientace a Výkres vidět; Elektro – štafáž skrytá.
- **Pořadí kreslení:** model → **značky** (maskovací plocha zakryje model pod sebou) → kóty, popisky, texty.
  Výplň značky nikdy nezakryje anotace (riziko z J8, test). V Z1 se značka kreslí jen **před modelem**
  s volitelnou maskou; volba **Za modelem** (strom za budovou, Archicad pořadí zobrazení) až s ořezem podle
  hloubky (kap. 15 bod 11).
- **Měřítko:** značka papír stejná na papíře; značka skutečná násobená měřítkem; tloušťky vždy z tabulky per.
  Podrobnost pohledu (hrubá / střední / jemná) značky **neřídí** (Revit Detail Item má volbu, Code: zatím ne).

---

## 11. Data (formát)

Ve vývojové fázi bez migrací, jen `SCHEMA_VERSION` +1 v etapě, která formát mění.

- **Definice** = dnešní `Block2D` (`purpose: 'symbol'`, `units: 'model' | 'paper'`, `base`, `dims`) + nová
  pole `folder?`, `direction?: 'top' | 'elevation' | 'paper'`, `tags?`, `source?` (odkaz na vestavěnou /
  kancelářskou knihovnu, základ 21), `hotspots?`. Kresba = `DraftItem` s vlastníkem `{ kind: 'block' }`.
- **Kus** = nový prvek `SymbolInstance` v `model.symbols` (IFC: IfcAnnotation s odkazem na typ):
  `id`, `blockId`, `owner` (stejný `DraftOwner` jako 2D kresba: `storey | section | sheet | block`; přibude
  `roomElevation` pro 2D kresbu i značky v Z5), `at`, `angleDeg`, `mirror`, `scale`, `annotationLayerId`,
  `mask?` (přepis masky bloku), `locked?`, `fields?` (hodnoty textových polí, později).
- **Vlastník = místo, kde je značka vidět** – kreslí ji jen kreslič toho místa (půdorys podlaží, řez, list).
  Kreslič 3D a kreslič jiného okna značky nečte vůbec (test „půdorysná značka není v řezu“).
- `ItemType.planSymbols` zůstává (jen shora, podrobnosti); jeho úprava přes blok `itemSymbol` (ED7).

---

## 12. Příkazy pro AI (základy 6, 15)

Co jde myší, jde jedním příkazem se stejným výsledkem; dotazy v `queries/`; krok ve scénáři
`ai/scenario-znacky.test.ts`.

| Příkaz / dotaz | Parametry | Co dělá |
|---|---|---|
| `symbol.place` | `blockId` nebo `libraryId`, `owner`, `at`, `angleDeg?`, `mirror?`, `scale?`, `annotationLayerId?` | vloží značku (vestavěnou nejdřív zkopíruje do projektu) |
| `symbol.update` | `ids`, `angleDeg?`, `mirror?`, `scale?`, `annotationLayerId?`, `mask?`, `locked?` | upraví kusy |
| `symbol.replace` | `ids`, `blockId` | Nahradit jinou značkou |
| `symbol.explode` | `ids` | Rozložit na 2D kresbu |
| `symbol.copyTo` | `ids`, `owners` | Kopírovat do jiných podlaží / pohledů (nové nezávislé kusy) |
| `block.create` / `block.fromSelection` | `purpose: 'symbol'`, `units`, `folder`, `direction` | nová značka (ED2 rozšířené) |
| `block.update` | `name`, `folder`, `direction`, `tags`, `units` | vlastnosti značky |
| `dxf.import` | `content`, `target: 'symbols'`, `blocks?`, `units`, `kind`, `base` | import DXF (ED8) |
| `svg.import` | `content`, `height` nebo `width`, `kind` | import SVG (Z7) |
| `symbolLibrary.export` / `.import` | sada | sdílení souborem |
| dotaz `symbolLibrary.list` | `direction?`, `folder?`, `query?` | značky vestavěné + projektu s rozměrem a obálkou |
| dotaz `symbol.list` | `owner?` | vložené značky (kde, natočení, obálka v souřadnicích vlastníka) |

Výsledek zápisu má `diff` a `findings` jako ostatní příkazy; chyba „značka na papíře do 3D“ / „vlastník
neexistuje“ je chyba příkazu, ne tiché přesunutí.

---

## 13. Větev J8: co převzít a co zahodit

Větev `nahledy/predmet-j8` (e9a22143, SCHEMA 135) **se nesloučí**. Užitečné části se přenesou do etap Z2 a Z3
nad `main`; náhled se po Z3 smaže.

| Část J8 | Osud | Proč |
|---|---|---|
| `ItemType.symbols { top, front, side }`, zdroj kresby pohledu ze značky (`section/item-symbols.ts`, `item/symbol-view*.ts`), pravidla zrcadlení zezadu / druhý bok, kolmý pohled 5° | **zahodit** | odmítnutý princip „jedna značka typu ve všech pohledech“ |
| Štafáž jako 3D předmět (obálka ø 500, šablony `staffage*.ts` jako předměty), postava v půdorysu kružnice / elipsa podle podrobnosti | **zahodit jako předmět**; **siluety převzít** jako kresbu vestavěných značek (Z2) | štafáž = 2D značky |
| Vrstva Nábytek › Předměty › **Doplňky** a RC J8 10 (tiskárna v Projektu skrytá) | **zahodit** | štafáž řídí kategorie Značky 2D; tiskárna zůstane, jak je v `main` |
| Šablony **umyvadlo, WC, vana** (`templates/sanitary.ts`), funkce zařizovací předmět, výkaz, IfcSanitaryTerminal | **převzít** (Z3) | 3D předmět, kap. 5 |
| **Osa odpadu** (role `axis`, položka kresby `item.axis`, výška z parametru) | **převzít**, ale kreslí se **z parametru předmětu** v pohledu / řezu, ne ze značky zepředu | výška osy je údaj modelu |
| Úprava značky typu v Editoru 2D (`commands/item/symbol-block.ts`, blok `itemSymbol`, Hotovo / Obnovit generovanou), zrušení malého editoru značek | **převzít jen pro směr shora** (Z3 = ED7 pro předměty) | půdorysná značka typu zůstává |
| Seskupení šablon v nástroji Předmět | **převzít** bez skupiny Štafáž (Nábytek / Zařizovací předměty / Doplňky a spotřebiče / Vlastní) | štafáž je v nástroji Značka |
| Výplň pod anotacemi (patro grafiky) | **převzít** pro značky (kap. 10) | stejné riziko |
| Ukázka `predmet-stafaz`, zlatý snímek, scénář `scenario-predmet-j8` | **zahodit**; nová ukázka `znacky` (Z1–Z2) a `zarizovaci-predmety` (Z3) | jiný obsah |
| SCHEMA 135 z J8 | **zahodit** (main už má 135 z jiné změny); každá etapa +1 | vývojová fáze |

**Dopad na `navrh-jednotny-predmet.md`:** etapa J8 a body 3.5 (vlastní značka po směrech, štafáž jako
předmět), 5.3 (I2 ruční doplňky) a RC 17–18 se řídí tímto návrhem (poznámka v tom dokumentu, pokyn
uživatele 2026-12-20). **Dopad na `navrh-editor-2d-2.md`:** část 6 a etapu ED6 nahrazují etapy Z1–Z2.

---

## 14. Etapy

Každá etapa zvlášť na web jako funkce za přepínačem `?flags=znacky` (formát dat → náhled
`nahledy/znacky-<etapa>`), s akceptačním listem, ukázkou, nápovědou (`docs/napoveda/anotace/znacky.md`),
kontrolou rozdílu, příkazy pro AI a krokem scénáře. Odhady = dny práce Code.

| Etapa | Obsah | Formát | Odhad |
|---|---|---|---|
| **Z1 Značka v pohledu** (= ED6 upravená) | `SymbolInstance`, vlastník podlaží / řez / list / detail, druh papír × skutečná, nástroj Značka (vložit, natočit, zrcadlit, přetáhnout z knihovny), úpravy výběrem, úchyty, Nahradit, Rozložit, maskovací plocha, pořadí kreslení, Kopírovat do…, kategorie Značky 2D ve stylech, AI `symbol.*` | ano | 3 dny |
| **Z2 Knihovna** | Knihovna 2D › Značky (složky, náhledy, filtr shora / pohled / papír, hledání), metadata, vestavěná sada (siluety z J8 + orientace), kopie do projektu s odkazem, Vytvořit značku z výběru, pravý panel Editoru 2D (druh, náhled v měřítkách), dotaz `symbolLibrary.list` | ano | 2 dny |
| **Z3 Předměty po J8** | zařizovací předměty z J8 (šablony, výkaz, osa odpadu z parametru), půdorysná značka typu v Editoru 2D jen shora (ED7 pro předměty), zrušení malého editoru značek, seskupení šablon; zavřít větev J8 | ano | 1,5 dne |
| **Z4 Import DXF** (= ED8 + značky) | čtečka, dialog (jednotky, druh, bod vložení, hladiny → tloušťky), více bloků → více značek, odhad směru z názvu, hlášení | ne (Z1–Z2 stačí) | 3,5 dne |
| **Z5 Interiérový pohled** | vlastník `roomElevation` pro 2D kresbu a značky, nástroje v okně interiérového pohledu (hlídač celé sady) | ano | 1 den |
| **Z6 Sdílení** | export / import sady `.bimznacky.json`, značky v šabloně projektu, Aktualizovat z knihovny | ne | 1 den |
| **Z7 SVG** | import SVG do značky (kap. 9.2) | ne | 1 den |

**Celkem asi 13 dní.** Pořadí podle užitku: Z1 → Z2 (uživatel hned vloží strom a postavu) → Z3 → Z4 → Z5 → Z6
→ Z7. Souběžně jde Z3 se Z2 (jiné soubory: `item/` × `symbol/` a Knihovna 2D). Detail 2D (ED6b) zůstává
samostatnou etapou Editoru 2D; jakmile existuje, značky do něj jdou bez další práce.

**Akceptační příklady Z1 (na ukázku):**
1. Půdorys 1NP 1 : 100: značka „Sever“ (papír, 20 mm) má na papíře 20 mm, v 1 : 50 také 20 mm.
2. „Strom – shora“ (skutečná, ø 4 000) v 1 : 100 má na papíře 40 mm, v 1 : 200 20 mm; čára 0,25 mm v obou.
3. Strom vložený v půdorysu 1NP **není** v řezu A-A, ve fasádě ani ve 3D; je v druhém půdorysu 1NP se
   stylem Studie, ne v půdorysu 2NP.
4. „Muž – pohled“ ve fasádě Jih, pata přichycená na úroveň ±0,000 → jen ve fasádě Jih; posun postavy ve
   fasádě nehne nic v půdorysu.
5. Značka s maskovací plochou před fasádou zakryje šrafu cihly; kóta přes ni zůstane vidět.
6. Úprava „Strom – shora“ v Editoru 2D změní všech 12 stromů; Rozložit jeden → 2D kresba, ostatní zůstanou.
7. Styl Projekt: štafáž skrytá, Sever vidět; funkce grafiky řekne „skryto stylem Projekt – kategorie Štafáž“.
8. AI `symbol.place` se stejnými parametry dá stejný výsledek jako myš (scénář).

---

## 15. Rozhodl Code (k potvrzení)

1. **Značka = blok účelu Značka + kus `SymbolInstance`**; v rozhraní slovo **Značka** (uživatel), v kódu
   `symbol`. Sekce Knihovna 2D › Symboly se přejmenuje na Značky.
2. **Druh (skutečná / papír) je vlastnost definice**, kus má jen poměr (AutoCAD, Revit). Tloušťky čar vždy na
   papíře; texty ve značce ve skutečné velikosti mají výšku na papíře, volba „měnit s kresbou“.
3. **Vlastník = jedno místo** (podlaží, řez / pohled, interiérový pohled, detail, list); jinde se značka
   nekreslí. Půdorysná značka patří **podlaží** (základ 28, Archicad), ne jednomu půdorysnému pohledu
   (Revit); omezit ji na jeden pohled jde skupinou anotací.
4. **Žádná vazba mezi značkami ani se 3D předmětem**; „Kopírovat do…“ vytvoří nezávislé kopie.
5. **Štafáž (postavy, stromy, auta) je jen 2D**; 3D štafáž pro 3D pohled a vizualizace později (P5), oddělená.
6. **Předmět zůstává 3D** s půdorysnou značkou typu **jen shora** (3 podrobnosti, natahovací); pohled a řez
   z těles. Směry zepředu / z boku u typu nebudou.
7. **Vestavěná značka se při použití kopíruje do projektu** s odkazem na zdroj (základ 21); aktualizace jen
   na pokyn.
8. **Metadata směru (shora / pohled / papír) jen řadí nabídku**, nic nezakazují ani samy nevkládají.
9. **Bod vložení štafáže v pohledu je dole uprostřed** (pata), přichytí se na úrovně a terén.
10. **Značka nemá hostitele** (Revit Detail Item stojí); připnutí k prvku později.
11. **Pořadí kreslení:** model → značky (s volitelnou maskou) → anotace. Volba „za modelem“ až později.
12. **Podrobnost pohledu značku neřídí** (jedna kresba); varianty podrobností později, jsou-li potřeba.
13. **Import:** DXF (každý blok = značka, odhad směru z názvu), DWG ne (převod na DXF), SVG v Z7 s cílovou
    velikostí, bitmapy ne.
14. **Sdílení** souborem `.bimznacky.json` a šablonou projektu; kancelářská knihovna na serveru až s desktopem.
15. **Výchozí viditelnost:** Studie štafáž šedě, Projekt a Elektro štafáž skrytá; vše nastavitelné ve stylu.
16. **Elektro značky ČSN** zůstávají v `electro/` (patří elektro prvku); převod jejich kresby na bloky knihovny
    je pozdější úklid.
17. **J8 se nesloučí**; převezme se kap. 13, větev se po Z3 smaže.

---

## 16. Otázka pro uživatele (jediná rozhodující)

**Zařizovací předměty (umyvadlo, WC, vana):** nechat je **3D předmětem** – v půdorysu se kreslí svou
značkou, v řezu a pohledu se kreslí samy z těles, mají výkaz a IFC a hezčí kresbu do pohledu jde vložit
2D značkou navíc *(doporučuji; Revit, Archicad)* – nebo je dělat **jen 2D značkami** jako v AutoCADu
(půdorysná a pohledová značka zvlášť, bez výkazu a bez kresby v řezu)?

---

## Zdroje

- Revit – Detail Components jsou vidět jen v pohledu, kam se vložily:
  https://help.autodesk.com/cloudhelp/2026/ENU/Revit-DocumentPresent/files/GUID-40A09EB9-C28D-43D0-815D-18519042845D.htm
- Revit – import CAD, volba Current View Only:
  https://help.autodesk.com/cloudhelp/2025/ENU/Revit-Model/files/GUID-D184A004-D0BF-44D1-9C02-99480B129CAD.htm
- Revit – kreslicí pohled: https://help.autodesk.com/cloudhelp/2018/ENU/Revit-DocumentPresent/files/GUID-34B3A4F2-8D79-4475-8AFD-D8C108F30130.htm
- Revit – texty v detailní komponentě přes vnořenou anotaci:
  https://novedge.com/blogs/design-news/revit-tip-annotatable-detail-components-for-scalable-taggable-revit-details
- Archicad – 2D a 3D reprezentace objektů, složka 2D Elements pro okna řezu a pohledu:
  https://help.graphisoft.com/AC/23/INT/_AC23_Help/040_ElementsVB/040_ElementsVB-279.htm
- Archicad – postavy a stromy v pohledech, 2D „záplaty“ na řez:
  https://community.graphisoft.com/t5/Libraries-objects/How-to-get-decent-Trees-People-in-Elevation-Section/m-p/282292
- Archicad – pevná velikost textů a značek na papíře:
  https://community.graphisoft.com/t5/Documentation/Scale-Sensitivity-of-Text-Dimensions-and-Markers/td-p/238878
- AutoCAD – anotativní objekty a měřítka výřezů:
  https://help.autodesk.com/cloudhelp/2023/ENU/AutoCAD-DidYouKnow/files/GUID-C33D5B68-5A3F-4AF6-9AFB-F74DAB8B6722.htm
- Navazující dokumenty: `navrh-editor-2d-1.md` (DXF), `navrh-editor-2d-2.md` (Editor 2D, ED6, ED6b, ED8),
  `navrh-jednotny-predmet.md` (J8), `STAV-kresba-2d.md`, `standard-rucni-kresleni.md`; větev
  `nahledy/predmet-j8` (`docs/STAV-predmet.md`, J8).
