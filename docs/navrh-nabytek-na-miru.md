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

## 4. Návrh etap (varianta A)

Každá etapa: příkaz z registru + dotaz `queries/` + krok ve scénáři AI, scéna v `samples/scenes.ts`,
nápověda, grafika jen přes funkci grafiky (základy 6, 11, 15).

| Etapa | Obsah | Výsledek |
|---|---|---|
| **N1 – skříň z dílců** (nejmenší použitelná) | Druh „skříň“ (umístění, natočení, podlaží, lokální souřadnice). Dílec = obdélníková deska (materiál, tloušťka, poloha, natočení: svislý podélný / svislý příčný / vodorovný). Pomůcka **korpus** (šířka × výška × hloubka → boky, dno, strop, záda, sokl, police), pak volné přidání, přesun, změna rozměru a smazání dílce (úchopy jako u ostatních prvků, kóty při výběru). Dvířka jako dílec s otevíráním (značka v pohledu). Půdorys ve 3 podrobnostech, 3D, seznam prvků (pozice, název, materiál, rozměry, počet). | Skříň v BIM a ve 3D; pokryje i nepravidelnou konstrukci přidáním dílců. |
| N2 – výkres skříně | Pohledy (zepředu, z boku, půdorys) a svislý / vodorovný řez skříní; **kóty automaticky**: celkové, řetězové po dílcích, tloušťky, výšky polic; skryté dílce čárkovaně; čísla pozic s odkazem do seznamu prvků. Měřítko a vzhled **podle vzoru výkresu uživatele z AutoCADu** (nejdřív nastudovat, neodhadovat). | Náhrada výkresu z AutoCADu. |
| N3 – tvar a vazby | Dílec z obrysu (zkosení, šikmina, výřez, oblouk), ořez rovinou střechy; zámek ručních úprav vůči pomůckám (základ 16); pomůcky police / dělení / čela (mřížka polí), zásuvka jako čelo; napojení dílců (bok přes dno / dno mezi boky), aby změna rozměru posunula navazující dílce. | Složité vestavby, změny bez překreslování. |
| N4 – sestavy a výstupy | Kuchyňská linka a vestavba: více skříní, pracovní deska, lišty, napojení na stěnu; export glTF / USD (rozhodnutí 14, společné s celým modelem) a IFC `IfcFurniture` s dílci. | Kuchyně, vizualizace v 3ds Max, výměna IFC. |

## 5. Otázky pro uživatele

1. **Vzor výkresu**: můžeš dát jeden svůj výkres skříně z AutoCADu (bez údajů klienta)? Podle něj se udělá
   N2 – které pohledy a řezy, měřítko, jak kótuješ, jestli číslo pozice a tabulka prvků.
2. **Typická „složitá“ konstrukce**: co nejčastěji nejde jednoduchým dělením – šikmina, nepravidelný půdorys
   (kout, zkosení), přesahující desky, otevřené police, rámová dvířka, oblouk? (Určí pořadí v N1 a N3.)
3. **Vizualizace**: v čem ji děláš (3ds Max?) – podle toho glTF, nebo USD jako první.
4. **Půdorysná značka**: stačí obrys skříně s čely (jak kreslí Revit), nebo chceš i značku otevírání dvířek?

## 6. Co se nepodařilo ověřit

- Zvyklosti zjednodušeného výkresu skříně (měřítko, kótování) – nahradí vzor uživatele (otázka 1).
- Formáty Cabinet Vision a Optimiku; zda imos IFC nese 2D značku (pro variantu A nepodstatné).

## Zdroje

- Revit: [Autodesk Help, Detail Levels](https://help.autodesk.com/cloudhelp/2024/ENU/Revit-Customize/files/GUID-0BB861D5-27CB-4276-93AE-F2E949B0D466.htm), [Novedge – detail-level representations](https://novedge.com/blogs/design-news/revit-tip-scale-dependent-revit-families-using-detail-level-representations), [Autodesk fórum – millwork drawings](https://forums.autodesk.com/t5/revit-architecture-forum/intuitive-millwork-drawings/m-p/8973923/highlight/true)
- Archicad: [Graphisoft Community – Kitchen Cabinets units](https://community.graphisoft.com/t5/Libraries-objects/Kitchen-Cabinets-units/td-p/165755), [Cabinetry Archicad for interior designers](https://community.graphisoft.com/t5/Modeling/Cabinetry-Archicad-for-interior-designers-ever/m-p/630917)
- SketchUp: [Open Collective – OpenCutList 7.0](https://opencollective.com/lairdubois-opencutlist-sketchup-extension/updates/opencutlist-7-0-ideas-nesting), [Fine Woodworking – cutlist ze SketchUpu](https://www.finewoodworking.com/2017/10/18/get-cutlist-sketchup-model)
- Truhlářské programy: [imos iX CAD](https://imos3d.com/en/products/design-order/ix-cad-1), [Polyboard cutting list export](https://wooddesigner.org/help-centre/polyboard-cutting-list-export/), [Polyboard – Homag / Weeke](https://wooddesigner.org/help-centre/homag-weeke-integration-polyboard/), [Homag – Software CNC](https://www.homag.com/fileadmin/software/brochures/Software-CNC-en.pdf)
- IFC: [IfcFurnitureType (IFC4.3)](https://ifc43-docs.standards.buildingsmart.org/IFC/RELEASE/IFC4x3/HTML/lexical/IfcFurnitureType.htm), [IfcSystemFurnitureElementType](https://ifc43-docs.standards.buildingsmart.org/IFC/RELEASE/IFC4x3/HTML/lexical/IfcSystemFurnitureElementType.htm), [IfcSharedFacilitiesElements](https://ifc43-docs.standards.buildingsmart.org/IFC/RELEASE/IFC4x3/HTML/ifcsharedfacilitieselements/content.html)
