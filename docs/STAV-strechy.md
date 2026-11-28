# BIM-light – stav: střechy a krovy

Plán (schválený návrh uživatele 2026-11-28): **S1** jádro vícerovinné střechy, **S2** nástroj Střecha podle
Arditu, **S3** napojení stěn / podkroví / IFC, **S4** generátor krovu. Zadání: `docs/rozhodnuti-prvky-stavby.md`
sekce 11 (střechy a krovy) a 15 (otvory ve střeše, vikýře).

## Hotovo

### S4b – generátor krovu s oknem průvodce, 2026-11-28 (zadání koordinátora; scéna `?ukazka=krov-generator`, krov i v `dum`)

- **Jádro** `roof-frame/` (migrace 47 → 48: `model.roofFrames`): generátor = objekt navázaný na střechu
  (nastavení po částech, `removed` = smazané části). Z `roofGeometry`: **pozednice** po ref. čáře okapových
  hran (horní líc = ref. čára, vnější líc na ref. čáře + odsazení; u pultu i na vyšší zdi), **krokve**
  v každé rovině po spádnici (krajní nad rohy ref. čáry bokem na líci zdi, mezi nimi rovnoměrně, rozteč nejvýš
  zadaná, za rohy týž krok; u štítu krajní krokev v přesahu), spodní líc = ref. rovina, konce **podle střechy**
  (okap podle úhlu okapu, hřeben a štít – zakončení `roof` ze S4a); **námětky** končí na boku nárožní / úžlabní krokve (zakončení „k prvku“); **vrcholová vaznice**
  pod každým hřebenem (horní líc = ref. rovina na hřebeni); **nárožní a úžlabní krokve** po čarách střechy;
  **kleštiny** (párové po bocích krokví) nebo **vazný trám** v ose ve výšce osy k podlaží, konce na horním líci
  krokví seříznuté rovnoběžně se střechou. Výměny: záložka připravená, otvory ve střeše nejsou.
- **Přepočet a zámek** (základ 16, `roof-frame/follow.ts` v editoru po každém příkazu): změna střechy, skladby,
  typů trámů nebo podlaží přepočítá odemčené trámy; trámy se párují podle klíče části (`generator.key`,
  id zůstanou). Ruční úprava zamkne (už S4a), smazaný trám se nevytvoří znovu, smazaná střecha zruší krov.
  V půdorysu má zamčený trám modrý zámeček (`render/frame-locks.ts`).
- **Příkazy** `roofFrame.create / update` (pole z popisu parametrů `roof-frame/params.ts`, `restoreAll`),
  `roofFrame.delete` (`keepLocked`), `beam.restoreGenerator`; **dotazy** `roofFrame.list`, `roofFrame.preview`
  (co by vzniklo, i výchozí nastavení). AI `ai/scenario-roof-frame.test.ts`, testy `roof-frame/*.test.ts`.
- **Okno průvodce** (`ui/roof-frame/`, vzor Archicadu, vlastní kresba): záložky Krokve · Kleštiny, vazné
  trámy · Vaznice · Výměny · Nárožní krokve; vlevo „Vytvořit …“, průřez (ikony šířka × výška), rozteč, výška
  k podlaží i k ±0,000; uprostřed SVG axonometrie z parametrů se zvýrazněnou částí a kótou; dole vrstva,
  materiál, stav nových trámů (výchozí aktivní fáze), „Vznikne: …“, Zrušit / OK (jeden příkaz, jedno Undo).
  Info box střechy → **Krov** (Vytvořit krov… / časté údaje, Nastavení krovu…, Vrátit vše generátoru, Smazat
  krov), info box trámu → Vrátit generátoru, Nastavení krovu…; dvojklik na střechu / trám krovu, Ctrl+T.
  E2E `krov-generator.spec.ts`.
### S4a – zakončení podle střechy a Spojit prvky, 2026-11-28 (požadavek uživatele; scéna `?ukazka=krov-spojit`, navázaný krov `?ukazka=krov`)

- **Nové druhy zakončení** (přidané, stávající beze změny – `beam/roof-cut.ts`): **podle střechy** (`roof`,
  roofId) – konec u okapu řezem podle úhlu okapu střechy (svisle / kolmo k rovině / vodorovně) přes okapovou
  hranu referenční roviny s přesahem, u štítu ke štítové hraně (přesah štítu), u hřebene, nároží a úžlabí
  svislou rovinou hrany; **k rovině střechy** (`roofPlane`) – spodní líc krokví (sloupek, pásek); **pokos
  do rohu** (`miter`, elementId) – rovina v ose úhlu dvou os; u „k prvku“ volba `side: far` (tupý spoj,
  trám prochází ke vzdálenějšímu líci). Roviny se počítají vždy z aktuální střechy a os, takže vazba trvá
  (uložený vztah, základ 24): změna sklonu, přesahu, úhlu okapu nebo posun druhého trámu konec posune.
- **Příkazy** `beam.cutToRoof` (vybrané trámy, roofId nebo střecha nad trámem; zakončí jen konce, které
  hranu střechy do 2,5 m protnou – sloupek zůstane), `beam.trimToElement` (bližší konec k líci trámu, desky
  nebo k rovině střechy; víc trámů k jednomu cíli), `beam.joinCorner` (pokos / tupý spoj, konce se posunou
  k nejbližším bodům os – i mimoběžných). **Dotaz** `beam.ends` (druh zakončení a bod, kde trám končí).
  Ruční posun konce (`beam.moveEnd`, úchop) vazbu toho konce zruší.
- **Nástroj Spojit prvky** (lišta úprav, klávesa **E**, ikona dva trámy do rohu): klik na trám a na druhý
  prvek – trám (automaticky roh u konců s protínajícími se osami, jinak k líci; v info boxu i pokos / tupě /
  k líci), deska, střecha; předem vybrané trámy (2+) se oříznou k jednomu cíli. Funguje v půdorysu, okně
  řezu i ve 3D. Info box trámu → Zakončení: nové volby a tlačítko **Zakončit podle střechy**.
