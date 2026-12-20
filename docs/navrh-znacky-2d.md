# BIM-light – Značky 2D: průzkum praxe a návrh systému

Stav: **schváleno uživatelem 2026-12-20 s úpravami** (kap. 0.1, zapracováno). Stupeň **Velká věc**, bez kódu.
Upřesňuje a nahrazuje část 6 „Symboly do pohledů“ a etapu ED6 v `navrh-editor-2d-2.md` a mění etapu J8
v `navrh-jednotny-predmet.md` (pokyn uživatele 2026-12-20, kap. 13). Značení: **[R]** rozhodl uživatel,
**(Code)** podle praxe, kap. 15.

---

## 0. Zadání

Připomínka uživatele k náhledu J8 (2026-12-20), shrnutá: musí v tom být **systém** – jak a kam se značky
vkládají, jak se importují; **dva druhy** – značky, které se mění s měřítkem, a značky s pevnou velikostí na
výkrese. **Značka nemá půdorys i pohled zároveň** (J8: vložím do půdorysu a v pohledu je na stejném místě) –
**vždy je to jedna značka z jednoho pohledu**; půdorysná značka v řezu vidět není.

Co uživatel odmítl: princip J8 „typ předmětu má značky po směrech (shora / zepředu / z boku) a každý pohled
si sám vezme tu svou“. Postava vložená do půdorysu se tak v J8 sama objevila v pohledu.

### 0.1 Schválení s úpravami (uživatel 2026-12-20, shrnuto) [R]
1. **2D značky jsou hlavně pro doplňky** (ramínka ve skříni, boty a další věci) a štafáž – **nic, co se
   vykazuje**: nejsou ve výkazech ani v IFC.
2. **3D modely** (nábytek, zařizovací předměty) mají v půdorysu svou půdorysnou značku, v pohledu a řezu
   **stačí pohled na ně** (z těles). Tím je rozhodnuta otázka z kap. 16.
3. **Výkresové a modelové značky jsou v menu 2D značek oddělené** a dál se dělí **podle kategorií**. Okno
   musí být **dost velké a přehledné** – dobře vidět značku i kategorie.
4. **Při importu jde změnit velikost** značky, když nevyhovuje, a **upravit čáry a barvy čar**.

Co z toho plyne (koordinátor): kategorie je vlastnost definice a je ve formátu od Z1; úprava čar a barev jde
i později u hotové značky; grafiku okna knihovny navrhne Fable maketou (podmínka Z2).

---

## 1. Průzkum praxe

### 1.1 Revit
- **Tři druhy 2D prvků vázaných na pohled** (view-specific): *Detail Lines* (čáry), *Detail Items* / *Detail
  Components* (rodina 2D kresby **ve skutečné velikosti** – mění se s měřítkem pohledu) a *Generic Annotation*
  / *Symbol* (rodina **ve velikosti na papíře** – šipka severu, značka sklonu; v každém měřítku stejně velká).
  Detail Items se podle nápovědy Autodesku vkládají do pohledů a **jsou vidět jen v pohledu, kam se vložily**.
- **Štafáž v praxi:** vestavěné rodiny *Entourage* / *Planting* jsou 3D (RPC) a kreslí se ve všech pohledech;
  v pohledech skrytých hran ale vypadají špatně (obdélník nebo hrubý obrys), proto kanceláře běžně vkládají
  **2D postavy, stromy a auta jako Detail Items přímo do pohledu fasády** – každou zvlášť do každého pohledu.
- **Rodina 3D prvku** (umyvadlo, WC) má v sobě *symbolické čáry* pro půdorys a zbytek kreslí z těles. Půdorysná
  značka je tak součást **3D prvku**, ne samostatná značka.
- **Import CAD:** *Current View Only* = kresba jen v aktivním pohledu (anotace); jinak modelová ve všech.
  Texty v detailní komponentě neumí pevnou velikost (obchází se vnořenou Generic Annotation).

### 1.2 Archicad
- **2D kresba v okně řezu / pohledu patří jen tomu řezu / pohledu**; 2D kresba v půdorysu patří **podlaží**
  a vidí ji každý pohled podlaží, který ukazuje její vrstvu (jako náš základ 28).
- **Knihovna 2D Elements** – postavy, stromy a auta nakreslené **v pohledu**, určené pro vkládání do oken
  řezu, pohledu a interiérového pohledu (nápověda Graphisoft). Do půdorysu se vkládá jiný objekt (pohled
  shora); 2D „záplaty“ na řez, ne součást modelu. **3D štafáž** (Visualization) je zvlášť; v pohledech
  skrytých hran dává často jen obdélník.
