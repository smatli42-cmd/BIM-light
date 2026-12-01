# BIM-light – stav práce, archiv 3 (podrobnosti hotových kroků 2026-11-29 a 2026-11-30)

Přesunuto z `docs/STAV.md` 2026-12-01 se souhlasem uživatele (základ 33, STAV.md měl 41 KB). V `STAV.md` zůstaly nadpisy.

### Výšková kóta šipkou s odkazovou čarou (pokyn uživatele 2026-11-30, vzor detailu R1) – v `docs/STAV-rezy.md` (Rozhodl Code), scéna `?ukazka=vyskova-sipka`

- V řezu nový tvar výškové kóty: otevřená šipka hrotem na hranu, svislá čára, rameno s hodnotou (+7,951);
  kótovat jdou i hranice vrstev skladby desek a střech. Volba v nástroji a v kartě, tažení ramene, AI příkazy.

### Odkazová čára popisky místnosti (pokyn uživatele 2026-11-30) – scéna `?ukazka=mistnost-odkaz`, komora ve 2.NP v `dum`

- Data `Room.tagLeader` = body lomu, volitelný konec (bez něj = bod uvnitř, Revit Attached End), zakončení
  (tečka / šipka / nic); migrace 59 → 60. Pravidla v jádře (`room/leader.ts`): čára míří na střed celého
  bloku razítka (podle počtu řádků stylu, připomínka uživatele 2026-11-30; lomená na bok ve výšce středu),
  začíná na jeho okraji; lom v přímce se sousedy zmizí. Kresba perem z funkce grafiky
  (`room/draw-leader.ts`), položka stylu **Odkaz popisky místnosti** (`room.tagLeader`) ji hromadně skryje.
- Příkazy `room.setTagLeader`, `room.moveTagLeaderPoint`, `room.addTagLeaderElbow`,
  `room.removeTagLeaderElbow`; `room.update stampAt` mimo obrys čáru zapne; dotaz `room.tagLeaders`; čára
  jde s místností při přesunu / kopii / zrcadlení. UI: přepínač a zakončení v info boxu, úchyty (konec, lomy,
  kolečko v půlce úseku přidá lom), pravý klik / Del lom odebere, číslo v trackeru = vzdálenost.
  AI scénář, testy jádra, e2e `mistnost-odkaz.spec.ts`, nápověda `prvky/mistnosti.md` (nová stránka).

### Ikony – pravidla stylu, galerie, obecné akce z Lucide (připomínka uživatele 2026-11-30) – zkusit `…/BIM-light/#ikony` (Nastavení ▸ Galerie ikon)

- Pravidla stylu ikon v `docs/koncepce-rozhrani.md` 6a (mřížka 24, okraj 2, tah 1,5 / u malých 2, kulaté
  konce, bez výplní, `currentColor`, jen 2D, jazyk skupin). Katalog `ui/icons/catalog.ts` (skupina, kde použitá).
- 38 obecných ikon z Lucide (ISC, jen cesty SVG v `ui/icons/paths-lucide.ts`, licence `docs/licence-ikon.md`).
- Galerie ikon: všechny ikony ve velikostech Malé / Střední / Velké (16 / 20 / 24), světle i tmavě, zdroj
  a místo použití; nahoře varianty A / B / C pro Desku, Trám, Vikýř a Místnost.
- **Čeká na výběr uživatele:** směr BIM ikon (varianty v galerii, seznam a doporučení v `docs/navrh-ikon.md`);
  pak krok 2 – překreslit všechny BIM ikony najednou. Testy `ui/icons/icons.test.ts`.

### Tab a karta prvku (připomínka uživatele 2026-11-30) – scéna `?ukazka=tab-karta`

