# BIM-light – stav: střechy a krovy

Plán (schválený návrh uživatele 2026-11-28): **S1** jádro vícerovinné střechy, **S2** nástroj Střecha podle
Arditu, **S3** napojení stěn / podkroví / IFC, **S4** generátor krovu. Zadání: `docs/rozhodnuti-prvky-stavby.md`
sekce 11 (střechy a krovy) a 15 (otvory ve střeše, vikýře).
Krov (S4) je v `docs/STAV-krov.md`.

## Hotovo

### Přesah střechy jen z části skladby a podbití (P1 + P2), 2026-12-01 (návrh `docs/navrh-presah-strechy.md` schválen uživatelem; scéna `?ukazka=presah-strechy`, přesah i v `dum`)

- Vrstva skladby střechy *V přesahu* (`WallLayer.overhang`: auto / pokračuje / končí u stěny), typ střechy
  `overhang` (odsazení hranice, podbití okapu a štítu); příkazy `roofType.setLayerOverhang`,
  `roofType.setOverhang`, dotaz `roof.overhang`; migrace 64 → 65 (výchozí podbití typů z knihovny).
- Jádro `packages/core/src/roof-overhang/` (ořez vrstev svislou rovinou v líci zdi, podbití, zóna pro popis
  skladby); háček v `roof/solids.ts` (`roofSolidsCut`), podbití v `roof/section.ts`. Řez, pohled, 3D,
  popis skladby, IFC (roviny po vrstvách, podbití `IfcCovering` CEILING v `IfcRoof`). Editor typů › Střechy.

### Strop podkroví napojený na střechu, 2026-12-01 (pokyn uživatele, vzor Archicad; scéna `?ukazka=strop-strecha`, dům `dum`)

- Nová funkce desky **Strop** (`slabFunction: 'ceiling'`), výchozí typ **S1 Strop podkroví, krokve s izolací**
  (SDK 13, parozábrana 1, krokve s TI 200 = R1 bez krytiny a podkladu), skupina *Stropy podkroví* v Editoru
  typů, funkce ve výkazu desek „strop podkroví“; migrace 62 → 63 (`slab-roof/library.ts`).
- Uložený vztah `Slab.roofJoin = { roofId, planes }`, příkazy `slab.joinRoof` / `slab.unjoinRoof`, dotaz
  `slab.roofJoins`. UI: Spojit prvky (E) – klik na strop a na střechu v libovolném pořadí (půdorys, řez, 3D);
  info box stropu › *Napojení na střechu* (Napojit / Zrušit napojení).
- Jádro `packages/core/src/slab-roof/`: společné vrstvy odspodu (`layers.ts`), pokos (`joint.ts`), ořez těles
  (`clip.ts`, `solids.ts` – strop i střecha), řez (`section.ts`), zóna skladby nad stropem (`zone.ts`).
  Platí v řezu (izolace a SDK bez čáry, pohledové hrany na pokosu zakryté), 3D, výkazu desek (plocha podhledu,
  objem po pokosu), popisu skladby (nad stropem jen zbylé vrstvy) a IFC (tělesa po vrstvách, Brep).
- Otvor v napojeném stropu (schváleno uživatelem 2026-12-01): ve 3D se vyřízne přes všechny vrstvy
  (`view3d/ceiling-mesh.ts`), v řezu mezera, ve výkazu plocha bez otvorů a objem bez otvoru, v IFC
  `IfcOpeningElement`; ve scéně `strop-strecha` otvor pro půdní schody 1200 × 700.
- Stejný materiál desek a střech stejného stavu je v řezu jedna plocha i při překryvu (31. 12. 2026, `section/joins.ts`).

### Vršek stěny – názvy podlaží, Ke střeše vždy, panel nástroje Stěna, 2026-11-29 (připomínka uživatele; scéna `?ukazka=strecha-podlazi`)

- **Seznam Vršek** (info box stěny i nový oddíl „Výška a úroveň“ v panelu nástroje Stěna): Nepřipojeno
  (pevná výška), skutečné názvy podlaží nad spodkem stěny (a „Nad … (horní úroveň)“ nad nejvyšším
  podlažím), K desce, Ke střeše. Data beze změny (uloženo jako podlaží + N, Archicad Home + N); volby počítá
  jádro `wall-height/top-choices.ts` (`wallTopChoices`), AI je vidí dotazem **`wall.topChoices`**.
