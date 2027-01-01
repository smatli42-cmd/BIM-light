# BIM-light – stav práce: stěny Z1–Z5 (archiv)

Přesunuto z `docs/STAV.md` (2026-11-25, rozdělení kvůli velikosti, základ 33; se souhlasem uživatele).
Tady jsou hotové kroky stěn Z1–Z5 a jejich rozhodnutí „Rozhodl Code“ (Z4 a Z5 stále čekají na potvrzení
uživatelem). Aktuální stav, otevřené body a další krok jsou v `docs/STAV.md`.

## Hotovo (stěny Z1–Z5)

### Stěny: Z1 hotovo, 2026-11-24 (typ stěny a skladba)
- **Složka `wall-type/`:** typ, pás a vrstva (přesunuté z `wall/types.ts`, ten je dál re-exportuje), vrstva má
  nově prodloužení nahoře a dole (`extendTop`, `extendBottom`, výchozí 0; výpočet až Z3). Validace
  (`validate.ts`: kladné tloušťky, existující materiály, jedno souvislé jádro, pásy), skladba
  (`composition.ts`: jádro, stejná skladba, změna tloušťky), „Použití“ (`usage.ts`).
- **Knihovna typů** (`wall-type/library.ts`, 8 vymyšlených typů): Zdivo 300, Příčka 125, Obvodová zateplená 465
  (omítka 15 + zdivo 300 + EPS 150), Nosná zeď 330, Příčka 100, Příčka 150, ŽB stěna 200, SDK příčka 100.
  Nový projekt dostane kopie všech s odkazem na původ (knihovna + klíč + verze, základ 21).
- **Migrace projektu 2 → 3** (`wall-type/migrate-v2.ts`): vrstvy dostanou prodloužení 0. `SCHEMA_VERSION = 3`.
- **Příkazy** (`commands/wall-type/`): `wallType.create`, `duplicate`, `rename`, `delete` (použitý jen
  s náhradou), `purgeUnused`, `load` (z knihovny, chybějící materiály doplní), `addLayer`, `removeLayer`,
  `moveLayer`, `updateLayer`. Každá změna typu prochází validací. `wall.setThickness` mění nejtlustší vrstvu
  jádra (bez jádra nejtlustší vrstvu) a slučuje se s typem stejné skladby; `wall.setReferenceLine` odmítne
  „líc jádra“ u typu bez jádra.
- **Dotazy pro AI:** `wallType.list` (skladba, tloušťka, jádro, použití, původ), `wallType.library`;
  krok scénáře AI (vlastní skladba, přiřazení, smazání s náhradou).
- **Sandbox:** záložka **Typy stěn** (počet, hledání, tloušťka a použití v řádku, Nový typ, Vyčistit nepoužité,
  Načíst z knihovny); **editor typu** (název, živý náhled řezu se šrafami a červenou referenční čarou, součet
  tloušťky, vrstvy z popisu parametrů: materiál, tloušťka, funkce, prodloužení; ↑ ↓ ×, + Přidat vrstvu,
  Použití, Duplikovat, Smazat s náhradou). Ve Vlastnostech je „Líc jádra“ zašedlý u typu bez jádra.
- **Kresba:** beze změny z doplňku šraf – Projekt (střední) vrstvy se šrafami a čarami mezi vrstvami, Studie
  (hrubá) jedna výplň; ověřeno testem. **Známé omezení:** každá stěna se kreslí zvlášť, rohy po vrstvách
  nečistí (to je krok Z2).
- Testy: jádro a nástroje 371 (Vitest), prohlížeč 84 (Playwright), vše zelené.

### Stěny: Z2 hotovo, 2026-11-24 (napojování vrstev v rozích)
- **Složka `junction/`** (algoritmus viz „Rozhodl Code“ níže): `half-plane` (polorovina, ořez), `frame`
  (rám stěny v uzlu), `travel` (pořadí vrstev, buňky), `corner` (L), `tee` (T a kříž X), `multi` (v přímce,
  tři a více konců), `free-end` (uzavřené čelo), `nodes` (uzly z uložených vztahů), `solve` (mezipaměť uzlů),
  `wall` (obrys každé vrstvy a stěny), `trim` (líce), `edges` + `chain` (svaření bodů, sousední hrany, obrysy).
- **Přesunuto / nahrazeno:** `wall/joins.ts` (pokos, T, priorita) → `junction/corner.ts`, `tee.ts`, `multi.ts`;
  `wall/tee-gaps.ts` a `wall/outline.ts` (mezery v čarách) → mezery ve vrstvách (`Gap`) a hledání hran
  v `junction/edges.ts`; `wall/draw.ts` kreslí všechny stěny najednou. Testy `tee-gaps`, `outline`,
  `tee-priority` převedeny do `junction/*.test.ts`.
- **Výstup:** `WallGeometry.layers[i].polygons` (obrys vrstvy po napojení), `outlines` / `outline` (obrys
  stěny), líce oříznuté podle krajních vrstev. Nic se neukládá; mezipaměť podle identity vstupů.
- **Data:** napojení má `noJoin` („nespojovat“), kříž = vztah ATPATH–ATPATH. Schéma 3 → 4
  (`junction/migrate-v3.ts`, data beze změny).