- Karta prvku ukazuje vždy kandidáta Tabu (jako tooltip v Revitu): po Tabu hned, bez prodlevy ½ s, dole
  pořadí „2 / 3 – Tab další“; **Shift+Tab** zpět; klik vybere tohoto kandidáta a karta i zvýraznění na něm
  zůstanou, dokud kurzor neodjede z prvků pod ním. Půdorys, řez i 3D, Výběr i Trám (`session/pick-cycle.ts`
  – `card`, `next(back)`; karta jen zobrazuje). Kandidát skupiny zastupuje prvek pod kurzorem.
- Rozhodl Code: ve 3D se kandidát Tabu zruší pohybem o víc než 4 px (dřív zůstal do kliku); v nástroji Trám
  se karta ukáže jen po Tabu (bez Tabu karta při kreslení dál není). E2E `tab-karta.spec.ts`, nápověda
  Ovládání.

### Trám v řezu – šrafa konstrukce obtéká trám, pozednice ořízne krokev (pokyn uživatele 2026-11-30) – v `docs/STAV-krov.md` (Rozhodl Code), scéna `?ukazka=tram-v-rezu`

- Průřez trámu se v řezu odečte z řezu stěny, desky i skladby střechy (`section/beam-joins.ts`); trám má
  vždy vlastní obrys a křížek (ČSN), sdílená hrana se kreslí jednou. Trám × trám: priorita spojování
  materiálu, pak role v krovu (pozednice / vaznice / vazný trám > sloupek > nárožní > krokev > ztužení),
  pak větší průřez. Obsah řezu pro AI (`section.elements`) ukáže výřez v kusu (`holes`); AI scénář, nápověda.

### Oprava: krov v pohledu prosvítal střechou (hlášení uživatele 2026-11-30) – v `docs/STAV-krov.md` (Rozhodl Code), scéna `?ukazka=krov-pohled-zakryt`

- Zakrývání v pohledu a řezu porovnává u šikmých rovin střechy a u trámů hloubku v každém bodě výkresu
  (`section/surface-depth.ts`), ne jen nejbližší bod prvku: krokve, vaznice a kleštiny pod střechou zmizely,
  paty krokví pod okapem a štítové krokve zůstaly; přední rovina střechy zakryje i zadní rovinu téže střechy
  (zadní vikýř). Řez zevnitř a 3D beze změny.

### Vikýř – pultový vikýř, otvor ve střeše, výměny v krovu (2026-11-30) – v `docs/STAV-vikyr.md` (průzkum, Rozhodl Code 1–11), scéna `?ukazka=vikyr`, vikýř i v `dum`

- Vikýř jako generátor dílů (čelo, bočnice, střecha vikýře, otvor v hlavní střeše) se zámkem ručních úprav;
  čelo na střeše nebo v líci fasády (francouzská okna do podlahy); okna v čele; nástroj Vikýř s náhledem,
  info box, úchyty v půdorysu; spodek stěny na střeše (`wall.attachRoofBase`); otvor ve střeše jako otvor
  v desce s hostitelem střechou; výměny a krajní krokve v krovu, krokve vikýře v kusovníku; migrace 58 → 59.

### Spodní lišta v jednom řádku, nahoře o řádek méně (připomínka uživatele 2026-11-30) – výchozí stránka

- Spodní lišta se nezalamuje: zoom, okna, trasování, přichytávání, vrstvy, Kóty do, **Zobrazení ⋯**, nápověda
  nástroje (zkrácená „…“, celá v bublině) a souřadnice. V „Zobrazení ⋯“ s popisky: tloušťka čar, průchozí
  materiál, izolovat popisy, karty prvků, Odhalit, pozastavit skupiny, Pera a barvy, 3D, grafické přepisy,
  konstrukční zobrazení, fáze, měřítko šraf, rovina řezu; co se do úzkého okna nevejde, přeteče tam taky
  (`ui/bottom/overflow.ts`). Záložky pohledů jsou v záhlaví okna (půdorys, řez, výkaz). Exportovat IFC je
  v Souboru, Galerie napojení v Nastavení, název jádra v bublině značky. Rozhodl Code v `STAV-rozhodnuti.md`.

