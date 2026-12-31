# Skupiny prvků (K2) – stav

Zadání: úkol K2 koordinátora 2026-11-29 (fáze A i B hotové), pravidla v `docs/pravidla-interakce-bim-light.md` › Skupiny prvků
[R, 2026-11-29]. Scéna `?ukazka=skupiny`, ve `?ukazka=dum` jsou nárožní krokve skupina „Nároží N1“.

## Hotovo – fáze A (2026-11-29)

- **Data (migrace 48 → 49):** `model.groupTypes` (typ skupiny: název) a `model.groups` (instance: typ,
  podlaží, umístění `{x, y, z, rotationDeg, mirrored}`, `memberIds`). Člen = id libovolného druhu (stěna,
  deska, střecha, trám, otvor, otvor v desce, místnost, kóta, výšková kóta, jiná skupina = vnořená).
  Prvek najde svou skupinu indexem `groupOf` / `topGroupOf` (`core/src/group/members.ts`).
- **Příkazy** (`commands/group/`): `group.create` (Seskupit, Ctrl+G, s názvem; prvek z jiné skupiny se vezme
  celou skupinou → vnořená), `group.ungroup` (Ctrl+Shift+G), `group.rename`, `group.detach` (Odpojit → nový
  typ „V1-2“), `group.setMembers` (Upravit skupinu: přidat / odebrat), `group.copy` (vektor, počet, rozteč /
  rozdělit, Propojená / Samostatná), `group.delete`. Dotazy `group.list`, `group.of`.
- **Propojené instance** (`group/follow.ts`, navázaný přepočet v editoru jako u desek): po každém příkazu se
  smazaní členové vyřadí, prázdné skupiny a nepoužité typy zmizí; posun všech prvků instance o stejný vektor
  = změna umístění (ostatní instance stojí); jiná změna obsahu propojené instance se přenese do ostatních
  instancí téhož typu (jejich prvky se nahradí kopií upravené instance posunutou o rozdíl umístění).
- **Undo režimu úprav:** `Editor.squash(from, label)` sloučí kroky režimu do jednoho „Upravit skupinu“,
  `Editor.rollback(from)` je zahodí (Zrušit).
- **IFC:** každá instance = IfcGroup (Name = název typu, ObjectType = id typu), členové přes
  IfcRelAssignsToGroup, vnořená skupina je členem nadřazené.
- **Výkazy:** skupiny nic nemění – prvky se počítají jednotlivě (test).
- **Rozhraní:** Ctrl+klik = Shift+klik; klik na prvek ve skupině vybere celou skupinu, Shift / Ctrl+klik
  přidá / ubere celou; Tab nebo dvojklik vybere jen prvek pod kurzorem. Ctrl+G → okno s názvem,
  Ctrl+Shift+G zruší. Pravé tlačítko: Seskupit, Zrušit skupinu, Upravit skupinu. Info box Skupina: název
  (přejmenovat), počet prvků, propojená / samostatná, Upravit skupinu, Odpojit, Kopírovat (Propojená /
  Samostatná, posun X / Y, počet), Zrušit skupinu, Smazat. Režim Upravit skupinu: lišta nahoře (Přidat /
  Odebrat vybrané, Hotovo, Zrušit), ostatní prvky ztlumené.
- Testy: `group/group.test.ts`, `ai/scenario-groups.test.ts`, `samples/groups-sample.test.ts`,
  `ifc/group.test.ts`, e2e `skupiny.spec.ts`.

## Rozhodl Code (k potvrzení)

1. Členství drží skupina (jako IfcRelAssignsToGroup), prvek ho nemá jako vlastní pole – „prvek ví, ve které
   skupině je“ přes index `groupOf`. Jeden zdroj pravdy, nic se nerozjede při Undo.