- **Příkazy:** `wall.setJoin` (nespojovat / spojovat), `wall.cross` (kříž); `wall.create` s autoConnect,
  řetěz, kopie a obdélník uloží kříž samy, když stěna jinou protne uprostřed. Dotaz `wall.get` vrací
  i obrys každé vrstvy (materiál, funkce, plocha, body), `wall.list` příznak noJoin. Krok scénáře AI.
- **Kresba:** hrubá = sjednocený obrys všech viditelných stěn + jedna výplň; střední = vrstvy se šrafou,
  čára jen mezi různými materiály (pokos stejného materiálu bez čáry). Obrys je jedna souvislá čára přes
  napojené stěny (stejné pero) – roh bez zubu. Šrafa omítky hostitele se v T přeruší.
- **Sandbox:** pravé tlačítko na uzlu – Nespojovat / Spojovat (vyčistit roh); **galerie napojení**
  `…/BIM-light/#galerie` (odkaz nahoře): 16 příkladů, přepínač Studie / Projekt, detail uzlu / celek.
- **Polygonová knihovna:** žádná. Každý kousek vrstvy = pás ∩ poloroviny (ořez přímkou), mezera = dvě
  poloroviny; slévání a obrysy přes společné hrany. Krok Z4 udělá otvor jako mezeru ve všech vrstvách.
- Testy: jádro a nástroje 398 (Vitest), prohlížeč 86 (Playwright), vše zelené.
- **Oprava po vyzkoušení:** stěna nakreslená myší přes jinou zůstala oddělená (nástroj Stěna předává
  napojení konců sám a kříž se zapínal jen s `autoConnect`). `wall.create` má volbu `autoCross`, nástroje
  Stěna a Stěna z čáry ji zapínají. Test v prohlížeči (`kresleni.spec.ts`), celkem 87.

### Stěny: Z3 hotovo, 2026-11-24 (výška, svislé vazby, minimální export IFC)
- **Výška stěny** (`model/height.ts`, `model/storeys.ts`): spodek = podlaží + odsazení; vršek = pevná výška
  („nespojeno“) nebo **podlaží + N** + odsazení (jako Archicad Home + N). Stěna přes dvě podlaží = N = 2.
  Nová stěna má vršek podlaží + 1. Příkaz `wall.setHeight` odmítne výšku ≤ 0 a N mimo budovu.
- **Podlaží:** `storey.update` posune podlaží nad ním (změna výšky i úrovně), `storey.delete` smaže prázdné
  podlaží i s pohledy, jinak odmítne a řekne počet prvků a kót (počítá i stěnu, která podlažím prochází).
- **Složka `wall-height/`:** výška stěny, pásů a vrstev včetně prodloužení nahoře a dole (`resolve.ts`),
  horní profil {rovný | polygon} s validací (`top-profile.ts`, příkaz `wall.setTopProfile`, bez nástroje),
  migrace 4 → 5 (`migrate-v4.ts`). `SCHEMA_VERSION = 5`.
- **Dotazy pro AI:** `wall.list` vrací spodek, vršek, výšku a horní profil, `wall.get` i výšky vrstev;
  `project.info` podlaží odspodu. Krok scénáře AI (přes dvě podlaží, změna 1.NP, odmítnuté smazání).
- **Balíček `packages/ifc`:** `exportIfc(model)` → text IFC4: projekt, pozemek, budova, podlaží, IfcWall
  s osou a tělem (vytažený obrys po napojení z Z2), IfcWallType, IfcMaterialLayerSet + Usage, materiály,
  Pset_WallCommon.Status. GlobalId z modelu, ostatní odvozené z pevného klíče → opakovaný export dá stejný
  soubor. Test otevře soubor knihovnou web-ifc 0.0.78 (devDependency) a spočítá entity i geometrii.
- **Sandbox:** u vybrané stěny pole výšky (odsazení spodku, Vršek: Nespojeno / Podlaží + 0–3, odsazení
  nebo výška, výsledek v mm); záložka **Podlaží** (úroveň, výška, + Nové podlaží s pohledem, Otevřít,
  Smazat); tlačítko **Exportovat IFC** (stažení přes rozhraní Platform, `apps/sandbox/src/platform/`).
- Kóty, zámky a výběr zůstaly 2D beze změny (všechny dřívější testy zelené).
- Testy: jádro, IFC a nástroje 432 (Vitest), prohlížeč 91 (Playwright), vše zelené.

### Stěny: Z4 hotovo, 2026-11-25 (otvory ve stěně)
- **Složka `opening/`** (základ 19): prvek Otvor ve sbírce `model.openings` (IfcOpeningElement): hostitel
  `hostId`, `offset` = vzdálenost počátku od začátku referenční čáry, šířka, výška, parapet nad spodkem
  stěny, druh průchozí / nika (hloubka + strana ref / opp), stav, varianta, obrys `{rect}` (polygon jen
  v datech). Schéma 6 → 7 (`opening/migrate-v6.ts`): prázdné otvory + rovina řezu pohledu 1000 mm.
- **Výřez vrstev** (`opening/jamb.ts`): mechanismus mezer ze Z2 rozšířen (mezera = oblasti, které zůstanou,
  + kousky navíc). Průchozí otvor přeruší všechny vrstvy, omítky zahnou do ostění (pravidlo níže), nika
  vyřízne jen vrstvy do své hloubky. Hrubá i střední podrobnost stěnu v otvoru přeruší (dvě smyčky obrysu).