### Krov S4d – výstupy pro tesaře (2026-11-30) – v `docs/STAV-krov.md`, scéna `?ukazka=krov-kusovnik`, výkresy i v `dum`

- Pozice prvků krovu, výkazy **Kusovník krovu** a **Řezivo po průřezech** (migrace 57 → 58), značky pozic
  a popisy prvků jako položky stylu, příkaz `roofFrame.drawings` (Půdorys krovu, Příčná vazba s kótami).

### Krov S4c – plné vazby: ležatá stolice, stávající krov podle zaměření (2026-11-30) – v `docs/STAV-krov.md`, scény `?ukazka=krov-vazby`, `?ukazka=krov-lezata`

- Generátor krovu: stolice stojatá / **ležatá** (šikmé sloupky, rozpěra, pásky k rozpěře, kleštiny přes rozpětí),
  předvolba Ležatá stolice; **stávající krov**: `roofFrame.trusses`, `roofFrame.moveTruss` (vazba na zaměřenou
  polohu, zamkne), `roofFrame.lock` (Zamknout vše); info box trámu → Plná vazba. Bez migrace. Nápověda Krov.

### Nastavení kót ve stylu (pokyn uživatele 2026-11-30) – v `docs/STAV-koty-nastaveni.md` (průzkum Revit / Archicad / ČSN, Rozhodl Code 1–9), scéna `?ukazka=nastaveni-kot`

- Okno **Nastavení kót** (Nastavení ▸, panel Vrstvy, info box vybraných kót): zakončení (šikmá čárka / tečka /
  šipka / otevřená šipka) a velikost, pera kótovací a odkazové čáry a zakončení, výška a tučnost čísla, mezera
  čísla, mezera a přesah odkazové čáry, přesah kótovací čáry, pevná délka odkazové čáry, jednotky mm / cm / m,
  desetinná místa, koncové nuly, mezera tisíců; Výchozí (ČSN), Uložit jako styl…
- Příkaz `style.setDimensionSettings`, dotaz `style.dimensionSettings`, `style.create` s `dimension`; kóty
  v půdorysu i v řezu kreslí podle stylu; migrace zobrazení 10 → 11 a projektu 55 → 56 (vzhled beze změny);
  nápověda Nastavení kót; v ukázkovém domě styl „Projekt – kóty v m“.
- **Písmo** (navazující pokyn „písmo, co mám ve Windows“, scéna `?ukazka=pismo-kot`): písmo výkresu stylu
  (`style.setDrawingFont`) a písmo čísla kót (`fontFamily`); výběr s náhledem, Písma z Windows… přes
  `Platform.listFonts` (Local Font Access API), jinak běžná písma a ruční zadání; výška číslic měřená pro každé
  písmo; migrace zobrazení 11 → 12 a projektu 56 → 57 (Rozhodl Code 10–12).

### Písmo kót ISOCPEUR a číslo 1 mm nad kótou (pokyn uživatele 2026-11-30), scéna `?ukazka=koty-oken`

- Všechny texty výkresu z jádra (kóty, popisky, razítka) kreslí sandbox písmem ISOCPEUR
  (`apps/sandbox/src/render/drawing-font.ts`); náhrada osifont → Arial Narrow → bezpatkové.
- Mezera čísla nad kótovací čarou 1 mm (dříve 0,8); migrace zobrazení 9 → 10 a projektu 54 → 55 změní jen
  dosavadní výchozí 0,8, vlastní hodnota zůstane.
- ISOCPEUR je písmo Autodesku, do veřejného repa se nepřikládá – použije se, když je nainstalované v počítači.
  Se souhlasem uživatele přiložen volný osifont (ISO 3098, LGPL 3 s výjimkou pro písma,
  `apps/sandbox/src/assets/fonts`), po jeho načtení se plátna překreslí.
