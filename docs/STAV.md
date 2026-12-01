# BIM-light – stav práce

Aktualizuje Claude Code na konci každého kroku. Poslední změna: 2026-12-01 – trasování podlaží (šedý odkaz, přichytávání k odkazu, zapamatování, Shift+F2); správa podlaží (okno Nastavení podlaží, vložit nad / pod, 1.PP, duplikovat, číslování, úrovně v řezu); vikýř etapa 1: typ vikýře (skladby čela, bočnic, střechy), napojené rohy, přerušená nadezdívka pod čelem; 2026-11-30 – odkazová čára popisky místnosti (rovná i lomená, úchyty, zapne se posunem razítka ven); ikony: pravidla stylu, galerie ikon, obecné akce z Lucide (BIM ikony čekají na výběr uživatele); Tab a karta prvku (karta sleduje kandidáta Tabu); trám v řezu (šrafa obtéká trám, pozednice ořízne krokev); oprava: krov v pohledu prosvítal střechou; vikýř (pultový, otvor ve střeše, výměny v krovu, nástroj a úchyty); krov S4d (kusovník, výkresy krovu), krov S4c (ležatá stolice, stávající krov podle zaměření); nastavení kót ve stylu; písmo kót ISOCPEUR a 1 mm nad kótou; připomínky uživatele: rozhraní (karta prvku, 3D záhlaví), okna (oblouk, parapet, otevírání a kování ve stylu, kóty podle ČSN), pásek krovu výškou a úhlem, nápověda N1. Starší změny jsou v sekci Hotovo.

Etapa 0 (kroky 1–4, skupina A, doplněk šraf) a její rozhodnutí jsou v `docs/STAV-etapa-0.md`.
Stěny Z1–Z5 (hotovo a rozhodnutí, Z4 a Z5 k potvrzení) jsou v `docs/STAV-steny.md`.
Rozhraní UI1–UI5 je v `docs/STAV-rozhrani.md`, šrafy v `docs/STAV-srafy.md` (hotovo i rozhodnutí k potvrzení).

## Hotovo

### Trasování podlaží – šedý odkaz a přichytávání (připomínka uživatele 2026-12-01) – v `docs/STAV-rozhrani.md` (Rozhodl Code), scéna `?ukazka=trasovani`

- Odkaz jednou šedou (intenzita = odstín), výplně a šrafy plnou světlejší šedou (`trace/look.ts`); přichytávání
  k bodům a hranám stěn, desek, střech, otvorů a trámů odkazu (`snap/trace-snap.ts`, popisek „· odkaz“, bez
  napojení); volba v nabídce, Shift+F2, zapamatování (`bim-light.trace`); dotazy `trace.reference`, `plan.snapPoint`.

### Oprava vikýře v řezu (hlášení uživatele 2026-12-01) – v `docs/STAV-vikyr.md` (Rozhodl Code 18–20), scéna `?ukazka=vikyr-strecha`

- Střecha vikýře na hřeben (výchozí, sklon se spočítá; *Pod hřebenem o*, *Zadaným sklonem*), napojení na
  horní líc hlavní střechy (`roof.joinRoof`, Revit Join Roof) bez klínu a překryvu, střecha za řezem jako
  průmět těles vrstev; migrace 61 → 62.

### Správa podlaží – okno Nastavení podlaží (připomínka uživatele 2026-12-01) – v `docs/STAV-podlazi.md` (Rozhodl Code 1–7), scéna `?ukazka=podlazi`, 1.PP v `dum`

- Okno jako Archicad: Vložit nad / pod (1.PP), Duplikovat, Smazat, přečíslování; v řezu tažení a přejmenování úrovně.

### Vikýř – etapa 1: typ vikýře a skladby (cesta A schválena uživatelem 2026-12-01) – v `docs/STAV-vikyr.md` (Rozhodl Code 12–17 k potvrzení), scéna `?ukazka=vikyr-typ`, typ i v `dum`

- Typ vikýře (tvar, typ stěny čela a bočnic, střecha – *jako hlavní*), výchozí „Pultový – dřevěná rámová stěna“
  (rámová stěna 260), změna typu přestaví vikýře; příkazy `dormerType.*`, dotaz `dormerType.list`; rohy čela
  a bočnic jako uložená napojení; nadezdívka pod čelem v líci fasády přerušená otvorem; Editor typů › Vikýře;
  migrace 60 → 61.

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