- **Rovina řezu** = nastavení pohledu (`view.cutPlane`, příkaz `view.setCutPlane`, v liště „Řez“). Otvor,
  který ji protíná, stěnu přeruší; otvor celý nad / pod ní stěnu nepřeruší a kreslí se čárkovaným obrysem
  v tloušťce stěny (pero a barva z funkce grafiky, kategorie „opening“).
- **Příkazy:** `opening.create` (offset nebo střed v bodě), `opening.move` (po stěně, nebo vektorem i na
  jinou stěnu), `opening.update` (rozměry, druh, stav; šířka kolem středu), `opening.delete`,
  `opening.copy` (i pole), `opening.mirror`; `selection.delete` maže i otvory. Dotaz `opening.list`
  (poloha, výšky, vztah k rovině řezu, upozornění). Krok scénáře AI.
- **Vazby na stěnu** (`opening/follow.ts`, hlídá editor po každém příkazu): otvor jde se stěnou při
  posunu, otočení, odsazení, kopii, zrcadlení, poli i vložení ze schránky; při změně délky stojí na místě
  (uchopený konec). Smazání stěny smaže otvory. Rozdělení přes otvor se odmítne, jinak otvor přejde na
  část, ve které leží; sloučení (Smazat uzel) otvory zachová. Změna tloušťky a typu polohu nemění.
- **Kontrola** (`opening/validate.ts`, v editoru): otvor musí ležet celý ve stěně po délce i na výšku, nika
  mělčí než stěna, otvory se nepřekrývají. Zkrácení stěny, ořez do rohu, snížení stěny nebo podlaží, které
  by to porušilo, se odmítne s vysvětlením. Pilířek u napojeného konce pod 100 mm jen upozorní (panel,
  dotaz).
- **Kóty:** trvalá kóta smí odkazovat na hranu otvoru (`FaceRef.openingId`, hrana = příčka přes stěnu
  v líci stavebního otvoru), zámek i změna čísla (posune otvor; kóta mezi hranami téhož otvoru = šířka).
  Smazání otvoru smaže jeho kóty. **Okótovat celou stěnu** (`dimension.wholeWall`, nabídka stěny
  i otvoru): řetěz líc – hrany otvorů – líc + celková délka, dvě skupiny zarovnání v aktivní skupině
  anotací. Dočasné kóty vybraného otvoru: k sousednímu otvoru nebo k líci / čelu, které stěnu ohraničuje.
- **IFC:** IfcOpeningElement (OPENING, u niky RECESS) + IfcRelVoidsElement; tělo stěny je bez otvorů.
  Ověřeno knihovnou web-ifc.
- **Sandbox:** nástroj **Otvor** (O, tlačítko v liště; klik na stěnu, náhled s výřezem, přichytávání ke
  středu stěny, k líci v rohu, k otvorům a k ose otvoru v jiné stěně, Alt vypne; rozměry v panelu „Nový
  otvor“, v trackeru odstupy). Klik do otvoru ho vybere, tažení posune (i na jinou stěnu), Del smaže,
  Přesunout / Kopírovat / Zrcadlit fungují i na otvory, panel „Vybrané otvory“ z popisu parametrů.
- **Oprava při testech:** stěnu přerušenou otvorem šlo vybrat jen v největší části (výběr bral jen největší
  smyčku obrysu); klik i rámeček teď berou všechny smyčky. Rámeček vybírá i otvory.
- Testy: jádro, IFC a nástroje 603 (Vitest), prohlížeč 96 (Playwright), vše zelené.

### Stěny: Z5 hotovo, 2026-11-25 (oblouk)
- **Napojení oblouků** (`junction/`): hranice vrstvy obloukové stěny je soustředná kružnice. Nový řez
  „vnitřek / vnějšek kružnice“ (`circle-cut.ts`) vedle poloroviny; kružnice se bere jako tětivy **společné
  mřížky úhlů** (`geometry/arc-grid.ts`, chyba tětivy do 0,5 mm), takže sousední vrstvy i stěny mají na
  společné kružnici stejné body a obrysy se spojí bez švu. Roh, T, kříž, v přímce, tři konce, volný konec
  i rám uzlu (`frame.ts`: `arc`, `curveAt`, `boundary`) počítají s obloukem; průsečík hranic po tětivách
  (`curve.ts`). Pás oblouku se za uzlem prodlužuje po kružnici; řezy konce platí jen pro „svou“ polovinu
  oblouku a mezery T / kříže jen pro polovinu roviny u uzlu (kružnice neprořízne protější stranu).
- **Příkazy:** `wall.curve` (bodem oblouku, nebo poloměrem se znaménkem strany středu), `wall.straighten`.
  Konce stojí, T konce sklouznou na novou křivku, otvory drží vzdálenost od začátku; nevejde-li se otvor,
  editor změnu odmítne. Editor odmítne oblouk, jehož vnitřní líc by měl poloměr pod 10 mm, a oblouk nad
  350° (`wall/shape.ts`).
- **Otvory v oblouku:** výřez radiálně (klín ze středu), ostění obalené jako u přímé stěny, nika do
  soustředné hloubky; posun po délce oblouku i vektorem. IFC tělo otvoru jako výseč.
- **Kóty:** délková kóta má `measure` = oblouk (délka líce) / tětiva / poloměr (text „R 5000“); změna čísla
  poloměru stěnu přezakřiví, tětivy posune uchopený konec po kružnici. Vzdálenostní kóta má `arc` = kóta
  po oblouku (délka oblouku na líci mezi hranami přes stěnu, soustředná kótovací čára).
  **Okótovat celou stěnu** u oblouku vytvoří řetěz po oblouku. Schéma 7 → 8 (`dimension/migrate-v7.ts`,
  nová volitelná pole, data beze změny).
