# BIM-light – stav: krov

**Editor typů – Trámy** má od 23. 12. 2026 velký náhled (schváleno uživatelem 23. 12. 2026), stav a rozhodnutí jsou
v `docs/editor-typu-tramy.md`.

Krov S4 (trám, generátor, výstupy) – vyčleněno z `docs/STAV-strechy.md` 2026-11-28 (souhlas uživatele, čisté
přesunutí). Střechy S1–S3 a jejich rozhodnutí jsou dál v `docs/STAV-strechy.md`. Zadání:
`docs/rozhodnuti-prvky-stavby.md` sekce 11 (krovy) a 15 (výměny, vikýře).

## Hotovo

### Panel vlastností trámů s obrázky (maketa A), 2026-12-22 – schváleno a zapnuto natrvalo (scéna `?ukazka=panel-tramu`)

Zadání `docs/maketa-panel-tramu.md`, varianta A. Změny jdou dnešními příkazy `beam.*`, `roofFrame.*`
a `selection.*`; formát dat se nemění; smíšený výběr a celá skupina mají společný info box.
- **Obecný díl** `apps/web/src/ui/field-picture/` (bez závislosti na trámech, počítá s ním editor typů oken a dveří):
  řádek pole nese `data-k` (klíče měr), `data-v` (pohled), obrázek `data-d`; `FieldScope` sleduje myš a kurzor,
  `Preview` přepíná pohled a zvýrazní míru, `NumField` kreslí i rozepsanou hodnotu. Styl `styles/field-panel.css`.
- **Trámy** `apps/web/src/ui/beam-panel/`: obrázky počítá kód z průřezu, sklonu, výšek a skutečných rovin řezu
  (`beamEndPlane`); paměť podle prvku, průřezu a sklonu (motiv řeší proměnné CSS).
- Testy `field-picture.test.ts`, `beam-panel.test.ts`, `samples/panel-tramu-sample.test.ts`, e2e
  `panel-tramu.spec.ts`. Starý panel nástroje Trám a schéma krovu jsou
  smazané; `infobox/BeamInfo.tsx` zůstává pro smíšený výběr a celou skupinu.

### S4d – výstupy pro tesaře: pozice, kusovník, půdorys krovu, příčná vazba, 2026-11-30 (scéna `?ukazka=krov-kusovnik`, výkresy i v `dum`)

**Průzkum:** VUT FAST BH05 – výkres krovu 1:50 (půdorys, příčný a podélný řez, výpis prvků); české výkresy
krovů – pozice prvku číslem v kroužku, stejné číslo ve výpisu řeziva; Revit Structural Framing Schedule
(seskupení po Mark, Count, Cut Length, Volume) a Beam Tag; Archicad ID prvku a výkaz prvků.
- **Pozice** (`beam/positions.ts`): skupina = role + typ + délka řeziva na 10 mm + stav, číslo 1… v pořadí
  rolí (pozednice, vaznice, sloupek, hambalek, krokev, nároží, úžlabí, výměna, kleština, pásek, vzpěra), průřezu
  a délky od nejdelší; počítá se z modelu (pamatuje se pro stav modelu). `beam.list` vrací `position`, info box
  trámu řádek Pozice.
- **Výkazy** (`schedule/cut-list.ts`, základ 8): **Kusovník krovu** (po pozicích: prvek, průřez, délka kusu,
  počet, délka, objem m³, materiál, stav) a **Řezivo po průřezech** (počet, délka, objem); zdroj trámů má
  pole `position` a `pieceLength`. **Migrace 57 → 58** doplní oba výkazy do projektu.
- **Značky a popisy** (`beam/tags.ts`, `beam/section-tags.ts`): kroužek s číslem pozice na středu prvku
  (u sloupku v půdorysu vedle s odkazovou čarou) a popis „krokev 100/160“ podél prvku, velikost na papíře,
  pero a barva z funkce grafiky; stejná pozice na stejném místě jen jednou. Položky stylu `beam.tag`
  a `beam.label` (skupina Krov), výchozí vypnuté.
- **Výkresy krovu** – příkaz `roofFrame.drawings` (info box střechy → Krov → Výkresy krovu): pohled Půdorys
  krovu (1:50, rovina řezu 300 nad nejvyšším bodem krovu, značky a popisy zapnuté) a řez Příčná vazba první
  plnou vazbou (1:50, hloubka 800, značky, kóty os pozednic a sloupků pod podlahou, výškové kóty horních
  líců pozednice, vaznice a hambalku); jedno Undo.
