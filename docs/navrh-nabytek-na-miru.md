# Návrh: nábytek na míru (skříně, kuchyně, vestavby) – navrženo jednou, tři výstupy

Koncepční rozbor k rozhodnutí uživatele (2026-12-04, upřesněno týž den). Nic se neprogramuje; rozhodnutí
v `docs/` se nemění.

## 0. Zadání (upřesnění uživatele 2026-12-04)

Dosud tři fáze, třikrát kreslení:

| Fáze | Program | Co obsahuje |
|---|---|---|
| 1. Skříň v BIM | Revit | jednoduchá skříň (značka, údaje) |
| 2. Vizualizace | modelář | skříň, jak bude vypadat – **jen zvenku** (záda a skryté části se neřeší) |
| 3. Výkres pro truhláře | AutoCAD | **zjednodušený výkres: všechny kóty, vidět všechny jednotlivé prvky skříně**; bez truhlářských detailů (spoje, vrtání, kování – to truhlář ví sám) |

Důsledky pro návrh:
- **Výrobní dokumentace, CNC formáty a kusovník pro řezárnu nejsou potřeba** → truhlářský program jako článek řetězu odpadá.
- **Konstrukce bývá složitá** (nábytek na míru) → skříň nesmí být jen „korpus + přidávání polí“. Musí jít volně
  skládat z jednotlivých prvků (desek, lišt, soklů, dvířek…), parametrické pomůcky jen urychlují začátek.

Pojmy: **dílec** = jeden prvek skříně (deska, bok, police, dvířka, lišta, sokl); **korpus** = skříňové těleso;
**čelo** = dvířka a čela zásuvek; **sestava** = skříň jako celek složený z dílců.

## 1. Co už BIM-light má a co jde použít

| Mechanismus | Kde | Použití pro skříň |
|---|---|---|
| Kategorie `furniture` → `IfcFurniture` | `packages/core/src/model/categories.ts` | Kategorie i třída IFC existují, druh prvku zatím ne. |
| Registr druhů prvků (základ 7) | `packages/core/src/rules/kinds-*.ts` | Skříň = nový druh: výběr, skrytí, kopie podlaží, grafika, průřezová pravidla. |
| Deska z obrysu + tloušťka | `slab/geometry.ts`, stěna z obrysu (`docs/STAV-steny-tvar.md`) | **Dílec = deska s obrysem a tloušťkou**, jen libovolně natočená (svisle, vodorovně). Obrys umí i zkosení, výřez, oblouk (šikmina, výřez pro trubku). |
| Generované prvky a ruční úpravy se zámkem (základ 16) | `docs/rozhodnuti-bim-light.md` | **Klíč ke složité konstrukci:** pomůcka (korpus, police, dělení) vygeneruje dílce; uživatel je pak volně upraví, přidá nebo smaže; upravený dílec dostane zámek a pomůcka ho při změně rozměru nepřepíše. |
| Skupiny | `packages/core/src/group/` | Vzor pro sestavu: dílce patří skříni, pohybují se s ní. |
| Mřížka polí (základ 18) | `packages/core/src/panel-grid/` | Jen **jedna z pomůcek** – rychlé rozdělení čel na dvířka; ne celý koncept skříně. |
| Typ + instance, knihovna (základy 1, 21) | `wall-type/`, `window/library.ts` | Typ = výchozí materiály a tloušťky; instance = konkrétní skříň na míru (většinou unikát). |
| Tři podrobnosti (základ 5) | `view/effective.ts` (`detailOf`) | Hrubá = obrys tělesa (půdorysná značka); střední = korpus a čela; jemná = všechny dílce. |
| Řezy, pohledy, kóty, typy čar | `section/`, `view/`, `dimension/`, `line-type/` (ISO 128, skryté hrany čárkovaně) | Výkres skříně = pohledy a řezy jednoho prvku s kótami; skryté dílce čárkovaně. |
| Výkazy (základ 8), CSV | `schedule/`, vzor `schedule/cut-list.ts` (kusovník krovu) | Seznam prvků skříně (pozice, název, materiál, rozměry, počet) jako legenda na výkrese. |
| 3D tělesa, 3D okno (three.js), IFC | `railing/solids.ts`, `apps/sandbox`, `packages/ifc/src/` | Dílec = těleso → 3D i IFC zdarma. Export glTF / USD do 3ds Max je rozhodnutý (rozhodnutí 14), **zatím neudělaný**. |