- **Ke střeše** je v seznamu vždy, když je nad stěnou střecha – i po odpojení (dřív jen u připojené
  stěny, takže znovu připojit nešlo); výběr = `wall.attachRoof`.
- **Nová stěna:** volba vršku z panelu jde do `wall.create` / `wall.chain` / `wall.rectangle` (`height`);
  K desce / Ke střeše = nový parametr **`attachTop`** (`slab` / `roof`) – připojí se stěny, nad kterými
  deska / střecha je, ostatní mají výšku podlaží nad (`commands/wall/attach-new.ts`). Platí pro stěnu,
  oblouk, obdélník i stěnu z hrany.
- Testy `wall-height/top-choices.test.ts`, AI `ai/scenario-wall-top.test.ts`, e2e `vyska.spec.ts`,
  `strechy-3d-odpojeni.spec.ts` (znovu Ke střeše), `strecha-podlazi.spec.ts` (panel nástroje Stěna).

### Domovské podlaží střechy, 2026-11-29 (připomínka uživatele; scéna `?ukazka=strecha-podlazi`)

- **Příkaz `roof.setStorey`** {roofIds, storeyId, keepElevation?} s Undo (Revit Base Level + Base Offset,
  Archicad Home Story). **Výchozí (druhá připomínka téhož dne):** „Ref. čára nad podlahou podlaží“
  (`refOffset`) zůstane a střecha se přesune s novým podlažím – i s připojenými stěnami a krovem.
  `keepElevation: true` (info box „Při změně zachovat výšku“) = střecha zůstane na místě, odsazení se přepočte.
- **Vazby při zachování výšky:** stěny připojené ke střeše (vazba `roofAttach`, ne souřadnice) mají vršek beze změny; krov
  generátoru drží výšku kleštin (zadanou nad podlažím střechy se posune o rozdíl podlaží), trámy se
  přegenerují a patří novému podlaží; ruční trámy „pod krokvemi“ sledují rovinu jako dřív. **Oprava, kterou
  test chytil:** pozednice generátoru hledala štíty (konec o vnitřní líc) jen mezi stěnami podlaží střechy –
  po přesunu střechy do podkroví by pozednice přejela štít. Nově rozhoduje jen výška stěny
  (`plateEnd` se `storeyId` null, `wall-roof/plate-ends.ts`). Kóty a výškové kóty střechu neodkazují,
  popisy skladby patří řezu – nic se nepřesouvá. Půdorys kreslí střechu v novém podlaží (jako dřív jen
  v domovském), řez a 3D jsou beze změny (stejná absolutní geometrie).
- Střechu ve skupině nejde přesunout samotnou (chyba s důvodem). Dotaz `roof.list` vrací i `storeyName`.
- **Info box střechy › Geometrie:** „Domovské podlaží“ (seznam podlaží) a „Při změně zachovat výšku“.
- Testy `commands/roof/storey.test.ts`, AI `ai/scenario-roof-storey.test.ts`, e2e `strecha-podlazi.spec.ts`.

### Střecha ve 3D, pozednice na koruně zdi, odpojení vršku, 2026-11-28 (hlášení uživatele; scéna `?ukazka=strechy-pozednice`)

- **„Ve 3D nejsou vidět střechy“:** scéna `krov-generator` měla ve 3D pohledu záměrně vypnutou vrstvu
  Střechy – zapnuto. Skrytou střechu má dál jen `krov-skryti` (ukazuje skrývání). Test hlídá všechny
  ukázky (`samples/roof-3d-sample.test.ts`), e2e `strechy-3d-odpojeni.spec.ts` kontroluje střechu ve 3D
  scén `strechy-pozednice`, `krov`, `krov-generator`, `krov-spojit`, `dum`, `strechy-s3`, `strechy-typy-rez`.
- **„Horní vazba není připojena, a stěna je pořád u střechy“:** volba Vršek v info boxu stěny nevěděla
  o vazbě na střechu (ukazovala „Nespojeno“). Teď ukazuje **„Ke střeše“** a jiná volba (Nespojeno,
  Podlaží + N, Vršek k desce) stěnu od střechy odpojí v jednom kroku – `wall.setHeight` / `wall.attachTop`
  s `detachRoof: true`. Tlačítko „Odpojit od střechy“ fungovalo; e2e ho teď hlídá i ve 3D a v řezu
  (háček `__bim3d.topOf`).