- Testy `roof-frame/drawings.test.ts`, `schedule/cut-list.test.ts`, `samples/krov-kusovnik-sample.test.ts`,
  AI `ai/scenario-s4d.test.ts`, e2e `krov-kusovnik.spec.ts`; nápověda Krov › Výstupy pro tesaře.

### S4c – plné vazby: ležatá stolice, stávající krov podle zaměření, 2026-11-30 (scény `?ukazka=krov-vazby`, `?ukazka=krov-lezata`)

**Průzkum:** VUT FAST (BH05) – výkres krovu 1:50 = půdorys, příčný a podélný řez a výpis prvků; ČVUT FA
(ateliér, plná vazba 1:30) – popisy plné vazby ležaté stolice: vazný trám, šikmý sloupek, rozpěra, pásek,
kleštiny (zdvojený hambalek). Archicad průvodce krovem / Revit: stávající konstrukce se vygeneruje a doladí
ručně, ruční úprava = zámek (u nás základ 16).
- **Stolice** (`trussKind`, záložka Vaznice, `roof-frame/truss-lying.ts`): stojatá (beze změny) nebo **ležatá** –
  šikmý sloupek z podlahy podkroví k spodnímu líci vaznice (`lyingAngle`, výchozí 70°, pata vodorovně), rozpěra
  mezi hlavami (role hambalek), pásek v rovině vazby od sloupku (výška spodní hrany od podlahy jako u pásku,
  `braceHeight`, úhel) k rozpěře, dolní kleštiny párové přes celé rozpětí po bocích sloupků. Sloupek, jehož pata
  by vyšla za krokve, se vynechá. **Předvolba** `lying2` („Ležatá stolice se 2 vaznicemi“, tlačítko v průvodci).
  Společné výpočty obou stolic v `truss-geom.ts`. Bez migrace (nepovinná pole).
- **Stávající krov** (`commands/roof-frame/existing.ts`, `roof-frame/truss-list.ts`): dotaz `roofFrame.trusses`
  (vazby s polohou od začátku hřebene), `roofFrame.moveTruss` (celá vazba po hřebeni `along` / na polohu `to`,
  svisle `dz`, posunuté trámy se zamknou), `roofFrame.lock` (zamknout vše nebo vybrané – změna střechy krov
  nepřepočítá). Info box trámu plné vazby → **Plná vazba** (poloha od začátku hřebene, posunout svisle);
  info box střechy → Krov → **Zamknout vše (zaměřený krov)**.
- Testy `roof-frame/lying.test.ts`, `samples/krov-vazby-sample.test.ts`, AI `ai/scenario-s4c.test.ts`, e2e
  `krov-vazby.spec.ts`; nápověda `docs/napoveda/prvky/krov.md`.

### Kleštiny u otvorů, 2026-12-31 (návrhy 30. 12., A16; `roof-frame/collar-holes.ts`)

Pár, jehož konec padne do otvoru v protější rovině (i s výměnou), generátor vynechá. Otevření souboru nic nemění; počet
vynechaných párů řekne hláška příkazu, který krov přepočítal. Kontrola modelu `collarInHole` najde kleštiny v otvoru
(zamčené i dosud nepřepočítané). **Rozhodl Code:** platí i pro střešní okno; kde kleština končí na dolním nebo horním
kusu přerušené krokve, zůstane (je se k čemu připojit). Stejně zůstane pár u celé krajní
krokve vedle otvoru.

### Pásek zadaný výškou napojení na sloupek od podlahy a úhlem, 2026-11-30 (pokyn uživatele; scéna `?ukazka=krov-pasek-vyska`)

Pokyn: „rozměry pásku budou určovány výškou spodní hrany pásku napojené na sloupek od podlahy a úhlem“.
- **Zadání pásku** (`beam/brace.ts`, `place: brace`): `footHeight` = výška **spodní hrany pásku v místě, kde
  protne líc sloupku**, nad **podlažím sloupku** (jeho podlahou), a **úhel od vodorovné** (význam úhlu beze změny).
  Osa začíná na líci sloupku o půl výšky průřezu / cos úhlu výš, horní konec se dopočítá ke spodnímu líci
  vaznice; **vzdálenost spoje od osy sloupku a délka jsou výsledek** (`braceResult`, v `beam.list` pole `brace`).
  Zvednutí vaznice pásek prodlouží (výška napojení zůstane), posun sloupku ho posune.