- Kresba, 3D, výkaz (délka řeziva, objem) a IFC (Brep) jdou ze stejného tělesa.
- Scéna `krov` je navázaná (krokve a vaznice podle střechy, sloupky ke stropu a vaznicím, pásky ke sloupku
  a vaznici, kleštiny ke krokvím – vzdálenější líc), dům `dum` má krokve a nárožní krokve podle střechy.
  Nová scéna `krov-spojit`. Testy `beam/join.test.ts`, AI `ai/scenario-joins.test.ts`, e2e `tramy.spec.ts`.

### Typy střech v editoru typů, výběr střechy v řezu, 2026-11-28 (hlášení uživatele; scéna `?ukazka=strechy-typy-rez`)

- **Editor typů → záložka Střechy** (vzor záložky Desky): vlevo hledání a seznam typů (značka, tloušťka
  skladby, počet střech), uprostřed náhled řezu skladbou shora dolů se šrafami a kótami, referenční rovina
  na spodním líci nosné vrstvy (krokve); vpravo název, značka, skladba (jen skladby „pro střechu“,
  upozornění na sdílení), vrstvy shora dolů (materiál, tloušťka, funkce, ↑ ↓ ×, „+ vrstva navrch“),
  Duplikovat (vlastní kopie skladby), Smazat (jen nepoužitý typ). Info box střechy → Skladba → „Upravit
  v editoru typů…“.
- Jádro: příkazy `roofType.duplicate / update / delete / addLayer / removeLayer / moveLayer / updateLayer`;
  vrstvy přes společné příkazy skladby (`commands/composition/type-layers.ts`, totéž pro `slabType.*`).
  Dotaz `roofType.list` už byl. `composition.delete` a `composition.setUse` hlídají i typy střech (dřív šla
  smazat skladba používaná střechou).
- **Výběr střechy v řezu** (`section.pick`, `section.pickBox`): proříznutá střecha i pohledová rovina za
  rovinou řezu; trám v rovině řezu má přednost (Tab přepne na střechu), pak střecha, pak prvky za ní.
  Rámeček, info box, Del, zvýraznění výběru. Úchop v řezu: **výška ref. čáry** (`element.setEdgeLevel`
  s edge bottom → `roof.update refOffset`, dotaz `section.grips` ukazuje „Ref. čára“).
- Testy `commands/roof/type.test.ts`, `section/pick-roof.test.ts`, AI scénář `ai/scenario-roof-types.test.ts`,
  e2e `strechy-typy-rez.spec.ts`, scéna `strechy-typy-rez` (typ R4 – kopie R1 s krokvemi 240, vaznice,
  Řez A napříč, Řez B před domem).

### S4a – oprava kreslení krokve v řezu, zakončení konců, 2026-11-28 (hlášení uživatele; scéna `?ukazka=krov-rez`)

- **Kurzor v řezu:** okno řezu mělo pevně ručičku (`cursor: grab` pro posun výkresu); s kreslicím nástrojem
  (Trám, Výšková kóta, Popis skladby, Kóta) je teď kříž.
- **Přichytávání v řezu** (jádro `section/snap.ts`, stejná pravidla jako v půdorysu, základ 20): rohy, středy
  hran a hrany řezaných prvků – stěny, desky, **každá vrstva skladby střechy** (horní / spodní líc skladby,
  líc nosné vrstvy – při shodě má přednost nosná vrstva, okap, hřeben), průřezy trámů, pohledové hrany
  trámů za řezem, úrovně podlaží. Značka (čtvereček) s popisem jako v půdorysu, Alt vypne, Shift =
  vodorovně / svisle (s průsečíkem s hranou), čísla = délka, Tab = úhel, Enter. Tracker: délka · úhel ·
  kreslená čára. Dotaz pro AI `section.snapPoint`. Úchopy konců v řezu přichytávají stejně (`beam-grips.ts`).
- **Kreslená čára (zarovnání osy):** v info boxu nástroje „Kreslená čára = podle role / spodní líc / osa /
  horní líc“, při kreslení **mezerník** přepíná (v řezu i v půdorysu); náhled tělesa nového trámu v řezu
  ukazuje, kde trám leží. Výchozí podle role: krokev, nárožní, úžlabní a pozednice **spodní líc**, vaznice
  horní líc, sloupek, kleština, pásek a obecný osa (`DEFAULT_V_ALIGN`). Změna role vrátí „podle role“.
- **Změna zarovnání hotového trámu** posune osu a těleso zůstane na místě (`beam.update`; `keepAxis` =
  osa stojí a těleso se posune, jako Revit).
- **Zakončení konců** (`beam/end-cut.ts`, pole `startCut` / `endCut`): kolmo k ose (výchozí), svisle
  (olovnicový řez – krokev u hřebene a okapu), vodorovně, pod úhlem (−80…80° od kolmého řezu), **oříznout
  k prvku** – k nejbližšímu líci jiného trámu nebo k hornímu / spodnímu líci desky (sloupek k vaznici
  a stropu, krokev ke krokvi). Těleso = kvádr prodloužený za konce a oříznutý rovinami; z něj půdorys, řez,
  3D, výkaz (délka řeziva a objem) i IFC (zakončený trám jako IfcFacetedBrep, jinak IfcExtrudedAreaSolid).
  Info box → **Zakončení** (začátek, konec, úhel, prvek ze seznamu nejbližších trámů a desek, délka
  řeziva). `beam.list` vrací `cutLength`, `startCut`, `endCut`. Bez migrace (nepovinná pole).
- Scéna `krov`: krokve mají svislé řezy u okapu i hřebene, sloupky jsou oříznuté k vaznicím; nová scéna
  `krov-rez` (krov bez krokví, Řez A plnou vazbou). Testy `beam/end-cut.test.ts`, AI krok v
  `ai/scenario-beams.test.ts`, e2e `tramy.spec.ts` (kurzor, značka přichycení, krokev spodním lícem, zakončení).

### S4a – prvek trám (krov ručně, hlavně zaměřený stávající krov), 2026-11-28 (zadání koordinátora; scéna `?ukazka=krov`, krov i v `dum`)