- **Velikost:** texty a značky mají volbu *pevná velikost na papíře* nebo *podle měřítka*.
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
  druhý; nic je nespojuje. Přesně to uživatel popsal. Sdílení: Design Center, palety nástrojů.

### 1.4 Formáty knihoven a import
- **DWG / DXF** jsou standard knihoven značek. DWG je uzavřený binární formát; DXF je textový a popsaný –
  čteme ho sami (ED8); DWG se zdarma převede na DXF (ODA File Converter, LibreCAD).
- **SVG** je běžné u siluet pro prezentační výkresy; Revit ani Archicad ho přímo nečtou. Bitmapy ne.

### 1.5 Co z toho plyne
Všechny tři programy mají **2D značku vázanou na jeden pohled**, druh (skutečná / papírová velikost) je
vlastnost definice; půdorys a pohled téže věci jsou **dvě značky**. Automatický půdorys i pohled dává jen
**3D prvek**. Štafáž v pohledech praxe dělá 2D. Import = DXF / DWG; vlastní značka = uložený výběr kresby.

---

## 2. Systém v jedné větě

**Značka 2D je položka knihovny (blok účelu Značka) – modelová (skutečná velikost) nebo výkresová (pevná
velikost na papíře), zařazená do kategorie; vkládá se nástrojem Značka do jednoho místa – podlaží
(půdorys), jednoho řezu / pohledu, interiérového pohledu, detailu 2D nebo výkresového listu – a jinde se
nikdy neukáže.** Slouží hlavně pro doplňky a štafáž a **nikdy se nevykazuje** (výkazy, IFC). 3D předmět
(nábytek, zařizovací předmět, spotřebič) zůstává modelem: v půdorysu má svou půdorysnou značku typu, v řezu
a pohledu se kreslí z těles. Mezi značkou a předmětem ani mezi dvěma značkami není žádná vazba.

```
 MENU 2D ZNAČEK                          VLOŽENÍ (nástroj Značka)              KDE JE VIDĚT
 ┌──────────────────────────┐            ┌────────────────────────┐
 │ MODELOVÉ › Štafáž        │            │                        │
 │   Strom – shora          │──vložit──▶ │ podlaží 1NP (+ skupina │──▶ všechny půdorysy 1NP
 │   Muž – pohled           │──vložit──▶ │ řez / pohled „Jih“     │──▶ jen pohled „Jih“
 │ MODELOVÉ › Doplňky       │            │                        │
 │   Ramínko – pohled       │──vložit──▶ │ řez skříní / detail    │──▶ jen tam
 │ VÝKRESOVÉ › Orientace    │            │                        │
 │   Sever                  │──vložit──▶ │ výkres A01             │──▶ jen list A01
 └──────────────────────────┘            └────────────────────────┘
        ▲ Editor 2D, čáry a barvy, velikost (změní všechny výskyty) · import DXF / SVG · sdílení
```

---

## 3. Dva druhy značek

V menu a v programu se jmenují **modelové** a **výkresové** značky (slova uživatele). [R]

| | **Modelová** (ve skutečné velikosti) | **Výkresová** (pevná velikost na papíře) |
|---|---|---|
| Co to je | kresba v mm skutečnosti | kresba v mm výkresu |
| S měřítkem | mění se (1 : 50 dvakrát větší než 1 : 100) | stejně velká v každém měřítku |
| Příklad | ramínko, boty, váza, postava 1 750, strom ø 4 000, auto 4 500, detail kotvy | šipka severu 20 mm, šipka sklonu, značka výškového bodu, značka detailu, razítko výrobce |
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

Pravidlo [R 2026-12-20]: **co má výkaz, IFC, kolize nebo výšku, kterou je potřeba kótovat, je 3D předmět**;
**2D značky jsou hlavně doplňky (ramínka, boty a další věci) a štafáž – nic, co se vykazuje**.