- **Chyby místo nesmyslné geometrie:** výška pod patou sloupku, spodní hrana u vaznice / nad ní (vaznici
  nezasáhne) a spoj za koncem vaznice – `beam.brace` / `beam.setBrace` vrátí chybu; když se to stane až
  posunem (snížená vaznice), pásek zůstane, kde byl, a info box ukáže upozornění.
- **Migrace 53 → 54** (`beam/migrate-v53.ts`): uložené `arm` → `footHeight` z osy pásku (geometrie se nemění);
  pásek bez umístění ho dostane ze zakončení konců (`inferBracePlace`, výška na celé mm).
- **Info box Pásek:** „Výška napojení na sloupek od podlahy (mm)“, úhel, strana; náhled
  (`BraceSketch.tsx`) s podlahou a **svislou kótou od podlahy ke spodní hraně pásku na líci sloupku**, pod ním
  „Spoj s vaznicí od osy sloupku … délka osy pásku …“, při odmítnuté nebo neplatné hodnotě červené upozornění.
  Nástroj Trám (role Pásek, půdorys / řez / 3D) má stejná dvě pole (výchozí 1800 mm, 45°).
- **Generátor krovu – plné vazby** (`roof-frame/truss-braces.ts`): pásky u každého sloupku na obě strany
  v rovině vaznice; záložka Vaznice: „Pásky u sloupků“, „Výška napojení pásku na sloupek od podlahy“, „Úhel
  pásků“ (předvolba Stojatá stolice je zapne; pásek, který by vaznici nezasáhl, se vynechá). Krov v `dum` je má.
- Testy `beam/brace.test.ts`, `beam/members.test.ts`, `roof-frame/trusses.test.ts`,
  `samples/krov-pasek-vyska-sample.test.ts`, AI `ai/scenario-pasky.test.ts`, e2e `krov-pasky.spec.ts`.

### Připomínky uživatele ke krovu – pásky, Tab, 3D, kóty, 2026-11-29 (scéna `?ukazka=krov-pasky`)

- **Pásek je parametrický** (`beam/members.ts`, `place: brace` – sloupek, vaznice, strana, úhel, vzdálenost spoje
  `arm`; od 2026-11-30 výška napojení `footHeight`, viz výše): přepočet po každém příkazu (`follow.ts`, až 3 průchody – střecha → vaznice → pásek), posun sloupku po
  vaznici i zvednutí vaznice pásek sleduje, smazání hostitele umístění zruší. Info box vybraného pásku → **Pásek**
  (úhel, vzdálenost spoje, strana, náhled s kótou), příkaz `beam.setBrace`; pásek ze starší verze bez umístění
  ho dostane ze zakončení konců (`inferBracePlace`, i v `beam.list`) – migrace nebyla potřeba. Stejně
  **párová kleština** (`place: collar`, výška osy, `beam.setCollar` mění obě fošny) a **výměna** (`place:
  trimmer`, sleduje krokve). Kopie přepojí hostitele podle zakončení konců.
- **Srozumitelný název:** „Vzdálenost spoje s vaznicí od osy sloupku (mm)“ (dřív „Rameno na vaznici…“), bublina
  s vysvětlením a **náhled** (`ui/beam-schema/BraceSketch.tsx`: sloupek s osou, vaznice, pásek pod úhlem, kóta
  od osy sloupku ke spoji, oblouk úhlu) v nástroji Trám i v info boxu pásku.
- **Tab v nástroji Trám** (`session/pick-cycle.ts` – týž mechanismus jako Výběr, volba „jen prvky, klik
  použije“): v půdorysu, okně řezu (pásek) i 3D okně projde prvky pod kurzorem, kandidát zvýrazněný a ve
  stavovém řádku („Tab 2/2: Trám – vaznice – klik použije“). Přednost má role, kterou krok metody čeká
  (`session/member-pick.ts`: pásek sloupek → vaznice, kleština a výměna krokve, vršek sloupku vaznice).
  **Oprava výběru:** klik do průřezu sloupku pod vaznicí vybere sloupek i mimo jeho střed (dřív rozhodovala
  bližší osa vaznice – `beam/pick.ts`).