### Střecha ve 3D, pozednice na koruně zdi, odpojení vršku stěny (2026-11-28) – v `docs/STAV-strechy.md`, scéna `?ukazka=strechy-pozednice`

### Krov – kreslení v půdorysu, metody umístění (2026-11-28) – v `docs/STAV-krov.md`, scéna `?ukazka=krov-pudorys`

### Kresba krovu podle ČSN, přepínání nástrojů, kurzor Výběru (2026-11-28) – v `docs/STAV-krov.md`, scéna `?ukazka=krov-csn`

### Krov S4b – generátor krovu s oknem průvodce (2026-11-28) – v `docs/STAV-krov.md`, scéna `?ukazka=krov-generator`, krov i v `?ukazka=dum`

### Typy střech v editoru typů, výběr střechy v řezu (2026-11-28) – v `docs/STAV-strechy.md`, scéna `?ukazka=strechy-typy-rez`

### Skrýt ve 3D ikonou, Zobrazit skryté prvky, 3D si pamatuje skryté (2026-11-28) – v `docs/STAV-3d.md`, scéna `?ukazka=skryti-pohled&3d`

### Skrývání ve 3D a dočasné skrytí / izolace výběru (2026-11-28) – v `docs/STAV-3d.md`, scéna `?ukazka=krov-skryti&3d`

### Krov S4a – zakončení podle střechy a Spojit prvky (E) (2026-11-28) – v `docs/STAV-krov.md`, scéna `?ukazka=krov-spojit`

### Krov S4a – oprava kreslení krokve v řezu, zakončení konců (2026-11-28) – v `docs/STAV-krov.md`, scéna `?ukazka=krov-rez`

### Krov S4a – prvek trám (2026-11-28) – v `docs/STAV-krov.md`, scéna `?ukazka=krov`, krov i v `?ukazka=dum`

### Rozhodnutí uživatele k bodům k potvrzení (2026-11-28) – scény `?ukazka=vyskove-koty-styly`, `?ukazka=elektro-barvy`

- Elektro: každá skupina vlastní odstín (Data modrá `#1f73c7`, Řízení vínová `#a3234f`), migrace 44 → 45
  jen u neupravených skupin; `electroType.list` vrací `groupColor` (`docs/STAV-elektro.md`).
- Výškové kóty samostatně ve Studii i v Projektu jako délkové kóty (půdorys: skupina stylu; řez: Řezy
  a pohledy jako délková kóta v řezu), migrace 45 → 46 (`docs/STAV-rezy.md`). Ukázkový dům má kótu podlahy
  i v Projektu.
- Potvrzená rozhodnutí označena v `STAV-materialy`, `STAV-strechy`, `STAV-rezy`, `STAV-popis-skladby`,
  `STAV-elektro`; návrh vlastních sestav rámečku v `katalog-elektro.md` část 9 (Elektro krok 2).

### Priority spojování vrstev – tabulka úrovní (2026-11-28) – v `docs/STAV-materialy.md`, scéna `?ukazka=priority-spojovani`

### Střechy S3 (stěny pod střechou, podkroví, IFC) – 2026-11-28, v `docs/STAV-strechy.md`, scéna `?ukazka=strechy-s3`

### Střechy S1 (jádro) a S2 (nástroj Střecha, klávesa H) – 2026-11-28, v `docs/STAV-strechy.md`, scény `?ukazka=strechy-polovalba`, `?ukazka=strechy-nastroj`, `?ukazka=strechy`

### Elektro, krok 1: knihovna typů a půdorysné značky (2026-11-27) – v `docs/STAV-elektro.md`, katalog `docs/katalog-elektro.md`

### Automatické pohledy 1–4, Obsah podle Arditu (2026-11-28) – v `docs/STAV-rezy.md`, scéna `?ukazka=pohledy`

### Popis skladby v řezu, i na střeše (2026-11-28) – v `docs/STAV-popis-skladby.md`, scéna `?ukazka=popis-skladeb`