- **Pozednice ve stěně:** stěna připojená ke střeše se zastaví i o **vodorovné trámy, které na ní leží**
  (`wall-roof/beam-stops.ts`, Archicad „oříznout k prvku“): trám podél přímé stěny (odchylka do 15°,
  vaznice) i trám napříč (kleština nad příčkou) ji zastaví na svém spodním líci jen v šířce trámu, vedle něj
  jde zeď k šikmině. Pod **pozednicí** končí nosná vrstva rovně v celé šířce a vrstvy vně jdou pod bednění (uživatel
  1. 1. 2027 „Ano, u všech“, [návrh](navrh-podkrovi-detaily.md) 1; nahrazuje DP-16 z 22. 12. 2026). Platí pro generovaný i ruční krov, ve všech výstupech (půdorys, řez, pohled,
  3D, výkazy, IFC – jedny hranoly `roofPrisms`). Scény `krov`, `krov-generator`, `krov-spojit`, `dum`:
  okapové zdi končí pod pozednicí, štíty jdou pod střechu.
- Testy `wall-roof/beam-stop.test.ts`, AI scénář `ai/scenario-roof-wallplate.test.ts`.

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

- **Odskok a mezištít (2026-12-24, body 10 a 11 revize):** štítek mezi rovinami různého sklonu je štít jako každý
  jiný, stěnu pod něj kreslí uživatel; závětrnou lištu má jen vyšší strana a dosednutí přesahu není úžlabí.
- **Přesah nízko nad sousední nižší střechou (2026-12-28, R2812-4, rozhodl koordinátor):** okap zůstává, kde ho
  architekt zadal, nic se neposouvá. Přesah štítu domu s odskokem se ořízne zdola o krytinu sousední roviny
  (`roof/overlap-cut.ts`: 3D, řez, IFC). Kde by po oříznutí zbyl klín tenčí než krytina, přesah tam skončí; stejně
  při stejných sklonech.
- **Hrany oříznutého přesahu (2026-12-29, R2812-7, zadal koordinátor):** podbití, závětrná lišta, okapnice, čelní
  prkno a žlab končí s přesahem, stejně v půdorysu, řezu, 3D, IFC i výkazu (délky, plocha přesahu, podbití).
  Rozhodl Code: podbití a prkno štítu, které by ležely v sousední krytině, se zkrátí zdola jako vrstvy skladby;
  celé pod ní nejsou.
- **Přesah střechy (2026-12-01, P1 + P2; otázky 1–4 návrhu bez odpovědi – výchozí řešení):**
  1. Hranice přesahu = svislá rovina nad referenční čárou hrany (vnější líc zdi; u střechy *podle obrysu
     budovy* je to líc nosného zdiva pod zateplením) s volitelným odsazením typu (+ ven).
  2. Podbití výchozí rovnoběžně s krokvemi, okap volitelně vodorovně (horní líc ve výšce okapu referenční
     roviny); podbití štítu vždy rovnoběžně. Výchozí podbití typů z knihovny zrušeno na pokyn uživatele
     (fronta-pripominek PR1209-2, 2026-12-10: „vrstva navíc, ve skladbě není“) – nový typ podbití nemá,
     zapnuté má výchozí Dřevo 20 mm.
  3. Vrstva „krokve s TI“ (nosná) končí u stěny, krokve v přesahu ukáže krov. Výchozí *auto*: nad poslední
     nosnou vrstvou pokračuje, nosná a pod ní končí; skladba bez nosné vrstvy se neořezává.
  4. Štít má stejné vrstvy v přesahu jako okap (jedna volba u vrstvy). Roh přesahu patří podbití okapu.
  5. Ořez platí pro výstupy (řez, 3D, IFC, popis skladby); geometrie rovin, napojení stěn ke střeše a půdorys
     střechy berou celé vrstvy. Zakrývání v pohledu za řezem bere obálku střechy (přesah uzavírá podbití).
  6. Střecha napojená na jinou (vikýř, i odpojený) má přesah po zónách na všech hranách kromě napojené (31. 12.).
  7. Úžlabí (vnitřní roh obrysu) se jako hranice přesahu nebere; v konvexních rozích valby hranici dělají
     obě sousední zdi.
