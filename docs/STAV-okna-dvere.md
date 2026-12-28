# Stav – okna a dveře (etapa 4)

Zadání: `docs/katalog-okna-dvere.md` (rozhodnutí a fáze), rozbor jiných programů `docs/okna-dvere-rozbor.md`.
Scéna `?ukazka=okna-dvere` (i s `&3d`); nástroje Okno (Shift+O) a Dveře (Shift+D).

## Hotovo

### F1 jádro (2026-11-29)

- Okno / dveře = výplň otvoru `opening.fill` = { typ, strana otvírání, zrcadlení }; typy `model.windowTypes`
  (IfcWindowType / IfcDoorType, značka O1 / D1, kopie šablony s odkazem `library` – základ 21). Migrace 51 → 52
  (prázdné typy + Výpis oken a dveří).
- Mřížka polí `panel-grid/` (základ 18 – nezná okno): strom dělení sloupce / řady, velikosti mm nebo zbytek,
  šířka sloupku (jako rám / 0 = štulp), pole s otevíráním (11 druhů ČSN EN 12519), závěsy, výplň; rozložení,
  dělení, sloučení, zrcadlení, popis textem.
- Šablony (`window/templates.ts`): 9 oken (jednokřídlé, dvoukřídlé se sloupkem, se štulpem, trojdílné
  s nadsvětlíkem, pevné, francouzské se zábradlím, půlkruhové, kulaté, šikmé) a 8 dveří (balkonové, HS portál,
  jednokřídlé plné, prosklené, s nadsvětlíkem, s bočním světlíkem, dvoukřídlé, posuvné, vchodové).
- Tvar (rovný, půlkruh, segment, šikmý, kruh), osazení v tloušťce (střed / vnější líc / líc jádra / vnitřní
  líc + odsazení), ostění vně a uvnitř (rovné / zalomené / šikmé, vlevo / vpravo / nahoře), parapety, práh,
  zábradlí, vlastnosti Pset.
- Výřez ve stěně podle tvaru a ostění: půdorys (`window/plan-gaps.ts` – vrstvy se přeruší a vrátí se ozuby
  a klíny), 3D a řez (`opening/cutters.ts` – svislé hranoly po pásech, oblouk a šikmé nadpraží schodovitě).
- Příkazy `window.place`, `opening.setFill / removeFill / flipFill`, `windowType.create / update / duplicate /
  delete / splitPanel / mergePanel / setPanel / setSplit / setGrid / resetGrid / copyGrid`; rozměr instance
  určuje typ (`opening.update` šířku okna odmítne). Dotazy `window.list`, `windowType.list` (i pole s cestami),
  `windowTemplate.list`; `opening.list` vrací `fill`. Výkaz zdroj `windows` (od 2026-12-26 i `doors`, bod 57).
  AI scénář `ai/scenario-windows.test.ts`.

### F2 kresba (2026-11-29)

- Půdorys (`window/plan-draw.ts`, `plan-marks.ts`) ve třech podrobnostech, pera a barva z funkce grafiky
  otvoru: rám, sloupky, sklo, profily křídel (jemná), parapety, dveřní křídlo s obloukem otvírání do strany
  otvírání, posuvné křídlo se šipkou, zábradlí, popis (značka, š/v, P parapet) od střední podrobnosti.
  Okno mimo rovinu řezu zůstává čárkovaným obrysem otvoru.
- 3D (`window/solids.ts`, sandbox `view3d/fill-solids-3d.ts`): rám, sloupky, křídla, průhledné sklo, dveřní
  křídlo, parapety, práh, zábradlí; klik ve 3D vybere okno (otvor).
- Pohled / řez (`window/section-proj.ts`): okno natočené k pohledu = pohledové plochy rámu, křídel a skla;
  otvor ve fasádě má tvar okna (oblouk, kruh).

### F3 rozhraní (2026-11-29)

- Nástroje **Okno (Shift+O)** a **Dveře (Shift+D)** v paletě: info box = typ projektu nebo šablona z knihovny,
  zrcadlení (mezerník), stav. Klik na stěnu vloží okno se středem pod kurzorem (přichytávání jako Otvor, Alt
  vypne), strana otvírání = strana stěny pod kurzorem; šablona se prvním vložením zkopíruje jako typ O1 / D1.
- **Info box vybraného okna** s přepínačem Instance / Typ: instance = typ, parapet, otvírání na druhou stranu,
  levé ↔ pravé, stav, jen otvor; typ = Duplikovat, Vybrat instance, Smazat typ, rozměry, členění textem
  + Upravit graficky, tvar, rám, osazení, ostění vně / uvnitř, parapety, zábradlí / křídlo a práh, Pset –
  pole z popisu parametrů windowType.update (základ 15b).
- **Editor okna / dveří** (dvojklik na okno, Ctrl+T, „Upravit…“): lišta Výběr / Sloupek / Příčka, Zvenku /
  Zevnitř, Pohled / 3D, Hotovo; pohled s kótami a značkami otvírání ČSN (zvenku čárkovaně), klik do pole
  vybere / rozdělí; **3D náhled** (otáčení tažením, kolečko) okna v kusu stěny; panel rám a křídlo, vybrané
  pole (otevírání, závěsy, výplň, dělení, velikosti dílů, šířka sloupku), otvor a tvar, Zrušit členění,
  Převzít členění. Esc / Hotovo zavře, Ctrl+Z vrátí.
- **Editor typů → Okna a dveře**: seznam typů, Nový ze šablony, náhled pohledu, parametry, Upravit graficky.
- Okno ve 3D okně jde vybrat klikem. E2E `okna-dvere.spec.ts`.

### F4 výstupy (2026-11-29)

- **Výpis oken a dveří** (od 2026-12-26 dva výpisy, bod 57): značka, druh, typ, počet, otvor a rám š × v,
  parapet, otevírání, L / P, materiál; seskupený podle značky (Obsah → Výkazy).