### Řezy a pohledy, nástroj Řez, výškové kóty, záložky pohledů, úchopy v řezu (2026-11-27/28) – v `docs/STAV-rezy.md`, kroky z 2026-11-27 v `docs/STAV-rezy-archiv.md`

### Podlaha pod dveřmi, typy a vazba desek, místnosti, povrchy 2 a 3, spárořez (2026-11-27) – v `docs/STAV-archiv-2.md`

### Desky D1–D4, přesný otvor, velikost rozhraní, 3D pohledy (2026-11-27) – v `docs/STAV-archiv.md`

### Starší kroky (kóty, stěny Z7–Z10, editor typů, opravy 2026-11-26) – v `docs/STAV-archiv.md`

### Rozhraní UI1–UI5 hotovo (podrobnosti a rozhodnutí v `docs/STAV-rozhrani.md`)

### Stěny: Z1, Z2, Z3, Z4, Z5, Z6 hotovo (podrobnosti v `docs/STAV-steny.md`)
- Z1 typ a skladba (2026-11-24), Z2 napojování vrstev (2026-11-24), Z3 výška a IFC (2026-11-24),
  Z4 otvory (2026-11-25), Z5 oblouk (2026-11-25), **Z6 kresba v půdorysu (2026-11-26)**,
  **Z7 vlastnosti a úplný IFC**, **Z8 výkazy a popisky (2026-11-26, výše)**. Kroky Z9–Z10 podle plánu.

### Šrafy (ČSN 01 3420, tepelná izolace, velikost) hotovo (podrobnosti v `docs/STAV-srafy.md`)

## Rozhodl Code (k potvrzení)

V `docs/STAV-rozhodnuti.md` (vyčleněno 2026-11-28 kvůli velikosti); přesun a kopie (K1) v `docs/STAV-presun-kopie.md`; napojení stěn 1–8 v `docs/STAV-napojeni.md`; odolnost 1–8 v `docs/STAV-odolnost.md`.

## Další krok

Stav k 2026-11-29 noc (pátý přechod na jiný počítač, uživatel bude hodně testovat): vše je v `main` (`75b81f4`
+ tento zápis), CI zelené, žádná rozdělaná práce (všechny worktree sessions čisté, nic nad `origin/main`). Na novém
počítači stačí napsat „pokračuj“ (postup v `CLAUDE.md`), pracovní pokyny jsou v `docs/pracovni-postup.md`.
**Hotovo 2026-11-29 odpoledne a večer, k vyzkoušení:**
- **Připomínky ke krovu** (`?ukazka=krov-pasky`): metody klikem na prvky i ve 3D (pozednice, sloupek, pásek,
  kleština, výměna, krokev do střechy), Tab mezi prvky pod kurzorem v nástroji Trám, „Vzdálenost spoje s vaznicí
  od osy sloupku“ s náhledem, úprava hotového pásku a kleštiny v info boxu, kóta posune trám (půdorys i řez).
  Uživatel krovy dál kontroluje; Krov S4c / S4d spustit až po jeho připomínkách. `STAV-krov.md` rozdělen 2026-11-30 (starší kroky v `STAV-krov-s4.md`).
- **Ukládání projektu** (`docs/STAV-ukladani.md`, Rozhodl Code 1–14): nabídka Soubor (Nový, Otevřít, Uložit Ctrl+S,
  Uložit jako, Verze v prohlížeči, Poslední projekty), průběžné ukládání do IndexedDB, obnova po pádu. Uživatel ověřil: funguje.
- **Okna a dveře F1–F4 + kování** (`?ukazka=okna-dvere`, `docs/STAV-okna-dvere.md` Rozhodl Code 1–14, katalog
  `docs/katalog-okna-dvere.md`, rozbor `docs/okna-dvere-rozbor.md`): šablony, mřížka polí, ostění a nadpraží,
  značka ČSN, 3D, nástroje Shift+O / Shift+D, editor okna se 3D náhledem, výpis, IFC, kování; okna v `?ukazka=dum`.