2. Název patří typu skupiny (Revit Group Type): přejmenování změní všechny propojené instance.
3. Přenos změny do propojených instancí nahradí jejich prvky kopiemi (nová id). Kóty a napojení na prvky
   mimo skupinu v ostatních instancích se tím ztratí (Revit hlásí totéž jako varování). Změna stavu nebo typu
   prvku v jedné propojené instanci se přenese také (Revit: parametry členů jsou společné).
4. Posun celé instance se pozná podle toho, že se všechny prvky posunuly o stejný vektor – pak se mění jen
   umístění. U skupiny s jediným prvkem je proto posun prvku vždy posun instance.
5. Úprava prvku vybraného Tabem (mimo režim Upravit skupinu) je úprava obsahu a přenese se (jako Revit po
   potvrzení „povolit“). Režim Upravit skupinu navíc ztlumí okolí a sloučí kroky do jednoho Undo.
6. Kopírují se prvky (stěny i s otvory, desky, střechy, trámy) a vnořené skupiny; kóty, místnosti a
   samostatné otvory zůstávají jen v originálu (doplní služba K1).
7. Počátek skupiny = střed obálky prvků (pro otáčení ve fázi B).
8. Seskupit skupinu, která už je celá jedna skupina, je odmítnuto; prvek jiné skupiny do skupiny přidat nejde.
9. **Zábradlí ve skupině** (návrhy 30. 12., A20): volné zábradlí je běžný člen. Zábradlí po hraně desky nebo
   s úsekem na schodišti jde do skupiny jen s nimi (jinak hláška), jen na schodišti jde se schodištěm samo. Odebere-li
   se ze skupiny deska, zábradlí na ní z ní vypadne také; v modelu zůstane.

## Hotovo – fáze B (2026-11-29, po K1)

- **Kopie přes službu K1:** obsah skupiny se kopíruje `copySelection` (všechny druhy: stěny s otvory,
  desky, střechy, trámy, otvory v deskách, místnosti, elektro, kóty přepojené na kopie). Přenos do
  propojených instancí i `group.copy` jdou touto cestou; kopie nese i kóty a místnosti skupiny.
- **M / K / P nad skupinou:** `selection.move` posune celou skupinu (změní se jen její umístění);
  `selection.copy` a `selection.copyArray` mají `groups: linked | independent` – každá celá vybraná skupina
  dostane pro každou kopii novou instanci (Propojená = stejný typ, Samostatná = „V1-2“). Panel Volby příkazu
  ukazuje Propojená / Samostatná, když jsou vybrané skupiny; výchozí = poslední použitá.
- **R / F nad skupinou:** `group.transform` (rotate střed + úhel, mirror osa a–b, copy, linked). Umístění
  instance je shodnost (otočení, zrcadlení, posun – `group/placement.ts`); propojená otočená / zrcadlená
  instance převezme změnu obsahu otočeně. Nástroj Otočit (volba Otočit kopii / Ctrl = kopie) a Zrcadlit
  (kopie; Shift = na místě) volají pro vybrané skupiny tento příkaz.
- Smazání: `selection.delete` i `group.delete` (všechny druhy, i elektro).
- Testy: `group/transform.test.ts`, AI krok ve `scenario-groups.test.ts`, e2e `skupiny.spec.ts` (K se
  Samostatnou, R s kopií), scéna `?ukazka=skupiny` (stěnová skupina „Kout K1“ a její otočená propojená kopie).

## Rozhodl Code (k potvrzení) – fáze B

9. ~~Otočit a zrcadlit jen skupiny ze stěn~~ – překonáno rozborem 13: otáčí a zrcadlí se všechny druhy.
10. Otočení / zrcadlení na místě zobrazí prvky shodností – **id zůstanou** (rozbor 13); dřív nová id.
11. Když se do otočené propojené instance nedá přenést změna (přibyl trám), instance se sama odpojí
    (nový typ „V1-n“) – nic se nerozbije, propojení se jen ztratí.
12. Kopie bez volby `groups` (AI, starší volání) = Propojená (jako Revit: kopie skupiny je instance typu).

## Oprava výběru – hlášení uživatele (2026-11-29)