- Oprava (připomínka uživatele: mezera vypadala skoro jako výška čísla): výška textu z jádra je výška číslic
  a velkých písmen (ISO 3098), ne velikost „čtverce“ písma – číslice dřív měly jen ~1,8 mm a sedily výš.
  Sandbox změří poměr výšky číslic písma a text vystředí na střed číslic; platí pro všechny texty výkresu.

### Kótování oken a dveří podle ČSN 01 3420 (pokyn uživatele 2026-11-30) – v `docs/STAV-okna-dvere.md` (i Rozhodl Code 20–23), scéna `?ukazka=koty-oken`

- Kóta otvoru podle vzoru uživatele: nad čarou šířka „2 200“, pod ní „1 980 (850)“ (výška, v závorce parapet), dveře jen šířka; nejužší místo
  u polodrážky; Okótovat otvory (`dimension.openings`), kóta celé stěny i ruční kóta; výškové kóty parapetu
  a nadpraží v řezu a pohledu vázané na otvor (`levelDim.openings`); co se ukazuje = položky katalogu kresby
  stylu „Kóty oken a dveří“ (panel Vrstvy, `style.setParts`), bez migrace; nápověda Kóty oken a dveří.

### Nápověda N1 – panel, stránky v markdownu, přehledy příkazů a kláves (2026-11-30) – v `docs/STAV-napoveda.md` (i Rozhodl Code 1–5), zkusit `?napoveda`

- Návrh `docs/navrh-napovedy.md` schválen (všech pět doporučení). Panel Nápověda v pravé liště (kniha), rozcestník,
  hledání, Otevřít v okně; stránky `docs/napoveda/`; generované Všechny příkazy (z registru) a Všechny klávesy
  (jedna tabulka kláves `keys/key-table.ts`, z ní i zkratky nástrojů, test kolizí); `?napoveda=<id>`.

### Okna a dveře – popisky O01 a dveří, zateplení přes rám (2026-11-30) – v `docs/STAV-okna-dvere.md` (Rozhodl Code 5, 24–26), scéna `?ukazka=okna-popisky`

- Kroužek s označením u oken (automaticky podle pořadí, přepis, přečíslování, tažení), popiska dveří šířka /
  výška otvoru (vnitřní dveře 1970), položky stylu; vnější zateplení přes rám 30 mm v půdorysu, řezu i 3D.

### Okna a dveře – směr otevírání a kování v pohledech, co je vidět ve stylu (2026-11-30) – v `docs/STAV-okna-dvere.md` (Rozhodl Code 13, 18, 19), scéna `?ukazka=okna-otevirani`

- Podprvky kresby jako položky stylu (`style/parts.ts`), panel Vrstvy → Okna a dveře, příkazy `style.create`,
  `style.setParts`, `view.setParts`, dotaz `style.parts` (AI: styl ze slovního popisu); značky otevírání
  ČSN a kování v pohledech, kování v půdorysu.

### Připomínky k oknům a dveřím 1–7 (2026-11-30) – v `docs/STAV-okna-dvere.md` (i Rozhodl Code 6, 7, 15–17), scéna `?ukazka=okna-oblouk`

- Tvar parapetu v obloukové stěně: podle stěny (výchozí) / rovný, vnitřní i vnější zvlášť (`opening.setSillShape`,
  info box okna, půdorys, 3D, pohled, IFC); nápověda `docs/napoveda/prvky/okna-dvere.md`.
- Parapet (vnitřní i vnější) leží na spodním ostění, ne ve zdi – 3D, půdorys i pohled; oblouky ve 3D bez čar
  mezi dílky (rám a křídlo jedno těleso, hrany jen v rozích nad 25°) a hladce stínované (i obloukové stěny).
- Otvor v obloukové stěně bez zubů v půdorysu, řezu i 3D; volba otvoru „Ostění v oblouku“ radiálně / rovnoběžně
  (`opening.update` jambs); okno v oblouku rovné na tětivě; oblouk a kruh okna ve 3D hladce; vybrané okno a dveře
  ve 3D barvou výběru; nadpis Okno / Dveře / Nika / Otvor (info box, nabídka, karta, `opening.list` name);
  značka okna dosedá na ostění bez spáry; čitelné Hotovo v editoru okna. Čeká: vzhled značek oken a dveří od uživatele.