**Začít tím, že uživatel vyzkouší** `okna-dvere` a `krov-pasky` a pošle připomínky (koordinátor je řadí a předává
sessions, kolidující do `docs/fronta-pripominek.md`). Ardit screenshoty oken: popis v `docs/okna-dvere-rozbor.md`.
Starší (2026-11-29 dopoledne): `strecha-podlazi`, K3 ruční kreslení krovu, `krov-schema`; 2026-11-28: střechy S3,
krov S4a / S4b, skrývání ve 3D – podrobně v `docs/STAV-krov.md`, `docs/STAV-strechy.md`, `docs/STAV-3d.md`.
Dříve k vyzkoušení: `krov-pudorys`, `skryti-pohled&3d`, `strechy-pozednice`, `krov-csn`,
`krov-generator`. Jeho první projekt: půdní vestavba se zachovaným krovem (stojatá stolice),
nová střecha, pultový vikýř s francouzskými okny.
Zapsáno do plánu (pokyn uživatele, zatím nedělat): režim řezu / pohledu skryté hrany / čárový / stínovaný se
sluncem a povrchy zap./vyp. (`katalog-pohledy-styly-zobrazeni.md`), šrafa řezu a povrchu zvlášť (`katalog-sraf-materialu.md`).
Zbývá ze skrývání: skryté prvky červeně i v půdorysu a řezu (dnes jen 3D).

**Čeká na rozhodnutí uživatele:** (body z 2026-11-27 a 2026-11-28 vyřízeny 2026-11-28)
- Zbylé body „Rozhodl Code“ bez potvrzení: napojení stěn 1–8 (`docs/STAV-napojeni.md`), Prodloužit / Oříznout 1–11 (`docs/STAV-upravy.md`), elektro 1, 4–9 (`docs/STAV-elektro.md`), řezy – automatické
  pohledy, uložení stropu, kóty v řezu, záložky (`docs/STAV-rezy.md`).
- Nově k potvrzení: ukládání 1–14 (`docs/STAV-ukladani.md`), okna a dveře 1–14 (`docs/STAV-okna-dvere.md`),
  krov – pásky, Tab, kóty trámů (`docs/STAV-krov.md`).
- Nápověda: pravidlo „ke každé nové funkci odstavec nápovědy“ do `CLAUDE.md` (rozhodnutí 4a, text v
  `docs/navrh-napovedy.md` 4.4) čeká na pokyn uživatele; ostatní body návrhu schváleny 2026-11-30.
- Legenda značek uživatele (Corel SVG, zdroj tvarů elektro značek) je jen na původním počítači
  v `D:\Download\legenda elektro znacek.svg` (mimo repo, repo je veřejné); tvary už jsou v knihovně jádra.

0. **Vikýř hotový 2026-11-30** (`docs/STAV-vikyr.md`, `?ukazka=vikyr`) – čeká na vyzkoušení uživatelem; další
   typy vikýřů, oplechování a otvor ve střeše v IFC v Otevřené `docs/STAV-vikyr.md`. Krov S4c a S4d hotové. S4a (trám) a S4b (generátor
   s oknem průvodce, migrace 47 → 48) hotovo 2026-11-28. Zbývá i mansarda, vložení bodu obrysu, vazba střechy na stěny.
1. **Řezy – dál:** výškové kóty terénu (parapety a nadpraží hotové 2026-11-30), tlačítko „plné praporky“ ve stylu, „Řez A / Řez B“ v rozbalovači 3D okna (data:
   `section.list` → `cutPlane3d`), okna a dveře v řezu (etapa 4), terén.
2. **Spáry ve 3D** (3D okno) z dotazu `covering.joints` (tvar ve `docs/STAV-3d.md` / popis dotazu v registru).
3. **Podlahy a stropy** (poslední část povrchů místností) a rozvinutý pohled stěny se spárořezem (Otevřené).
4. Zbylé body „Rozhodl Code (k potvrzení)“ projít s uživatelem (viz výše).
5. **Elektro, krok 2** (po probrání se screenshoty Arditu): nástroj pro vkládání a výběr elektro prvků, vlastní sestavy rámečku,
   vazby vypínač → svítidla, okruhy a rozvaděč, legenda značek (vzor legendy Arditu, nový zdroj výkazu) – podrobně „Další krok“ v `docs/STAV-elektro.md`.