- **IFC** (`packages/ifc/src/window.ts`, `window-enums.ts`): IfcWindow / IfcDoor (Tag = značka, OverallWidth /
  Height, PartitioningType / OperationType), IfcRelFillsElement k IfcOpeningElement, IfcWindowType /
  IfcDoorType, IfcWindowLiningProperties / IfcDoorLiningProperties, IfcWindowPanelProperties (otevírání po
  polích), Pset_WindowCommon / Pset_DoorCommon (Reference, Status, FireRating, AcousticRating,
  SecurityRating, ThermalTransmittance, IsExternal); tělo IfcTriangulatedFaceSet z 3D jádra. Test web-ifc.
- **Ukázkový dům** (`samples/house-windows.ts`): okna O1 (1500 × 1500 dvoukřídlé, 1.NP i 2.NP), O2 (1200 × 1500),
  O3 francouzské okno 2400 × 2200 se zábradlím ve 2.NP, dveře D1 vchodové, D2 vnitřní, D3 průchod; bourané
  okno a nika zůstaly prázdné.

### Kování (doplněk uživatele 2026-11-29)

- Data (F1): parametr typu `hardware` (`window/hardware.ts`) – klika / madlo (okenní klika, klika–klika,
  klika–koule, madlo, posuvné madlo, mušle, bez), rozeta / štít, zámek (obyčejný, vložka FAB, WC, bez),
  počet závěsů, výška kliky (dveře 1050), samozavírač, mikroventilace, dětská pojistka, výrobek; výchozí
  podle šablony; příkaz `windowType.update` (hardware), dotaz `windowType.list` (hardware, hardwareText);
  migrace 52 → 53 (kování ke stávajícím typům, sloupec Kování ve výpisu).
- 3D (F2, `window/hardware-solids.ts`): klika s rozetou / štítem, koule, madlo, posuvné madlo, mušle –
  ve 3D okně jen v jemné podrobnosti stylu, v náhledu editoru vždy. Klika vždy proti závěsům pole.
- Rozhraní (F3): info box Typ › Kování (všechna pole), editor okna sekce Kování (klika, výška, souhrn).
- Výpis (F4): sloupec Kování (text „klika–klika, rozeta, vložka FAB, 2 závěsy…“).

### Připomínky uživatele 2026-11-30 (body 2–4), scéna `?ukazka=okna-oblouk`

- **Otvor v obloukové stěně bez zubů** (základ 23): výřez okna s ostěním se do půdorysu převádí po krátkých
  úsecích oblouku (`opening/jamb-map.ts` – `jambRing`, `window/place.ts` – `planRing`), dřív jen po rozích =
  tětiva přes celou šířku a ve stěně zůstaly klíny. Ostění **radiálně** (výchozí) nebo **rovnoběžně s osou**
  otvoru – nová volba otvoru `jambs` (`opening.update`, info box „Ostění v oblouku“, `opening.list`); platí pro
  výřez ve 3D, řez, půdorys, hrany otvoru pro kóty. Tělo okna je v oblouku **rovné na tětivě** (Archicad,
  `bodyPoint`) – v hloubce rámu blíž středu oblouku, aby rám nezajel do ostění.
- **Hladký oblouk okna ve 3D** (`window/cut-3d.ts`): stěna se vyřízne obdélníkem opsaným tvaru a kouty mezi
  obdélníkem a obloukem / kruhem / šikmým nadpražím se vrátí jako výplně z materiálu vrstev stěny – líc je
  přesná křivka, ne schody po 12 pásech; hrany opsaného obdélníku se ve 3D skryjí (maska hran). Řez a půdorys
  zůstávají na pásech (Rozhodl Code 6 upraven).
- **Vybrané okno / dveře ve 3D** se zbarví barvou výběru celé (rám, křídla, sklo, kování) – 3D okno dřív
  zvýrazňovalo jen stěny, desky, střechy a trámy (`view3d/selection-3d.ts`).
- **Nadpis vlastností Okno / Dveře / Nika / Otvor** podle výplně (`opening/name.ts`, víc stejných = množné
  číslo, smíšené = Otvory) – info box, panel otvoru, nabídka pravého tlačítka, stavový řádek (Tab), karta při
  najetí, dotaz `opening.list` (`name`). Info box nově má nadpis i pro desky a otvory v deskách.
- **Značka okna dosedá na ostění** (bod 1 A, B): rám se kreslí přímo na ostění bez připojovací spáry
  (půdorys ve všech podrobnostech, pohled / řez, 3D); omítka ostění zahne jen k líci rámu (dřív do
  poloviny těla stěny, rám pak na jedné straně zajel do omítky a jinde nechal mezeru); v obloukové stěně
  leží boky rámu přesně na ostění. Test `window/plan-fit.test.ts`.
- **Editor okna – tlačítko Hotovo** čitelné (modré s bílým písmem jako Pohled; obecný styl tlačítek panelu
  ho přebíjel na bílé písmo na světlém podkladu).
- **Parapet na spodním ostění** (připomínka 2026-11-30): vnitřní deska i vnější plech leží na horním líci
  zdiva pod oknem (spodek = dno otvoru), dřív byly zapuštěné do zdi. Stejně v 3D, půdorysu i pohledu (pohled
  nově kreslí parapet na své straně); test `window/sill-edges.test.ts`.
- **Oblouk ve 3D bez čar mezi dílky**: rám a křídlo jsou jedno uzavřené těleso (`window/solid-geom.ts`), hrany
  jen obrys a skutečné rohy (zlom nad 25°); dílky oblouku hranu nedostanou. Zakřivené plochy (okna, obloukové
  stěny, ostění) jsou hladce stínované (`view3d/normals.ts`, ostrý zlom nad 25° zůstane).

- **Tvar parapetu v obloukové stěně** (připomínka 2026-11-30): vnitřní i vnější zvlášť *podle stěny*
  (přední i zadní hrana soustředné s obloukem, stejný přesah, boky radiálně) nebo *rovný* (přímý podél rámu,
  přesah od líce v nejvzdálenějším bodě – nikde nezajede do stěny). Údaj instance `fill.sillShape`, příkaz
  `opening.setSillShape`, vrací `window.list` a `opening.list` (jen u oblouku), info box okna „Vnitřní /
  Vnější parapet“ (jen u oblouku). Jeden obrys v jádře (`window/sill.ts`) pro půdorys, 3D, pohled i IFC
  (IFC bere tělesa z jádra). Bez migrace (chybí = podle stěny). Nápověda `docs/napoveda/prvky/okna-dvere.md`.