- **3D okno** (doplnění uživatele: „ve 3D i jiné prvky, u kterých se kliká na prvky krovu“): rovinu `3d`
  (`beam-place-defaults.ts`) mají všechny metody, jejichž vstupem jsou kliky na prvky – **pozednice na zeď**
  (klik na zeď), **sloupek** (klik na místo – na trámu se bod přichytí pod jeho osu – a klik na prvek nad ním,
  nebo vršek výškou), **pásek** (sloupek, vaznice; strana podle místa kliku), **párová kleština** (dvě krokve),
  **výměna** (dvě krokve, místo prvního kliku), **krokev do střechy** (klik do plochy střechy). Bez 3D zůstaly
  „dva body“ a „průřez kliknutím“ (potřebují přichytávání v rovině). `view3d/beam-3d.ts`, bod zásahu
  `pick-hits.ts`; Esc zruší první klik, nápověda ve stavovém řádku, výchozí metoda ve 3D podle role.
- **Kóty řídí polohu trámů:** v půdorysu klik na číslo kóty k trámu posune vybraný trám (dřív se výběr trámů
  nepočítal a posun obcházel `beam.move` – teď ruší umístění a zamyká trám generátoru); v okně řezu klik na číslo
  kóty otevře pole hodnoty, `sectionDim.setValue` posune trám svisle (svislá kóta) nebo po výkrese (vodorovná),
  hýbe se vybraný trám, jinak druhý odkaz; zamčená kóta změnu odmítne.
- Testy `beam/members.test.ts`, `beam/pick.test.ts`, `samples/krov-pasky-sample.test.ts`, AI
  `ai/scenario-pasky.test.ts`, e2e `krov-pasky.spec.ts`.

### Krov podle schématu uživatele – stojatá stolice se 2 vaznicemi, 2026-11-29 (scéna `?ukazka=krov-schema`, krov v `dum`)

Schéma (příčný řez sedlovým krovem): 1 pozednice, 2 krokev, 3 vaznice, 4 kleštiny, 5 hambalek, 6 sloupek,
7 vzpěra, 8 podezdívka.
- **Role:** pozednice, krokev, vaznice, kleština a sloupek už byly; nové **hambalek** (`collarBeam`, IfcMember
  COLLAR, 120/160) a **vzpěra** (`strut`, IfcMember STRUT, 140/140) – popisky, výkaz (role zvlášť), obrázky
  v panelu Trám (celkové schéma je teď tato stolice) i v průvodci. Podezdívka je obyčejná stěna (nadezdívka)
  pod pozednicí, prvek krovu není.
- **Generátor – plné vazby** (`roof-frame/trusses.ts`, pole v záložce Vaznice, `params-trusses.ts`): u hřebene
  se dvěma rovinami dvě středové vaznice (horní líc pod krokvemi ve výšce „Horní líc vaznic k podlaží“),
  v plných vazbách po rozteči (nejvýš, rovnoměrně) sloupky k vaznicím, vzpěry od paty sloupku pod dolní
  kleštiny, dolní kleštiny párové u každého sloupku (krokev → za sloupek), horní kleštiny párové nad
  vaznicemi (krokev → krokev), hambalek mezi hlavami sloupků; spoje „k prvku“ (sloupek → vaznice, vzpěra →
  sloupek, hambalek → sloupky). **Předvolba** „Stojatá stolice se 2 vaznicemi“ (`preset: standing2`,
  tlačítko v okně průvodce): plné vazby zapnout, vrcholovou vaznici a samostatné kleštiny vypnout. Pole jsou
  v uloženém nastavení nepovinná – starší krovy plné vazby nemají (bez migrace).
- Testy `roof-frame/trusses.test.ts`, `samples/krov-sample.test.ts`, `samples/krov-k3-sample.test.ts`, AI krok
  v `ai/scenario-k3.test.ts`, e2e `krov-k3.spec.ts`.

### K3 – ruční kreslení prvků krovu, 2026-11-29 (zadání koordinátora; scéna `?ukazka=krov-stolice`, výměna v `dum`)

Zadání v `docs/rozhodnuti-prvky-stavby.md` › 11 › Ruční kreslení prvků krovu (body 1–5, knihovna profilů).
- **Rovina zadání = okno** (`session/beam-place-defaults.ts`): metoda nese povolené roviny; v okně, kde nejde,
  je ve volbě Metoda zašedlá s vysvětlením. Výchozí metoda podle role a okna: v řezu vaznice a pozednice
  **průřezem** (klik = trám kolmo k řezu, délka a poloha na střed / před / za rovinou v info boxu), ostatní
  **tažením** v rovině řezu; v půdorysu jako dřív + **výměna**. Pásek „sloupek + vaznice“ jde i v řezu (klik
  sloupek, klik vaznice). Kleština tažená v řezu mezi dvěma krokvemi = párová dvojice (`beam.collarPair`).
  Příkaz `beam.inSection` (body výkresu u, z; bez druhého bodu průřez).