**Závěr:** skříň jde postavit z existujících mechanismů. Nové je: druh „skříň“ (sestava dílců v lokálních
souřadnicích), dílec jako natočená deska z obrysu, pomůcky pro generování dílců, editor skříně (pohledy
a řez pro kreslení dílců) a výkres skříně.

## 2. Jak to řeší jiné programy (stručně)

| Program | Řešení | Poučení |
|---|---|---|
| Revit | Nábytek a „Casework“ jako rodiny; geometrie s viditelností Coarse / Medium / Fine (hrubá = hmota, střední = úchytky a dělení čel, jemná = závěsy, profily desky). Výkres skříně z jedné rodiny je podle uživatelů obtížný. | Tři podrobnosti = náš základ 5; editor rodiny = vzor editoru skříně. |
| Archicad | Kuchyňské skříňky jako objekty GDL s parametry; uživatelé narážejí na meze (vlastní díly, rámová dvířka) a skříň na míru skládají z kusů nebo kupují doplňky (Cadimage, CI Tools). | **Jeden parametrický objekt na nábytek na míru nestačí** – potvrzuje volné skládání z dílců. |
| SketchUp + OpenCutList | Skříň se modeluje z jednotlivých desek (komponent); doplněk z nich udělá seznam dílců, rozložený pohled, SVG / DXF. | Vzor „model z dílců → seznam a výkres“. |
| Truhlářské programy (imos, Polyboard, Cabinet Vision) | Parametrické skříně až po CNC (MPR pro Homag, CSV pro pily), imos i IFC. | Pro zadání uživatele zbytečně hluboké; případná pozdější výměna přes IFC / CSV. |
| IFC | `IfcFurniture` + `IfcFurnitureType`; kus nábytku **smí obsahovat** dílce `IfcSystemFurnitureElement` (PANEL, WORKSURFACE). | Sestava z dílců má v IFC přímou obdobu. |

## 3. Varianty a doporučení

| | **A) Skříň z dílců přímo v BIM-light** | **B) Model jinde → import** | **C) BIM-light + export do truhlářského programu** |
|---|---|---|---|
| Kolikrát kreslí | 1× | 1× jinde + v BIM doplnit značku a údaje | 1× v BIM + doladění jinde |
| Co se ztratí při změně | nic – značka, 3D i výkres jsou pohledy na týž model | značka a údaje při novém importu | změny po exportu |
| Pracnost | etapy N1–N4 (níže) | import IFC (dnes jen export) + mapování | = A + exporty |
| Závislost na cizím programu | žádná (vizualizace jen přebírá 3D) | úplná | malá |
| Riziko | editor dílců musí být pohodlný, jinak se vrátí AutoCAD | problém zůstává | zbytečná práce (truhlářský výkres není potřeba) |

**Doporučení: A.** Skříň se kreslí jednou v BIM-light jako sestava dílců. Z téhož modelu vznikne půdorysná
značka, 3D pro vizualizaci (export glTF / USD; venkovní vzhled je tentýž model, skryté dílce nevadí) a výkres
skříně s kótami a seznamem prvků. Truhlářský program nebyl v řetězu ani dosud (AutoCAD jen kreslil), takže
varianta C nemá co přinést; B neřeší ztrátu značky a údajů. Pomůcky (korpus, police, dělení čel) zrychlí
běžné případy, volné kreslení dílců pokryje složité konstrukce – zámek (základ 16) drží obojí pohromadě.

## 3a. Vzor výkresu uživatele (rozbor, 2026-12-04)

Uživatel dodal svůj výkres jednoduché skříně (atyp – úložný prostor v komoře, výkres z AutoCADu, jeden list).
Soubor není v repu (reálná zakázka); zde jen obecné zvyklosti, které z něj plynou.