**Uživatel může vyzkoušet** (ukázky `…/BIM-light/?ukazka=<klíč>`): `trasovani`, `vikyr`, `skupiny`, `prodlouzit-oriznout`, `presun-kopie`, `krov-pudorys`, `skryti-pohled` (s `&3d`), `strechy-pozednice`, `krov-csn`, `krov-generator`, `krov-spojit`, `strechy-typy-rez`, `krov-rez`, `krov`, `strechy-s3`, `vyskove-koty-styly`, `elektro-barvy`, `priority-spojovani`, `strechy-polovalba`, `strechy-nastroj`, `strechy`, `popis-skladeb`, `rezy-uchopy`, `elektro`, `rezy`, `podlaha-dvere`, `typy-desek`, `desky-vazba`,
`sparorez`, `povrchy`, `mistnosti`, `desky-d4`, `desky-presny-otvor`, `desky-otvory`, `desky-kresleni`,
`desky`, `dum` (i s `&3d`). Starší seznam „vyzkouší“ je v `docs/STAV-archiv.md`.

## Otevřené

- **Podlaží:** smazání podlaží, ke kterému vedou vršky stěn zespodu, a přichytávání úrovně v řezu – v
  `docs/STAV-podlazi.md` (Otevřené).
- **Výšková kóta šipkou:** polohu hrotu po hraně mění zatím jen příkaz (`levelDim.move` s `at`); úchop hrotu
  v okně řezu, až o to uživatel řekne. Výchozí tvar ve stylu (Projekt = šipka v detailech) nezaveden – viz
  Rozhodl Code v `docs/STAV-rezy.md`.
- **Ikony:** čeká na výběr směru BIM ikon (`#ikony`, `docs/navrh-ikon.md`); nepoužité ikony (rezerva) ponechat, nebo smazat.
- **Odolnost:** ukládání projektu do IndexedDB podle sekce 17a (atomicky, N verzí, persist, kvóta), hlášky na úrovni aplikace – `docs/STAV-odolnost.md`.
- **Přesun a kopie:** Otočit / Zrcadlit / Změnit velikost dál jen se stěnami; elektro výběr v sandboxu; podrobně v `docs/STAV-presun-kopie.md`.
- **Priority spojování:** výjimka priority u vrstvy skladby (teď ne, pokyn uživatele), další v `docs/STAV-materialy.md`.
- **Popis skladby v půdorysu (podkroví):** v půdorysu podkroví je střecha proříznutá rovinou řezu; popis by
  šel stejným jádrem (`composition-tag/cross.ts`) s kolmicí k průsečnici střechy, až o to uživatel řekne.

- **Detail napojení 1:5–1:10** (pokyn uživatele): kreslí se zvlášť jako 2D detail nad výřezem řezu (Revit
  Callout + 2D kresba, základ 22); model dává základní napojení pro 1:50 a 1:100. Zatím nedělat.
- **Uložení stropu – zbývá:** zateplení přes čelo u stěny s vazbou vršku na desku (D4), uložení v půdorysu,
  věnec / pozednice jako samostatný prvek, atika (přesah stěny nad deskou jiného podlaží).
- **Terén:** zatím není v modelu – RT / UT u kóty terénu a výška terénu v řezu jsou čísla zadaná u značky;
  až bude terén (situace, etapa), vezmou se z něj.
- **Řezy – zbývá:** výběr řezu rámečkem, přidání / ubrání zalomení u hotového
  řezu, úchyty hloubky pohledu v půdorysu, popis skladby v půdorysu, materiály a terén
  ve fasádě, okolní zástavba, šikmé střechy a schodiště (až budou prvky), hrany prvků za
  rovinou podrobněji (rohy šikmo viděných stěn, ostění u fasády), místnosti a kóty v řezu, výškové kóty
  parapetů a nadpraží na fasádě, uložení vlastní polohy výškových kót.

- **Povrchy – zbývá:** okno typů úprav (dnes jen příkazy / AI a výběr v info boxu), rozvinutý pohled
  stěny se spárořezem (dotaz `covering.joints` ho umí), spárořez stropu (podhledu) v pohledu nahoru, vazba
  spárořezu stěn přes roh (dnes každý líc od svého rohu), vazba (na střih / půl / třetinu) a natočení dlažby, IfcCovering v exportu IFC, ostění u otvoru s obecným obrysem, plochy nad započítaným výklenkem,
  povrchy ve 3D (3D proud).