- **P3 přesahu – výkaz střech, klempíř, čelní prkno a žlab (2026-12-17, zadání koordinátora; přepínač
  `strechy-p3`, scéna `?ukazka=strechy-p3`).** Praxe: Revit vykazuje šikmou plochu střechy, Fascia / Gutter
  jsou profily tažené po hraně s délkou; Archicad plochy rovin; české systémy žlabů Ø 100 / 125 / 150 (svod
  75 / 87 / 100), háky na čelní prkno nebo krokve, čelní prkno 24–32 × 150–250. Akceptační list:
  1. Výkaz zdroj *Roviny střech* (předvolba „Výkaz střech“): řádek = rovina, plochy šikmé v referenční
     rovině (spodní líc krokví) = půdorys / cos sklonu; sedlová 10 × 6 m, 40°, přesah 500 → rovina 50,26 m²,
     nad stavbou 39,16, přesah 11,10; podbití okapu a štítu roviny v m² (spodní líc podbití).
  2. Součet rovin valbové střechy se stejným sklonem = půdorys obrysu okapu / cos sklonu.
  3. Výkaz zdroj *Hrany střech* (předvolba „Klempířské prvky“, součty podle druhu): sedlová 10 × 6, přesah
     500 → hřeben 11,0 m, okap 2 × 11,0 m, štít 4 × 3,5 / cos 40° = 4,57 m; prvek klempíře podle druhu
     (žlab / okapnice, závětrná lišta, hřebenáč, nárožní lišta, úžlabní plech).
  4. Valba má nároží, L-střecha úžlabí; délky jsou 3D délky hran v referenční rovině.
  5. Typ střechy *čelní prkno* (materiál, tloušťka, výška; okap, okap + štít) a *žlab* (půlkruhový /
     hranatý, Ø 100 / 125 / 150, materiál): 3D, řez, půdorys, IFC. Bez
     nastavení se nic nového nekreslí.
  6. Žlab sousedních okapů valby se v rohu potká na pokos (konec = začátek, bez mezery).
  7. AI: příkaz `roofType.setEdgeProfiles`, dotaz `roof.edges` (hrany s délkou, prvkem, profily); krok scénáře.
  Rozhodl Code: prkno svislé, vnitřní líc ve svislé rovině čela (hrana referenční roviny), spodní hrana
  o tloušťku podbití pod spodním lícem krokví; žlab plech 1 mm vně prkna (bez prkna u čela), horní okraj
  ve výšce horního líce krokví (nosné vrstvy) na čele – voda z krytiny do žlabu padá; hranatý hloubka
  0,7 × šířka; výchozí prkno Dřevo 24 × 200 na okapy, žlab plech půlkruhový 125. Půdorys bez nové položky
  grafiky: obrys profilů položkami hran střechy (nad rovinou řezu čárkovaně). Předvolby výkazů nejsou ve výchozím
  projektu, dokud přepínač neschválíš (v okně výkazů přibudou zdroje). Pole v editoru typů dělá session
  editorů (souběh) – zatím příkaz a AI. Prvky klempíře: Okapnice / žlab „Žlab půlkruhový 125“, Závětrná
  lišta, Hřebenáč, Nárožní hřebenáč, Úžlabní plech; háky, kotlíky a svody nemodeluji (svody
  v Otevřené). IFC: žlab `IfcPipeSegment` GUTTER, prkno `IfcCovering` CLADDING, obojí část `IfcRoof`.
- **Krokve v přesahu P4 (2026-12-10, fronta PR1209-2):** auto „jen krokve“ má jen nosná vrstva kategorie
  Dřevo nebo Izolace (krokve s TI), nad kterou je další vrstva; jinak nosná končí jako dřív a jednovrstvá
  skladba se neořezává. Materiál pásu = materiál vrstvy, Dřevo projektu jen u vrstvy kategorie Izolace.