| Část | Co na výkrese je | Pro BIM-light |
|---|---|---|
| List | Jeden atyp = jeden list; nadpis „název – označení atypu“ (např. A14). | Skříň nese **označení atypu** (pozice) a název; list se generuje pro jednu skříň. |
| Tři výřezy vedle sebe | **Půdorys** (výřez místnosti: stěny v řezu, zařizovací předměty, rastr dlažby, značky pohledu A a řezu B s šipkou), **Pohled A** (čelo skříně), **Řez B** (svislý řez skříní). | Nejsou to izolované kresby skříně – jsou to **výřezy pohledů a řezů modelu** v okolí skříně (stěny, podlaha, podhled, zařízení). BIM-light je umí z modelu; skříň v nich kreslí jemná podrobnost. |
| Okolí v pohledu a řezu | Stěny po stranách v řezu, podhled nad skříní, obklad a zařizovací předměty za řezem, **silueta člověka** pro měřítko. | Silueta = 2D značka (knihovna 2D prvků); okolí z modelu. |
| Kóty | **Barevně odlišené (červeně)**, řetězové: tloušťky dílců (18), světlé šířky a výšky (383, 732, 414), spáry ke stěně (10), sokl (80), celkové rozměry (820, 280, 1500); poloha úchytky od hrany (100); dělení dvířek kótou s textem **„1/2“** místo čísla. | Automatické kóty skříně: řetěz po dílcích ve třech směrech + celkové; kóta s textem místo hodnoty („1/2“ = dělení na stejné díly). Barva kót = skupina anotací / styl (základy 11, 28). |
| Dvířka | Čela s **úhlopříčkami otevírání** (vrchol na straně závěsů), úchytky jako kroužky. | Značka otevírání jako u oken (`window/plan-marks.ts`, `window/view-marks.ts`); úchytka = kování s polohou. |
| Police | Za dvířky **čárkovaně**; v řezu plně s popiskem „fixní police“ / „nastavitelná police“. | Dílec má roli (police fixní / nastavitelná); skryté hrany čárkovaně (ISO 128, `line-type/`). |
| Dolištování | Lišta mezi skříní a stěnou, spára 10 mm, „podle potřeby s ohledem na zakřivení zdí – minimalizovat“. | Dílec „dolištování“ vázaný na stěnu (hostitel), šířka ze spáry. |
| Legenda | **Po skupinách dílců**, ne po kusech: korpusy a záda / dveře, sokly, dolištování / police → materiál (LTD tl. 18 mm), barva nebo dekor, hrana; pak kování, zámky, úchytky (typ, průměr, stav vzorkování). | **Legenda = výkaz seskupený podle role dílce** (základ 8); role nese materiál, dekor a hranu. Kování jako samostatné řádky. |
| Poznámky | Ustálený text: výkres nenahrazuje výrobní dokumentaci dodavatele; detaily (barevnost, kotvení) se upřesní s výrobcem; rozměry ověřit na stavbě. | Text poznámek jako uložená předvolba listu (2D text). |
| Neuvedeno | Měřítko na listu není vidět; spoje, vrtání, kování v detailu chybí (záměrně). | Měřítko listu zvolí uživatel; podrobnost jen „jemná“, žádné truhlářské detaily. |

**Důsledek pro návrh:** výkres skříně není nový druh výkresu, ale **list se třemi výřezy existujících pohledů**
(půdorys, pohled, řez) + automatické kóty skříně + legenda podle rolí dílců. To zmenšuje etapu N2.

## 3b. Druhý vzor – složitější sestava (šatna v podkroví, 2026-12-04)

Jeden list, dva atypy (A12 šatní skříně, A14 botník) v šatně pod šikminou; měřítko **1:25**, formát 2× A4,
razítko (stupeň, výkres, měřítko, formát, datum, číslo výkresu).

