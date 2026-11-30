# BIM-light – stav: krov

Krov S4 (trám, generátor, výstupy) – vyčleněno z `docs/STAV-strechy.md` 2026-11-28 (souhlas uživatele, čisté
přesunutí). Střechy S1–S3 a jejich rozhodnutí jsou dál v `docs/STAV-strechy.md`. Zadání:
`docs/rozhodnuti-prvky-stavby.md` sekce 11 (krovy) a 15 (výměny, vikýře).

## Hotovo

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

### Kreslení krovu v půdorysu – metody umístění podle prvku, 2026-11-28 (požadavek uživatele; scéna `?ukazka=krov-pudorys`)

**Vzor:** Archicad – spodek sloupu na domovském podlaží, vršek navázaný na podlaží nebo prvek (Top Link),
trám s referenční osou, konce svisle / vodorovně / pod úhlem
([Graphisoft – Define Top Link](https://help.graphisoft.com/AC/28/INT/_AC28_Help/040_ElementsVB/040_ElementsVB-5.htm)).
Pro SEMA / hsbcad / Dietrich's jsem návod k pásku nenašel – pásek podle tesařské praxe (ve svislé rovině
vaznice, na střed sloupku, úhel nebo rameno).

**Postup kreslení stojaté stolice v půdorysu** (nástroj Trám, J; info box → Prvek krovu → Umístění, metoda
podle role, jde změnit; každá metoda = jeden příkaz, stejně pro AI):
- **Pozednice** – klik na zeď (`beam.onWall`): na koruně zdi (výška = vršek zdi bez střechy, nadezdívka),
  spodním lícem na koruně, k vnějšímu / vnitřnímu líci zdi nebo na střed. Uložená vazba `place: wall` – posun
  nebo zvýšení zdi pozednici posune.
- **Vaznice** – dva body (`beam.create` + `underRoof`): „Horní líc pod krokvemi“ = výška z roviny střechy
  (spodní líc nosné vrstvy) nad osou, vazba `place: underRoof` sleduje sklon i výšku střechy; bez ní výška
  z info boxu.
- **Sloupek** – klik na místo (přichytávání k ose vaznice), druhý klik na vaznici (`beam.post`): spodek na
  horním líci desky pod bodem (zakončení k prvku), vršek k spodnímu líci vaznice (zakončení k prvku –
  sleduje její posun); nebo vršek výškou.
- **Pásek** – klik na sloupek a na vaznici (`beam.brace`): ve svislé rovině vaznice na střed sloupku, na
  stranu kliku, úhel (výchozí 45°) a rameno na vaznici od osy sloupku (výchozí 800 mm), konce k lícům
  sloupku a vaznice (vztah).
- **Krokev** – klik do šikmé plochy střechy (`beam.rafterAt`): ve spádnici od okapu (s přesahem) ke hřebeni,
  spodní líc v referenční rovině, konce podle střechy. Krokve v rozteči: kopie s polem nebo generátor S4b.
- **Kleština** – klik na krokev a protější krokev (`beam.collarPair`): **párová** po obou stranách krokví ve
  výšce „Výška začátku“, konce k hornímu líci krokví (vztah).
- **Podlaží:** krov se kreslí do podlaží podkroví (výška podlaží = horní líc stropu pod ním). Trám o víc než
  konstrukční výšku + 1,5 m nad svým podlažím ukáže v info boxu upozornění s tlačítkem **Nastavit výšku
  podlaží na strop pod ním** (`storey.update`; trámy jdou s podlažím). `beam.list` vrací `place`, `offStorey`.
- Při shodné vzdálenosti se klikem vybere menší prvek (sloupek pod vaznicí). Ruční posun trámu nebo konce
  vazbu umístění zruší. Testy `beam/place.test.ts`, AI `ai/scenario-place.test.ts`, e2e `krov-pudorys.spec.ts`.

### Kresba krovu podle ČSN a české praxe, ovládání nástrojů, 2026-11-28 (hlášení uživatele; scéna `?ukazka=krov-csn`)

**Zdroje a co z nich platí** (plné texty norem nejsou volně dostupné – co se nedalo ověřit, je v
`docs/STAV-rozhodnuti.md` jako Rozhodl Code):
- ČSN 01 3420 Výkresy pozemních staveb – kreslení výkresů stavební části (2004), kap. 6.13 Kreslení střech;
  obsah podle náhledu normy (normservis.cz, agentura-cas.cz). Norma se netýká výkresů nosných konstrukcí
  (výkres krovu jako výrobní / tesařský výkres jde podle praxe a ČSN EN ISO 4157 – označování prvků).
- Výukové materiály SPŠ Příbram (POS, zobrazování krovů): **půdorys krovu = pohled shora na nosnou
  konstrukci bez krytiny**; **vodorovné prvky** (pozednice, vaznice, kleštiny, hambalky, vazné trámy)
  **silnější čarou**, **šikmé prvky** (krokve, pásky, vzpěry, ztužení) **tenčí čarou**; půdorys krovu
  a svislý řez (příčná vazba) se kreslí spolu.
- Ukázka FA ČVUT (atelier, plná vazba 1:30): popisy prvků v příčné vazbě (krokev, hambalek, vazný trám,
  pásek, sloupek).

**Pravidla v programu** (`beam/csn.ts`, vše přes funkci grafiky – pera kategorie, žádné pevné mm):
- **Příčný řez dřevem** (rovina řezu napříč osou – sloupek v půdorysu, krokev v řezu kolmém na ni): obrys
  perem řezu a **úhlopříčky** v hrubé i střední podrobnosti, v jemné **šrafa dřeva** (materiál).
- **Podélný řez** (prvek proříznutý ve své ose – krokev v řezu její rovinou): bez úhlopříček, šrafa dřeva
  od střední podrobnosti (dřív měl kříž, to bylo chybně).
- **Pohled shora** (část pod rovinou řezu – půdorys krovu s rovinou řezu nad hřebenem): vodorovný prvek
  (sklon osy do 5°) perem pohledu, šikmý tenkým perem (pero vrstev kategorie).
- **Nad rovinou řezu čárkovaně** (jako střecha a deska nad řezem, ČSN 01 3420 – konstrukce nad rovinou
  řezu); v jemné podrobnosti osa prvku čerchovaně.
- Testy `beam/csn.test.ts` („ČSN 01 3420 / …“), upravené `beam/draw.test.ts`.

**Ovládání (hlášení uživatele):** klik na ikonu palety vždy přepne i info box (kreslicí nástroj ukáže svoje
nastavení i při vybraném prvku – dřív po Střeše klik na Trám ukazoval vybranou střechu); Typy trámů otevře
editor typů na záložce Trámy s typem role; v okně řezu je při Výběru šipka (dřív ručička), při kreslení kříž,
ručička jen při posunu výkresu prostředním tlačítkem. E2E `nastroje-paleta.spec.ts` (všechny dvojice ikon).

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

## Rozhodl Code (k potvrzení)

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

- **Pozednice na koruně zdi (2026-11-28, hlášení uživatele):** stěna připojená ke střeše končí pod
  pozednicí (obecné pravidlo v jádře, platí i pro ruční krov) – podrobně v `docs/STAV-strechy.md`.
  Scéna `krov-generator` už střechy ve 3D neskrývá (krov bez střechy ukazuje `krov-skryti`).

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
- K3: krokve přerušené výměnou (výměna zatím jen leží mezi nimi), automatický spoj ke střeše (konec na
  rovině střechy), délková kóta po ose šikmého trámu v řezu (teď vodorovná / svislá), zaoblení ocelových
  profilů, profily HEA / HEB a lepené dřevo v knihovně, schéma krovu z modelu (3D náhled generátoru).

## Další krok

0. **Krov – plán (schválen uživatelem, spouštět postupně po jeho vyzkoušení):**
   - ~~S4b – generátor základní~~ hotovo 2026-11-28 (okno průvodce, `roofFrames`, migrace 47 → 48).
   - **S4c – plné vazby:** stojatá stolice se 2 vaznicemi hotová 2026-11-29 (předvolba standing2); zbývá: v záložce Vaznice středové vaznice (výška k podlaží), sloupky, pásky (do Y /
     k vaznici) v plných vazbách po zadané rozteči (kleštiny už generuje S4b – v plných vazbách jen u sloupků) – pro novou i **stávající** soustavu (vygenerovat podle typu stolice, posunout
     na zaměření, zamknout); stojatá / ležatá stolice, vzpěry.
   - **S4d – výstupy:** kusovník pro tesaře s označením prvků (značka v půdorysu krovu, délka, počet, objem
     m³ po průřezech), výkres půdorys krovu (popisy prvků), příčná vazba (řez s kótami a popisy).
   - **Hned po krovu – vikýř** (sekce 15): pultový vikýř uživatelova projektu (čelní stěna, bočnice,
     pultová střecha, napojení na hlavní střechu, otvor v hlavní střeše, výměny v krovu); vyžaduje okna
     a dveře (etapa 4) pro okno v čele – rozdělit na vikýř bez okna + okno.