- **Data** (`beam/`, migrace 46 → 47): trám = kategorie `beam`, vrstva **Krov** (pevné id `layer-krov`),
  profese statika. Osa ze dvou 3D bodů (x, y, z = výška nad podlažím, základ 12), natočení kolem osy,
  zarovnání osy v průřezu (svisle horní líc / střed / spodní líc, vodorovně levý bok / střed / pravý – Revit
  z/y-Justification), **role** (krokev, pozednice, vaznice, sloupek, kleština, pásek, nárožní, úžlabní,
  obecný) → třída IFC; stav a varianta jako u ostatních prvků; `generator` = {generátor, zámek} (základ 16)
  připravený – ruční úprava vygenerovaného trámu ho zamkne, kopie je ruční.
- **Typ trámu** (`model.beamTypes`) = průřez šířka × výška + materiál; knihovna 12 tesařských průřezů C24
  (60/160 … 180/240), výchozí průřez podle role (krokev 80/160, pozednice a sloupek 140/140, vaznice
  160/200, kleština 60/160, pásek 120/120, nárožní a úžlabní 100/200), materiál **Dřevo – rostlé C24**
  (šrafa dřevo). Editor typů → záložka **Trámy** (seznam, náhled průřezu, název, značka, šířka, výška,
  materiál, Nový, Duplikovat, Smazat nepoužitý).
- **Příkazy** `beam.create`, `beam.update`, `beam.move` (i kopie, i svisle), `beam.moveEnd` (úchop),
  `beamType.create / update / duplicate / delete`, `selection.delete` `beamIds`; obecná **kopie s polem**
  `selection.copyArray` (stěny, desky, střechy, trámy; rozteč nebo rozdělit vzdálenost; jedno Undo).
  **Dotazy** `beam.list` (osa, absolutní výšky, délka, sklon, objem, IFC, zámek), `beamType.list`,
  `section.modelPoint` (bod řezu → bod modelu).
- **Kresba z modelu** (jedno těleso – kvádr podél osy, `beam/geometry.ts`): půdorys – část nad rovinou řezu
  čárkovaně, pod ní plně, průřez rovinou řezu perem řezu; hrubá = průřez s úhlopříčkami, střední = šrafa
  dřeva, jemná = i osa čerchovaně (základ 5). Řez – průřez (u, z) ve skutečné výšce se šrafou (hrubá:
  kříž), za řezem pohledová plocha. 3D – kvádr v barvě materiálu (`view3d/beam-solids.ts`). Výkaz trámů
  (role, značka, typ, počet, délka, objem). IFC – IfcMember (RAFTER, PLATE, PURLIN, COLLAR, BRACE),
  IfcColumn (sloupek), IfcBeam (obecný), IfcExtrudedAreaSolid z IfcRectangleProfileDef, IfcMaterialProfileSet,
  typ se značkou, Pset_…Common; ověřeno web-ifc (`ifc/src/beam.test.ts`, i poloha tělesa).
- **Sandbox:** nástroj **Trám** v paletě (vlastní ikona vazby, klávesa **J** – B je obdélník stěn): v půdorysu
  dva kliky (výšky začátku a konce z info boxu, přichytávání ke stěnám, deskám, hranám střechy a trámům,
  Tab / čísla délka a úhel, řetěz od konce, Esc); **v okně řezu** klik – klik ve skutečné výšce (bod řezu =
  3D bod), přichytí se k rohům průřezů trámů, koncům os, úrovním a hranám (Alt vypne, Shift vodorovně /
  svisle). Výběr klikem (půdorys, řez, 3D), rámečkem (zprava přes vazbu = celá vazba), Ctrl+A; čtverečky
  na koncích osy vybraného trámu se táhnou v půdorysu i řezu (konec v řezu zůstává ve své hloubce); tažení
  trámu posune. Info box: role, typ, osa (x, y, výška), délka, sklon, natočení, zarovnání, stav, generátor,
  **Kopírovat v rozteči** (směr kolmo na trám / po osách, rozteč, počet); nástroj Pole (P) umí trámy.
- Testy `beam/*.test.ts`, `samples/krov-sample.test.ts`, IFC, AI `ai/scenario-beams.test.ts`, e2e `tramy.spec.ts`.
- Ukázky: scéna `krov` – stávající vaznicová soustava s dvojitou stojatou stolicí (pozednice, 2 středové
  vaznice, plné vazby po 3 m se sloupky, pásky do Y a párovými kleštinami, krokve po 1 m, štíty), Řez A
  plnou vazbou; dům `dum` – ruční krov 2.NP (vrcholová vaznice, 4 nárožní krokve, krokve v rozteči 900).

### S3 – stěny pod střechou, podkroví, IFC, 2026-11-28 (zadání koordinátora; scéna `?ukazka=strechy-s3`, dům `dum`)

- **Stěny pod střechou** (`wall-roof/`, Revit „Připojit vršek“ ke střeše, Archicad „oříznout ke střeše“):
  uložený vztah `wall.roofAttach` = { střecha, odsazení } (základy 16, 24). Tvar vršku se vždy počítá ze
  spodního líce skladby (spodní plocha nejspodnější vrstvy každé roviny, `roofUnderside`): půdorys vrstvy
  se rozdělí podle rovin na hranoly se šikmým vrškem (`roofPrisms`); mimo půdorys střechy zůstane výška
  stěny. Stěna se protáhne nahoru (štít, nadezdívka pod krokve – vršek šikmo přes tloušťku) i zkrátí.
  `wallHeight` vrací `flatTop` (bez střechy) a `roofTop` (nejnižší / nejvyšší bod); `top` = nejvyšší.
  Změna sklonu, výšky nebo posun střechy stěnu přepočítá; smazání střechy vazbu zruší (Revit).
- **Výstupy ze stejných hranolů:** půdorys – proříznutá jen část nad rovinou řezu (výplň, šrafy), zbytek
  jako stěna pod řezem (`wallRoofSplit`); řez – lichoběžníky po rovinách (`prismCut`); pohled – obrys
  hranolů (`prismSilhouette`); 3D – rovné části pásy, šikmé trojúhelníky s hranami horního líce
  (`apps/sandbox/src/view3d/wall-roof-solids.ts`); výkaz stěn – objem z hranolů, plocha boku = objem /
  tloušťka, výška = nejvyšší bod; IFC – stěna jako IfcFacetedBrep (`packages/ifc/src/brep.ts`).