- **Automatické spoje** (`beam/auto-join.ts`): konec, který leží na líci, ose nebo uvnitř jiného trámu či
  desky (do 3 mm), dostane zakončení „k prvku“ – v řezu vždy, v půdorysu při kreslení dvěma body
  (`beam.create` `autoJoin`). „K prvku“ u trámu teď počítá skutečný vstup osy do tělesa (dřív nejbližší
  nekonečná rovina líce) – pásek po zvednutí vaznice dojde k jejímu spodnímu líci, ne k prodlouženému boku.
- **Výměna** – role `trimmer` (IfcMember MEMBER, 80/160, spodní líc), `beam.trimmer`: kolmo na první
  krokev v místě kliku, ve výšce a zarovnání krokve, konce k lícům obou krokví.
- **Přichytávání:** v řezu průsečík dvou hran (i s úrovní podlaží), osy trámů („osa trámu“, „konec osy“,
  „průsečík os“); v půdorysu popisky os a konců trámu a průsečík os.
- **Kóty k trámům:** v půdorysu odkaz obrysu `beam` (hrany 0–3 boky a čela, 4 osa; body rohy a konce osy,
  `beam/dim-points.ts`), nástroj Kóta je najde; v řezu horní / spodní hrana a osa (`edge: axis`), boky
  a osa (`side: axis`) – vše asociativní, zámek kóty posun odmítne.
- **Obrázky krovu** (`ui/beam-schema/`, upřesnění uživatele 2026-11-29 – „hezky“ jako průvodce střech):
  technická izometrie z hranolů kreslená v kódu (`iso.ts` vlastní rovnoběžné promítání, viditelné stěny,
  zakrývání vyplněním barvou papíru, šrafovaná čela; `pictures.ts` hranoly; `BeamPicture.tsx`). V info boxu
  nástroje Trám celkové schéma krovu (klik na prvek přepne roli a metodu) a pod ním obrázek aktivního prvku
  v kontextu s kótami šířky a výšky průřezu (krokev na pozednici a vaznici, pozednice na zdi, vaznice se
  sloupkem a pásky, párové kleštiny, výměny mezi krokvemi, nárožní krokev s námětky). Stejné obrázky má okno
  průvodce generátoru u každé záložky. Barvy jen tokeny motivu (světlý i tmavý ověřen).
- **Knihovna profilů** (`beam/profile.ts`, migrace 50 → 51): typ trámu má `profile` – obdélník, jekl
  (`rhs` t), I (`ipe` tw, tf), U (`u` tw, tf), L (`l` t); průřez = konvexní části → řez a půdorys jako
  sjednocení (jekl s dírou), 3D z těles částí, objem a **hmotnost** (dřevo 420, ocel 7850 kg/m³) v `beam.list`
  a výkazu (sloupec Hmotnost, Průřez „jekl 100/100/5“), IFC IfcRectangleHollow / IShape / UShape /
  LShapeProfileDef (šikmý konec = Brep z částí). Ocel S235 se šrafou Kovy; ocelový řez se v hrubé a střední
  podrobnosti vyčerní (`beam/csn.ts`). Vzorové profily IPE 160 / 200, jekl 100/100/5 a 120/80/5, U 120,
  L 60×60×6 (značky O1–O6). Editor typů → Trámy: Tvar průřezu, tloušťky, náhled tvaru, plocha.
- Testy `beam/k3-joins.test.ts`, `beam/dim-k3.test.ts`, `beam/profile.test.ts`, `section/snap-k3.test.ts`,
  `snap/axis-snap.test.ts`, `samples/krov-k3-sample.test.ts`, IFC `ifc/src/beam.test.ts`, AI
  `ai/scenario-k3.test.ts`, e2e `krov-k3.spec.ts`.

### Kroky z 2026-11-28 – v `docs/STAV-krov-s4.md`

## Rozhodl Code (k potvrzení)