| Co je nového proti prvnímu vzoru | Pro BIM-light |
|---|---|
| **Sestava** několika skříní do L a podél stěn; v půdorysu velké označení atypu (A12, A14) a **značky pohledů 01–04** (trojúhelník s číslem) | Sestava = skupina skříní s jedním označením atypu; značky pohledů = existující značky pohledu / řezu. Více atypů na jednom listu. |
| **Šikmina**: skříně i dílce seříznuté rovinou střechy, šikmé čelo a strop | Ořez dílců rovinou střechy patří **už do N1 / N2** (podkroví je u uživatele běžné), ne až do N3. |
| **Popisky rolí přímo na dílcích** („záda bílá“, „dřevodekor“, „nast. police – dřevodekor“, „fixní police“, „zaslepeno“) | Popiska dílce = role + materiál (značka / popiska prvku, základ 28), svisle i vodorovně podle tvaru dílce. |
| **Vybavení** jako 2D značky: šatní tyč, ramínka, boty, zrcadlo (šrafa //), mřížková dvířka (síťová šrafa), zásuvka | Šatní tyč = dílec (role „tyč“, kov); ramínka a boty = 2D značky z knihovny (jen ve výkresu); zrcadlo a mřížka = povrchová šrafa materiálu dílce v pohledu. |
| Otevřené police bez dvířek, kombinace dvířek a otevřených polí v jedné skříni | Dílec „dvířka“ je volitelný u každého pole. |
| Kóty černé, řetězové; výškové kóty polic a tyčí, celkové rozměry; skryté police čárkovaně | Shodné s 3a (barva kót je věc stylu). |

## 3c. Označení dílců pro 3ds Max a AI (přiřazení materiálů)

Cíl uživatele: AI připojená ke 3ds Max (přes MCP) má sama přiřadit materiály, ne ručně. K tomu musí každý
exportovaný objekt nést, **čím je** a **z čeho je**, a to tak, aby to přežilo jakýkoli formát.

| Nositel | Obsah (příklad) | Proč |
|---|---|---|
| **Jméno objektu** | `A12-skrin2-dvirka-03` (atyp – skříň – role – pořadí) | Jméno uzlu přežije glTF, USD, FBX i OBJ; AI v Maxu ho čte vždy. Stabilní mezi exporty (rozhodnutí 14). |
| **Jméno materiálu** | `LTD18-dub-dekor`, `LTD18-bila`, `zrcadlo`, `kov-cerny` (kód materiálu z knihovny BIM-light) | Max při importu založí materiál s tímto jménem → AI nahradí každý materiál stejného jména materiálem z uživatelovy knihovny (V-Ray / Corona) podle **převodní tabulky** „materiál BIM → materiál Max“. Jedna tabulka = celý model, i stěny a podlahy. |
| **Vrstva / skupina** | vrstva `nabytek`, skupina `A12` | Výběr a skrytí v Maxu. |
| **Vlastnosti objektu** (glTF `extras`, USD atributy, v Maxu „User Defined Properties“) | `role=dvirka; material=LTD18-dub-dekor; dekor=dub; hrana=dub; guid=…` | Bonus pro AI a pro opakovaný export; **zda je importér Maxu zachová, je neověřené** – proto hlavní informace nese jméno objektu a materiálu. |
| **Směr dekoru** | mapovací souřadnice (UV) dílce natočené ve směru léta | Dřevodekor pak leží správně bez ručního natáčení mapy. |

Postup pro AI v Maxu (návrh): projít materiály scény → pro každé jméno najít řádek převodní tabulky →
přiřadit materiál z knihovny Maxu; neznámé jméno nahlásit. Převodní tabulka může být přímo v BIM-light
(u materiálu pole „materiál pro vizualizaci“) a exportovat se s modelem. Ověřit na zkušebním exportu
(glTF i USD) v uživatelově verzi Maxu, než se tvar ustálí.

## 4. Návrh etap (varianta A)

Každá etapa: příkaz z registru + dotaz `queries/` + krok ve scénáři AI, scéna v `samples/scenes.ts`,
nápověda, grafika jen přes funkci grafiky (základy 6, 11, 15).

| Etapa | Obsah | Výsledek |
|---|---|---|
| **N1 – skříň z dílců** (nejmenší použitelná) | Druh „skříň“ (umístění, natočení, podlaží, lokální souřadnice, označení atypu a název). Dílec = obdélníková deska (**role** – korpus, záda, dvířka, sokl, dolištování, police fixní / nastavitelná; materiál, dekor, hrana podle role; tloušťka, poloha, natočení: svislý podélný / svislý příčný / vodorovný). Pomůcka **korpus** (šířka × výška × hloubka → boky, dno, strop, záda, sokl, police), pak volné přidání, přesun, změna rozměru a smazání dílce (úchopy jako u ostatních prvků, kóty při výběru). Dvířka jako dílec s otevíráním (značka v pohledu). **Ořez skříně a dílců rovinou střechy (šikmina, vzor 3b).** Půdorys ve 3 podrobnostech **se značkou otevírání dvířek** (jako u oken, kap. 5; ve stylu vypínatelná), 3D, seznam prvků (pozice, název, materiál, rozměry, počet). | Skříň v BIM a ve 3D; pokryje i nepravidelnou konstrukci přidáním dílců. |
| N2 – výkres skříně (podle vzoru, kap. 3a) | List atypu: výřez půdorysu se značkami pohledu a řezu, pohled na čelo a svislý řez – výřezy pohledů modelu s okolím. **Kóty automaticky** (řetěz po dílcích, spáry, sokl, celkové, poloha úchytek, kóta s textem „1/2“), skryté police čárkovaně, popisky fixní / nastavitelná police, úhlopříčky otevírání, úchytky, silueta člověka, legenda po rolích dílců, text poznámek. | Náhrada výkresu z AutoCADu. |
| N3 – tvar a vazby | Dílec z obrysu (zkosení, výřez, oblouk); zámek ručních úprav vůči pomůckám (základ 16); pomůcky police / dělení / čela (mřížka polí), zásuvka jako čelo; napojení dílců (bok přes dno / dno mezi boky), aby změna rozměru posunula navazující dílce. | Složité vestavby, změny bez překreslování. |
| N4 – sestavy a výstupy | Kuchyňská linka a vestavba: více skříní, pracovní deska, lišty, napojení na stěnu; export glTF / USD (rozhodnutí 14, společné s celým modelem) **s označením dílců podle 3c** a převodní tabulkou materiálů pro AI v 3ds Max a IFC `IfcFurniture` s dílci. | Kuchyně, vizualizace v 3ds Max, výměna IFC. |

## 5. Odpovědi uživatele (2026-12-04)

| Otázka | Odpověď | Promítnuto |
|---|---|---|
| Vzor výkresu | dva vzory (jednoduchá skříň, šatna v podkroví) | kap. 3a, 3b |
| Měřítko | **1:25** | výchozí měřítko listu atypu |
| Složitější konstrukce | ano – šikmina, sestavy do L, kombinace polí, vybavení | 3b; ořez šikminou do N1 |
| Vizualizace | **3ds Max**, AI napojená přes MCP má přiřadit materiály | 3c |
| Značka otevírání | **ano, i v půdorysu** | N1, vypínatelná ve stylu; vzhled podle pokynu 2026-12-10 níže |

**Pokyn uživatele 2026-12-10 (náčrt):** značka otevírání dvířek v půdorysu vypadá **stejně jako u oken**, ne jako
oblouk dveří: otevřené křídlo je čárkovaná přímka v plné šířce dvířek a čárkovaný oblouk zpět k zavřenému
křídlu. Dvoukřídlá dvířka mají dvě značky, otevírají se od vnějších krajů ke středu. Grafika jako u značek
oken, typ čáry přes funkci grafiky.

Otevřené (nebrání rozhodnutí): u posuvných dvířek šipka místo oblouku; zda se zásuvka v půdorysu značí.

## 6. Co se nepodařilo ověřit

- Zda importér glTF / USD v 3ds Max zachová vlastnosti objektu (`extras`, atributy) – ověřit zkušebním exportem.
- Formáty Cabinet Vision a Optimiku; zda imos IFC nese 2D značku (pro variantu A nepodstatné).

## Zdroje

- Revit: [Autodesk Help, Detail Levels](https://help.autodesk.com/cloudhelp/2024/ENU/Revit-Customize/files/GUID-0BB861D5-27CB-4276-93AE-F2E949B0D466.htm), [Novedge – detail-level representations](https://novedge.com/blogs/design-news/revit-tip-scale-dependent-revit-families-using-detail-level-representations), [Autodesk fórum – millwork drawings](https://forums.autodesk.com/t5/revit-architecture-forum/intuitive-millwork-drawings/m-p/8973923/highlight/true)
- Archicad: [Graphisoft Community – Kitchen Cabinets units](https://community.graphisoft.com/t5/Libraries-objects/Kitchen-Cabinets-units/td-p/165755), [Cabinetry Archicad for interior designers](https://community.graphisoft.com/t5/Modeling/Cabinetry-Archicad-for-interior-designers-ever/m-p/630917)
- SketchUp: [Open Collective – OpenCutList 7.0](https://opencollective.com/lairdubois-opencutlist-sketchup-extension/updates/opencutlist-7-0-ideas-nesting), [Fine Woodworking – cutlist ze SketchUpu](https://www.finewoodworking.com/2017/10/18/get-cutlist-sketchup-model)
- Truhlářské programy: [imos iX CAD](https://imos3d.com/en/products/design-order/ix-cad-1), [Polyboard cutting list export](https://wooddesigner.org/help-centre/polyboard-cutting-list-export/), [Polyboard – Homag / Weeke](https://wooddesigner.org/help-centre/homag-weeke-integration-polyboard/), [Homag – Software CNC](https://www.homag.com/fileadmin/software/brochures/Software-CNC-en.pdf)
- IFC: [IfcFurnitureType (IFC4.3)](https://ifc43-docs.standards.buildingsmart.org/IFC/RELEASE/IFC4x3/HTML/lexical/IfcFurnitureType.htm), [IfcSystemFurnitureElementType](https://ifc43-docs.standards.buildingsmart.org/IFC/RELEASE/IFC4x3/HTML/lexical/IfcSystemFurnitureElementType.htm), [IfcSharedFacilitiesElements](https://ifc43-docs.standards.buildingsmart.org/IFC/RELEASE/IFC4x3/HTML/ifcsharedfacilitieselements/content.html)