Hlášení: skupina v ukázce nešla vybrat kliknutím na jeden prvek; Ctrl+klik jako ve Windows; Tab jako v Revitu.
- Příčina: v půdorysu krovu leží nad členy vazby vaznice a krokve mimo skupinu (klik vybral je); okno řezu a 3D
  okno skupiny vůbec neznaly a Ctrl+klik v nich nefungoval.
- Okno řezu i 3D: klik na prvek skupiny vybere celou skupinu (info box Skupina), Shift i Ctrl+klik přidá / ubere.
- Tab jako v Revitu v půdorysu i v řezu (`session/pick-cycle.ts`, `select/plan-under.ts`): kandidáti pod
  kurzorem všech druhů, prvek ve skupině nabídne nejdřív skupinu; Tab posune předvýběr, klik vybere, stavový
  řádek ukáže „Tab 2/5: Trám – vaznice“. Bez Tabu se kurzorem zvýrazní celá skupina.
- Testy: e2e `skupiny-vyber.spec.ts` (skutečné klikání v `?ukazka=skupiny`: půdorys, Ctrl, Tab, okno řezu);
  starší e2e s Tabem (`vyber`, `strechy-typy-rez`, `skupiny`) doplněny o klik po Tabu.

Rozhodl Code (k potvrzení):
13. Tab jen zvýrazní (předvýběr), vybírá až klik – jako Revit (dřív Tab rovnou vybral, jen stěny).
14. Pořadí kandidátů podle přednosti kliku (otvor, hrana střechy, trámy, stěny, místnost, deska, plocha
    střechy); prvek ve skupině zastoupí nejdřív jeho skupina, jednotlivé prvky skupin jsou na konci.
15. Tab je jen stav rozhraní (model se nemění); AI vybírá přes id, skupiny vidí dotazy `group.list` / `group.of`.

## Hotovo – rozbor schválený 2026-11-29 (`docs/skupiny-rozbor.md`)

- **13 Otočit / zrcadlit všechny druhy:** tvarovače v `transform/shapers-*.ts` a `shape-registry.ts` (shodnost
  na místě i kopií), příkaz `selection.transform` (rotate / mirror, copy, groups); R a F v rozhraní pro celý
  výběr; `group.transform` na místě zachová id prvků. Testy `transform/shape.test.ts`, AI krok, e2e
  `skupiny-rozbor.spec.ts`, scéna: pergola P1 (otočená propojená, zrcadlená samostatná).
- **7** hláška „Nejdřív vyber stěny“ u R / F zmizela (R / F berou všechny druhy).
- **Chyby 1, 2:** přenos do propojených instancí pozná i změnu otvorů a elektra ve stěnách skupiny, nový otvor,
  změnu místnosti a kóty (`group/content.ts`); posun celé instance dál jen umístění. Test `follow-hosted.test.ts`.
- **Chyba 3:** kóta vedoucí i na prvek mimo skupinu se do skupiny nevezme (Seskupit, Upravit skupinu – hláška
  v rozhraní); kopie má stejné členy jako originál (`group/dims.ts`).
- **Chyba 4:** Ctrl+C / Ctrl+V / Ctrl+D pro všechny druhy; skupina se vloží jako nová instance (Propojená /
  Samostatná = poslední volba), náhled na myši. Samotné stěny dál jako popis (vložení i po smazání originálu).
- **Chyba 5:** Smazat z nabídky pravého tlačítka na stěně maže celý výběr (jako Del).
- **Chyba 6:** název typu skupiny je jedinečný (Seskupit, Přejmenovat – jinak hláška).
- **8 Vyloučit / Obnovit:** `group.exclude` / `group.restore`, `Group.excluded` (`group/excluded.ts`) – nekreslí se
  (půdorys, řez, 3D), nevybírá, nepočítá do výkazů ani IFC; přežije přenos změn. Tab + Del v rozhraní.