- **Panel trámů podle makety A (2026-12-22):**
  - *Osa klikem na bod průřezu:* maketa píše „osa stojí, posune se trám (jako dnes)“, dnes je to ale obráceně –
    trám zůstane a posune se osa (přání uživatele, `docs/STAV-krov-s4.md`). Zůstává dnešní chování, věta
    nápovědy je opravená.
  - *Směr pohledu na průřez:* od začátku ke konci, kladné natočení po směru hodin – tak to počítá jádro
    (maketa kreslila opačný směr).
  - *Odmítnutá změna pásku:* červená věta „Nezměněno: …“ na místě výsledku, drží do další hodnoty.
  - *Kleštiny:* sekce je jen u kleštin s uloženou výškou (nakreslené metodou Kleština), jako dnes; výšku kleštin
    z generátoru určuje Nastavení krovu.
  - *Více trámů s různou osou:* žádný bod průřezu není vybraný (maketa měla modrý spodní střed).
  - *Nabídky zakončení a prvku* se otevírají vedle panelu, aby byl vidět obrázek i pole.
  - *Nízké okno a velikost Největší:* zmenší se náhled (nejméně 9 rem), sekce zůstanou rolovatelné.
  - *Počet kopií* začíná na 1 jako dnes (3 v maketě je jen příklad).
  - *Obrázek pásku a kleštiny* mění schéma i při psaní; u nového pásku je vaznice názorně ve výšce 2 700 mm.

- **Trám v řezu (pokyn uživatele 2026-11-30):** trám vyhraje nad každou konstrukcí (stěna, deska, skladba
  střechy) bez ohledu na prioritu materiálu – pokyn uživatele (šrafa obtéká trám), v Revitu Cut Geometry.
  Trám × trám (Revit Beam/Column join, Archicad priority): 1) priorita spojování materiálu (`joinRank`),
  2) role v krovu podle tesařské praxe – na čem prvek leží, to ho ořízne: pozednice = vaznice = vazný trám =
  obecný trám > sloupek > nárožní / úžlabní krokev > krokev > výměna > kleština, pásek, vzpěra; 3) větší
  průřez; 4) id. Platí jen v řezu (a v obsahu řezu pro AI): ve 3D je průnik stejné těleso a není vidět,
  půdorys krovu je pohled shora bez řezaných ploch (řez sloupků v půdorysu se s ničím nepřekrývá) – tam
  otevřené, kdyby bylo potřeba. Zakrývání pohledových hran za rovinou řezu bere plochu řezu před spojením
  (stejná plocha, žádné nové hrany). Šikmý řez trámem, který konstrukci jen okrajově prořízne (sloupek
  20 mm v desce), udělá v desce malý zářez – správně podle pravidla, model to tak má.
  Vaznice z generátoru (doplněk uživatele 2026-11-30 „vaznice celá, nezasahuje do ní střecha“): výška je
  správně – horní líc je pod spodním lícem krokví (`krov-vazby`: 3 000 vs. 3 040–3 190), do vaznice zasahuje
  jen podhled skladby pod krokvemi (SDK, parozábrana); ten se teď kolem vaznice ořízne, generátor beze změny.

- **Krov v pohledu (oprava 2026-11-30):** pohled kreslí jen to, co je opravdu vidět (Revit / Archicad skryté
  čáry): trám zakryje rovina střechy, která je na paprsku pohledu blíž (krokev pod střechou ne, pata krokve
  pod okapem ano, krokve vikýře v přesahu před hlavní střechou ano). Rovina střechy se do zakrývání počítá jen
  horním lícem (tloušťka střechy u okapu zatím trámy nezakrývá). Barevné výplně pohledových ploch (fáze)
  trámů zatím zakrývá nejbližší bod prvku – stačí pro stěny a desky, u krovu pod střechou otevřené.

- **S4d (2026-11-30):** pozice = čísla 1, 2, 3… (česká praxe), ne kódy podle role (K1, P1); počítají se
  automaticky, ruční přepsání zatím ne (Revit Mark ručně jde – otevřené). Stejná pozice = stejná role, typ,
  délka řeziva na 10 mm a stav (stávající a nové prvky mají různé pozice); varianty se nečíslují. Kusovník
  počítá všechny stavy, pro objednávku řeziva filtr na nové. Značky a popisy jsou ve výchozích stylech vypnuté
  (jinak by zahltily běžné půdorysy), výkresy krovu je zapínají místní úpravou pohledu / řezu. Příčná vazba
  vede první plnou vazbou (bez plných vazeb středem hřebene); podélný řez krovem zatím ne.

- **S4c (2026-11-30):** ležatá stolice stojí šikmými sloupky na podlaze (stropu) podkroví – vazný trám pod
  nimi se negeneruje (strop je deska); ležatá vaznice je obdélník nenatočený (tesařsky bývá natočená / pětiboká).
  Rozpěra má roli hambalek (vodorovný trám mezi hlavami – ve výkazu „Hambalek“). Pásky ležaté stolice jen
  v rovině vazby (podélné pásky k vaznici má stojatá stolice). Poloha vazby = osa sloupků od začátku hřebene
  (směr hřebene ze střechy); posun vazby a „Zamknout vše“ zamykají trámy – odemknutí jako dřív (Vrátit
  generátoru). Klíč vazby se mezi přepočty nemění, jen když se změní počet vazeb (rozteč).