- **Přichytávání:** střed oblouku, kvadranty (0°/90°/180°/270° na líci), tečna a kolmice z výchozího bodu,
  průsečík přímka–oblouk (`snap/arc-snap.ts`).
- **IFC:** osa obloukové stěny = IfcTrimmedCurve na IfcCircle (smysl podle směru); tělo lomená čára po
  mřížce; ověřeno knihovnou web-ifc (`packages/ifc/src/arc.test.ts`).
- **AI:** `wall.list` vrací `arc` (střed, poloměr, středový úhel); krok scénáře (kruh ze dvou oblouků,
  zakřivení, kóty poloměru a tětivy, otvor, odmítnutí, vyrovnání). Scénář rozdělen na `scenario.test.ts`
  (etapa 0) a `scenario-walls.test.ts` (Z1–Z5) + `scenario-helpers.ts`.
- **Sandbox:** nástroj **Oblouková stěna** (A): začátek – konec – bod oblouku; **M** přepne na „tečně“ na
  předchozí stěnu řetězu; tracker u konce Tětiva / Úhel, u oblouku Poloměr / Středový úhel (Tab, Enter);
  řetěz pokračuje z konce oblouku. U vybrané stěny **kolečko zakřivení** 16 px za protilehlým lícem:
  tažení stěnu prohne (číslo = poloměr). Nabídka obloukové stěny: Vyrovnat stěnu, Kóta poloměru, Kóta
  tětivy. Galerie napojení má 6 příkladů s oblouky.
- Testy: jádro, IFC a nástroje 635 (Vitest), prohlížeč 99 (Playwright), vše zelené.
- **Opravy po vyzkoušení (2026-11-25):** (1) přímá stěna napojená pod úhlem na oblouk přes 180° (tvar U)
  měla zub v izolaci a izolace oblouku se rozlila do kruhu – buňka napojení brala celou kružnici
  (i protější stranu) a ořez kružnicí dostal „plochý“ zbytek; buňka je teď výseč u uzlu a zbytky
  s nulovou plochou se zahodí. (2) Kruh ze dvou oblouků byl rozdělený: nástroj nenapojil konec druhého
  oblouku na začátek prvního (vylučoval předchozí stěnu) a bod oblouku kliknutý od oka dal trochu jinou
  kružnici. Konec se teď napojí a bod oblouku se přichytí „na kružnici“ oblouku, který prochází oběma
  konci. Testy: jádro 636, prohlížeč 100.

## Rozhodl Code (stěny Z1–Z5)

Stěny Z5 – oblouk (2026-11-25):
- **Kresba oblouku = lomená čára** (primitiva oblouk neumějí): body na společné mřížce úhlů kolem středu,
  odchylka tětivy nejvýš 0,5 mm, krok nejvýš 3°. Na kružnici se stejným středem a poloměrem leží body vždy
  na stejných místech – proto sousední vrstvy a stěny navazují přesně.
- **Pokos v rohu s obloukem je přímka** mezi průsečíky hranic vrstev (jako Archicad), pravidla priority
  beze změny ze Z2. Roh přímka × oblouk se stejnou skladbou: jádro druhé stěny prořízne omítku (jako u
  přímého L).
- **Napojení v přímce** platí i pro oblouk navazující tečně (odchylka do 2°) – kruh ze dvou oblouků má
  v uzlech kolmý (radiální) řez bez čáry.
- **Oblouk nejvýš 350°** (kruh = aspoň dvě stěny), vnitřní líc s poloměrem aspoň 10 mm.
- **Tečně:** M přepíná způsob v nástroji; tečna se bere z konce předchozí stěny řetězu (ne z libovolné
  stěny pod kurzorem). Napsaný poloměr bez úhlu dá čtvrtkruh (90°).
- **Kolečko zakřivení** leží mimo stěnu (16 px za protilehlým lícem), aby nepřekáželo kliknutí do stěny
  a tažení líce.
- **Kóta po oblouku** měří na líci, kladné odsazení = od středu; změna čísla přepočítá posun po
  referenční čáře poměrem poloměrů. Kóta tětivy a poloměru se při vyrovnání stěny smaže.
- **Poloha otvoru po oblouku** = délka po referenční čáře; šířka otvoru také po referenční čáře (na
  vnějším líci je oblouk otvoru o poměr poloměrů delší).

Stěny Z4 – otvory (2026-11-25):
- **Šířka otvoru = stavební otvor v jádru.** Hrany otvoru (a kóty k nim) leží v líci zdiva; omítky
  zahnou do ostění, takže světlost v omítce je o tloušťku omítek menší (české výkresy kótují stavební
  otvor).
- **Obalení ostění = stejné pravidlo jako volný konec (Z2):** povrchové vrstvy každé strany zahnou do
  ostění do poloviny těla (jádro + izolace); má-li povrch jen jedna strana, zahne přes celou tloušťku
  (Obvodová zateplená 465: vnitřní omítka zahne i přes EPS). Vrstva u jádra jde nejblíž hraně otvoru.
  Okno v etapě 4 to upraví podle polohy výplně. Nika se neobaluje.