| Věc | Dnes / J8 | Návrh | Půdorys | Řez / pohled |
|---|---|---|---|---|
| Nábytek, skříně, spotřebiče | 3D předmět | **3D předmět** (beze změny) | půdorysná značka typu nebo z dílů | z těles |
| Zařizovací předměty (umyvadlo, WC, vana) | J8: šablona + značky po směrech | **3D předmět** se šablonou z J8, výkaz zařizovacích předmětů, IfcSanitaryTerminal | půdorysná značka typu (ČSN zvyklost) | z těles + čerchovaná osa odpadu z parametru [R] |
| Postava muž / žena / dítě | J8: předmět s obálkou ø 500 | **2D značky**: „Muž – pohled“, „Muž – shora“… | značka shora, vložená zvlášť | značka v pohledu, vložená zvlášť |
| Strom (2 velikosti), keř | J8: předmět | **2D značky** shora / pohled | značka shora | značka pohled |
| Auto | J8: předmět | **2D značky** shora / zepředu / z boku | značka shora | značka podle pohledu |
| Ramínko, boty v obsahu skříně | I2: kresba skříně | **beze změny** – generuje skříň (je to její obsah) | – | kresba skříně |
| Ramínko, boty, váza a další doplňky vložené ručně (řez skříní, pohled atypu, detail) | J8: předmět | **modelová 2D značka**, kategorie Doplňky [R] | značka shora, je-li potřeba | značka pohled |
| Doplněk s výkazem nebo 3D (tiskárna, lampa, radiátor) | předmět, funkce doplněk | **3D předmět** (funkce doplněk / spotřebič) | jako nábytek | z těles |
| Šipka severu, sklonu, výškový bod | – | **výkresová 2D značka** | ano | ano (výškový bod) |
| Elektro značky ČSN | `electro/` (papír) | **beze změny** – patří elektro prvku (katalog elektro) | – | – |

- **Půdorysná značka typu předmětu** (`ItemType.planSymbols`, P2) **zůstává**: je to půdorys 3D prvku (Revit
  symbolické čáry rodiny, Archicad 2D symbol GDL objektu), ne volná značka. Má **jen pohled shora** ve třech
  podrobnostech a natahuje se na rozměr kusu. Upravuje se v Editoru 2D (ED7). Směry zepředu / z boku
  u typu **nebudou** – pohled a řez předmětu vždy z těles. [R 2026-12-20]
- **3D štafáž** (postava, strom pro 3D pohled a vizualizaci) je pozdější samostatná věc (import GLB, P5) a
  s 2D značkami není spojená (Archicad Visualization × 2D Elements).
- **Pohled a řez 3D modelu stačí z těles** [R]: náhradní pohledové značky přes předmět (Revit: skrýt prvek
  a vložit Detail Item) program nenabízí; maska značky slouží jen štafáži a doplňkům.
- **2D značka se nikdy nevykazuje** [R]: není ve výkazech, legendách ani v exportu IFC; dotaz pro AI ji vrátí
  zvlášť (`symbol.list`), nikdy mezi předměty.

---

## 6. Nástroj Značka (vkládání a úpravy)

**Kde:** paleta půdorysu, okna řezu / pohledu, interiérového pohledu, Detailu 2D a výkresu – jedna sada
nástrojů všude (hlídač `tools/kresleni-plochy.test.mjs`, `DRAFT_TOOLSET`). Zkratka **Shift+S** (Archicad
nemá, AutoCAD INSERT = I; I je u nás obsazené). Ikona: šipka severu v kroužku (návrh -2, 3.4).

**Postup (AutoCAD INSERT, Archicad Objekt):**
1. Info box nástroje: **výběr značky** – malý seznam naposledy použitých a tlačítko **Menu 2D značek…**, které
   otevře velké okno knihovny (kap. 7) s předvybraným oddílem podle okna: v půdorysu a pohledu Modelové
   (nejdřív směr „shora“, resp. „pohled“), na listu Výkresové (jen řazení, ne zákaz). Pod tím poměr,
   zrcadlit, skupina anotací.
2. Klik = bod vložení (přichycení, tracker, číslo – standard 2.4); **druhý klik nebo číslo = natočení**
   (Enter = 0°). Mezerník / písmeno Z zrcadlí před vložením. Nástroj zůstává aktivní (další kus), Esc končí.
3. **Přetažení** značky z menu 2D značek do okna = totéž bez výběru v info boxu.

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

**Menu 2D značek** [R 2026-12-20] = samostatné **velké okno** (otevře se z nástroje Značka, z Knihovny 2D
a zkratkou; dnešní záložka Symboly v Knihovně 2D se přejmenuje na Značky a odkazuje sem):