- **Vrstvy „končí u stěny“ nad stěnou (2026-12-10, fronta PR1209-3; uživatel: „minimálně by měl sádrokarton
  skončit u stěny a dále nepokračovat“, napojení jinak podle nastavení):** stěna připojená vrškem ke střeše,
  přímá a rovnoběžná s hranou obrysu, s referenční čárou hrany v tloušťce nebo u vnějšího líce (do 50 mm).
  Vrstvy pod první vrstvou, která jde do přesahu (SDK, parozábrana), nad ní končí na jejím vnitřním líci a
  vršek stěny dojde ke spodní ploše té první vrstvy (uživatel 2026-12-10: „nosná část stěny ani izolace
  nenavazují přímo na nosnou část střechy“; Archicad oříznutí střechou, Revit Attach Top) – mezera po SDK
  nevznikne. Odsazení vršku stěny je přídavek, výchozí 0. Víc stěn pod jednou hranou: u nejtenčí. Oblouková
  stěna a vikýř zatím ne. Editor typu: sekce „Přesah a podbití“ hned pod skladbou, s volbou krokví v přesahu.

- **Strop podkroví a napojení na střechu (2026-12-01) – potvrzeno uživatelem 2026-12-01** („napojení stropu
  na střechu funguje, jak má“):
  1. IFC: strop podkroví = `IfcSlab` FLOOR (nosná vodorovná konstrukce z krokví / trámů), ne `IfcCovering`
     CEILING (to je podhled bez nosné funkce).
  2. Společné vrstvy = vrstvy stropu a střechy **odspodu**, dokud mají stejný materiál (nebo materiál stejného
     jména). Bez společných vrstev se strop jen ořízne ke spodnímu líci střechy (Archicad Trim to Roof).
  3. Spoj = **pokos**: rovina přes vnitřní kout (spodní líc stropu × spodní líc střechy) a vnější kout (horní líc
     společných vrstev stropu × střechy). Při stejných tloušťkách je to osa úhlu a každá vrstva se lomí
     plynule. Vrstvy stropu nad společnými se navíc oříznou horním lícem společných vrstev střechy.
  4. Prodloužení: vrcholy obrysu stropu nejdál po spádu napojené roviny se posunou za okap, pokos pak strop
     ořízne. V půdorysu se kreslí nakreslený (editovatelný) obrys; prodloužení je v řezu, 3D, výkazu a IFC.
     Od 31. 12. 2026 jen po líc stěny procházející výškou stropu, po sousední strop a po obrys střechy
     (`slab-roof/extent.ts`); otvor ve stropu platí i pro prodlouženou část.
  5. Výchozí roviny = šikmé roviny, nad kterými strop leží (sedlová obě, valbová čtyři). Zúžení skladby platí
     od 31. 12. 2026 jen v půdorysu stropu (`roof-clip.ts`); hlava příčky mezi dvěma stropy se bere jako strop.
  6. Výchozí horní hrana nového stropu = výška podlaží (Revit Ceiling: odsazení od podlaží).
  7. Výkaz: plocha napojeného stropu = spodní líc (podhled), objem = vrstvy po pokosu. Priority spojování
     (kontrola „izolace nad nosnou vrstvou“) strop podkroví nekontrolují – má skladbu střechy.
  8. IFC: rovina střechy zúžená stropem a napojený strop = `IfcFacetedBrep` po vrstvách; skladba typu zůstává
     `IfcMaterialLayerSet` (zóny jsou v geometrii vrstev).

- **Domovské podlaží (2026-11-29, přepsáno podle druhé připomínky uživatele):** výchozí je posun s podlažím
  – odsazení zůstane (Revit Base Level + Base Offset, jako přesun prvku na jiné podlaží); „Při změně
  zachovat výšku“ (Archicad) střechu nechá na místě a přepočte odsazení (v info boxu se nepamatuje, vždy
  začne nezaškrtnutá). Kleštiny krovu se chovají stejně jako střecha. Střecha ve skupině se samostatně nepřesouvá (Revit to mimo úpravu skupiny také nedovolí).
  Pozednice generátoru končí o štít z kteréhokoli podlaží, když ho výškou protíná.

- **Pozednice a vršek stěny (2026-11-28):** zarážkou je každý vodorovný trám, jehož půdorys zasahuje do
  připojené stěny a spodní líc je nad spodkem stěny a pod vrškem, který by stěna jinak měla. Trám
  ořízne jen svou šířku (od 2026-12-22 i podél stěny). Šikmé a svislé trámy (krokve, sloupky)
  stěnu neořezávají. Ořez je jen u stěn připojených ke střeše (stěna bez vazby má vršek podle výšky).