- **Otvor je ve vlastní sbírce `openings`**, ne mezi stěnami v `elements`; vztah ke stěně je uložený
  odkaz `hostId` (do IFC se zapíše jako IfcRelVoidsElement). Otvor nemá typ (IfcOpeningElement ho nemá).
- **Poloha po stěně se po příkazu přepočítá podle změny referenční čáry:** celá stěna pohnutá / stejná
  délka / stojí začátek = vzdálenost od začátku zůstane; pohnul se jen začátek = otvor stojí; jinak se
  počátek otvoru promítne. Kontrola i přepočet běží v editoru po každém příkazu (jako zámky kót).
- **Otvory se nesmí překrývat** (po délce i na výšku); Revit to dovolí, tady by výřez vrstev nebyl
  jednoznačný.
- **Nika:** hloubka od zvoleného líce, musí být menší než tloušťka stěny; v IFC typ RECESS.
- **Okótovat celou stěnu:** výchozí líc je protilehlý (u místnosti kreslené po vnitřním líci = vnější),
  řady 800 a 1200 mm od líce. Konec stěny = čelo volného konce, nebo líc napojené stěny, na kterém líc
  končí (musí být kolmý na stěnu, jinak se příkaz odmítne). Úseky mezi napojenými příčkami (bod 2
  v pravidlech interakce) zatím ne – jen otvory a celková délka. Kóty jsou asociativní a odemčené.
- **Upozornění „těsně u rohu“:** pilířek (od hrany otvoru ke konci líce u napojeného konce) pod 100 mm;
  záporný = „zasahuje do napojené stěny“. Jen upozornění v panelu a v dotazu.
- **Rovina řezu** platí pro otvory; výběr výškového pásu stěny zatím dál bere 1000 mm (Z6 použije
  rovinu řezu i pro stěny).
- **Přichytávání otvoru:** střed stěny, hrana k líci na konci stěny, hrana k hraně sousedního otvoru, osa
  k ose otvoru v jiné stěně podlaží; tolerance 10 px.
- **Čárkovaný obrys** otvoru mimo řez je konvence (typ čáry); pero a barva jdou z funkce grafiky.

Stěny Z3:
- **Vršek „podlaží + N“ se ukládá relativně** (N, ne id podlaží), jak říká zadání; úroveň N = úroveň N-tého
  podlaží nad spodním, nad nejvyšším podlažím jeho vršek (úroveň + výška). Vložení podlaží mezi změní,
  kam vršek míří (jako Archicad). Migrace převede staré „id podlaží“ na N; vršek pod spodním → pevná výška.
- **Podlaží jsou naskládaná (Archicad):** změna výšky posune všechna podlaží nad ním; změna úrovně posune
  podlaží i ta nad ním a podlaží pod ním změní výšku (jen když na něj navazovalo). Úroveň nesmí klesnout
  pod podlaží pod ním.
- **Spodní podlaží stěny = podlaží stěny**; `wall.setHeight` ho nemění. Kopie na jiné podlaží si nese
  odsazení i N vůči novému podlaží.
- **Výchozí vršek nové stěny = podlaží + 1** (dřív pevná výška podlaží), aby změna výšky podlaží stěny
  přepočítala.
- **Smazání podlaží** smaže i jeho pohledy; poslední podlaží smazat nejde. Sandbox po „+ Nové podlaží“
  vytvoří i pohled (dva kroky Undo).
- **Prodloužení vrstvy:** dole platí pro nejspodnější pás, nahoře pro pás, který končí vrškem.
- **Horní profil polygon:** body {x po referenční čáře od začátku, z nad spodkem stěny}; výpočty a export
  zatím berou rovný vršek.
- **Zapisovač IFC: vlastní textový STEP** (~100 řádků) místo knihovny: entit je málo, výstup je
  deterministický a čitelný, žádná závislost za běhu (web-ifc je wasm ~4 MB a slouží jen k ověření
  v testech). Schéma IFC4, jednotky mm, čeština kódovaná \X2\…\X0\.
- **IFC podrobnosti:** tělo = obrys stěny po napojení vytažený na výšku (bez prodloužení vrstev a bez
  horního profilu); oblouk zatím jako lomená čára (přesně Z5); pozemek „Pozemek“ s výškou ±0 v Bpv;
  georeference (IfcMapConversion) zatím ne; vrstvy z pásu v rovině řezu; exportuje se jen hlavní model
  (varianty ne). Status: NEW / EXISTING / DEMOLISH.
- **Export pro AI:** export nemění model, proto není příkaz v registru jádra (balíček IFC je mimo jádro).
  AI ho dostane s připojením přes MCP (etapa 6) jako nástroj nad `exportIfc`.

Stěny Z2 – návrh algoritmu napojení (složka `packages/core/src/junction/`):
- **Vrstva = pás** mezi dvěma rovnoběžnými čarami (offsety z příčného řezu). Na každém konci ho omezí
  jedna nebo více **polorovin** („čára řezu + strana, kde vrstva zůstává“); hostitel v T a v kříži dostane
  navíc **mezery** (pás jiné vrstvy, který jím projde). Kousky jsou tak vždy průnik pásu a polorovin –
  stačí jednoduché ořezání mnohoúhelníku přímkou, **žádná knihovna** (polygon-clipping by kvůli společným
  hranám vrstev potřebovala zaokrouhlování a dělala by drobné střípky). Kousky jedné vrstvy (např. zahnutá
  omítka na volném konci) se slijí podle společných hran.