```
┌ Menu 2D značek ─────────────────────────────────────────────────────────────┐
│ [ Modelové ]  [ Výkresové ]        hledat: [________]   směr: Vše ▾        │
│ ┌ Kategorie ───┐ ┌ náhledy (velké dlaždice, kresba v pravé velikosti) ────┐ │
│ │ Doplňky  12  │ │ ┌──────┐ ┌──────┐ ┌──────┐ ┌──────┐                    │ │
│ │ Štafáž   18  │ │ │  ⟆   │ │  ⟆   │ │  ⟆   │ │  ⟆   │                    │ │
│ │ Vegetace  8  │ │ └──────┘ └──────┘ └──────┘ └──────┘                    │ │
│ │ Vozidla   6  │ │ Ramínko  Boty     Kabelka  Váza                        │ │
│ │ Vlastní   3  │ │                                                         │ │
│ └──────────────┘ └─────────────────────────────────────────────────────────┘ │
│ vybráno: Ramínko – pohled · modelová · 450 × 230 mm · použito 14×  [Vložit] │
└─────────────────────────────────────────────────────────────────────────────┘
```

- **Dva oddíly oddělené** (Modelové / Výkresové), uvnitř **kategorie** se počty; velké náhledy, které se
  dají zvětšit (posuvník velikosti dlaždic), u vybrané značky údaje a tlačítka Vložit, Upravit v Editoru 2D,
  Čáry a barvy…, Změnit velikost…, Duplikovat, Smazat. Je to náčrt – **grafiku okna navrhne Fable maketou**
  (zadaná koordinátorem); Z2 začne až podle schválené makety.
- **Maketa schválena 2026-12-20 – varianta A, viz `docs/maketa-znacky-2d.md`.**
- **Kategorie** jsou pevný výchozí seznam + vlastní: Modelové – Doplňky, Štafáž (postavy), Vegetace, Vozidla,
  Zařizovací 2D, Detaily, Vlastní; Výkresové – Orientace, Výškové, Výkres, Vlastní (elektro později).
  Kategorie je **vlastnost definice** (formát od Z1); kategorie jde přidat, přejmenovat a značky přesunout.

**Tři zdroje:**

| Zdroj | Co to je | Úpravy |
|---|---|---|
| **Vestavěné** | dodané s programem, vlastní kresba (ne převzaté cizí) | jen ke čtení; Duplikovat a upravit |
| **Projektu** | značky uložené v projektu (vytvořené, importované, zkopírované z vestavěných) | Editor 2D, čáry a barvy, velikost, přejmenovat, kategorie, smazat (jen nepoužitou, jinak hláška s počtem) |
| **Kanceláře** | sada značek v šabloně projektu nebo v souboru sady | přenese se do projektu při použití |

- **Vložení vestavěné značky zkopíruje její definici do projektu** s odkazem na zdroj (základ 21 – typ =
  kopie s odkazem na knihovnu; Archicad knihovna projektu). Projekt tak jde otevřít kdekoli a značky se
  nezmění samy, když se změní program. „Aktualizovat z knihovny“ jen na pokyn.
- **Metadata značky** (pro hledání a řazení, nic se podle nich samo nevkládá): název, druh (oddíl),
  **kategorie**, **směr kresby** (shora / pohled), rozměr (šířka × výška obálky), klíčová slova.
- **Vestavěná sada** (vlastní kresba): Doplňky – ramínko, ramínko s oděvem, boty, kabelka, váza, knihy
  (pohled, shora); Štafáž – muž, žena, dítě (pohled, shora); Vegetace – strom listnatý a jehličnatý ve dvou
  velikostech, keř (pohled, shora); Vozidla – osobní auto (shora, zepředu, z boku), kolo; Orientace – šipka
  severu (2 varianty), šipka sklonu; Výškové – výškový bod terénu; Výkres – značka detailu, „viz řez“.
  Siluety postav, aut, ramínek a bot se převezmou z J8 (kap. 13).
- **Sdílení:** Knihovna 2D › Exportovat sadu… = soubor **`.bimznacky.json`** (definice bloků, kategorie,
  metadata; JSON jako nastavení zobrazení, základ 31); Importovat sadu… je přidá (stejné jméno → dotaz
  Nahradit / Ponechat obojí). Kancelářská knihovna = značky uložené do **šablony projektu** (dnes
  `template_saveAs`), nový projekt je má. Export jedné značky do DXF = ED9.

---

## 8. Úprava v Editoru 2D