- **Místnosti – zbývá:** (šikmé stropy pod střechou hotovo v S3) volba 1 desetinného místa v nastavení
  projektu (funkce `areaM2` ji umí); úprava ručního obrysu myší (příkaz je); místnosti ve variantách v kresbě.
- **Desky – zbývá:** záložka Typ desky v info boxu (dnes tlačítko do editoru typů), Nový typ desky a načtení
  z knihovny v editoru, oblouky v obrysu; vršek stěny po tvaru šikmé desky;
  délková kóta hrany desky (dnes jen vzdálenost); vazba vršku v IFC (IfcRelConnectsElements) zatím není.
- **Z10 zbývá:** kontrola překryvu oblouků, mezery v obrysu místnosti (s místnostmi), import ze
  zaměřování a kouzelná hůlka (etapa 3).
- **Skladby – další:** výpočty u skladby podle vzoru Arditu (U, R, plošná hmotnost, CO₂e, cena,
  kondenzace, Rw) – vyžadují vlastnosti materiálů (λ, hustota…); seznam samotných skladeb (bez typu)
  v okně a jejich přímé zakládání; desky a střechy skladby použijí, až budou.
- **Lineární prvek stěny (nápad uživatele 2026-11-26):** přidání nebo vybrání hmoty podle profilu (sokl,
  římsa, drážka) jako Obklad stěny / Drážka v Revitu; profil jako položka knihovny, součást typu nebo
  instance, vybrání přes společný mechanismus otvorů (základ 19). Zařadit po oknech a dveřích.
- Z8: výběr a tažení značky typu myší (dnes jen info box a příkaz); legenda skladeb jako kresba (řez
  skladbou se šrafami) na výkrese – s etapou 7 (listy); export XLSX
  (dnes CSV); výkazy po variantách vedle sebe (porovnání A / B).
- Z7: hledání a výběr podle vlastností (nosná, funkce) v Najít a vybrat a pravidla grafiky podle
  vlastností (např. nosné stěny tučněji) – patří k Z9 a k přepisům vzhledu. Součinitel prostupu tepla
  (ThermalTransmittance) se zatím nepočítá – přijde s výpočty skladby.
- Šrafy podle ČSN 01 3406 (k rozhodnutí): převládající hmota bez šrafy (předvolba pravidla ve stylu),
  tenké vrstvy (hydroizolace, plech) vyčernit automaticky pod danou tloušťkou na papíře, sousední
  konstrukce ze stejného materiálu se šrafou otočenou o 90°.
- Připojení AI přes MCP (etapa 6): server nad jádrem a souborem projektu, nástroje Undo / Redo, uložení.

- Skupina zarovnaných kót zatím nedrží společnou polohu čáry po změně geometrie (kóty 4, druhá věta):
  poloha čáry je odsazení od středu líce, po prodloužení stěny se řada může rozejít. Návrh: uložit polohu
  skupiny v modelu (nová verze schématu + migrace) – k rozhodnutí.
- Z6: pás vícepásového typu stěny v půdorysu podle roviny řezu (dnes 1000 mm) – vyžaduje rovinu řezu
  v napojování a otvorech; čelní čára u volného konce se schová jen v přímé části čela.
- UI1: hledání příkazů (Ctrl+K) je zatím jen neaktivní ikona (UI3); panel Podlaží je provizorní místo
  Obsahu (UI3); úpravy Studie / Projekt jsou zatím jen dva styly bez Elektro.
- UI4: trasování kreslí odkaz bez kót; zpět změnu vrstev jen přes Zpět editoru; sady per, gravitace,
  konstrukční zobrazení, fáze a 3D podle tabulky v koncepci později; volby okna (přichytávání, krok…) se po
  obnovení stránky nepamatují (trasování už ano). Průsečík vlastní stěny se stěnou odkazu se nenabízí.