- **Směr otevírání a kování v pohledech, kování v půdorysu, řízené stylem** (pokyn uživatele 2026-11-30):
  podprvky kresby jsou data – katalog `style/parts.ts` (oblouk dveří a kování v půdorysu, směr otevírání
  a kování v pohledu, parapety, popis okna), styl je má v `parts`, pohled i řez je může místně upravit
  (`local.parts` = „upraveno“, Uložit jako styl je převezme). Pohled / fasáda / řez: značka otevírání ČSN
  (plně k pozorovateli, čárkovaně od něj; od bodu 43 ve Studii všechny značky) a kování ve 3 podrobnostech
  (`window/view-marks.ts`, se zakrytím jako pohledové hrany); půdorys: kování u křídla
  (`window/plan-hardware.ts`). Příkazy `style.create`, `style.setParts`, `view.setParts`, dotaz `style.parts`
  (katalog s popisem a stavem pro AI), panel Vrstvy → „Okna a dveře“ (generovaný z katalogu). AI scénář
  `ai/scenario-style-parts.test.ts`, scéna `okna-otevirani`, nápověda Okna a dveře. Další prvky (stěny,
  desky, krov…) se přidají řádkem do katalogu.

- **Opravy 2026-11-30:** 3D náhled v editoru okna se otáčí jako hlavní 3D okno (tažení doprava = objekt
  doprava; `dragOrbit`, test `preview-scene.test.ts`); „Upravit v editoru“ po výběru ve 3D otevře editor
  hned – plovoucí dialogy (editor okna, editor typů, krov, priority, skupiny, měřítko) jsou v kořeni
  aplikace (`ui/FloatingDialogs.tsx`), dřív jen v aktivním okně půdorysu / řezu (e2e `okna-3d-editor`).
### Kótování oken a dveří podle ČSN 01 3420 (pokyn uživatele 2026-11-30), scéna `?ukazka=koty-oken`

- Kóta šířky otvoru (oba odkazy = počátek a konec téhož otvoru) má nad čarou šířku, pod ní výšku otvoru;
  v závorce parapet – „1 980 (850)“, dveře jen šířku (oprava podle vzoru uživatele 2026-11-30, `dimension/opening-text.ts`). Platí pro
  Okótovat celou stěnu, ruční kótu k hranám otvoru i nový příkaz **Okótovat otvory** (`dimension.openings`:
  vybrané otvory nebo řetěz stěny líc – otvory a pilíře – líc); u oblouku po oblouku; posun čísla posune
  i text pod čarou (`text-shift.ts`). Čísla všech kót s mezerou tisíců („2 200“, `formatDimension`). U polodrážky kóta měří nejužší místo (`window/narrow.ts`).
- Výškové kóty parapetu a nadpraží v řezu a pohledu: odkaz `{ kind: 'opening', openingId, edge: sill | head }`,
  praporek vázaný na otvor (uložené `at` = posun od osy otvoru), cíle nástroje Výšková kóta, příkaz
  `levelDim.openings`; smazání otvoru smaže jeho výškové kóty; info box „parapet – Okno O1“.
- Co se ukazuje = položky katalogu kresby stylu (`style/parts.ts`, skupina „Kóty oken a dveří“:
  `dimension.openingHeight`, `…Sill`, `…Levels`) – panel Vrstvy, `style.setParts`, `view.setParts`;
  Studie jen výška, Projekt vše; bez migrace (chybí = podle podrobnosti). Dotaz `dimension.list` vrací
  `openingId` a `below` (řádky pod čarou podle stylu pohledu), `levelDim.list` polohu po výkrese.
- Ukázkový dům: výška (parapet) v kótách celé stěny 1.NP, Okótovat otvory ve 2.NP, výškové kóty otvorů v Řezu A
  a v pohledech. AI scénář `ai/scenario-opening-dims.test.ts`, nápověda `docs/napoveda/anotace/koty-oken.md`.
- Položky kót jsou ve společném katalogu kresby (session okna-pripominky), druhý mechanismus nevznikl.

- **Popisky oken a dveří, zateplení přes rám** (pokyn uživatele 2026-11-30, vzory uživatele): okno – kroužek
  s označením O01, O02… (přidělí se při vložení podle pořadí, nejmenší volné; `opening.setTag` s kontrolou
  duplicit, `opening.renumberTags`), odkazová čára do okna, kroužek jde táhnout (`opening.setTagOffset`, jde
  s oknem); dveře – čára středem otvoru, nad ní šířka dveří, pod ní výška otvoru (`window/plan-tags.ts`).
  Položky stylu „Popiska okna“, „Popiska dveří“, „Označení dveří“ (nahradily „Popis okna“). Vnější
  zateplení se u oken přetáhne přes rám (výchozí 30 mm, typ `insulationOverlap`, instance
  `opening.setInsulationOverlap`, info box) v půdorysu, řezu i 3D (`opening/insulation-overlap.ts`,
  `overlap-cuts.ts`). `window.list` vrací `tag` a `insulationOverlap`. Šablony vnitřních dveří mají výšku
  otvoru 1970. Scéna `okna-popisky`, AI scénář `scenario-window-tags.test.ts`.

### Půdorysné značky oken podle vzoru uživatele (2026-12-10), scéna `?ukazka=okna-znacky`, náhled `nahledy/okna-znacky`

Vzor uživatele (PDF, do repa se nekopíruje): půdorys oken ve stěně se zateplením, měřítko 1 : 20 – okno
neotvíravé (rám a sklo), jednokřídlé a dvoukřídlé bez sloupku (štulp). Rám čtverec 50 × 50 mm u líce
ostění, křídlo posunuté o půl hloubky rámu dovnitř a pod rám, sklo v ose křídla, otevírání čárkovaně
(„V“ od závěsu), klička u volného okraje aktivního křídla, parapety od líce rámu, zateplení přes rám
a varianta bez rámu (stěna přes celý rám).

Akceptační list (testy `window/plan-symbol.test.ts`, `ai/scenario-windows.test.ts`):