- **Roh L** (dva konce, ne v přímce): vrstvy se zpracují od nejvyšší priority materiálu. Vrstva „jede“ od
  své stěny přes uzel napříč vrstvami druhé stěny a zastaví se na první vrstvě, která tam skutečně je
  a má **vyšší** prioritu (na její bližší hranici). Stejná priorita = **pokos** úhlopříčkou buňky, kde se
  potkají (stejný materiál = bez čáry). Nezastaví-li ji nic, dojde k vnějšímu líci druhé stěny.
  Výsledek: jádro na jádro pokosem, izolace na izolaci kolem vnějšího rohu, omítka obteče vnitřní roh.
- **T** (konec na hostiteli): vrstva napojené stěny projde vrstvami hostitele s nižší prioritou a zastaví se
  na první s vyšší nebo stejnou prioritou, **na jádru hostitele vždy** (jádro hostitele se nikdy neprořízne,
  skupina A). Hostitel dostane mezery jen ve vrstvách, kterými něco prošlo. Nově: omítka napojené stěny
  končí na omítce hostitele (stejná priorita), omítka hostitele „obteče“ roh až k jádru napojené stěny.
- **Kříž X** (dvě stěny se protínají uprostřed, nový vztah ATPATH–ATPATH): v každé buňce dvou vrstev
  vyhraje vyšší priorita, při shodě hostitel (relating). Vznikne příkazem `wall.cross` nebo samočinně při
  kreslení stěny přes jinou.
- **V přímce** (dva konce ~180°, odchylka do 2°): všechny vrstvy kolmo v uzlu; stejný materiál bez čáry.
- **Tři a více konců:** jsou-li dva konce v přímce, tvoří „hostitele“ a ostatní se na ně napojí jako T
  (při dvou dvojicích vyhraje dvojice s vyšší prioritou jádra). Bez dvojice v přímce: pokos ke středu
  uzlu bez priority (tvar Y, vzácné).
- **Volný konec:** povrchové vrstvy každé strany zahnou přes čelo až do poloviny jádra (vnější omítka
  nejvíc ven); jádro a izolace se zkrátí o tloušťku omítek. Typ bez povrchových vrstev nebo jen z nich:
  kolmé čelo.
- **Nespojovat** (`noJoin` na napojení, jako Disallow Join): konec se počítá jako volný, obrysy se jen
  překryjí. Schéma 3 → 4 (nové volitelné pole).
- **Kresba:** čára se kreslí na hraně, za kterou je nic (obrys, pero řezu) nebo jiný materiál (pero vrstvy,
  jen střední podrobnost); mezi stejnými materiály se nekreslí. Hrubá: jen obrys sjednocený přes všechny
  viditelné stěny. Hrany se hledají po „svaření“ bodů (tolerance 0,001 mm) a rozdělení v cizích bodech.
- **Mezipaměť:** výsledek uzlu se drží podle identity vstupů (stěny, typy, materiály, vztahy); po změně
  se přepočítají jen uzly, kterých se změna týká. Nic se neukládá (základ 4).
- Oblouk: struktura s ním počítá (pás z rozložené křivky, čáry řezu z tečny v uzlu); přesné napojení Z5.

Stěny Z2 – výsledky konfigurací (podle testů `junction/*.test.ts` a galerie):
- **L, stejná skladba** (omítka 15 + zdivo 300 + EPS 150): jádra pokosem bez čáry, EPS spojitě kolem
  vnějšího rohu, omítky pokosem ve vnitřním rohu. Jádro prořízne omítku druhé stěny.
- **L, zateplená × Zdivo 300:** EPS podjede jádro druhé stěny až k jejímu vnějšímu líci; omítka končí na
  jádře druhé stěny. **L, zdivo × ŽB:** ŽB (priorita 70) projede zdivem až k vnějšímu líci.
- **T zevnitř** (Příčka 100 na zateplenou): jádro příčky projde omítkou hostitele k jeho jádru (zdivo na
  zdivo bez čáry), omítka příčky končí na líci omítky hostitele, omítka hostitele obteče roh. **T zvenku:**
  stěna projde izolací a končí na jádře hostitele (jádro hostitele nikdy).
- **X:** v buňce vyhraje vyšší priorita (ŽB projede příčku celou), při shodě hostitel; omítky se v koutech
  potkají. Kříž se ukládá jen příkazem nebo při kreslení přes stěnu – starší protínající se stěny se
  nečistí, dokud se nenapojí.
- **V přímce:** kolmý řez v uzlu; **oblouk navazující tečně na přímku je také „v přímce“** (dříve roh).
- **Tři a více konců:** dvojice v přímce = hostitel (při dvou dvojicích vyšší priorita jádra, pak menší id),
  ostatní jako T. Bez dvojice: pokos ke středu uzlu bez priority (Y).
- **Volný konec:** omítky každé strany zahnou do poloviny těla; **má-li povrch jen jedna strana**
  (zateplená bez vnější omítky), zahne přes celé čelo.
- **Nespojovat:** oba konce jako volné (s uzavřeným čelem), roh zůstane prázdný nebo se překryje.
- **Čára mezi dvěma stěnami** stejného materiálu se nekreslí ani u různých typů (zdivo 300 × zdivo 330).
- Velmi ostrý roh (pod ~2° od přímky) se bere jako „v přímce“; pokos by byl nekonečně dlouhý.