- **Příkazy** `wall.attachRoof` (wallIds, roofId – bez něj střecha nad stěnou, offset) a
  `wall.detachRoof`; **dotaz** `wall.roofTop` (připojená / nad stěnou, flatTop, minTop, maxTop, profil
  vršku po ose přímé stěny). Info box stěny (Výška a úroveň): Připojit vršek ke střeše / odsazení /
  Odpojit od střechy; info box střechy: **Stěny pod střechou** – připojeno N z M, Připojit stěny pod
  střechou, Odpojit stěny (`wallsUnderRoof`).
- **Podkroví** (`room/attic.ts`, ČSN 73 4301, prvky stavby 9): světlá výška = od podlahy ke spodnímu líci
  střechy (nejvýš k vršku místnosti). Plocha místnosti = jen část se světlou výškou ≥ 1,30 m (hranice
  v projektu – `project.setRoomAreaRules`, `project.roomArea.atticLimit`, např. 1200), zvlášť půdorys
  celkem (`floorArea`) a nezapočítaná část; kontrola „sv. v. ≥ 2,30 m nad aspoň polovinou plochy“
  (upozornění, nebrání); objem = integrál pod střechou. Půdorys: čárkovaná čára hranice s popisem
  „h = 1,30“ (pero a barva z grafiky místnosti). Výpis místností: sloupce Plocha půdorysu, Pod 1,30 m,
  Kontrola; razítko: nový údaj `lowArea`; `room.list` → `floorArea`, `attic`; info box místnosti.
- **IFC** (`packages/ifc/src/roof.ts`): IfcRoof (bez vlastního tvaru, v podlaží) složená přes
  IfcRelAggregates z IfcSlab ROOF po rovinách; tělo roviny = IfcFacetedBrep od spodního po horní líc
  skladby; IfcRoofType se značkou, IfcMaterialLayerSet skladby, u rovin IfcMaterialLayerSetUsage AXIS3
  s odsazením ref. roviny; Pset_RoofCommon (Reference, Status). Ověřeno web-ifc (`roof.test.ts`).
- Testy `wall-roof/attach.test.ts`, `room/attic.test.ts`, `view3d/wall-roof-solids.test.ts`, IFC, AI
  `ai/scenario-roofs-s3.test.ts`, e2e `strechy-s3.spec.ts`, scéna `samples/roof-s3-sample.test.ts`.
- Ukázky: scéna `strechy-s3` (podkroví s nadezdívkou 600, příčka a štíty ke střeše, dvě místnosti,
  Řez A napříč; vpravo přízemní dům se štíty), dům `dum`: obvodové zdi 2.NP mají vršek ke střeše.
  Schéma beze změny (nová pole jsou nepovinná).

### S1 – vícerovinná střecha v jádře, 2026-11-28 (scéna `?ukazka=strechy`, valbová střecha i v `?ukazka=dum`)

- **Data** (`roof/types.ts`, migrace 41 → 42): střecha = kategorie `roof`, IFC třída IfcRoof, vrstva Střechy.
  Uložený je jen obrys referenční čáry (mnohoúhelník proti směru hodin), u každé hrany `kind` sklon / štít,
  sklon (°) a přesah (mm vodorovně za ref. čáru), výška ref. čáry nad podlažím `refOffset` (základ 12),
  úhel řezu okapu (svisle / kolmo / vodorovně), typ, stav, varianta, podlaží. Typ střechy (`model.roofTypes`)
  = značka + skladba „pro střechu“.
- **Referenční rovina = spodní líc nosné vrstvy** (první vrstva skladby s funkcí `core` = krokve s izolací);
  vrstvy pod ní a nad ní se počítají kolmo k rovině (`roofLayerOffsets`).
- **Knihovna** (`roof/library.ts`, vymyšlená data): R1 Šikmá střecha, pálená krytina (SDK, parozábrana,
  krokve + izolace 200, pojistná HI, kontralatě, latě, krytina), R2 plechová krytina, R3 studená střecha bez
  podkroví; 5 nových materiálů (Dřevo a Sádrokarton se vezmou z projektu podle jména) a jejich šrafy.
- **Výpočet rovin** (`roof/skeleton.ts`, `faces.ts`, `planes.ts`): vážený straight skeleton – každá hrana se
  posouvá dovnitř svou rychlostí (1 / tg sklonu, štít stojí), události „hrana zmizí“ a „úžlabí narazí do
  protější hrany“, vlna s nulovou plochou = hřebeny. Zvládá L / T / U půdorysy s úžlabím, různé sklony,
  štíty a nepravidelné obrysy (náhodný test 150 obrysů). Přesah posune body na hraně ven (roh = průsečík
  posunutých hran), okap = ref. čára − přesah × tg sklonu.
- **Hrany střechy** (`roof/lines.ts`): okap, štít (štítová hrana), hřeben, nároží, úžlabí – druh z geometrie
  (vypouklá / vydutá hrana, sousední hrany obrysu = nároží).
- **Příkazy:** `roof.create` (obrys nebo obdélník; předvolba `shape` hip / gable / shed, nebo `edges` po
  hranách), `roof.setEdge` (druh, sklon, přesah vybraných hran), `roof.update` (typ, ref. čára, absolutní
  okap `eaveLevel`, úhel okapu, sklon a přesah všech hran, stav), `roof.move` (posun i kopie),
  `selection.delete` `roofIds`. **Dotazy:** `roof.list` (výšky, Okap abs., hřeben, tloušťka, plocha),
  `roof.planes` (roviny: 3D obrys, normála, eaveZ, plocha; hrany s druhem a délkou; štíty) – z něj bude
  číst generátor krovu (S4), `roofType.list`. AI `ai/scenario-roofs.test.ts`.
- **Půdorys** (`roof/draw.ts`): střecha v podlaží pohledu; nad rovinou řezu čárkovaně (okap, štít, hřeben,
  nároží, úžlabí), pod rovinou řezu plně (pohled dolů v podkroví), průsečík horního a spodního líce skladby
  s rovinou řezu perem řezu. Vše přes funkci grafiky (kategorie Střechy: pero 2 / řez 5, šrafa materiálu).