1. Okno neotvíravé: rám (dva čtverce 50 × 50) a sklo v ose rámu, bez křídla, kliky a čárkování.
2. Jednokřídlé: křídlo posunuté dovnitř a pod rám, sklo v křídle, klička u volného okraje, čárkované „V“
   od závěsu; zrcadlení přehodí závěs i kličku.
3. Dvoukřídlé se štulpem: křídla se potkají ve středu bez sloupku, klička jen na aktivním (pravém zevnitř)
   křídle; se sloupkem je mezi křídly sloupek. Střed štulpu podle rozměrů polí (i nesouměrně).
4. Parapety (vnější i vnitřní) začínají u líce rámu a přesahují líc stěny; obrys od líce.
5. Zateplení přes rám (výchozí 30 mm) dál platí; bezrámové okno ho nemá.
6. Bezrámové okno (typ `frameless`): ostění zalomené o šířku rámu, rám schovaný ve stěně.
7. Výběr okna v půdorysu: dvě oboustranné šipky – před vnějším lícem vně / uvnitř, za vnitřním lícem levé /
   pravé; obě = `opening.flipFill` (`side` / `hand`), Ctrl+Z vrátí.
8. Editor typu: dvoukřídlé bez sloupku (nástroj Štulp, Rozdělit štulpem, Spoj křídel sloupek / štulp),
   sekce Ve stěně (bezrámové, zateplení, parapety) a náhled půdorysné značky, který se mění s nastavením.

Hotovo: `window/plan-symbol.ts` (značka), `window/plan-preview.ts` (náhled pro editor), položky kresby
`window.planSash` (křídla – Studie ne, Projekt ano) a `window.planOpening` (čárkované otevírání), rám
šablon oken 50 × 50 (dveře beze změny), `windowType.splitPanel` › `bar: 0`, `windowType.update` › `frameless`
(dotaz `windowType.list`), šipky v nástroji Výběr (`interaction/tools/select/window-flip.ts`).

## Rozhodl Code (k potvrzení)

1. Okno není samostatný prvek, ale výplň otvoru (důvod: otvor už umí posun, kopie, skupiny, výběr, kóty,
   podlahu pod dveřmi). V IFC se vyexportuje jako IfcWindow / IfcDoor (F4).
2. Rozměr okna je v typu (rozhodnutí 2: instance = poloha, parapet, stav); jiný rozměr = Duplikovat typ.
3. Mřížka a závěsy se ukládají při pohledu ze strany otvírání (zevnitř); levé / pravé podle ČSN EN 12519.
4. Výchozí strana otvírání = líc blíž ke středu stěn podlaží (u obvodové stěny dovnitř).
5. Popis okna (značka typu, š/v, P) nahradily 2026-11-30 popisky podle uživatele: kroužek O01 u oken a čára
   šířka / výška u dveří; Studie bez popisek, Projekt s nimi (položky stylu `window.tag`, `window.doorLabel`).
6. Šikmé a zalomené nadpraží a oblouk se v řezu vyřezávají schodovitě po pásech; ve 3D hladce (opsaný
   obdélník + výplně koutů, 2026-11-30); půdorys je přesný. Šikmé ostění nahoře se ve 3D dál dělí na 4 pásy.
7. Parapety se zapouštějí 20 mm do ostění na každé straně a leží na spodním ostění (spodek = dno otvoru):
   vnitřní deska tloušťky typu od líce rámu k vnitřnímu líci + přesah, vnější plech 20 mm od líce rámu ven
   + přesah (dosedá k rámu, rám se nezvedá).
8. Balkonové dveře a HS portál jsou dveře (IfcDoor); ve výpisu od 2026-12-26 mezi okny (bod 57).
9. Zkratky Shift+O (Okno) a Shift+D (Dveře) – O je Otvor, D je Kóta; v Revitu WN / DR.
10. Editor okna je velké okno přes pracovní plochu (ne skutečný režim výkresu); Ctrl+Z v něm vrací změny typu.
11. Rozdělit pole sloupkem: nové pole má závěsy na druhé straně (dvoukřídlé okno), příčkou stejné.
12. Ukázkový dům nemá podkroví (2.NP je nástavba pod valbovou střechou) – francouzské okno je ve 2.NP.
13. Kování v půdorysu a v pohledu je položka stylu (pokyn uživatele 2026-11-30): Studie ne, Projekt ano;
    ve 3D dál jen v jemné podrobnosti.
14. Strana kliky se neukládá, je vždy proti závěsům; výchozí kování podle šablony (vchodové: madlo, štít,
    vložka FAB, 3 závěsy, samozavírač; vnitřní: klika–klika, rozeta, obyčejný zámek; OS okna: okenní klika
    s mikroventilací). Knihovna výrobků kování a vlastnost kování v IFC později.
15. Okno v obloukové stěně (Archicad): ostění radiálně (výchozí) nebo rovnoběžně s osou otvoru; rovnoběžné
    ostění vede bodem referenční čáry v místě začátku / konce otvoru. Tělo okna rovné: v každé hloubce úsečka mezi
    ostěními, boky rámu leží na ostění (u radiálního ostění je rám v půdorysu mírný lichoběžník).
16. Připojovací spára typu (`joint`) se do kresby nedává (pokyn uživatele 2026-11-30): rám = obrys otvoru
    v půdorysu, řezu i 3D; spára zůstává údajem typu jen pro rozměr rámu ve výpisu (otvor − 2 × spára).
17. Parapet v obloukové stěně je ve výchozím stavu **podle stěny** (Archicad: parapet a deska se v zakřivené
    stěně ohýbají s ní, přesah před líc je všude stejný); rovný je volba instance. Zadní hrana oblouku se
    posune pod rám o průhyb oblouku, aby mezi rovným rámem a parapetem nebyla mezera. Tvar je údaj instance
    (ne typu) – stejný typ okna může být v rovné i obloukové stěně.
18. Co je vidět (podprvky kresby): chybí-li položka ve stylu, platí výchozí podle podrobnosti (hrubá =
    Studie, střední / jemná = Projekt) – starší projekty a balíčky kreslí beze změny, migrace není potřeba.
    Studie: oblouk dveří ano, směr otevírání všechny značky (bod 43; dříve jen hlavní), kování, parapety a popis ne. Projekt: vše. Kování v pohledu jen ze strany, kde je
    (okenní klika jen ze strany otvírání; dveře klika–klika z obou stran, koule / madlo vně).