### Pásek zadaný výškou napojení na sloupek od podlahy a úhlem (pokyn uživatele 2026-11-30) – v `docs/STAV-krov.md` (i Rozhodl Code), scéna `?ukazka=krov-pasek-vyska`

- Pásek = výška spodní hrany na líci sloupku od podlahy + úhel; horní konec se dopočítá k vaznici, spoj a délka
  jsou výsledek (info box, `beam.list`); pásek mimo vaznici příkaz odmítne a info box upozorní; migrace 53 → 54;
  pásky i v plných vazbách generátoru krovu (záložka Vaznice).
- **Návrh k souhlasu (základ 33):** `docs/STAV-krov.md` má 42 KB (> 40 KB) – rozdělit podle sekcí: hotové kroky
  S4a–K3 (2026-11-28) do `docs/STAV-krov-2026-11-28.md`, v `STAV-krov.md` nechat novější kroky, Rozhodl Code a Otevřené.

### Připomínky k rozhraní – aktivní ikony, karta prvku u všech prvků, tlačítka Zobrazení v okně, záhlaví 3D (2026-11-30) – v `docs/STAV-rozhrani.md` (i Rozhodl Code), scéna `?ukazka=ui-pripominky`

### Okna a dveře F1–F4 (jádro, kresba, rozhraní, výstupy) – 2026-11-29, v `docs/STAV-okna-dvere.md` (i Rozhodl Code 1–8), scéna `?ukazka=okna-dvere`

- Rozbor `docs/okna-dvere-rozbor.md`, katalog `docs/katalog-okna-dvere.md`. Okno / dveře = výplň otvoru s typem
  O1 / D1 ze 17 šablon, mřížka polí (základ 18), tvar, osazení, ostění zalomené / šikmé, parapety, zábradlí;
  půdorys ČSN ve 3 podrobnostech, 3D, okna ve fasádě; Výpis oken a dveří; migrace 51 → 52. Nástroje Okno (Shift+O) / Dveře (Shift+D), info box
  Instance / Typ, editor okna s pohledem, dělením a 3D náhledem, záložka v Editoru typů. IFC IfcWindow / IfcDoor s typy a Pset; kování (klika, zámek, závěsy… – data, 3D, výpis, migrace 52 → 53); okna a dveře
  v ukázkovém domě (`?ukazka=dum`, francouzské okno ve 2.NP).

### Ukládání projektu – nabídka Soubor, průběžné ukládání, obnova (rozhodnutí 17, 17a, 2026-11-29) – v `docs/STAV-ukladani.md` (i Rozhodl Code 1–14)

- Soubor › Nový, Otevřít…, Uložit (Ctrl+S), Uložit jako… (Ctrl+Shift+S), Poslední projekty, Verze v prohlížeči;
  hvězdička neuloženo, varování při zavření záložky; průběžné ukládání do prohlížeče (atomicky, 20 verzí, kvóta),
  obnova neuložené práce při startu; ukázka je samostatný projekt. Zkusit `…/BIM-light/` (scéna se nepřidává).

### Připomínky ke krovu – pásky, Tab, 3D, kóty (2026-11-29) – v `docs/STAV-krov.md` (i Rozhodl Code), scéna `?ukazka=krov-pasky`

- Hotový pásek a kleština jdou upravit (info box, `beam.setBrace` / `beam.setCollar`) a sledují sloupek, vaznici,
  krokve; „Vzdálenost spoje s vaznicí od osy sloupku“ s náhledem a kótou; Tab mezi prvky pod kurzorem v nástroji
  Trám (půdorys, řez, 3D), sloupek pod vaznicí jde vybrat; ve 3D všechny metody klikem na prvky (pozednice, sloupek, pásek, kleština, výměna, krokev); číslo kóty
  v půdorysu i v řezu posune trám (`sectionDim.setValue`).