- **Řez** (`roof/solids.ts`, `roof/section.ts`): tělesa vrstev (rovina × vrstva; spoje v ose úhlu se sousední
  rovinou, štít svisle za přesahem, okap podle úhlu řezu) proříznutá rovinou řezu → plochy se šrafou
  materiálu (pás po sklonu); roviny za řezem = horní líc jako pohledová plocha. `section.elements` vrací
  i střechy.
- **3D** (`apps/sandbox/src/view3d/roof-solids.ts`): tělesa vrstev z jádra jako trojúhelníky v barvě
  materiálu, hrany = obrys roviny; ořezový kvádr i rovina řezu je oříznou (`clip-mesh.ts`); klik vybere.
- **Sandbox (minimum):** klik na hranu střechy (má přednost před stěnou pod ní) nebo do plochy (až po
  deskách) vybere střechu, tažení posune, Del smaže. Info box podle panelu Střecha v Arditu: Typ, Sklon
  (všechny hrany), Ref. čára nad podlahou podlaží, Ref. čára (abs.), Přesah, Úhel okapu, Okap (abs.) jen ke
  čtení, Skladba, Tloušťka kolmo, Roviny; hrany po jedné (sklon / štít a sklon); Stav; Smazat.
  E2E `strechy.spec.ts`.
- Ukázky: scéna `strechy` (valbová, sedlová se štíty, L s úžlabím a různými sklony v podkroví, Řez A),
  dům `dum` má valbovou střechu 35° nad 2.NP.

### Oprava rohů přesahu a štítky hran, 2026-11-28 (hlášení uživatele, scéna `?ukazka=strechy`)

- **Rohy při různých sklonech (třetí oprava, `roof/corners.ts`, jako Archicad / Ardit „Okap abs.“):**
  okapy všech šikmých rovin jsou v jedné výšce; rovina dál prochází referenční čárou ve výšce ref. čáry,
  takže mírnější rovina má delší vodorovný přesah (přesah = pokles / tg sklonu, pokles = největší ze
  „zadaný přesah × tg sklonu“ – každá hrana má aspoň svůj přesah). Obrys okapu je vlna kostry o pokles
  níž: každé nároží a úžlabí je jedna přímka od hřebene přes roh ref. čáry do rohu obrysu okapu.
  Ve vrstvách: roh okapu mezi dvěma rovinami je v každé vrstvě jeden společný bod na nároží vrstvy
  (`solids.ts` `eaveCorner`). Půdorys kreslí hrany horního líce a průsečíky s rovinou řezu na plochách
  vrstev (stejná tělesa jako 3D), takže se čáry v rozích potkají. Testy `roof/planes.test.ts` (okap v jedné
  výšce, nároží do rohu obrysu okapu, roviny přesně vyplní obrys okapu) a `roof/joins.test.ts` (L se třemi
  kombinacemi sklonů: spoje vrstev ve 3D, čáry průsečíku v půdorysu konec na konec, nároží až k okapu).
  Předchozí dva pokusy téhož dne (roh na nároží v okapu každé roviny zvlášť; nároží končí na prvním okapu)
  nechávaly v rozích mezery, schody nebo okap vedoucí uvnitř střechy.
- Vybraná střecha v půdorysu ukazuje u každé hrany štítek s číslem (jako v info boxu) a sklonem / „štít“,
  šipku ve směru stoupání roviny a referenční čáru čárkovaně (`apps/sandbox/src/render/roof-labels.ts`).

### S2 – nástroj Střecha, 2026-11-28 (pokyn uživatele; scéna `?ukazka=strechy-nastroj`)

- **Ikona a klávesa:** v paletě vedle Desky ikona Střecha (vlastní kresba – domek se střechou), klávesa
  **H** (volné byly C, E, G, H, I, J, Q, Y; „hřeben“), v registru jako zkratka příkazu `roof.create`.
- **Konstrukční metody** jako Deska / Ardit: mnohoúhelník, obdélník, natočený obdélník – stejné kreslení
  obrysu (přichytávání, pomocné čáry, tracker s čísly a Tab, dočasné kóty, Backspace, Esc; `slab-tool.ts`
  s cílem `roof`). Při kreslení náhled spočítané střechy (hřebeny, nároží, okap) – týž příkaz bez zápisu.
- **Info box nové střechy** (`RoofNewInfo.tsx`): Konstrukční metoda, Tvar (pultová / sedlová / valbová),
  Geometrie – Sklon, Ref. čára nad podlahou podlaží, Ref. čára (abs.), Přesah, Úhel okapu, Okap (abs.)
  jen ke čtení; Skladba – Typ, Tloušťka kolmo a Vrstva jen ke čtení; Stav. Výchozí metoda obdélník, valbová.
- **Úpravy v půdorysu:** klik na štítek hrany („2 · 35°“), na okapovou čáru nebo hranu ref. čáry vybrané
  střechy vybere hranu (zvýrazněný okap a štítek); info box → Hrany → Hrana N: druh sklon / štít, sklon,
  přesah (`roof.setEdge`); klik na řádek hrany ji vybere také. Modré úchopy v rozích ref. čáry se táhnou
  nebo kliknou (přichytávání, Alt vypne) – příkaz `roof.moveVertex`; tažení střechy posune (`roof.move`),
  Del, Ctrl+Z. Nový příkaz `roof.setOutline` (celý obrys, volitelně hrany) – AI krok v `scenario-roofs`.
- E2E `strechy-nastroj.spec.ts` (obdélník, náhled, hrana na štít, úchop bodu, Ctrl+Z).

### S2 – polovalba, střecha podle obrysu budovy, tažení hrany, 2026-11-28 (pokyn uživatele; scéna `?ukazka=strechy-polovalba`)