19. Značka otevírání (ČSN 01 3420): čárkovaně při otvírání od pozorovatele (zvenku u oken dovnitř), plně
    k němu; posuvné vždy plnou šipkou. Hrubá podrobnost kování = jen páka, střední + rozeta / štít, jemná
    + zámek (u kování se zámkem).
20. Kóta otvoru měří **nejužší místo** (ČSN 01 3420, česká praxe): u bezrámového okna světlost mezi stěnou
    přes rám (šířka i výška nahoře), u zalomeného a šikmého ostění stavební otvor (od 2026-12-10, bod 37).
    Platí pro všechny kóty k hranám otvoru.
21. **Pokyn uživatele 2026-11-30 (vzor):** nad čarou šířka, pod čarou na jednom řádku výška a v závorce
    parapet – „1 980 (850)“; parapet od úrovně podlaží (čistá podlaha), jen > 0 a se zapnutou položkou stylu.
    Dveře: v kótě jen šířka stavebního otvoru; výška a průchod jsou v popisce dveří (session oken). Čísla kót
    s mezerou tisíců. Okótovat otvory dává
    řadu 600 mm před vnějším lícem okna (strana proti otvírání).
22. Výškové kóty otvoru: parapet = praporek nad čarou, nadpraží = pod čarou (horní / spodní plocha),
    praporky 300 mm vpravo od otvoru, skupina Řezy a pohledy; v pohledu jen otvory nezakryté jinou stěnou
    (paprsek k rovině pohledu), v řezu otvory, které řez protíná.
23. Položky kót otvorů ve stylu: Studie jen výška pod čarou (bez závorky), Projekt výška, parapet i výškové kóty
    otvorů; chybějící položka = podle podrobnosti stylu (hrubá = Studie), jako ostatní položky katalogu kresby.

24. Popiska okna (ČSN 01 3420 a česká praxe, vzor uživatele): kroužek průměru 3,2 × výška popisu
    (2,5 mm → 8 mm na papíře) 3 mm před vnějším lícem v ose okna, odkazová čára ke středu rámu. Označení je
    generované z okna (ne samostatná anotace): poloha se ukládá jako posun u okna, takže jde s oknem; zapíná
    se hromadně stylem (Studie ne, Projekt ano). Dveře mají označení D01… také, ale kroužek je ve výchozím
    stavu vypnutý (vzor uživatele dveře označuje jen čarou šířka / výška; zapne „Označení dveří“).
25. Popiska dveří: šířka = průchod mezi zárubní (otvor − 2 × šířka zárubně; šablona 900 → 800 jako
    zárubeň 80/197), výška = výška stavebního otvoru (šablony vnitřních dveří 1970). Čísla ve formátu kót
    projektu (mezera v tisících, „1 970“ jako na vzoru). Čára vede z vnějšku přes tloušťku stěny na stranu otvírání, texty
    podél ní na straně otvírání: šířka vlevo od směru čtení („nad“), výška vpravo („pod“).
26. Zateplení přes rám (ETICS, česká praxe 20–30 mm): vnější izolace se u okna zúží o přesah po stranách
    i nahoře; leží-li rám hlouběji než izolace, pokračuje izolace v ostění pásem tloušťky přesahu až k líci
    rámu (ve 3D výplň z izolace, v řezu zatím jen v hloubce izolace). Povrchy na izolaci ji obalí. Okna
    s tvarem nebo zalomeným / šikmým ostěním zatím bez přetažení ve 3D a řezu.

27. Značky oken (vzor 2026-12-10): rám, křídlo i sklo tenkou čarou (pero přes grafiku), křídlo pod rámem
    o půl šířky profilu a o půl hloubky rámu dovnitř; „V“ otevírání 20°; šablony oken mají rám a křídlo
    50 mm (dveře zůstávají 80 / 90 / 70). Hrubá podrobnost (Studie) kreslí jen rám a sklo v ose, „V“
    otevírání čárkovaně i ve Studii (položky `window.planSash`, `window.planOpening`).
28. Štulp: aktivní křídlo (s kličkou) je pravé při pohledu zevnitř (česká praxe, Archicad „active leaf“);
    pasivní křídlo kličku v půdorysu nemá. Štulp = spoj polí `bar: 0`, sloupek = šířka rámu.
29. Bezrámové okno je volba typu (chybí = ne, bez změny `SCHEMA_VERSION`): ostění se zalomí o šířku rámu
    do celé hloubky, zateplení se přes rám nepřetahuje.
30. Šipky přehození (Revit flip controls): vně / uvnitř před vnějším lícem, levé / pravé za vnitřním lícem,
    jen u jednoho vybraného okna nebo dveří na podlaží pohledu.
31. Otevírání okna v půdorysu (připomínka uživatele 2026-12-10): čára od závěsu k otevřenému rohu a zpět
    obloučkem se středem v závěsu (ne úsečkou, podle vzoru). Výchozí typ čáry nový `dashed-fine` „čárkovaná
    drobná“ 0,6 / 0,3 mm na papíře (pětina krátké čárkované; v 1 : 50 ~24 čárek přes okno 1,2 m jako vzor,
    i krátká čárkovaná 3 / 1,5 byla na vzor dlouhá); typ čáry jde v nastavení zobrazení dál změnit (význam čáry
    „Zakrytá hrana“ už typ otevírání nemění, položka má vlastní).
32. Přesah parapetu do stran za ostění (připomínka uživatele 2026-12-10): vnější a vnitřní zvlášť
    (`sills.outer.side` / `sills.inner.side`, chybí = 20 mm jako dřív, bez změny `SCHEMA_VERSION`); platí
    v půdorysu, pohledu, řezu i 3D (jeden obrys `sillOutlines`). Hodnota je u typu jako ostatní parametry parapetu.
