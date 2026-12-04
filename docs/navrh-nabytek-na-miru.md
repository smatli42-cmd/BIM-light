# Návrh: nábytek na míru (skříně, kuchyně, vestavby) – navrženo jednou, tři výstupy

Koncepční rozbor k rozhodnutí uživatele (2026-12-04). Nic se neprogramuje; rozhodnutí v `docs/` se nemění.
Cíl uživatele: skříň **v BIM** (půdorysná značka, parametry, výkaz), **ve vizualizaci** (3D) a **výrobní výkres
pro truhláře** – bez trojího kreslení. Import z jiného programu dnes přijde o BIM parametry i značku.

Pojmy: **korpus** = skříňové těleso (boky, dno, strop, záda); **čelo** = dvířka a čela zásuvek; **dílec** =
jeden kus desky (např. bok 18 mm DTD); **hranování / olepení** = nalepení pásky na viditelnou hranu dílce;
**kusovník (seznam dílců)** = tabulka dílců s rozměry, materiálem a hranami, podle ní se desky nařežou.

## 1. Co už BIM-light má a co jde použít

| Mechanismus | Kde | Použití pro skříň |
|---|---|---|
| Kategorie `furniture` → třída `IfcFurniture` | `packages/core/src/model/categories.ts` | Kategorie i třída IFC už existují, prvek (druh) zatím ne. |
| Registr druhů prvků (21 druhů, základ 7) | `packages/core/src/rules/kinds-*.ts`, `docs/STAV-registr-druhu.md` | Skříň = nový druh: výběr, skrytí, kopie podlaží, průřezová pravidla, grafika přes registr. |
| Typ + instance, typ v projektu = kopie z knihovny (základy 1, 21) | `wall-type/`, `slab/library.ts`, `window/library.ts` | Typ skříně (konstrukce: tloušťky, materiály, spáry, záda) × instance (šířka, výška, hloubka, čela). |
| Skladby a vrstvy (základ 10) | `wall-type/`, `composition/` | Vzor pro „typ dílce“ = materiál + tloušťka + dekor + hrany. Skladba stěny se ale na skříň přímo nehodí (dílce nejsou vrstvy jedné desky). |
| **Mřížka polí** (základ 18) – strom dělení na sloupce / řady, pole s otevíráním | `packages/core/src/panel-grid/` (`types.ts`, `layout.ts`, `edit.ts`) | **Čelní pohled skříně je mřížka polí**: dělení na sekce a řady, pole = dvířka (`door`), posuvné (`door-slide`), pevné, chybí jen „zásuvka“ a „police / otevřené pole“. Mechanismus nezná okno, jen obdélník a dělení → jde použít beze změny jádra mřížky. |
| Okno: kování, značky otevírání, 3D tělesa | `window/hardware.ts`, `window/plan-marks.ts`, `window/solids.ts`, `window/elevation.ts` | Vzor pro kování (závěsy, úchytky, výsuvy) a pro značku otevírání dvířek v pohledu (trojúhelník jako u oken). |
| Tři podrobnosti kresby (základ 5) | `view/effective.ts` (`detailOf`), použití např. `window/plan-draw.ts` | Hrubá = obrys tělesa; střední = korpus + dělení čel; jemná = tloušťky dílců, záda, kování. |
| Výkazy a legendy jedním mechanismem (základ 8), export CSV | `schedule/` (`table.ts`, `csv.ts`), **`schedule/cut-list.ts` – kusovník krovu pro tesaře** | **Hotový vzor kusovníku**: zdroj `beams` → pozice, průřez, délka, počet, objem. Pro skříň nový zdroj `panels` (dílce) se stejným mechanismem a CSV. |
| Materiály se šrafou a barvou (základ 34) | `material/`, `docs/katalog-sraf-materialu.md` | DTD, MDF, překližka, masiv → šrafa v řezu, barva / dekor do 3D. |
| 3D tělesa a 3D okno (three.js) | `railing/solids.ts`, `window/solids.ts`, `apps/sandbox` (three 0.171) | Dílec = kvádr → 3D zdarma. Export glTF / USD do 3ds Max je rozhodnutý (rozhodnutí 14), **zatím neudělaný**. |
| Export IFC | `packages/ifc/src/` (`export.ts`, `brep.ts`, `pset.ts`, `group.ts`) | Přidat `IfcFurniture` + typ `IfcFurnitureType`; dílce jako `IfcSystemFurnitureElement` (viz 2.4). |
| 2D kresba, kóty, řezy, pohledy | `drafting/`, `dimension/`, `section/`, `view/` | Pohled a řez skříně v projektu; výrobní výkres skříně je ale samostatný list (viz etapa N4). |