- Značka je **blok účelu Značka** (`purpose: 'symbol'`, ED2 – už existuje). Editor 2D má všechny nástroje
  (ED1–ED5), tloušťky v mm a barvy (4.5), bod vložení, kóty k němu.
- Pravý panel okna: název, kategorie, **druh** (Modelová / Výkresová), směr kresby, náhled **v měřítku**
  (1 : 50, 1 : 100, 1 : 200 vedle sebe – uvidí se, jestli je kresba čitelná), body přichycení, **maskovací
  plocha** (uzavřená šrafa s výplní barvou pozadí = Zakrýt podklad), počet použití.
- **Čáry a barvy…** [R 2026-12-20] – stejný panel jako při importu (9.3), jde kdykoli u hotové značky
  (z menu 2D značek i z Editoru 2D): seznam použitých dvojic tloušťka × barva s počtem čar → každé nastavit
  jiné pero a barvu, nebo vše jedním perem / barvou; jednotlivé čáry v Editoru 2D jako dosud.
- **Změnit velikost…** [R] – celá definice poměrem nebo na cílový rozměr (šířka / výška obálky, zámek
  poměru stran); změní všechny výskyty (upozornění s počtem), jinak Duplikovat a změnit kopii.
- **Vytvořit značku z výběru** (AutoCAD BLOCK, Archicad Uložit výběr jako objekt): v půdorysu, řezu, detailu
  vybrat kresbu → bod vložení → název a druh → nová značka; volba „nahradit výběr značkou“.
- **Vnořená značka** (značka ve značce) zatím ne – při importu se vnořené bloky rozloží (ED8).

---

## 9. Import

### 9.1 DXF (ED8 + značky)
- **Kam:** Knihovna 2D › Importovat DXF… nebo v Editoru 2D. Čtečka podle ED8 (`navrh-editor-2d-1.md`, část 7):
  LINE, LWPOLYLINE s oblouky, ARC, CIRCLE, ELLIPSE, SPLINE, TEXT / MTEXT, HATCH, INSERT (rozložený),
  kódování 1250 i UTF-8.
- **Dialog** s velkým náhledem (mění se hned s volbami): jednotky (`$INSUNITS`, jinak odhad z rozměru –
  postava 1 750 = mm, 175 = cm), **druh** (odhad: kresba větší než 300 mm → modelová; jinak dotaz),
  **kategorie**, bod vložení (počátek DXF / dole uprostřed / střed / levý dolní roh), **velikost** a **čáry
  a barvy** (9.3); vypnuté hladiny se nenačtou.
- **Soubor s více bloky** (knihovny výrobců: „WC_pudorys“, „WC_pohled“, „WC_bok“): dialog nabídne seznam
  bloků s náhledem a zaškrtnutím → **každý blok = samostatná značka** v jedné kategorii (název = jméno bloku),
  směr kresby se odhadne z názvu (pudorys / plan / top → shora; pohled / front / side / elev → pohled).
- **DWG** se nečte (uzavřený binární formát); hláška poradí převod na DXF (ODA File Converter, LibreCAD).
- Testovací soubory jen vlastní (repo je veřejné).

### 9.2 SVG (pozdější etapa Z7)
- Prvky `path` (M, L, H, V, C, Q, A, Z), `line`, `polyline`, `polygon`, `rect`, `circle`, `ellipse`; křivky
  Bézier převedené na oblouky / krátké úseky; `fill` → šrafa s výplní, `stroke` → čára (tloušťka na nejbližší
  ISO), transformace `transform` a `viewBox`.
- **Velikost:** SVG nemá skutečné jednotky – dialog chce **cílovou výšku nebo šířku** (postava 1 750 mm) a druh;
  jinak stejný dialog jako DXF (kategorie, čáry a barvy).
- Bitmapy, gradienty a text v SVG se vynechají s hlášením.

### 9.3 Velikost, čáry a barvy při importu [R 2026-12-20]
- **Změnit velikost:** poměr (např. 0,8) nebo **cílový rozměr** (šířka / výška, zámek poměru stran); náhled
  ukáže výsledný rozměr v mm a u modelové značky i velikost na papíře v 1 : 50 / 1 : 100.
- **Čáry a barvy:** tabulka zdrojových hladin a barev (DXF: hladina × barva ACI / RGB; SVG: `stroke`
  × šířka) → **pero** (tloušťka ISO 128, základ 32), **barva čáry** a typ čáry; volby „vše jedním perem“,
  „vše černě“, „barva podle zdroje“. Výchozí: pero 0,25 (1) a barva podle zdroje.