- UI3: uložené sady kritérií Najít a vybrat zatím nejsou; řezy, pohledy, 3D a výpisy v Obsahu přibudou
  s etapami; Organizátor s etapou 7; hledání příkazů Ctrl+K přesunuto do UI5.
- UI2: metody natočený obdélník a oblouk středem (jsou ve vzoru) zatím nejsou; tracker u tečného oblouku
  a oblouku bodem jen ukazuje poloměr a úhel (číslo napsat nejde); rychlý výběr typu zatím jen u Stěny.
- Úprava vzhledu fází (2026-11-26, odloženo uživatelem): vzhled je v pravidlech grafiky projektu (data,
  ne kód), okno na úpravu zatím není. Návrh: „Fáze › Upravit fáze…“ – tabulka stav × fáze (zobrazit /
  skrýt, barva a typ čáry, výplň, šrafa) jako Renovation Filter Options v Archicadu; udělat spolu
  s návrhem přepisů vzhledu.
- Přepisy vzhledu (pravidla grafiky, vlastní styly) – uživatel je ještě promýšlí; rozhraní pro ně se
  navrhne zvlášť (koncepce rozhraní, část 4).
- Oblouk se zatím nedá kreslit „středem a poloměrem“ ani zadat tětivu číslem po zadání konce (jen při
  zadávání konce); případně doplnit podle zkušenosti.

## Chybělo

- Z5: nic z pozdějších kroků; primitivum oblouku v kresbě (rozhodnuto lomenou čarou, viz Rozhodl Code).
- Z2: nic z pozdějších kroků nebylo potřeba; desky (rozhodnutí E) se napojení v půdorysu netýkají.
- Z3 (rozhodnutí E): **desky** – vršek stěny nejde přichytit ke stropu, „omítka pod strop“ je jen číslo
  prodloužení. ~~Ukládání projektu v sandboxu~~ – hotovo 2026-11-29 (`docs/STAV-ukladani.md`).
- Z4: **okna a dveře** (etapa 4) – ostění se počítá bez výplně; obalení podle polohy okna doplní etapa 4.
  **Výšková kóta** (parapet) v půdorysu zatím neexistuje. **Řez** – otvor se v řezu kreslí jako prázdný
  (parapet, nadpraží); výplň okna / dveří až s etapou 4.

## Největší soubory (po trasování, 2026-12-01)

**Návrh k souhlasu (základ 33):** `docs/STAV.md` má 41 KB (> 40 KB) – přesunout podrobné Hotovo kroků do
2026-11-30 do nového `docs/STAV-archiv-3.md` (zde nechat jen nadpisy s odkazem). Tabulka níže beze změny
(session.ts po trasování dál 250 řádků).

Dřív: Rozděleno 2026-11-28 se souhlasem uživatele: „Rozhodl Code (k potvrzení)“ je v `docs/STAV-rozhodnuti.md`. `docs/STAV-strechy.md` (42 KB) rozdělen 2026-11-28 se souhlasem uživatele: krov S4 do `docs/STAV-krov.md`.
**Rozděleno 2026-11-30 se souhlasem uživatele:** podrobnosti kroků z 2026-11-27 v `docs/STAV-archiv-2.md`
(`STAV-archiv.md` je u limitu); krov S4a / S4b a jejich Rozhodl Code (2026-11-28) v `docs/STAV-krov-s4.md`.

| Řádky | Soubor |
|---|---|
| 250 | apps/sandbox/src/session/session.ts |
| 250 | apps/sandbox/src/interaction/tools/select/select-tool.ts (u limitu – další úchyty přes `roof-modes.ts` / vlastní soubory) |
| 249 | packages/core/src/samples/scenes-strechy.ts |
| 248 | apps/sandbox/src/ui/section/section-input.ts (u limitu – úrovně podlaží v `section-storey-level.ts`) |
| 247 | apps/sandbox/src/interaction/tools/slab-tool.ts |

Rozděleno 2026-12-01: `commands/all.ts` (příkazy podlaží do `commands/project/all.ts`), `samples/scenes.ts` (scény Z9 / Z10
do `scenes-steny-z.ts`). **Návrh:** STAV.md má ~40 KB – starší Hotovo (před 2026-11-30) přesunout do `STAV-archiv-2.md`.