- **Polovalba** (`roof/halfhip.ts`, `skeleton-wave.ts`): druh hrany `halfhip` s výškou zlomu `breakHeight`
  (mm nad ref. čárou). Do výšky zlomu je hrana štít (svislá rovina, v kostře stojí), nad zlomem valba se
  sklonem hrany (v kostře se od výšky zlomu začne posouvat – událost „start hrany“). V `roof.planes` je
  valba polovalby samostatná rovina (spodní hrana = okap valby ve výšce zlomu, eaveZ) a štít pod zlomem
  v `gables`; nároží valby a štítové hrany sousedních rovin navazují i ve všech vrstvách (test
  `roof/halfhip.test.ts`). Předvolba **polovalbová**: kratší hrany čtyřúhelníku polovalba se zlomem
  v polovině výšky hřebene (po 10 mm). Příkaz `roof.setEdge` s `kind: 'halfhip'` a `breakHeight`.
  Info box: Tvar polovalbová; Hrana → druh polovalba, Výška zlomu nad ref. čárou, sklon, přesah; štítek
  „2 · polovalba 40°“. Přesah polovalby = přesah štítu (spodní svislá část), okap valby nad štítem.
- **Podle obrysu budovy** (`roof/from-walls.ts`): `roof.create` s `fromWalls: { point?, wallIds? }` –
  ref. čára = vnější smyčka sjednocení **jader** stěn podlaží (vnější líc nosné vrstvy, tam leží pozednice;
  zateplení a omítky jsou vně, střecha je přesahem překryje), bod uvnitř budovy vybere budovu; vybrané
  stěny obrys omezí. Výška ref. čáry = nejvyšší vršek obvodových stěn (vázaný na podlaží), když není
  `refOffset`. Nástroj Střecha → Konstrukční metoda „Podle obrysu budovy“: náhled střechy pod kurzorem,
  klik vytvoří (`roof-building-tool.ts`).
- **Tažení hrany**: kolečko uprostřed každé hrany ref. čáry vybrané střechy – tažení (nebo klik a klik)
  posune hranu rovnoběžně, sousední hrany se prodlouží / zkrátí po své přímce (základ 25); přichytávání,
  tracker Posun s číslem a Enter, Esc, jedno Undo (`roof-modes.ts`). Příkaz `roof.moveEdge` (index,
  distance kladně ven).
- AI `ai/scenario-roofs-s2.test.ts` (obrys budovy, polovalba, posun hrany), e2e `strechy-s2.spec.ts`.

## Rozhodl Code (k potvrzení)

- **S4b – krov (2026-11-28):** krokev výchozího průřezu má **výšku = tloušťce nosné vrstvy** (nejužší takový
  typ, R1 → 100/200; jinak 80/160) – krokve vyplní nosnou vrstvu s izolací. Rozteč = **největší**, délka mezi
  krajními krokvemi (bokem na líci zdi) se dělí rovnoměrně (tesařská praxe). Jeden krov na střechu. Vaznice
  horním lícem na ref. rovině v ose hřebene a pozednice horním lícem na ref. čáře – krokve se „osedlají“ (malý
  průnik těles, spoje se nemodelují). Nárožní krokev spodním lícem na čáře nároží (jako ruční trám S4a), konce svisle (zakončení „podle střechy“
  by u nároží mohlo vzít rovinu sousedního nároží).
  Kleštiny výchozí v 55 % výšky ref. čára → hřeben; výška je osa kleštiny. Pozednice v rohu se překrývají
  (přeplátování), objem ve výkazu se počítá dvakrát v rohu. Bez nárožních krokví končí námětky svisle v nároží.
  Smazaný vygenerovaný trám si generátor pamatuje; „Vrátit vše generátoru“ obnoví smazané i zamčené.
  Při změně rozteče se části číslují znovu – zamčený trám může stát vedle nové krokve (srovná „Vrátit“).
  Krov domu `dum` je teď z generátoru (ruční krov S4a nahrazen, `house-krov.ts` smazán).
- **S4b – rozhraní:** stav okna je stav rozhraní (`session/frame-dialog.ts`, ne v modelu). **Ctrl+T** si
  v Chromu bere prohlížeč (nová karta) – v okně aplikace (Tauri) půjde; na webu dvojklik / tlačítko.
  Pole s `where: both` jsou v info boxu i v okně (rozteč, výška kleštin, zaškrtnutí částí).
- **Zakončení podle střechy a Spojit (2026-11-28):** vztah je uložený v zakončení konce (střecha / prvek /
  pokos) a rovina se počítá vždy znovu – nic se nepřepočítává „při změně“, konec střechu sleduje sám.
  Okap: rovina přes okapovou hranu referenční roviny (spodní líc krokví) s přesahem podle úhlu okapu
  střechy; štít, hřeben, nároží a úžlabí svislou rovinou hrany. „Zakončit podle střechy“ zakončí jen konce,
  které nějakou hranu do 2,5 m protnou. Ruční posun konce vazbu konce zruší (Revit: odpojí). Klávesa **E**
  (volné C, E, G, I, Q, Y), nástroj v liště úprav vedle Oříznout. Automatika nástroje: roh, když se osy
  potkají do součtu polovin průřezů a obě místa jsou u konců (20 % délky), jinak k líci. Tupý spoj: první
  kliknutý se zakončí k líci druhého, druhý prochází k vzdálenějšímu líci prvního. Pozednice se podle
  střechy nezakončují (končí na zdi), vaznice ano (nesou přesah štítu). Během Spojit se neukazuje karta
  prvku (zakrývala druhý klik).

- **Typy střech a výběr v řezu (2026-11-28):** vrstvy střechy v editoru shora dolů jako u desek, „+ vrstva“
  přidá navrch (pod krytinu jde šipkou). Změna tloušťky nechá referenční rovinu (spodní líc krokví) i ref.
  čáru na místě – vrstvy pod nosnou rostou dolů, nad ní nahoru (Archicad). Nový typ jen Duplikovat (jako
  desky). Seznam typů bez dělení do skupin (zatím jen šikmé střechy). Úchop střechy v řezu jen jeden:
  ref. čára u levého okraje střechy na výkrese (okap s přesahem); tažení posune celou střechu. Střecha
  nemá ve filtru výběru vlastní vypínač – vybírá se vždy.

- **Oprava kreslení v řezu (2026-11-28):** přepínání kreslené čáry **mezerníkem** (Tab je v trackeru
  přepnutí délka / úhel jako u stěn). Pořadí spodní líc → osa → horní líc. Výchozí čára podle role (krokev
  spodní líc, vaznice horní líc, sloupek osa…). Vodorovné zarovnání (levý / pravý bok) se při kreslení
  nepřepíná – v řezu není vidět (jen v info boxu).