**Odpověď na hlavní otázku:** ano. Skříň jde postavit jako parametrický prvek z existujících mechanismů:
**korpus = generátor dílců** (kvádry z parametrů, nová malá složka `furniture/`), **čela = mřížka polí**
(`panel-grid/`, beze změny), **kusovník = výkaz** (`schedule/`, nový zdroj jako u krovu), **3D a IFC = tělesa
dílců**. Nové je jen: generátor dílců z korpusu, druh v registru, kresba ve 3 podrobnostech, zdroj výkazu.
Pozn.: základ 18 vyjmenovává „okno, plášť, výplně“; rozšíření na čela nábytku je výklad, který potvrdí uživatel.

## 2. Jak to řeší jiné programy

### 2.1 Architektonické BIM

| Program | Řešení | Poučení |
|---|---|---|
| Revit | Nábytek a „Casework“ jsou rodiny (families); každá geometrie má viditelnost podle podrobnosti Coarse / Medium / Fine. Běžný postup: hrubá = jen hmota, střední = úchytky a dělení čel, jemná = závěsy a profily desky. Výrobní výkres (shop drawing) z jedné rodiny je podle uživatelů fóra obtížný. | Tři podrobnosti = náš základ 5. Revit sám výrobní dokumentaci truhláře nedělá. |
| Archicad | Kuchyňské skříňky jsou parametrické objekty GDL (skript); uživatelé narážejí na meze (vlastní díly, rámová dvířka) a sahají po doplňcích (Cadimage Cabinets, CI Tools Cabinet) nebo skládají skříň z kusů. | Jeden objekt s parametry stačí na architekta, ne na výrobu; výrobní úroveň řeší doplňky. |

### 2.2 Truhlářské programy

| Program | Co umí | Výstupy pro výrobu |
|---|---|---|
| imos (iX CAD) | Parametrický návrh nábytku, výroba, CNC; **export IFC** pro BIM. | Kusovník, CNC, IFC (podle výrobce). |
| Cabinet Vision | Návrh skříní → výroba (CNC, kusovník). | Nepodařilo se ověřit formáty (viz kap. 6). |
| Polyboard (Wood Designer) | Parametrické skříně; kusovník do **CSV / TXT s volitelnými sloupci** „podle formátu vaší pily“; export pro ERP; přímý výstup **MPR pro Homag / Weeke** (postprocesor). | CSV, MPR, DXF. IFC export nenalezen. |
| SketchUp + OpenCutList | Seznam dílců z komponent, nářezové plány, štítky, rozložený pohled, **export SVG a DXF**. | CSV / DXF / SVG. |
| Homag woodWOP | Řídicí program CNC, vlastní formát **MPR**; čte DXF (starší verze podle názvů hladin, nové bez zvláštních hladin). | MPR, DXF. |
| Nářezové programy (optiCutter, OptiNest, česky Optimik) | Optimalizace nářezu desek z tabulky dílců; import CSV (délka, šířka, počet, **směr vláken**, skupina…). | CSV; formát Optimiku se nepodařilo ověřit. |

### 2.3 Co truhlář opravdu chce (ověřeno, kde je zdroj)