- Výsledek se uloží jako čáry značky (pero + barva u čáry, Editor 2D 4.5) – **ne do generátoru**; stejný
  panel jde otevřít později u hotové značky (kap. 8).

---

## 10. Grafika (pera a styly)

- **Čáry značky kreslí tloušťkou a barvou, jak byly nakresleny** (Editor 2D 4.5, číslo pera = tloušťka ISO,
  základ 32). Role čar z ED2b: Pomocná se netiskne, **Podle vložení** (AutoCAD ByBlock) vezme tloušťku
  a barvu z kusu / kategorie. Barva je uložená **u čáry značky** (z importu nebo úpravy), nikdy napevno
  v generátoru (základ 11).
- **Kategorie grafiky „Značky 2D“** s podkategoriemi podle kategorií značek (Doplňky, Štafáž, Vegetace…)
  – položky kresby ve stylu (základy 11, 26–27, 30). Styl smí značky **jen přepsat** (Studie vše šedě,
  Projekt štafáž skrytá) a funkce grafiky umí říct proč. Žádné pevné milimetry v generátorech.
- **Výchozí předvolby (Code, nastavitelné ve stylu):** Studie – vše vidět, štafáž šedě 50 %; Projekt –
  Štafáž, Vegetace a Vozidla skryté, Doplňky, Orientace a Výkres vidět; Elektro – modelové značky skryté.
- **Pořadí kreslení:** model → **značky** (maskovací plocha zakryje model pod sebou) → kóty, popisky, texty.
  Výplň značky nikdy nezakryje anotace (riziko z J8, test). V Z1 se značka kreslí jen **před modelem**
  s volitelnou maskou; volba **Za modelem** (strom za budovou, Archicad pořadí zobrazení) až s ořezem podle
  hloubky (kap. 15 bod 11).
- **Měřítko:** výkresová značka stejná na papíře; modelová násobená měřítkem; tloušťky vždy z tabulky per.
  Podrobnost pohledu (hrubá / střední / jemná) značky **neřídí** (Revit Detail Item má volbu, Code: zatím ne).

---

## 11. Data (formát)

Ve vývojové fázi bez migrací, jen `SCHEMA_VERSION` +1 v etapě, která formát mění.

- **Definice** = dnešní `Block2D` (`purpose: 'symbol'`, `units: 'model' | 'paper'` = modelová / výkresová,
  `base`, `dims`) + nová pole **`category`** (povinné, id kategorie; **ve formátu od Z1** [R]),
  `direction?: 'top' | 'elevation'`, `tags?`, `source?` (odkaz na vestavěnou / kancelářskou knihovnu, základ
  21), `hotspots?`. Seznam kategorií `model.symbolCategories` (id, název, druh, pořadí; výchozí z kap. 7),
  také od Z1. Kresba = `DraftItem` s vlastníkem `{ kind: 'block' }`; čára nese pero a barvu (Editor 2D 4.5).