- **9** dvojklik na vybranou skupinu = Upravit skupinu. **10** v režimu úprav ztlumení i v řezu a 3D, nakreslené
  prvky se přidají samy (Hotovo). **11** hláška „Změněno ve všech N instancích“ (`session/group-watch.ts`).
- **12 Počátek a odsazení:** `group.setOrigin` (bod / natočení, patří typu – všechny instance, prvky stojí),
  `group.setOffset`; značka počátku v půdorysu, pole v info boxu (`GroupInstance.tsx`).
- **14** Vybrat všechny instance, `group.setType` (záměna typu). **15** Obsah › Skupiny (`content/Groups.tsx`).
- **16** `group.copyToStoreys` – kopie na podlaží, přenos změn i mezi podlažími (`group/storeys.ts`).
- **17** zdroj výkazu `groups` (Výkaz skupin v ukázce) a sloupec `group` u stěn, desek, místností a trámů.
- **18** Alt+G Pozastavit skupiny (přepínač ve spodní liště). **19** Tab ve 3D okně (`view3d/tab-3d.ts`).
- Testy: `group/*.test.ts` (excluded, origin, type-storeys, follow-hosted, names), `schedule/groups.test.ts`,
  AI kroky ve `scenario-groups.test.ts`, e2e `skupiny-rozbor.spec.ts`; scéna `?ukazka=skupiny` (pergola,
  vyloučený pásek ve třetí vazbě, Kout K1 i na 2.NP, Výkaz skupin).

Rozhodl Code (k potvrzení):
16. Otočená / zrcadlená kopie stěn se v cíli nenapojuje na cizí stěny (jen vzájemná napojení kopií), jako
    wall.copy s otočením; kopie posunem se napojuje dál (K1).
19. Vyloučený prvek zůstává v modelu (napojení stěn ho dál počítají, jen se nekreslí) – Revit ho ve své
    instanci úplně vyjme; u nás jednodušší a přenos změn ho drží na stejném místě v pořadí členů.
20. Tab + Del vylučuje jen u propojené skupiny (víc instancí); u samostatné skupiny Del prvek smaže.
21. Prvky nakreslené v režimu Upravit skupinu se do skupiny přidají při Hotovo (do té doby se kreslí neztlumeně).
22. Počátek nové skupiny = střed obálky (jako dosud); kopie na podlaží převede vršek stěny vázaný na desku mimo
    skupinu na pevnou výšku.
18. Vložení ze schránky (Ctrl+V) výběru s jinými prvky než stěnami potřebuje originál (kopie výběru, jako
    „Vložit“ v Revitu v rámci projektu); po smazání originálu hláška. Samotné stěny jdou vložit vždy.
17. Zrcadlení: stěna obrátí stranu tloušťky, trám boční zarovnání a natočení průřezu, délková kóta stranu,
    řez směr pohledu; obrysy desek a střech zůstanou proti směru hodin (hrany střechy se přečíslují).
23. **Příkaz, který změní dvě propojené instance naráz** (fronta 08-4, revize 2026-12-24 bod 5): změny se provedou po
    jedné, jako dva příkazy po sobě, a obě se propíšou všude. Stejná změna se udělá jednou. Když obě mění totéž různě
    nebo jedna přeskupí sestavu či vnořenou skupinu, příkaz se odmítne s hláškou.

## Otevřené

- Rámeček v podkroví: tažení na nevybrané desce pod jinými prvky začne posun desky (rozbor 20 – uživatel
  zatím neschválil, probrat zvlášť).
- Uložit skupinu do knihovny / načíst jako skupinu (rozbor 21 – později s knihovnou, základ 21).

- **Kompletní rozbor proti Revitu / Archicadu a seznam ke schválení: `docs/skupiny-rozbor.md`** (7 chyb, 14 chybějících funkcí / změn chování; 2026-11-29).

- 3D okno: Tab mezi překrývajícími se prvky (klik ve 3D vybere nejbližší prvek, u skupiny už celou skupinu).
- Radiální pole skupin (dnes radiální pole jen stěn mimo skupiny).