| Položka | Zdroj | Poznámka |
|---|---|---|
| Výrobní sada: typovníkový list, technická podmínka, **výrobní výkresy (pohledy, řezy, detaily)**, **kusovníkový list** | výukový materiál ČZU podle souhrnu vyhledávače (soubor nedohledán) a MU Brno – konstrukční dokumentace | Česká praxe nábytkářství. |
| Kusovník: typ, materiál, tloušťka, počet, rozměry dílců | tamtéž | + hrany a směr vláken (řezárny, nářezové programy). |
| Olepované hrany se zadávají **vyznačením na dílcích nebo tabulkou (Excel)** | KXN (služba olepování) | Značka na výkrese ověřena nebyla. |
| Směr vláken / léta je sloupec tabulky dílců | optiCutter (import) | U dekorových DTD rozhoduje o natočení dílce v desce. |
| Výkresy: půdorysy a pohledy 1:50 (1/4"), řezy a detaily 1:2 („half size“) | specifikace VA (USA) podle AWI | Zahraniční vzor; česká měřítka neověřena (otázka 3). |
| Důvody vrácení výkresů: ne v měřítku, chybí detaily, **chybí seznam materiálů, chybí rozvržení kresby dřeva** | AWI Design Solutions | Potvrzuje: kusovník + směr vláken jsou povinné. |

### 2.4 Formáty výměny

| Formát | K čemu | Nese parametry? |
|---|---|---|
| IFC `IfcFurniture` + `IfcFurnitureType` | BIM výměna, celý kus nábytku | Ano (vlastnosti Pset, typ). Skládání: `IfcFurniture` **smí obsahovat** dílce `IfcSystemFurnitureElement` (PANEL, WORKSURFACE). Půdorysnou značku jako parametrický předpis IFC nenese – jen geometrii nebo 2D reprezentaci. |
| CSV kusovníku | pila, nářezový program, řezárna | Jen tabulka; sloupce si každá dílna volí sama. |
| DXF | výkres dílce, CNC (vrtání, frézování) | Ne; jen čáry, význam podle hladin. |
| MPR (woodWOP), BPP (Biesse) | přímo stroj CNC | Ne; obrábění. Psát ho má truhlářský program, ne BIM. |
| glTF / USD | vizualizace (3ds Max – rozhodnutí 14) | Jen geometrie + materiály + názvy. |

## 3. Varianty a doporučení

| | **A) Prvek přímo v BIM-light** | **B) Truhlářský program → import** | **C) BIM-light drží parametry → export do truhlářského programu** |
|---|---|---|---|
| Kolikrát kreslí | 1× (parametry skříně) | 1× v truhlářském programu + v BIM jen umístit; značku a BIM údaje ručně nebo mapováním | 1× v BIM; v truhlářském programu jen doladění výroby (spoje, vrtání) |
| Co se ztratí při změně | nic – vše se přepočítá | změna v BIM nejde zpět; při novém importu se ztratí ruční značka a údaje, pokud import nenese ID a parametry | změny po exportu (vrtání, spoje) se při novém exportu musí udělat znovu; směr BIM → výroba ano, zpět ne |
| Co musí formát nést | – | IFC s `IfcFurnitureType`, vlastnostmi (šířka, výška, hloubka, typ čel), stabilním GlobalId a nejlépe 2D reprezentací; v praxi to umí jen část programů (imos ano, Polyboard nenalezen) | CSV kusovníku (+ DXF dílců); IFC pro BIM partnery |
| Pracnost (hrubě) | N1–N4 ≈ 4 etapy do výrobního výkresu a kusovníku | import IFC (dnes jen export) + mapování na druh skříně ≈ 2–3 etapy, ale výsledek závisí na cizím souboru | = A (N1–N3) + exportní formát (N5) |
| Závislost na cizím programu | žádná (výroba CNC mimo rozsah) | úplná – formát, verze, licence | malá – CSV je obecný; truhlář si ho načte do svého programu |
| Riziko | výrobní podrobnosti (spoje, vrtání, kování) nikdy nebudou na úrovni imos / Polyboard | import ztratí značku i parametry (to, co uživatele dnes trápí); dvojí model | nízké; hranice „co je v BIM, co u truhláře“ musí být jasná |

**Doporučení: C (= A až po kusovník a výkres, výrobu CNC předat dál).** Skříň se navrhuje jednou jako
parametrický prvek BIM-light: z jednoho modelu vznikne půdorysná značka, 3D pro vizualizaci (glTF / IFC),
výrobní výkres a kusovník v CSV. Spoje, vrtání a obrábění CNC zůstávají truhlářskému programu, který kusovník
nebo IFC načte. Důvod: jen tak nic nekreslí dvakrát a značka s parametry se neztratí (B ten problém neřeší,
jen přesouvá do formátu, který většina truhlářských programů neumí nést); CNC formáty a technologie spojů jsou
obor sám pro sebe a v BIM by se nevyplatily. Varianta B zůstává jako pozdější doplněk: import IFC
`IfcFurniture` jako „cizí nábytek“ s geometrií (bez parametrů) – pro katalogový nábytek výrobců.