33. Ostění (připomínka uživatele 2026-12-10 „nefunguje ostění“): přepnutí druhu s nulovými rozměry dá
    výchozí ozub (`window/reveal.ts`): zalomené 50 mm od líce až k rámu, šikmé rozšíření 100 na stranu; dřív
    se druh uložil s nulami a nic se nezměnilo. Ostění je i v editoru okna (Ve stěně) s náhledem značky; u
    bezrámového okna se skryje (ostění určuje rám). Pole „šířka“ se v info boxu jmenuje „Ozub / rozšíření na
    stranu“ (dřív omylem „Šířka otvoru“). Mezi zalomeným a šikmým se rozměry nepřenášejí.
34. Dva editory okna (připomínka uživatele 2026-12-10, podle Revitu „Upravit typ“ → vlastnosti typu,
    „Upravit rodinu“ → grafický editor): „Upravit typ v editoru…“ ve vlastnostech okna otevře základní
    editor typů na tomto typu; dvojklik na okno dál otevírá grafický editor. Grafický editor má tlačítko
    „⇄ Základní editor“ a editor typů „⇄ Grafický editor“ (týž typ, oba směry); grafický otevřený z editoru
    typů se po Hotovo / Esc vrátí do něj. Totéž umí AI nástrojem `app_editor` (open: types / graphic / none).
    Náhled půdorysné značky je v obou editorech (v základním pod pohledem typu). Obě tlačítka ⇄ jsou na stejném
    místě dole uprostřed; základní editor má na záložce oken stejnou velikost jako grafický (připomínka 2026-12-10).
35. *(Nahrazeno bodem 37.)* Zalomené ostění (připomínka uživatele 2026-12-10 „ostění stále nefunguje“): ozub sahá vždy až k rámu
    (Archicad rebate, vzor uživatele – líc stěny přesahuje přes rám); `depth` = tloušťka ozubu před rámem,
    0 = od líce až k rámu. Dřív se hloubka měřila od líce, takže u zateplené stěny s rámem ve zdivu ležel
    ozub 65 mm jen v izolaci daleko před rámem a polodrážka nebyla vidět. Kóta nejužšího místa platí pro
    každou hloubku ozubu.
36. Nesymetrické dvoukřídlé okno (připomínka uživatele 2026-12-10): žádný nový údaj – šířky křídel jsou
    velikosti dílů mřížky polí (základ 18, `sizes`, mm od rámu k ose sloupku / štulpu, `null` = zbytek),
    příkaz `windowType.setSplit`. Grafický editor: sloupek i štulp jde táhnout myší (`window-editor/Dividers.tsx`,
    jádro `dividerSizes`: poslední díl zůstane zbytek, díl nejméně 150 mm; jen u nástroje Výběr, tah od 4 px,
    klik bez tažení nic nemění), kóty dílů počítají i štulp.
    Editor typů: pole šířek dílů hlavního dělení. Dotaz `windowType.list` vrací šířky polí ve světlosti
    rámu (dřív z celé šířky okna). Šikmé ostění v jednovrstvé stěně: obrys kousků stěny se čistí od
    mikrohran (dřív stěna z půdorysu zmizela).

37. Zalomené ostění podle obrázku uživatele 2026-12-10 („rozšíří se stěna do okna místo toho, aby se
    rozšířil otvor do stěny“): ozub je **ve zdi** – otvor je u líce širší o `width` na stranu, od líce do
    hloubky `depth` (0 = až k rámu), rám dosedá na zbylou zeď a křídlo s klikou projde kolem ostění.
    Stěnu přes rám (dřívější „polodrážka“) má jen bezrámové okno (v jádře záporný ozub, `revealsOf`); kóta
    nejužšího místa platí jen pro ně. Ukázka koty-oken předvádí nejužší místo na bezrámovém okně. Ozub
    nahoře zvedne jen horní hranu otvoru (spodek stojí), vně i uvnitř nad nadpražím dva oddělené výřezy;
    parapet sahá do rozšířeného otvoru (přesah do stran od ozubu u rámu).
38. Parapet má tvar podle ostění (připomínka uživatele 2026-12-10 „parapet musí mít tvar podle ostění“;
    praxe: parapet se zaměřuje a přiřezává podle ostění, zapouští se do ostění 10–20 mm na stranu). Vnitřní
    i vnější vždy podle ostění své strany: šikmé = lichoběžník od rámu k líci, zalomené = schod do ozubu,
    rovné = obdélník; přesah do stran se přičte k ostění, část před lícem má šířku jako u líce. Jedno místo
    v jádře (`window/sill.ts`) pro půdorys, pohled, řez i 3D. V obloukové stěně zatím jen rozšíření u rámu
    (tvar rovný / podle stěny jako dřív). Překlad v řezu ozub nahoře respektuje (ořez tělesem stěny).
39. Vyklápění v půdorysné značce (obrázek uživatele 2026-12-10): sklopné a otvíravě-sklopné křídlo =
    drobně čárkovaný obdélník přes šířku křídla od vnitřního líce křídla; u otvíravě-sklopného zároveň
    s otevíráním z boku. Hloubka = volba položky kresby `window.planTilt` (0 = jako pootevřené křídlo
    z boku, šířka × sin 20°, jak je na obrázku), bez změny formátu dat. Vyklápěcí (závěsy nahoře, ven)
    a kyvné zatím bez obdélníku.
40. Značky otevírání v pohledu zevnitř i zvenku drobně čárkovaně (připomínka uživatele 2026-12-10; ČSN
    01 3420 kreslí k pozorovateli plně – uživatel chce jednotně). Položka `window.viewOpening` má teď
    vlastní čáru, `window.viewOpeningBack` zůstává zvlášť; obě výchozí drobně čárkované.
41. Hladina „Okna a dveře“ rozdělena na „Okna“ (okna a prázdné otvory – nika jako v Archicadu u oken) a
    „Dveře“ (připomínka uživatele 2026-12-10). Mění se jen výchozí vrstvy nových projektů, formát dat ne
    (bez `SCHEMA_VERSION`); dřívější projekty mají společnou vrstvu dál. Skupina „Okna a dveře“
    v Nastavení zobrazení a záložka editoru typů zůstávají.
