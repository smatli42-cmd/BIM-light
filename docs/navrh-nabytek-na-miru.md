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

## 4. Návrh etap (varianta A)

Každá etapa: příkaz z registru + dotaz `queries/` + krok ve scénáři AI, scéna v `samples/scenes.ts`,
nápověda, grafika jen přes funkci grafiky (základy 6, 11, 15).

| Etapa | Obsah | Výsledek |
|---|---|---|
| **N1 – skříň z dílců** (nejmenší použitelná) | Druh „skříň“ (umístění, natočení, podlaží, lokální souřadnice, označení atypu a název). Dílec = obdélníková deska (**role** – korpus, záda, dvířka, sokl, dolištování, police fixní / nastavitelná; materiál, dekor, hrana podle role; tloušťka, poloha, natočení: svislý podélný / svislý příčný / vodorovný). Pomůcka **korpus** (šířka × výška × hloubka → boky, dno, strop, záda, sokl, police), pak volné přidání, přesun, změna rozměru a smazání dílce (úchopy jako u ostatních prvků, kóty při výběru). Dvířka jako dílec s otevíráním (značka v pohledu). Půdorys ve 3 podrobnostech, 3D, seznam prvků (pozice, název, materiál, rozměry, počet). | Skříň v BIM a ve 3D; pokryje i nepravidelnou konstrukci přidáním dílců. |
| N2 – výkres skříně (podle vzoru, kap. 3a) | List atypu: výřez půdorysu se značkami pohledu a řezu, pohled na čelo a svislý řez – výřezy pohledů modelu s okolím. **Kóty automaticky** (řetěz po dílcích, spáry, sokl, celkové, poloha úchytek, kóta s textem „1/2“), skryté police čárkovaně, popisky fixní / nastavitelná police, úhlopříčky otevírání, úchytky, silueta člověka, legenda po rolích dílců, text poznámek. | Náhrada výkresu z AutoCADu. |
| N3 – tvar a vazby | Dílec z obrysu (zkosení, šikmina, výřez, oblouk), ořez rovinou střechy; zámek ručních úprav vůči pomůckám (základ 16); pomůcky police / dělení / čela (mřížka polí), zásuvka jako čelo; napojení dílců (bok přes dno / dno mezi boky), aby změna rozměru posunula navazující dílce. | Složité vestavby, změny bez překreslování. |
| N4 – sestavy a výstupy | Kuchyňská linka a vestavba: více skříní, pracovní deska, lišty, napojení na stěnu; export glTF / USD (rozhodnutí 14, společné s celým modelem) a IFC `IfcFurniture` s dílci. | Kuchyně, vizualizace v 3ds Max, výměna IFC. |

## 5. Otázky pro uživatele

1. ~~Vzor výkresu~~ – dodán 2026-12-04 (jednoduchá skříň, rozbor v kap. 3a). Doplňující: v jakém měřítku
   list tiskneš, a máš i vzor **složitější** skříně?
2. **Typická „složitá“ konstrukce**: co nejčastěji nejde jednoduchým dělením – šikmina, nepravidelný půdorys
   (kout, zkosení), přesahující desky, otevřené police, rámová dvířka, oblouk? (Určí pořadí v N1 a N3.)
3. **Vizualizace**: v čem ji děláš (3ds Max?) – podle toho glTF, nebo USD jako první.
4. **Půdorysná značka**: stačí obrys skříně s čely (jak kreslí Revit), nebo chceš i značku otevírání dvířek?

## 6. Co se nepodařilo ověřit

- Měřítko výkresu skříně (na vzoru neuvedeno) – otázka 1.
- Formáty Cabinet Vision a Optimiku; zda imos IFC nese 2D značku (pro variantu A nepodstatné).

## Zdroje

- Revit: [Autodesk Help, Detail Levels](https://help.autodesk.com/cloudhelp/2024/ENU/Revit-Customize/files/GUID-0BB861D5-27CB-4276-93AE-F2E949B0D466.htm), [Novedge – detail-level representations](https://novedge.com/blogs/design-news/revit-tip-scale-dependent-revit-families-using-detail-level-representations), [Autodesk fórum – millwork drawings](https://forums.autodesk.com/t5/revit-architecture-forum/intuitive-millwork-drawings/m-p/8973923/highlight/true)
- Archicad: [Graphisoft Community – Kitchen Cabinets units](https://community.graphisoft.com/t5/Libraries-objects/Kitchen-Cabinets-units/td-p/165755), [Cabinetry Archicad for interior designers](https://community.graphisoft.com/t5/Modeling/Cabinetry-Archicad-for-interior-designers-ever/m-p/630917)
- SketchUp: [Open Collective – OpenCutList 7.0](https://opencollective.com/lairdubois-opencutlist-sketchup-extension/updates/opencutlist-7-0-ideas-nesting), [Fine Woodworking – cutlist ze SketchUpu](https://www.finewoodworking.com/2017/10/18/get-cutlist-sketchup-model)
- Truhlářské programy: [imos iX CAD](https://imos3d.com/en/products/design-order/ix-cad-1), [Polyboard cutting list export](https://wooddesigner.org/help-centre/polyboard-cutting-list-export/), [Polyboard – Homag / Weeke](https://wooddesigner.org/help-centre/homag-weeke-integration-polyboard/), [Homag – Software CNC](https://www.homag.com/fileadmin/software/brochures/Software-CNC-en.pdf)
- IFC: [IfcFurnitureType (IFC4.3)](https://ifc43-docs.standards.buildingsmart.org/IFC/RELEASE/IFC4x3/HTML/lexical/IfcFurnitureType.htm), [IfcSystemFurnitureElementType](https://ifc43-docs.standards.buildingsmart.org/IFC/RELEASE/IFC4x3/HTML/lexical/IfcSystemFurnitureElementType.htm), [IfcSharedFacilitiesElements](https://ifc43-docs.standards.buildingsmart.org/IFC/RELEASE/IFC4x3/HTML/ifcsharedfacilitieselements/content.html)