- **Zarovnání u hotového trámu:** výchozí těleso zůstane a posune se osa (požadavek uživatele „nesmí trám
  posunout jinam“); pro AI i volba `keepAxis` (osa stojí, těleso se posune – chování Revitu).
- **Zakončení „k prvku“:** rovina nejbližšího líce trámu (jeho kvádr bez zakončení) nebo horní / spodní
  líc desky, kterou osa protne nejblíž ke konci (do 20 m); trám se prodlouží nebo zkrátí. K rovinám střechy
  zatím ne (krokev ke střeše netřeba – leží v ní). Délka řeziva ve výkazu = rozsah tělesa podél osy
  (nejdelší hrana), objem z tělesa. Úhel řezu se měří od kolmého řezu kolem příčné osy průřezu.
- **Přichytávání v řezu:** k hranám řezaných prvků a pohledovým hranám jen trámů (pohledové hrany stěn
  a střechy za řezem zatím ne); bez průsečíků dvou hran (kromě Shift + hrana).

- **S4a – trám:** kategorie `beam` pro všechny prvky krovu, třída IFC podle role (krokev a další IfcMember
  s předdefinovaným typem, sloupek IfcColumn, obecný IfcBeam – jako Revit Structural Framing / Column).
  Výšky obou konců jsou vázané na podlaží trámu (ne každý na jiné podlaží). Zarovnání osy výchozí **střed**
  (tesařské programy pracují s osou; Revit má výchozí horní líc) – krokve ve scénách mají osu na spodním líci
  = ref. rovina střechy. Natočení kolem osy pravidlem pravé ruky; u svislého sloupku je „nahoru“ průřezu sever.
- **S4a – kresba:** hrubá podrobnost průřez s křížem (česká zvyklost pro řezané dřevo), střední šrafa
  materiálu, jemná navíc osa čerchovaně. Svislý sloupek v půdorysu jen průřezem (obrys nad / pod řezem
  by ležel na něm). Trámy se nenapojují ani neořezávají navzájem (plátování, čepy – rozhodnutí 11 [R]
  bez tesařských spojů); objem = průřez × délka osy.
- **S4a – vrstva Krov** je samostatná (Archicad má krov ve vlastní vrstvě), ve všech kombinacích viditelná.
- **S4a – klávesa J** (volné byly C, E, G, I, J, Q, Y; B má obdélník stěn). Trám v okně řezu patří podlaží
  aktivního půdorysu. Kreslení v půdorysu pokračuje řetězem od konce (krokve po jedné), Esc přeruší.
- **S4a – kopie s polem:** obecný příkaz `selection.copyArray` (Archicad Násobit – rozteč / rozdělit);
  stěny, desky a střechy jen v půdorysu, trámy i svisle. Info box nabízí směr kolmo na vybraný trám
  (další vazba) a osy X / Y; nástroj Pole (P) dělá u trámů lineární pole přes týž příkaz.
- **S4a – výběr:** klik do obrysu trámu má přednost před stěnou (pozednice leží na zdi), klik mimo trám
  vybere stěnu; rámeček zprava přes vazbu vybere celou vazbu.
- **S4a – editor typů Trámy:** nejmenší rozumná verze (seznam, náhled průřezu, název, značka, rozměry,
  materiál, nový / duplikát / smazat nepoužitý); načítání z knihovny a lepené lamelové dřevo (GL24h) později.
- **S4a – ukázkový dům:** ruční krov valbové střechy bez kratších krokví mezi nárožími (ty dopočítá
  generátor S4b); scéna `krov` je hlavní ukázka.

- **S3 – stěna ke střeše:** vazba na jednu střechu (Revit jde postupně na víc; zatím stačí jedna).
  Stěna sahá ke **spodnímu líci celé skladby** (SDK), ne k líci krokví – jako Revit „Attach Top“
  (stěna se dořízne o spodní plochu střechy); kdo chce zeď jen k pozednici, dá záporné odsazení.
  Pod střechou se oříznou všechny vrstvy stěny (prodloužení vrstev nahoře se tam neuplatní).
- **S3 – Stěny pod střechou (info box střechy):** jen stěny se spodkem aspoň v úrovni podlaží střechy
  (stěny nižších podlaží končí na stropě); z více střech nad stěnou ta, která kryje víc bodů osy.
- **S3 – půdorys:** stěna pod střechou nižší než rovina řezu (nadezdívka) je v pohledu – tenký obrys
  (plán stěn Z6); u štítu se proříznutá a neproříznutá část kreslí zvlášť.
- **Podkroví:** hranice 1,30 m je jedna pro projekt; místnost je „pod střechou“, když část jejího
  půdorysu má spodní líc některé střechy budovy pod vrškem místnosti. Kontrola 2,30 m se počítá z
  **započítané** plochy a jen upozorní (výpis: Kontrola, info box). **Čára 1,30 m v půdorysu se kreslí**
  – česká výkresová zvyklost u podkroví (Revit ani Archicad ji samy nekreslí); zatím vždy s místností,
  vypínač ve stylu až na pokyn. Popis „h = 1,30“ u nejdelšího úseku, na straně započítané plochy.
- **IFC:** střecha = IfcRoof + IfcSlab ROOF po rovinách s tělem Brep (přesné spoje vrstev v nároží
  a okapu, které vytažený profil neumí); skladba jako IfcMaterialLayerSetUsage. Stěna pod střechou je
  v IFC Brep (Revit dává ořez IfcBooleanClippingResult – ten web-ifc i prohlížeče zvládají hůř).

## Rozhodl Code – potvrzeno uživatelem 2026-11-28

Potvrzeno uživatelem 2026-11-28 (střechy ponechat): všechna rozhodnutí níže platí.

- **Polovalba – parametr:** výška zlomu nad referenční čárou (mm), sklon valby = sklon hrany. Archicad
  polovalbu dělá jako štít do výšky + valbovou rovinu nad ním; výška je pro zaměření i výkres
  srozumitelnější než délka valby. Výchozí zlom předvolby = polovina výšky hřebene.