42. **Rozhodnutí uživatele 2026-12-11** (snímek dvířek skříně, rohy popsané „PANTY“): značka otevírání
    v pohledu a řezu – obě čáry vycházejí z rohů na straně pantů, vrchol je uprostřed protější strany
    (klika). Sklopné = z dolních rohů, vrchol nahoře; vyklápěcí = z horních rohů, vrchol dole; platí
    i pro dveře. Opačně než dřívější kresba podle ČSN 01 3420 (vrchol k závěsům). Pokyn uživatele
    2026-12-11 „uprav i okna“ změnil i katalog-okna-dvere bod 18.
43. Studie kreslí v pohledu, fasádě a řezu všechny značky otevírání jako Projekt (pokyn uživatele
    2026-12-11 přes koordinátora; u nábytku si uživatel přál podrobnost ve Studii). Dřívější „jen hlavní
    směr“ (Archicad zjednodušené) je volba stylu: položka `window.viewOpening`, volba `mainOnly`
    („Jen hlavní směr“), výchozí vypnutá ve všech podrobnostech. Formát dat beze změny.
44. Střešní okna E1 (návrh `docs/navrh-stresni-okna.md`, schválen 2026-12-11) – odchylky od jeho Rozhodl
    Code: okno zůstává druhem `window` s volitelnou částí typu `roof` a otvor ve střeše s volitelnou polohou
    `roofPlace` (kolmý řez) místo pole `cut` – formát jen přibývá, `SCHEMA_VERSION` beze změny. Rozměr typu
    = stavební otvor jako u okna ve stěně; rám = otvor − spára 25 ze všech stran, označení 78/118 = rám v cm
    (bod 2). Horní líc rámu 20 mm nad horním lícem střechy (`raise`, zapuštěné −20), lemování až v E2
    (bod 8). SH = spodní hrana rámu na jeho spodní ploše nad podlažím (bod 5). Popis v půdorysu pod oknem
    směrem k okapu, čitelně podél okapu. Ukázka zatím jen ve scéně `stresni-okna`, do domu až po zapnutí
    přepínače (zlaté snímky).
45. Střešní okna E2: značka otevírání střešního okna v pohledu a řezu jde stejnými položkami jako okna
    ve stěně (`window.viewOpening`, výchozí drobně čárkovaně podle připomínky 2026-12-10) – ne plnou čarou
    jako v návrhu bod 7; zvenku je otevírání „k pozorovateli“. Lemování = prstenec 60 mm za stavební otvor od
    horního líce krytiny po 10 mm nad rám (položka `roofWindow.flashing`). Kontroly: hranice v projektu
    (`roofWindowRules`), výlez (`roof.exit`) bez kontroly výšek. Výkres střechy (pohled shora) a kontrola
    „výměna potřebná, ale v krovu vypnutá“ odloženy – krov výměny dělá vždy.
46. Střešní okna E3: předvolba „Výpis střešních oken“ je výchozí výkaz nového projektu; starší projekty ji
    nedostanou (vývojová fáze bez migrací), přidá se ručně. Otvor v IFC je hranol stavebního otvoru kolmo
    ke střeše přes celou skladbu (ostění se nezapisuje), IfcRelVoidsElement ke IfcRoof; svislé otvory
    vikýře v IFC zatím ne. Přesun okna = posun obrysu převedený na posun v rovině a nové SH (každý příkaz,
    který posune obrys; otočení a zrcadlení přesune jen střed, okno zůstane rovnoběžné s okapem). Sekce „Ve střeše“ v editoru typu čeká na vzor z Arditu (pracovní postup).
47. Střešní okna – chyba od uživatele 2026-12-11 („nejde vložit“): nástroj (půdorys i 3D) staví okno středem
    do bodu kliku a SH dopočte (`roofWindow.place › atPoint`); SH z info boxu se použije, jen když je vyplněná.
    Příkaz bez `atPoint` dál bere SH z typu (návrh 3.2), aby AI a ukázky zůstaly beze změny.
48. Střešní okna – chyba od uživatele 2026-12-12 („jdou vložit jen do stěny, editor ukazuje okno ve stěně“):
    o hostiteli rozhoduje typ (Revit / Archicad). Typ se sekcí „ve střeše“ nepřijme `window.place` ani
    `opening.setFill`; nástroj Okno ho nabízí ve skupině „Střešní okna“ a jeho volba přepne na nástroj Střešní
    okno; info box okna ve stěně ho nenabídne; editor typů má skupinu Střešní okna. Náhled typu (půdorys i 3D)
    = výsek pultové střechy 35° se skladbou prvního typu střechy z knihovny, okno kolmo k rovině s ostěním.
49. Střešní okna – pokyn uživatele 2026-12-12 („okno je zapuštěné, obložení bez tloušťky, prosvítá střecha“).
    Model podle technického listu kyvného okna (zdroj: řez rámem v listu výrobce, rozměry ověřené u dvou
    výrobců; obrázky do repa ne): rám dřevo 45 × 130 mm, křídlo 45 mm, izolační sklo 26 mm lícem v úrovni
    horního líce rámu, hliníkové krycí profily 17 mm nad rámem s lemem 47 mm po boku, lemování = límec kolem
    rámu + plech na krytině (bok 120, spodní zástěra 200, nahoře 150 mm; plochá krytina 90/90/150).
    Standardní montáž: spodní líc rámu 49 mm pod horním lícem latí (ryska na rámu; pole typu `seat`);
    zapuštěná (`mount: recessed`) o 40 mm níž. Dřívější pole `raise` zrušeno (vývojová fáze, bez migrace).
    Vnitřní obložení = samostatný díl typu (`roof.lining`): materiál z knihovny (výchozí Sádrokarton) a
    tloušťka (výchozí 12,5 mm – drážka rámu pro sádrokarton); nahoře vodorovně, dole svisle podle ostění.
    Vnitřní líc obložení = rovina ostění u rámu, skladba střechy se prořízne na jeho vnější líc, takže
    ostění je uzavřené a skladba neprosvítá (test 3D i řezu). V řezu se obložení šrafuje svým materiálem.
    Osvětlení místnosti (`room.daylight`) bere střed okna na vnitřním líci střechy (rám nad krytinou leží
    u okapu dál ven, než je otvor v podhledu).
    Připomínka uživatele 2026-12-12 („vnitřní části se špatně zobrazují, prvky nejsou uzavřené“): všechny
    díly okna (rám, křídlo, sklo, profily, lemování, obložení) jsou uzavřená tělesa s plochami ven; skladba
    střechy končí 1 mm za vnějším lícem obložení (`LINING_GAP`) a plech lemování je 1 mm nad krytinou – plochy
    neleží v jedné rovině, ve 3D se nestřídají v pruzích. Testy uzavřenosti a „žádná plocha na skladbě“.