## 4. Návrh etap (varianta C)

Každá etapa: příkaz z registru + dotaz `queries/` + krok ve scénáři AI, scéna v `samples/scenes.ts`, nápověda,
grafika jen přes funkci grafiky (základy 6, 11, 15). Druh „skříň“ do registru (`rules/kinds-*.ts`).

| Etapa | Obsah | Výsledek pro uživatele |
|---|---|---|
| **N1 – korpus, police, dvířka** (nejmenší použitelná) | Typ skříně (tloušťka korpusu a zad, materiál, spára čel, sokl) × instance (šířka, výška, hloubka, umístění, natočení, podlaží). Generátor dílců: 2 boky, dno, strop, záda, police (počet nebo výšky), sokl. Čela přes mřížku polí: dělení na sekce, pole = dvířka L / P / posuvná / otevřené. Půdorys ve 3 podrobnostech (hrubá obrys + úhlopříčka / střední korpus a čela / jemná tloušťky dílců), 3D tělesa, **seznam dílců** (výkaz: pozice, název, materiál, tloušťka, délka, šířka, počet) do CSV. IFC: `IfcFurniture` s vlastnostmi. | Skříň v BIM, ve 3D a s kusovníkem – už dnes použitelné pro poptávku u truhláře nebo řezárny. |
| N2 – zásuvky, hrany, směr vláken, kování | Pole „zásuvka“ (čelo + korpus zásuvky nebo jen čelo s výsuvem), hrany dílce (které strany, materiál a tloušťka hrany; zkracují rozměr přířezu), směr vláken / dekoru, kování z knihovny (závěsy, úchytky, výsuvy) do výkazu kování. Kusovník po hranách (D1 / D2 / Š1 / Š2 podle zvyku truhláře – ověřit, otázka 3). | Kusovník přímo pro řezárnu a olepování. |
| N3 – sestavy a vestavby | Skříňová sestava (kuchyňská linka): řada skříní s pracovní deskou, horní skříňky, napojení na stěnu (vztah k hostiteli jako okno), dorazy a lišty, vestavba mezi stěny a pod šikminu (ořez rovinou střechy). | Kuchyně a vestavby. |
| N4 – výrobní výkres | List skříně: pohledy, řez, detail, kóty dílců, číslování pozic, tabulka dílců na listu. **Před zahájením nastudovat vzor** (výkres od truhláře uživatele + učebnice „Konstrukce nábytku“ / technické kreslení v dřevozpracujícím oboru); vzhled neodhadovat. | Výkres pro truhláře bez kreslení. |
| N5 – export pro výrobu a vizualizaci | CSV kusovníku s volitelnými sloupci (jako Polyboard) a kódováním pro cílový program; DXF jednotlivých dílců; glTF / USD z 3D okna (rozhodnutí 14, společné pro celý model). | Načtení do truhlářského programu a do 3ds Max. |

Zvyklosti výrobního výkresu (stav ověření k 2026-12-04): složení výrobní sady (pohledy, řezy, detaily,
kusovník) je doložené; **měřítka, značka olepené hrany a značka směru léta na českém výkrese se ověřit
nepodařilo** (vzorové výkresy na theses.cz nešly přečíst). Proto je výkres až v N4 a začíná vzorem od uživatele.

## 5. Otázky pro uživatele

1. **Jaký program používá truhlář** (a ty pro vizualizaci – 3ds Max?), a co od tebe dnes chce dostat: výkres
   v PDF, tabulku dílců (Excel / CSV), nebo soubor do svého programu?
2. **Můžeš dát vzor**: jeden výrobní výkres a kusovník, který truhlář považuje za dobrý (bez údajů klienta)?
   Podle něj se udělá N2 (sloupce, značení hran) a N4 (vzhled výkresu).
3. **Jak hluboko má jít BIM-light**: stačí korpus + čela + police + kusovník (spoje a vrtání dělá truhlář),
   nebo chceš i spoje / vrtání (kolíky, konfirmáty, systém 32)?