- **Kus** = nový prvek `SymbolInstance` v `model.symbols` (anotace – **neexportuje se do IFC ani výkazů** [R]):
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
| `block.create` / `block.fromSelection` | `purpose: 'symbol'`, `units`, `category`, `direction` | nová značka (ED2 rozšířené) |
| `block.update` | `name`, `category`, `direction`, `tags`, `units` | vlastnosti značky |
| `block.restyleLines` | `blockId`, `map: [{ from: {pen?, color?}, pen?, color?, lineType? }]` nebo `all` | Čáry a barvy… |
| `block.resize` | `blockId`, `factor` nebo `width` / `height` | Změnit velikost… |
| `symbolCategory.create` / `.update` / `.delete` | `name`, `kind`, `order` | kategorie (smazat jen prázdnou) |
| `dxf.import` | `content`, `target: 'symbols'`, `blocks?`, `units`, `kind`, `category`, `base`, `factor` nebo `width` / `height`, `lineMap` | import DXF (ED8 + 9.3) |
| `svg.import` | `content`, `height` nebo `width`, `kind`, `category`, `lineMap` | import SVG (Z7) |
| `symbolLibrary.export` / `.import` | sada | sdílení souborem |
| dotaz `symbolLibrary.list` | `kind?`, `category?`, `direction?`, `query?` | značky vestavěné + projektu s rozměrem, kategorií a použitými pery / barvami |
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
| Štafáž jako 3D předmět (obálka ø 500, šablony `staffage*.ts` jako předměty), postava v půdorysu kružnice / elipsa podle podrobnosti | **zahodit jako předmět**; **siluety převzít** (postavy, auta, ramínka, boty) jako kresbu vestavěných značek kategorií Štafáž a Doplňky (Z2) | doplňky a štafáž = 2D značky [R] |
| Vrstva Nábytek › Předměty › **Doplňky** a RC J8 10 (tiskárna v Projektu skrytá) | **zahodit** | doplňky a štafáž řídí kategorie Značky 2D; tiskárna zůstane, jak je v `main` |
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
| **Z1 Značka v pohledu** (= ED6 upravená) | `SymbolInstance`, vlastník podlaží / řez / list / detail, druh modelová × výkresová, **kategorie definice a seznam kategorií ve formátu**, nástroj Značka (vložit, natočit, zrcadlit, prostý výběr značky), úpravy výběrem, úchyty, Nahradit, Rozložit, maskovací plocha, pořadí kreslení, Kopírovat do…, kategorie Značky 2D ve stylech, bez výkazů a IFC (test), AI `symbol.*` | ano | 3 dny |
| **Z2 Menu 2D značek** | **podmínka: schválená maketa Fable**; velké okno (oddíly Modelové / Výkresové, kategorie, velké náhledy, hledání, filtr směru), správa kategorií, vestavěná sada (Doplňky + Štafáž ze siluet J8, Vegetace, Vozidla, Orientace, Výkres), kopie do projektu s odkazem, **Čáry a barvy…** a **Změnit velikost…** u hotové značky, Vytvořit značku z výběru, pravý panel Editoru 2D, dotaz `symbolLibrary.list` | ne (Z1 stačí) | 3 dny |
| **Z3 Předměty po J8** | zařizovací předměty z J8 (šablony, výkaz, osa odpadu z parametru), půdorysná značka typu v Editoru 2D jen shora (ED7 pro předměty), zrušení malého editoru značek, seskupení šablon; zavřít větev J8 | ano | 1,5 dne |
| **Z4 Import DXF** (= ED8 + značky) | čtečka, dialog s náhledem (jednotky, druh, kategorie, bod vložení, **velikost**, **čáry a barvy** – panel ze Z2 + barvy ACI), více bloků → více značek, odhad směru z názvu, hlášení | ne | 4 dny |
| **Z5 Interiérový pohled** | vlastník `roomElevation` pro 2D kresbu a značky, nástroje v okně interiérového pohledu (hlídač celé sady) | ano | 1 den |
| **Z6 Sdílení** | export / import sady `.bimznacky.json`, značky v šabloně projektu, Aktualizovat z knihovny | ne | 1 den |
| **Z7 SVG** | import SVG do značky stejným dialogem (kap. 9.2) | ne | 1 den |

**Celkem asi 14,5 dne.** Pořadí podle užitku: Z1 → Z2 (uživatel hned vloží ramínko, postavu, strom) → Z3 → Z4
→ Z5 → Z6 → Z7. Na maketu Fable se nečeká se Z1 ani Z3; souběžně jde Z3 se Z2 (jiné soubory: `item/`
× `symbol/` a menu značek). Detail 2D (ED6b) zůstává samostatnou etapou Editoru 2D; jakmile existuje,
značky do něj jdou bez další práce.

**Akceptační příklady Z1 (na ukázku):**
1. Půdorys 1NP 1 : 100: výkresová značka „Sever“ (20 mm) má na papíře 20 mm, v 1 : 50 také 20 mm.
2. Modelová „Strom – shora“ (ø 4 000) v 1 : 100 má na papíře 40 mm, v 1 : 200 20 mm; čára 0,25 mm v obou.
3. Strom vložený v půdorysu 1NP **není** v řezu A-A, ve fasádě ani ve 3D; je v druhém půdorysu 1NP se
   stylem Studie, ne v půdorysu 2NP.
4. „Muž – pohled“ ve fasádě Jih, pata přichycená na úroveň ±0,000 → jen ve fasádě Jih; posun postavy ve
   fasádě nehne nic v půdorysu.