- **Pásek (pokyn uživatele 2026-11-30, mění rozhodnutí z 2026-11-29):** pásek se zadává výškou spodní hrany na
  líci sloupku od podlahy a úhlem od vodorovné; „od podlahy“ = od úrovně podlaží sloupku (tesařsky: kde spodní
  hrana pásku protne líc sloupku). Vzdálenost spoje a délka jsou výsledek; zadání délkou ne. Výchozí 1800 mm /
  45°. Pásky v generátoru se zadávají stejně (jedna hodnota pro všechny plné vazby).
- **Připomínky ke krovu (2026-11-29):** Ve 3D jdou všechny metody klikem na prvky; dva body a průřez
  ne (přichytávání ve 3D zatím není) – sloupek ve 3D bere bod pod osou kliknutého trámu, jinak bod zásahu. Výška kleštiny
  ve 3D = „Výška začátku“ z info boxu jako v půdorysu. Ruční posun pásku (tažení, kóta k pásku) jeho umístění
  zruší (jako u pozednice); změna parametrů v info boxu ho vrátí. Číslem kóty v řezu jde zatím hýbat jen
  trámy (stěny a desky mají své úchopy); výšková kóta (praporek) číslo nemění. Klik na sloupek pod vaznicí
  vybere sloupek (Revit: menší / svislý prvek v místě kliku), vaznice je na Tab.

- **Krov podle schématu (2026-11-29):** schéma má svislé sloupky pod vaznicemi, je to tedy stojatá stolice
  (ležatá má šikmé sloupky) – předvolba se tak jmenuje. Podezdívka = stěna pod pozednicí (Revit / Archicad:
  nadezdívka je zeď, ne prvek krovu). Vzpěra vede od paty sloupku (150 nad podlahou) šikmo ven pod dolní
  kleštiny 250 mm od krokve; dolní kleštiny končí 100 mm za sloupkem; horní kleštiny leží na vaznicích;
  hambalek je jeden trám v ose vazby pod vaznicemi. Kleštiny plné vazby se kreslí v rovině vazby, i když
  v ní zrovna není krokev (krokve mají vlastní rozteč). Výchozí výšky: vaznice 55 %, dolní kleštiny 20 %
  výšky ref. čára → hřeben; rozteč plných vazeb nejvýš 4000.

- **K3 (2026-11-29):** spoj vzniká podle geometrie (konec do 3 mm od líce nebo uvnitř prvku), ne podle
  značky přichycení – stejně pro myš i AI. Prvek, ve kterém leží oba konce, se nepřipojuje; při více
  kandidátech trám před deskou, pak nejbližší líc. Osa trámu po změně cíle zůstává, těleso se protáhne
  (jako dřív u „k prvku“). V řezu `autoJoin` výchozí zapnutý, v půdorysu ho zapíná nástroj (AI volitelně).
- **K3 – průřez v řezu:** výchozí délka 4200 (rozteč vazeb ze zadání), na střed roviny řezu; vaznice
  se zarovnáním „horní líc“ (klik = horní hrana). Pásek klikem v příčném řezu jde do hloubky pohledu
  (aby byl vidět), v podélném na stranu kliku.
- **K3 – profily:** rozměry b × h = šířka × výška typu, souřadnice profilu jako IFC (stojina U a svislé
  rameno L na straně −X = pravý bok při pohledu od začátku); bez zaoblení (plocha IPE 160 = 1940 mm²,
  tabulková 2009). Hustota z kategorie materiálu (Dřevo 420, Kov 7850). Nová šrafa se nepřidala (katalog šraf je
  pevný dokument) – ocel má šrafu Kovy, vyčernění je pravidlo kresby. Výběr, přichytávání a spoje
  pracují s obalovým kvádrem profilu.
- **K3 – obrázky krovu:** celkové schéma je pevná stojatá stolice (ne z modelu); nárožní / úžlabní krokev
  a obecný trám v něm nejsou (mají jen obrázek v kontextu). Úžlabní krokev zatím kreslí stejný obrázek jako
  nárožní, okapová vaznice obrázek pozednice (osedlání se nemodeluje). V průvodci generátoru zůstalo
  parametrické schéma (počet krokví, výška kleštin, kóta) a obrázek prvku je přidaný pod pole záložky.
  Zakrývání po stěnách (malířův algoritmus) – u složitějších scén může být drobná chyba překrytí.