Stěny Z1:
- **Výškový pás** zůstává v datech jako {výška, vrstvy} (poslední pás výška null = do vršku); „od“ a „do“ se
  počítají ze součtu (stejná informace, bez migrace).
- **Nový projekt dostane všech 8 typů z knihovny** (jako šablona v Revitu); po „Vyčistit nepoužité“ jde typ
  načíst zpět z knihovny. Vyčištění i smazání vždy nechá v projektu aspoň jeden typ.
- **Názvy typů jsou v projektu jedinečné**; duplikát a nový typ po změně tloušťky dostanou „(2)“, „(3)“…
  Duplikát nemá odkaz na knihovnu (je to nový typ).
- **Referenční čára „líc jádra“ u typu bez jádra:** zvolit nejde (odmítne se, v UI zašedlé); když stěna typ
  s jádrem ztratí (změna typu nebo vrstev), přepne se na „líc“ – poloha se nemění (bez jádra je to totéž).
- **Úprava vrstev typu** (přidání, smazání, tloušťka) drží u stěn typu jejich referenční čáru na místě.
- **Editor typu** volí referenční čáru pro náhled a pro nové stěny (referenční čára je vlastnost stěny,
  ne typu). Nová vrstva se přidá na stranu tloušťky jako povrch 10 mm s materiálem poslední vrstvy.
- **Prodloužení vrstvy** smí být i záporné (zkrácení); význam a kresba v kroku Z3.
- **Klín a šikmé stěny (rozhodnutí A):** model nerovnoběžné líce nepřipouští (tvar jen přímá a oblouk).
- Starý příkaz `wallType.setLayerMaterial` zůstává (panel Vlastnosti), nově s validací; obecný je
  `wallType.updateLayer`.

## Z6 – kresba stěny v půdorysu: hotovo, 2026-11-26

### Hotovo
- **Rovina řezu u stěn** (`wall/cut.ts`): stěnu, kterou rovina protíná, kreslí řez (výplň, šrafy, vrstvy);
  stěna celá pod rovinou (parapetní zídka) jen obrys perem pohledu; celá nad rovinou obrys čárkovaně.
  Změna roviny řezu pohledu (`view.setCutPlane`) kresbu přepne.
- **Tři podrobnosti:** hrubá = sjednocený obrys a jedna výplň; střední = vrstvy, šrafy, čáry mezi
  vrstvami (pero vrstev); **jemná = střední + hranice nosného jádra perem řezu** (k potvrzení).
- **Konce stěn a značka osy** jsou nové vlastnosti grafiky `endLines` (výchozí zapnuto) a `refLine`
  (výchozí vypnuto) – fungují ve stylu (patro 2, příkaz `style.setWallDrawing`), v pravidlech i v přepisu
  prvku a funkce grafiky řekne proč. Schéma projektu 10 → 11, balíček zobrazení 3 → 4 (migrace doplní
  výchozí hodnoty; vzhled starých projektů se nemění).
- **Fáze:** předvolby (Stávající stav, Bourací práce, Nový stav, Srovnávací) už byly v pravidlech; nově
  menu **Fáze ›** ve spodní liště a **Stav (fáze)** v panelu stěny. Ověřeno testy na stěnách s vrstvami.
- **Konstrukční zobrazení ›** ve spodní liště (volba okna): Celá skladba / Bez povrchů / Jen jádro.
- **„Proč“:** panel stěny (sekce Zobrazení) ukáže u viditelnosti, barvy a typu čáry, pera řezu, výplně
  a šrafy patro a zdroj (styl / pravidlo / přepis). Pro AI dotaz **`element.graphics`**; `view.info`
  vrací i kombinace přepisů (fáze).
- Testy: `view/draw-z6.test.ts` (řez / pod / nad, změna roviny, podrobnosti, konstrukční zobrazení,
  fáze s přepisem prvku, Studie a Projekt, konce stěn, značka osy, měřítko, balíček stylu), migrace,
  scénář AI, prohlížeč `steny-z6.spec.ts`.

### Rozhodl Code (k potvrzení)
- **Jemná podrobnost:** hranice jádra (nosné vrstvy) perem řezu, ostatní hranice vrstev tenkým perem.
  Zadání říká „čáry hran povrchových vrstev silnějším perem“ – vyložil jsem to jako zvýraznění jádra
  (česká zvyklost: nosná konstrukce silně, omítky a izolace tence). Jiný výklad stačí říct.
- **Pás stěny v půdorysu** se dál vybírá ve výšce 1000 mm; rovina řezu rozhoduje o řezu / pohledu
  a o otvorech. Výběr pásu podle roviny řezu by změnil napojování a otvory na mnoha místech – zapsáno
  do Otevřených.
- ~~Fáze v liště G nastavují kombinaci přepisů okna~~ – opraveno po vyzkoušení (2026-11-26): filtr
  rekonstrukce je samostatné nastavení pohledu vedle přepisů (viz STAV.md).
- **Konstrukční zobrazení** „Jen jádro nosných prvků“ chybí – nosnost stěny přijde v Z7.
- **Čelní čára volného konce** se při vypnutí schová jen v přímé části čela (u odstupňovaného čela
  vrstev zůstanou schody).
- Konce stěn a značka osy se přepínají v panelu stěny (sekce Zobrazení), ale platí pro celý styl okna.