- **Obrys budovy:** ref. čára po vnějším líci nosné vrstvy (jádra) obvodových stěn – pozednice leží na
  zdivu; bez jádra (např. SDK) celá stěna. Výška ref. čáry = nejvyšší vršek obvodových stěn.

- **S2:** sedlová předvolba se na obrys, který není čtyřúhelník, nepoužije – nástroj vytvoří valbovou
  (štíty jde pak přepnout po hranách). Polovalbová v Tvaru zatím není (potřebuje výšku zlomu, viz Otevřené).

- **Okap v jedné výšce:** přesah zadaný u hrany je nejmenší vodorovný přesah; u mírnějších rovin se
  prodlouží tak, aby okap byl ve výšce okapu nejstrmější / nejdelší hrany (info box Okap abs. = jedna
  hodnota). Velmi mírná rovina vedle strmé tak může mít velký přesah.

- **Polovalba odložena:** v S1 jen sklon / štít po hranách. Polovalba (hrana se sklonem a výškou zlomu)
  a mansarda přijdou s nástrojem (S2) – vyžadují druhou rovinu nad jednou hranou.
- **Úhel řezu okapu „vodorovně“:** vodorovná rovina ve výšce horního líce skladby na okapové čáře (střecha
  v půdorysu nepřesáhne okapovou čáru; nižší vrstvy končí dál uvnitř). „Kolmo“ = rovina kolmá k rovině
  střechy přes okapovou čáru v referenční rovině.
- **Štít a přesah:** u štítové hrany přesah = přesah štítu (střecha přečnívá přes štítovou zeď); štít sám
  (svislý trojúhelník v ref. čáře) je v `roof.planes` → `gables` pro napojení štítové zdi (S3).
- **Rozdílné přesahy / sklony v rohu:** roh okapu je průsečík posunutých hran; nároží se nad přesahem
  ohne (jako Archicad bez ruční úpravy).
- **Výběr v půdorysu:** klik na hranu střechy má přednost před stěnou (střecha leží nad), klik do plochy
  až po deskách a místnostech.
- **Půdorys:** střecha se kreslí jen v podlaží, kterému patří (jako deska); v nižších podlažích ne.
- **Typ střechy je zvláštní seznam** `roofTypes` (jako typy desek), skladba je společná (Použít pro střechu).
- **Sklon 1–85°, přesah 0–3000 mm**; aspoň jedna hrana musí mít sklon.

## Otevřené

- S4b: výměny (až otvory ve střeše), středové vaznice / sloupky / pásky (S4c), krokve u polovalby a
  nepravidelných obrysů jen podle obecného ořezu (bez ruční kontroly tesařem), kleštiny jen mezi rovinami
  sdílejícími hřeben, rozteč od zvoleného bodu (ne jen rovnoměrně), vlastní průřez námětků, náhled krovu
  v okně průvodce ve 3D (teď schéma).

- Krov v řezu: průsečík dvou hran jako bod přichycení, pohledové hrany stěn a střechy, zakončení
  k rovině střechy, tesařské spoje (plátování, osedlání krokve na vaznici).
- S4a: kóty k trámům (délka, výška konce), popis trámu v půdorysu (značka), přichytávání k trámům
  ve 3D, napojení / ořez trámů navzájem a ke střeše, natočení kolem svislé osy myší, trám přes víc podlaží.
- Roviny téže střechy se v pohledu řezu navzájem nezakrývají (zakrývání bere jen jiné prvky).
- Šrafa / výplň průsečíku střechy s rovinou řezu v půdorysu (teď jen dvě čáry perem řezu).
- Výkaz střech (plochy rovin, délky hřebenů, okapů a úžlabí pro klempíře) – mechanismus výkazů.
- Mansarda (druhá rovina nad hranou se zlomem sklonu).
- Vložení / smazání bodu obrysu v půdorysu (zatím `roof.setOutline`).
- Střecha podle obrysu budovy se neváže na stěny (posun stěny ji nepřepočítá) – vazba jako u desky.
- Typy střech: úchop okapu / hřebene v řezu, sklon tažením v řezu; pohled ve směru hřebene ukazuje rovinu
  střechy jen jako čáru (čelo střechy u štítu se v pohledu nekreslí ani nevybírá); Nový typ a načtení
  z knihovny v editoru typů.
- S3 – zbývá: prodloužení vrstev stěny pod střechou; vazba stěny na víc střech; spodek stěny ke střeše (Revit Attach Base); čára 1,30 m vypínatelná
  ve stylu; plocha podkroví v IFC Qto jako GrossFloorArea zvlášť; podkroví pod jinou budovou / variantou.

## Další krok

0. **Krov – plán (schválen uživatelem, spouštět postupně po jeho vyzkoušení):**
   - ~~S4b – generátor základní~~ hotovo 2026-11-28 (okno průvodce, `roofFrames`, migrace 47 → 48).
   - **S4c – plné vazby:** v záložce Vaznice středové vaznice (výška k podlaží), sloupky, pásky (do Y /
     k vaznici) v plných vazbách po zadané rozteči (kleštiny už generuje S4b – v plných vazbách jen u sloupků) – pro novou i **stávající** soustavu (vygenerovat podle typu stolice, posunout
     na zaměření, zamknout); stojatá / ležatá stolice, vzpěry.
   - **S4d – výstupy:** kusovník pro tesaře s označením prvků (značka v půdorysu krovu, délka, počet, objem
     m³ po průřezech), výkres půdorys krovu (popisy prvků), příčná vazba (řez s kótami a popisy).
   - **Hned po krovu – vikýř** (sekce 15): pultový vikýř uživatelova projektu (čelní stěna, bočnice,
     pultová střecha, napojení na hlavní střechu, otvor v hlavní střeše, výměny v krovu); vyžaduje okna
     a dveře (etapa 4) pro okno v čele – rozdělit na vikýř bez okna + okno.
1. **S2 – zbytky:** mansarda, vložení / smazání bodu obrysu, vazba na stěny (Otevřené).
2. ~~S3 – napojení~~ hotovo 2026-11-28 (zbytky v Otevřené).
3. ~~S4a – trám~~ hotovo 2026-11-28; dál S4b–S4d a vikýř (bod 0).