- Rozhodnutí ke krokům z 2026-11-28 jsou v `docs/STAV-krov-s4.md`.

## Otevřené

- Připomínky 2026-11-29: dočasné kóty při výběru trámu (jako u stěn) zatím ne – trám se umisťuje trvalou kótou;
  výšková kóta (praporek) k trámu číslem nehýbe; zvýraznění kandidáta Tabu ve 3D jen ve stavovém řádku.

- S4b: výměny (až otvory ve střeše), středové vaznice / sloupky / pásky (S4c), krokve u polovalby a
  nepravidelných obrysů jen podle obecného ořezu (bez ruční kontroly tesařem), kleštiny jen mezi rovinami
  sdílejícími hřeben, rozteč od zvoleného bodu (ne jen rovnoměrně), vlastní průřez námětků, náhled krovu
  v okně průvodce ve 3D (teď schéma).

- Krov v řezu: pohledové hrany stěn a střechy, tesařské spoje (plátování, osedlání krokve na vaznici).
- S4a: popis trámu v půdorysu (značka), přichytávání k trámům ve 3D, natočení kolem svislé osy myší, trám
  přes víc podlaží.
- K3: ruční výměna (`beam.trimmer`) krokve nepřeruší – přeruší je jen výměny generátoru u otvorů ve střeše
  (vikýř, 2026-11-30); automatický spoj ke střeše (konec na
  rovině střechy), délková kóta po ose šikmého trámu v řezu (teď vodorovná / svislá), zaoblení ocelových
  profilů, profily HEA / HEB a lepené dřevo v knihovně, schéma krovu z modelu (3D náhled generátoru).

## Další krok

0. **Krov – plán (schválen uživatelem, spouštět postupně po jeho vyzkoušení):**
   - ~~S4b – generátor základní~~ hotovo 2026-11-28 (okno průvodce, `roofFrames`, migrace 47 → 48).
   - ~~S4c – plné vazby~~ hotovo 2026-11-30 (ležatá stolice, stávající krov: posun vazby a zámek). Původně: v záložce Vaznice středové vaznice (výška k podlaží), sloupky, pásky (do Y /
     k vaznici) v plných vazbách po zadané rozteči (kleštiny už generuje S4b – v plných vazbách jen u sloupků) – pro novou i **stávající** soustavu (vygenerovat podle typu stolice, posunout
     na zaměření, zamknout); stojatá / ležatá stolice, vzpěry.
   - ~~S4d – výstupy~~ hotovo 2026-11-30. Původně: kusovník pro tesaře s označením prvků (značka v půdorysu krovu, délka, počet, objem
     m³ po průřezech), výkres půdorys krovu (popisy prvků), příčná vazba (řez s kótami a popisy).
   - ~~Hned po krovu – vikýř~~ hotovo 2026-11-30 – v `docs/STAV-vikyr.md` (výměny u otvorů ve střeše
     `roof-frame/trimmers.ts`, krokve přerušené výměnou, pozednice přetnutá otvorem).

## Rozhodl Code (ukázka dům s podkrovím 2026-12-22, k potvrzení)

1. Dvě střešní okna v sousedních polích mají mezi sebou **jednu společnou krokev** uprostřed mezery, když se do ní dvě
   nevejdou (tesařská praxe: krokev mezi okny nese obě výměny) – DP-8.
2. Volba „Krokev v přesahu štítu“ vypnutá: přesah nese laťování, první krokev je u líce štítu (DP-9).

## Rozhodl Code (materiál trámu v řezu 2026-12-31, k potvrzení)

1. **Kříž jen u dřeva** (kategorie materiálu Dřevo). Plný průřez z betonu, oceli nebo jiného materiálu má v řezu šrafu a výplň
   materiálu od střední podrobnosti, stejně jako stěny a desky; v hrubé jen obrys. Ocelové profily se kreslí jako dřív.
2. **Sloup v půdorysu stejně** (doplněno týž den na pokyn koordinátora): betonový nebo plný ocelový sloup má od střední
   podrobnosti šrafu a výplň materiálu, kříž jen dřevěný.
3. **Hrubá podrobnost:** sloup v půdorysu má výplň jako nosná stěna, tedy ve Studii šedou, v Projektu žádnou. Barva jde ze stylu
   přes funkci grafiky, vlastní výplň sloupu má přednost. Trám v řezu má v hrubé dál jen obrys.