## Rozhodl Code (ukázka dům s podkrovím 2026-12-22, k potvrzení)

1. Příčka patra, která stojí ve skladbě podlahy, se v ní napojí na zeď nižšího podlaží pod obvodem (Revit spojuje
   stěny podle skutečné výšky) – fasádou neprojde (DP-6).
2. Spára mezi zdmi **stejného typu** v jedné přímce se v řezu ani v pohledu nekreslí; různé typy ji mají (DP-16).
   Od 2026-12-30 (kresba stavby, schváleno) platí v pohledu i pro zdi nad sebou: fasáda přes dvě
   podlaží nemá čáru v úrovni podlahy (zkušební stavby 1-10).
3. Štít nad stropem napojeným na střechu jde až ke krytině: nad stropem platí spodní líc zbylých vrstev střechy (DP-4).
4. Kontrola překryvu bere i výšku: zdi jednoho podlaží nad sebou nejsou překryv (DP-11).
5. Nosná vrstva končí rovně pod pozednicí v celé své šířce, vrstvy vně jdou pod bednění a místo kolem pozednice vyplní
   izolace (uživatel 1. 1. 2027 „Ano, u všech“, [návrh](navrh-podkrovi-detaily.md) 1; nahrazuje DP-16 z 22. 12. 2026, kdy byla
   rovná jen koruna přímo pod pozednicí – ta podoba je volba *ke sklonu*). Jiný vodorovný trám podél zdi (kleštiny ve
   štítu) zastaví zeď dál jen ve své šířce; v rohu pod štítem, o který pozednice končí, je koruna rovná v celé tloušťce.
6. Kontrola modelu nehlásí jako nenapojený konec stěny, který napojit nejde nebo se nemá (revize 2026-12-29): stěny
   vedle sebe (dilatace), zakázané napojení, nová stěna u bourané, náhrada bouraného úseku, stěna vikýře nad zdí a
   čelo s bočnicí téhož vikýře.
7. Posun, otočení a zrcadlení více stěn najednou (oprava 2026-12-29): nepohnutá stěna mezi dvěma vybranými se natáhne na
   obou koncích, rohy a napojení T drží u libovolného výběru a pořadí výběru nerozhoduje. Vybraná stěna mezi dvěma
   stojícími se podél své osy neposune. Stýká-li se v rohu víc vybraných stěn a stojící by je roztáhla každou
   jinam, zůstane roh tam, kam ho posun dal, a dotáhne se k němu stojící stěna. Příčka končící na líci zdi,
   která se jen prodlouží po vlastní čáře, zůstane na líci (neskočí na její referenční čáru).
8. Příčka končí u vnitřního líce zdi i tam, kde nad jejím zdivem pokračuje jen izolace nebo obklad (zkouška podkroví
   1. 1. 2027, body 3 a 9); až nad vršek nejvyšší vrstvy jde přes celou zeď jako dosud. V rohu (boční zeď
   vikýře a čelo) se izolace a obklad nad zdivem potkají stejně jako pod ním a zdivo boku skončí u vnitřního líce zdiva čela;
   u čela připojeného ke střeše rozhoduje koruna zdiva jako dosud (`junction/bare.ts`).
9. Pohled a stěna za rovinou řezu: vrstvy vytažené nad zdivo patří k obrysu stěny a zakryjí, co je za nimi, jako ve 3D
   (nález z praxe 1. 1. 2027, `section/raised-layers.ts`). Vrstvy stažené pod spodek stěny v pohledu dál nejsou.
10. Zeď pod pozednicí (potvrdil uživatel 1. 1. 2027 „Schvaluji obojí“, `wall-roof/plate-zone.ts`, formát 206, scéna `?ukazka=zed-pozednice`): platí, jen kde
   pozednice po délce opravdu leží, u konce zdi i v rohu; přerušená pozednice (vikýř) nechá zeď mezi kusy jako bez ní.
   Štít v rohu dojde vedle izolace okapové zdi také pod bednění, aby mezi nimi nezůstala díra. Výplň se počítá do objemu
   zdi a ve výkazu má vlastní řádek. Přenést vlastnosti (pipeta) bere i tuto volbu.
11. Věnec na zdi (potvrdil uživatel 1. 1. 2027 „Schvaluji obojí“, [návrh](navrh-podkrovi-detaily.md) 5, `ring-beam/level.ts`, formát 207, scéna
   `?ukazka=venec`): vlastnost zdi, ne typu. Ukládá se jen výška a zvolený materiál; poloha se počítá jako pás výšek,
   ve kterém má nosná vrstva materiál věnce, takže ho stejně čte řez, půdorys, pohled, 3D, výkaz i IFC. U štítu je věnec
   ve výšce okapové zdi, aby obíhal dům v jedné rovině, zdivo štítu pokračuje nad ním. Délka se měří po ose nosné vrstvy
   a roh patří jedné zdi. Otvor věnec přeruší a kontrola na to upozorní. Na holém zdivu má věnec v pohledu
   i ve 3D povrch svého materiálu, přetření zdi jde i přes něj. Kopie, schránka a pipeta přenášejí věnec i detail pod pozednicí. Zeď s víc nosnými vrstvami má věnec
   přes všechny. Překlad končí pod věncem a beton nad otvorem jde bez přerušení. Délka věnce se o otvor nezkracuje, objem ano.
   Chybí-li v projektu železobeton, příkaz věnec nezapne a řekne si o materiál.