5. Značka s maskovací plochou před fasádou zakryje šrafu cihly; kóta přes ni zůstane vidět.
6. Úprava „Strom – shora“ v Editoru 2D změní všech 12 stromů; Rozložit jeden → 2D kresba, ostatní zůstanou.
7. Styl Projekt: štafáž skrytá, Sever vidět; funkce grafiky řekne „skryto stylem Projekt – kategorie Štafáž“.
8. AI `symbol.place` se stejnými parametry dá stejný výsledek jako myš (scénář).
9. Pět „Ramínko – pohled“ (kategorie Doplňky) v řezu skříně: ve výkazu předmětů ani v exportu IFC nejsou.

---

## 15. Rozhodl Code (schváleno s návrhem 2026-12-20)

1. **Značka = blok účelu Značka + kus `SymbolInstance`**; v rozhraní slovo **Značka** (uživatel), v kódu
   `symbol`. Sekce Knihovna 2D › Symboly se přejmenuje na Značky.
2. **Druh (modelová / výkresová) je vlastnost definice** [R: názvy a oddělení v menu], kus má jen poměr (AutoCAD, Revit). Tloušťky čar vždy na
   papíře; texty ve značce ve skutečné velikosti mají výšku na papíře, volba „měnit s kresbou“.
3. **Vlastník = jedno místo** (podlaží, řez / pohled, interiérový pohled, detail, list); jinde se značka
   nekreslí. Půdorysná značka patří **podlaží** (základ 28, Archicad), ne jednomu půdorysnému pohledu
   (Revit); omezit ji na jeden pohled jde skupinou anotací.
4. **Žádná vazba mezi značkami ani se 3D předmětem**; „Kopírovat do…“ vytvoří nezávislé kopie.
5. **Doplňky a štafáž jsou 2D značky, nikdy se nevykazují** [R]; 3D štafáž později (P5), oddělená.
6. **3D modely zůstávají 3D** s půdorysnou značkou typu **jen shora** (3 podrobnosti, natahovací); pohled
   a řez z těles [R]. Směry zepředu / z boku u typu nebudou.
7. **Vestavěná značka se při použití kopíruje do projektu** s odkazem na zdroj (základ 21); aktualizace jen
   na pokyn.
8. **Kategorie je vlastnost definice, ve formátu od Z1** [R]; výchozí seznam kategorií z kap. 7 a směr
   kresby (shora / pohled) jen řadí nabídku, nic nezakazují ani samy nevkládají.
9. **Bod vložení štafáže v pohledu je dole uprostřed** (pata), přichytí se na úrovně a terén.
10. **Značka nemá hostitele** (Revit Detail Item stojí); připnutí k prvku později.
11. **Pořadí kreslení:** model → značky (s volitelnou maskou) → anotace. Volba „za modelem“ až později.
12. **Podrobnost pohledu značku neřídí** (jedna kresba); varianty podrobností později, jsou-li potřeba.
13. **Import:** DXF (každý blok = značka, odhad směru z názvu), DWG ne (převod na DXF), SVG v Z7, bitmapy ne.
    Při importu i později **velikost, čáry a barvy** [R]; barva se ukládá u čáry značky, tloušťka perem.
14. **Sdílení** souborem `.bimznacky.json` a šablonou projektu; kancelářská knihovna na serveru až s desktopem.
15. **Výchozí viditelnost:** Studie štafáž šedě; Projekt Štafáž, Vegetace a Vozidla skryté, Doplňky vidět;
    Elektro modelové značky skryté; vše nastavitelné ve stylu.
16. **Elektro značky ČSN** zůstávají v `electro/` (patří elektro prvku); převod jejich kresby na bloky knihovny
    je pozdější úklid.
17. **J8 se nesloučí**; převezme se kap. 13, větev se po Z3 smaže.

---

## 16. Otázka pro uživatele – rozhodnuto

Zařizovací předměty (umyvadlo, WC, vana) zůstávají **3D předmětem**: v půdorysu jejich půdorysná značka,
v pohledu a řezu tělesa, výkaz a IFC. Rozhodl uživatel 2026-12-20 (kap. 0.1 bod 2). Otevřená otázka není.

---

## Zdroje

- Revit – Detail Components jsou vidět jen v pohledu, kam se vložily:
  https://help.autodesk.com/cloudhelp/2026/ENU/Revit-DocumentPresent/files/GUID-40A09EB9-C28D-43D0-815D-18519042845D.htm
- Revit – import CAD, volba Current View Only:
  https://help.autodesk.com/cloudhelp/2025/ENU/Revit-Model/files/GUID-D184A004-D0BF-44D1-9C02-99480B129CAD.htm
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