- **Volba Vršek (2026-11-28, upraveno 2026-11-29):** jedna volba pro všechny vazby vršku – Nepřipojeno
  (pevná výška) / názvy podlaží / K desce / Ke střeše (Archicad); jiná volba u stěny připojené ke střeše
  vazbu zruší. Podlaží jen nad spodkem stěny (aktuální vazba vždy). Ke střeše, když je nad stěnou střecha:
  z více střech ta nad větší částí stěny, pak nižší (dosavadní pravidlo `roofAboveWall`; Revit by připojil
  ke všem vybraným – vazba na víc střech je v Otevřených). Nová stěna: K desce / Ke střeše se připojí po
  nakreslení jen tam, kde nad ní deska / střecha je; jinde má vršek v úrovni podlaží nad.

- **Typy střech a výběr v řezu (2026-11-28):** vrstvy střechy v editoru shora dolů jako u desek, „+ vrstva“
  přidá navrch (pod krytinu jde šipkou). Změna tloušťky nechá referenční rovinu (spodní líc krokví) i ref.
  čáru na místě – vrstvy pod nosnou rostou dolů, nad ní nahoru (Archicad). Nový typ jen Duplikovat (jako
  desky). Seznam typů bez dělení do skupin (zatím jen šikmé střechy). Úchop střechy v řezu jen jeden:
  ref. čára u levého okraje střechy na výkrese (okap s přesahem); tažení posune celou střechu. Střecha
  nemá ve filtru výběru vlastní vypínač – vybírá se vždy.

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

- Napojený strop: strop jen na jednu střechu.

- Změna domovského podlaží zatím jen u střechy; desky, trámy, stěny a místnosti ji nemají (stejný nedostatek –
  řešit obecně jako `element.setStorey` se stejnou volbou zachovat výšku / odsazení).

- Pozednice: zarážka bere trám jako celek (vodorovný kvádr). Ruční „oříznout k prvku“
  pro jiné prvky (deska, jiná stěna) zatím není.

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

- **Přesah střechy:** P1 + P2 hotovo 2026-12-01; dál P3 (výkaz střech s plochami po zónách a podbitím,
  čelní prkno a žlab jako profil po hraně) a přesah vikýře.

0. **Krov (S4b–S4d) a vikýř:** plán v `docs/STAV-krov.md` → Další krok.
1. **S2 – zbytky:** mansarda, vložení / smazání bodu obrysu, vazba na stěny (Otevřené).
2. ~~S3 – napojení~~ hotovo 2026-11-28 (zbytky v Otevřené).
3. ~~S4a – trám~~ hotovo 2026-11-28; dál S4b–S4d a vikýř (bod 0).

## Rozhodl Code (ukázka dům s podkrovím 2026-12-22, k potvrzení)

1. Popis střešního okna jde posunout myší i příkazem `opening.setTagOffset` a kreslí se nad stěnami (DP-14).

## Rozhodl Code (nálezy z praxe 2026-12-30, k potvrzení)

1. **Smazání, přesun nebo změna funkce vrstvy krytinu nepohne.** Stane-li se nosnou jiná vrstva, posune se ref. čára.
   Vikýř s vlastní výškou čela se tím neposouvá.
2. **Zesílení nosné vrstvy zvedá krytinu dál** (Revit i Archicad); program řekne o kolik a jak ji vrátit čárou.

## Rozhodl Code (příčka a zeď u stropu podkroví 2026-12-31, k potvrzení)

1. Příčka vyřízne strop jen do své výšky, vata nad ní pokračuje v celku. Rozhoduje pořadí spojování materiálů.
2. Platí jen pro funkci *Strop podkroví*. Desku s funkcí *Nosná* stěna přeruší celou a kaslík se jí nedrží.
3. Příčka v šikmině střechu nevyřízne, musí se ke střeše připojit.
4. **Zeď na kraji stropu (2026-12-31):** zeď připojená ke střeše, vedle které strop aspoň z jedné strany není, má nad
   sebou celou skladbu střechy v celé tloušťce, i v rohu dvou zdí. Totéž platí nad otvorem ve stropu, kolem kterého jdou
   ke střeše zdi aspoň ze dvou stran (schodiště). Příčka uprostřed jednoho stropu jde dál až k vrstvám nad ním.