4. **Typické materiály a konstrukce**: lamino DTD 18 mm s ABS hranou, MDF lakované, masiv? Záda vložená
   do drážky, nebo přibitá? (Určí výchozí typ skříně.)
5. Souhlasíš, že **čela skříně jsou mřížka polí** (rozšíření výkladu základu 18 na nábytek)?

## 6. Co se nepodařilo ověřit

- Formáty Cabinet Vision a formát importu Optimiku.
- Česká měřítka výrobních výkresů nábytku, značka olepené hrany a šipky směru léta (zdroje nenalezeny / PDF nečitelná).
- Zda imos IFC export nese i 2D půdorysnou reprezentaci (jen tvrzení výrobce o IFC exportu).

## Zdroje

- Revit – podrobnost: [Autodesk Help, Detail Levels](https://help.autodesk.com/cloudhelp/2024/ENU/Revit-Customize/files/GUID-0BB861D5-27CB-4276-93AE-F2E949B0D466.htm), [Novedge – detail-level representations](https://novedge.com/blogs/design-news/revit-tip-scale-dependent-revit-families-using-detail-level-representations), [Autodesk fórum – millwork drawings](https://forums.autodesk.com/t5/revit-architecture-forum/intuitive-millwork-drawings/m-p/8973923/highlight/true)
- Archicad: [Graphisoft Community – Kitchen Cabinets units](https://community.graphisoft.com/t5/Libraries-objects/Kitchen-Cabinets-units/td-p/165755), [Cabinetry Archicad for interior designers](https://community.graphisoft.com/t5/Modeling/Cabinetry-Archicad-for-interior-designers-ever/m-p/630917)
- imos: [iX CAD (IFC export)](https://imos3d.com/en/products/design-order/ix-cad-1)
- Polyboard: [cutting list export](https://wooddesigner.org/help-centre/polyboard-cutting-list-export/), [ERP export](https://wooddesigner.org/help-centre/polyboard-erp-export/), [Homag / Weeke integration](https://wooddesigner.org/help-centre/homag-weeke-integration-polyboard/)
- OpenCutList: [Open Collective – OpenCutList 7.0](https://opencollective.com/lairdubois-opencutlist-sketchup-extension/updates/opencutlist-7-0-ideas-nesting), [Shaper – SVG z OpenCutList](https://support.shapertools.com/hc/en-us/articles/23554199534491-Exporting-SVGs-from-SketchUp-Using-OpenCutList)
- woodWOP: [Homag – Software CNC](https://www.homag.com/fileadmin/software/brochures/Software-CNC-en.pdf), [Stiles – woodWOP layer names to DXF](https://stilesmachinery.com/assigning-woodwop-layer-names-to-dxf-geometry/)
- Nářezové programy: [optiCutter import](https://opticutter.com/public/doc/import), [OptiNest parts import](https://wooddesigner.org/help-centre/optinest-parts-import/)
- IFC: [IfcFurnitureType (IFC4.3)](https://ifc43-docs.standards.buildingsmart.org/IFC/RELEASE/IFC4x3/HTML/lexical/IfcFurnitureType.htm), [IfcSystemFurnitureElementType](https://ifc43-docs.standards.buildingsmart.org/IFC/RELEASE/IFC4x3/HTML/lexical/IfcSystemFurnitureElementType.htm), [IfcSharedFacilitiesElements](https://ifc43-docs.standards.buildingsmart.org/IFC/RELEASE/IFC4x3/HTML/ifcsharedfacilitieselements/content.html)
- Výrobní dokumentace: [MU Brno – konstrukční dokumentace](https://is.muni.cz/el/ped/podzim2018/TI1001/um/12_Konstrukcni_dokumentace.pdf), [KXN – olepování](https://www.kxn.cz/vyroba-a-sluzby/olepovani/), [VA specifikace – Casework](https://www.wbdg.org/FFC/VA/VANCAS/VANCA062000.pdf), [AWI Design Solutions 2021](https://nxtbook.com/nxtbooks/awi/designsolutions_2021spring/index.php?startid=53), [AWI – Manufactured Wood Casework](https://www.awinet.org/standards/manufactured-wood-casework/introduction)