50. Čára nad rovinou řezu – připomínka uživatele 2026-12-12 („dvojčerchovaná je moc velká, udělej kratší
    verzi jako u čárkované“): nový typ `dash-double-dot-fine` „dvojčerchovaná drobná“ (3 / 0,5 / 0,25 / 0,5 /
    0,25 / 0,5 mm na papíře, perioda pětina dvojčerchované) je výchozí ve významu čáry „Nad rovinou řezu“
    (střešní okno v půdorysu i stěny, desky, střechy, trámy a otvory nad řezem) a „Schodiště a zábradlí nad
    rovinou řezu“. Rozhodnutí U1 (nad řezem dvojčerchovaně) platí, mění se jen délka úseků; původní
    dvojčerchovaná zůstává v knihovně a jde zvolit ve stylu. Uložené projekty si svou tabulku významů čar
    nechávají (změna jen pro nové projekty a ukázky). Připomínky 2026-12-12: značka otevírání střešního okna
    (úhlopříčky) jemnou čárkovanou (význam „Zakryté“, `dashed-fine`), obrys dál nad řezem; lemování nad
    krytinou viditelné jen 50 mm kolem rámu (`roof.flashingWidth`), zbytek je pod krytinou.
51. Chyba od uživatele 2026-12-18 (kóty oken): řada 600 / 800 mm vedla v 1 : 100 přes kroužek popisky, výška
    (parapet) ležela v něm. Okótovat otvory i celou stěnu s pohledem dávají řadu za kroužek (`tag-clear.ts`).
52. Parapet se navenek měří od úrovně podlaží (Sill Height v Revitu) – kóta, info box, karta, příkazy
    a dotazy. Uloží se dál od spodku stěny; převod `sillAboveStorey` / `storedSill`. Parapet vikýře zůstává
    od spodku čela.
    Změna spodku stěny (info box, řez, `wall.setHeight`) okna a dveře neposune, jako v Revitu; otvor, který by ze
    stěny vyčníval, se posune jen o přesah (2026-12-28, `opening/keep-level.ts`). Posun celé stěny na výšku je
    bere s sebou. Uložené projekty se otevřením nezmění.
53. Editor typů s velkým náhledem (2026-12-22, zapnuto natrvalo): rozhodnutí 1–15 k potvrzení a podklad
    pro 2. část jsou v `docs/editor-typu-okna.md`.
54. Editor typů, 2. část (2026-12-23, zapnuto natrvalo): grafický editor okna (body 34 a části F3 níže o „Editoru
    okna“ a info boxu Instance / Typ) nahradilo členění v náhledu Editoru typů a info panel; rozhodnutí 16–30
    v `docs/editor-typu-okna.md`.
55. Ostění O1 (2026-12-25, O1 schváleno uživatelem 26. 12. 2026): stav před etapou a rozhodnutí 1–17 v `docs/osteni-o1.md`;
    zateplení nahoře zvlášť podle připomínky uživatele z téhož dne.
56. Kličky ve 3D (pokyn uživatele 2026-12-26, ruší „jen v jemné podrobnosti“ z katalogu 6b): vždy, zavřené.
    Boční klička proti závěsům na rovné části křídla, páčka dolů; sklopné nahoře a vyklápěcí dole uprostřed, páčka podél
    vlysu; štulp jen hlavní křídlo (otvíravě-sklopné, jinak širší, při shodě pravé). Okenní klička jen zevnitř, mušle
    z obou stran, štít 230 mm, zámek se nekreslí. Střešní okno: madlo nahoře / klička dole, výlez klička z boku.
    Tvary `window/handle-mesh.ts`; návrh `nahledy/tvary-profilu` má vlastní úchytky nábytku – po schválení sjednotit.
57. Výpis oken a výpis dveří zvlášť, se schématem prvku, jako tabulka nebo karty, i na výkresech (pokyn uživatele
    2026-12-26): zjištěná praxe a rozhodnutí 1–9 k potvrzení jsou v `docs/vypis-oken-dveri.md`.
58. Vrstva střech ve 3D vypnutá = střešní okna zůstanou (pokyn uživatele 2026-12-28, jako Revit). Rozhodl Code: přepis
    vzhledu jedné střechy a filtr rekonstrukce ji skryjí i s okny; jedno okno jde ve 3D skrýt i izolovat samo.

## Další krok (čeká na uživatele)

- Schválení náhledu `nahledy/okna-znacky` (značky oken podle vzoru 2026-12-10); vzor značek dveří zatím chybí.

## Otevřené

- Okna a dveře v řezu hotová 2026-12-07 (v `docs/STAV-rezy.md`); formulář pravidel kresby
  (`docs/formular-okna-dvere*.json`) čeká na uživatele. Překlad zatím jen v řezu – v půdorysu (čárkovaně)
  a ve 3D chybí; řez podél okna, kování v řezu.
- Značky oken: oblouková stěna – parapet kreslí celý obrys (ne jen od líce); klička štulpu v pohledu
  zatím na obou křídlech, sklopné ji v pohledu nemá (3D je správně).
- Kóta otvoru k ose okna (Revit) jako volba.
- Editor okna: „+“ vedle rámu pro přidání části okna (Ardit), výběr sloupku a více polí
  Shiftem; přepínač Instance / Typ v editoru typů. Dočasné kóty při vkládání jen v trackeru (ne ve výkresu).
- Okno nad rovinou řezu kreslit i s rámem čárkovaně. Tažení popisky okna nemá e2e test (jen příkaz a jádro).
- Značky otvírání (trojúhelníky) ve fasádě.
- Později podle katalogu část 8 (střešní okno, šambrány, příčky ve skle, stínění…).