### Krov podle schématu uživatele – stojatá stolice se 2 vaznicemi (2026-11-29) – v `docs/STAV-krov.md`, scéna `?ukazka=krov-schema`

- Role hambalek a vzpěra; generátor krovu – plné vazby (2 vaznice na sloupcích, vzpěry, dolní a horní kleštiny,
  hambalek), předvolba v okně průvodce; krov ukázkového domu touto skladbou.

### Krov K3 – ruční kreslení prvků krovu (2026-11-29) – v `docs/STAV-krov.md` (i Rozhodl Code), scéna `?ukazka=krov-stolice`

- Rovina zadání = okno (metody zašedlé s vysvětlením), v řezu průřez kliknutím, tažení a pásek klikem; automatické
  spoje „k prvku“; výměna (role trimmer); přichycení na osy a průsečíky; kóty k hraně a ose trámu; schéma krovu
  v info boxu; knihovna profilů (jekl, IPE, U, L – řez, 3D, hmotnost, IFC), migrace 50 → 51.

### Vršek stěny s názvy podlaží a Ke střeše vždy, podlaží střechy posunem (připomínky uživatele, 2026-11-29) – v `docs/STAV-strechy.md` (i Rozhodl Code), scéna `?ukazka=strecha-podlazi`

### Domovské podlaží střechy a Del ve 3D (připomínky uživatele, 2026-11-29) – v `docs/STAV-strechy.md` a `docs/STAV-3d.md` (i Rozhodl Code), scéna `?ukazka=strecha-podlazi`

### Odolnost a bezpečný start – základ 35 (pokyn uživatele, 2026-11-29) – v `docs/STAV-odolnost.md` (i Rozhodl Code 1–8), zkusit `…/BIM-light/?bezpecne`

### Napojení stěn v rohu – styl, výška, pozednice u štítu (hlášení uživatele, 2026-11-29) – v `docs/STAV-napojeni.md` (i Rozhodl Code k potvrzení), scéna `?ukazka=napojeni-sten`

### Skupiny podle rozboru – schválené body 1–19 hotové (2026-11-29) – v `docs/skupiny-rozbor.md` a `docs/STAV-skupiny.md`, scéna `?ukazka=skupiny`; otočit / zrcadlit všechny druhy, 7 chyb, vyloučit / obnovit, počátek, typ, podlaží, výkaz skupin, Alt+G, Tab ve 3D

### Výběr skupin klikem v půdorysu, řezu i 3D, Ctrl+klik, Tab jako v Revitu (oprava, 2026-11-29) – v `docs/STAV-skupiny.md`, scéna `?ukazka=skupiny`

### Skupiny prvků K2, fáze A i B (2026-11-29) – v `docs/STAV-skupiny.md`, scéna `?ukazka=skupiny`; M / K / P / R / F nad celou skupinou, Propojená / Samostatná v panelu

### Prodloužit (Shift+E) a Oříznout (Shift+T) stěn a trámů (2026-11-29) – v `docs/STAV-upravy.md` (i Rozhodl Code k potvrzení), scéna `?ukazka=prodlouzit-oriznout`

### Přesun a kopie s pomocnou čarou pro všechny prvky, půdorys i řez (K1, 2026-11-29) – v `docs/STAV-presun-kopie.md`, scéna `?ukazka=presun-kopie`

- Oprava: kopie / přesun se přichytí i k vybraným prvkům (příčka). Jádro `transform/` (registr posunovačů), příkazy
  `selection.move` / `selection.copy`, `selection.copyArray` pro všechny druhy; 15°, rovnoběžky / kolmice k hranám,
  Tab úhel, vícenásobná kopie, pole rozteč / celková délka, M / K / P i v okně řezu. Rozhodl Code (kóty, řez,
  výchozí „od originálu“…) v `docs/STAV-presun-kopie.md`.
