# BIM-light – stav práce

Aktualizuje Claude Code na konci každého kroku. Poslední změna: 2026-11-30, kótování oken a dveří podle ČSN 01 3420; směr otevírání a kování oken v pohledech řízené stylem (co je vidět, i pro AI); tvar parapetu v obloukové stěně (rovný / podle stěny); připomínky k oknům – parapet na spodním ostění, oblouky ve 3D bez čar mezi dílky a hladce stínované; nápověda N1 – panel Nápověda, stránky v markdownu, přehledy příkazů a kláves, jedna tabulka kláves (`docs/STAV-napoveda.md`, návrh `docs/navrh-napovedy.md` schválen); 2026-11-30, připomínky k oknům – otvor v obloukové stěně bez zubů (ostění radiálně / rovnoběžně), hladký oblouk okna ve 3D, vybrané okno zvýrazněné ve 3D, nadpis Okno / Dveře, rám dosedá na ostění bez spáry (`docs/STAV-okna-dvere.md`, scéna `okna-oblouk`); pásek zadaný výškou napojení na sloupek od podlahy a úhlem (`docs/STAV-krov.md`, scéna `krov-pasek-vyska`); připomínky k rozhraní – aktivní ikony při najetí myší, karta prvku i u oken, dveří, trámů a elektra (se stavem), malá tlačítka Zobrazení v okně, záhlaví 3D okna o 3 řádky nižší (`docs/STAV-rozhrani.md`, scéna `ui-pripominky`); 2026-11-29, okna a dveře F1–F4 – jádro, mřížka polí, šablony, ostění, kresba, 3D, nástroje a editor okna se 3D náhledem (`docs/STAV-okna-dvere.md`, katalog `docs/katalog-okna-dvere.md`); ukládání projektu – nabídka Soubor (Nový, Otevřít, Uložit Ctrl+S, Uložit jako, Poslední projekty, verze v prohlížeči), průběžné ukládání do IndexedDB a obnova po pádu (`docs/STAV-ukladani.md`); připomínky ke krovu – parametrický pásek a kleština, Tab v nástroji Trám, pásek ve 3D, kóty posouvají trámy (`docs/STAV-krov.md`, scéna `krov-pasky`); krov K3 – ruční kreslení prvků krovu v řezu i půdorysu, automatické spoje, kóty k trámům, schéma krovu, knihovna profilů (`docs/STAV-krov.md`); domovské podlaží střechy (`roof.setStorey`, info box) a Del / Ctrl+Z ve 3D okně místo jediného půdorysu (`docs/STAV-strechy.md`, `docs/STAV-3d.md`); odolnost a bezpečný start (základ 35, `docs/STAV-odolnost.md`); napojení stěn v rohu – Pokos / Na tupo / Průběžně, napojení jen ve společné výšce, pozednice u štítu (`docs/STAV-napojeni.md`); výběr skupin (klik v půdorysu, řezu i 3D, Ctrl+klik, Tab jako v Revitu) a skupiny prvků K2 fáze A i B (`docs/STAV-skupiny.md`); nástroje Prodloužit a Oříznout (`docs/STAV-upravy.md`; oprava: ořez přesahu u T dá roh L, scéna `oriznout-roh`); přesun a kopie s pomocnou čarou pro všechny prvky v půdorysu i v řezu (K1, `docs/STAV-presun-kopie.md`); 2026-11-28, krov S4b – generátor krovu s oknem průvodce (`docs/STAV-krov.md`); typy střech v editoru typů a výběr střechy v řezu (`docs/STAV-strechy.md`); skrývání ve 3D (panel Vrstvy řídí 3D okno, dočasné skrytí / izolace Alt+H / Alt+I / Alt+R, `docs/STAV-3d.md`); krov S4a (prvek trám – zaměřený stávající krov v řezu, kopie s polem, IFC, `docs/STAV-krov.md`); střechy S3 (stěny pod střechou – štít, nadezdívka; podkroví podle ČSN 73 4301; IFC IfcRoof z IfcSlab, `docs/STAV-strechy.md`); priority spojování vrstev jako tabulka úrovní (Nastavení → Priority spojování, `docs/STAV-materialy.md`); střechy S2 (nástroj Střecha, klávesa H; polovalba, podle obrysu budovy, tažení hrany) a S1 (vícerovinná střecha v jádře, `docs/STAV-strechy.md`); popis skladby v řezu; úchopy v řezu (výška stěny, poloha desky, parapet tažením, `docs/STAV-rezy.md`); 2026-11-27 Elektro krok 1 (knihovna typů a půdorysné značky, `docs/STAV-elektro.md`); výběr prvků v okně řezu; záložky pohledů v záhlaví okna, výkazy v okně; výškové kóty v půdorysu; výškové kóty v řezech (ČSN 01 3420); řez a pohled v pracovním okně (místo dialogu); nástroj Řez a info box řezu podle Arditu; řezy a pohledy z modelu; typy desek v editoru typů; vazba desky (podlaha podle místnosti, deska podle stěn, zámek); povrchy místností (část 3: spárořez); 3D náhled běží ve druhém proudu (`docs/STAV-3d.md`).

Etapa 0 (kroky 1–4, skupina A, doplněk šraf) a její rozhodnutí jsou v `docs/STAV-etapa-0.md`.
Stěny Z1–Z5 (hotovo a rozhodnutí, Z4 a Z5 k potvrzení) jsou v `docs/STAV-steny.md`.
Rozhraní UI1–UI5 je v `docs/STAV-rozhrani.md`, šrafy v `docs/STAV-srafy.md` (hotovo i rozhodnutí k potvrzení).

## Hotovo

### Kótování oken a dveří podle ČSN 01 3420 (pokyn uživatele 2026-11-30) – v `docs/STAV-okna-dvere.md` (i Rozhodl Code 18–21), scéna `?ukazka=koty-oken`

- Kóta otvoru: nad čarou šířka, pod ní výška (zlomek), podle stylu parapet „P 900“ a průchod dveří; nejužší místo
  u polodrážky; Okótovat otvory (`dimension.openings`), kóta celé stěny i ruční kóta; výškové kóty parapetu
  a nadpraží v řezu a pohledu vázané na otvor (`levelDim.openings`); položky stylu (`style.setOpeningDims`),
  migrace 54 → 55; nápověda Kóty oken a dveří. Sloučit s katalogem položek kresby ze session okna-pripominky.

### Nápověda N1 – panel, stránky v markdownu, přehledy příkazů a kláves (2026-11-30) – v `docs/STAV-napoveda.md` (i Rozhodl Code 1–5), zkusit `?napoveda`

- Návrh `docs/navrh-napovedy.md` schválen (všech pět doporučení). Panel Nápověda v pravé liště (kniha), rozcestník,
  hledání, Otevřít v okně; stránky `docs/napoveda/`; generované Všechny příkazy (z registru) a Všechny klávesy
  (jedna tabulka kláves `keys/key-table.ts`, z ní i zkratky nástrojů, test kolizí); `?napoveda=<id>`.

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

### Řezy a pohledy, nástroj Řez, výškové kóty, záložky pohledů, úchopy v řezu (2026-11-27/28) – v `docs/STAV-rezy.md`

### Podlaha pod dveřmi, 2026-11-27 (pokyn uživatele; scéna `?ukazka=podlaha-dvere`, dveře v `?ukazka=dum`)

- Jádro `room/floor.ts`: průchozí otvor až k podlaze (parapet 0, stav viditelný pro místnost) přidá podlaze
  místnosti proužek v šířce otvoru přes tloušťku stěny. Výchozí `split`: každá místnost do dělicí linie
  (`floorLine` – dnes osa stěny, s dveřmi linie křídla / zárubně); bez místnosti venku jen do linie.
  Volba u otvoru `floorSplit` (split / ref = celá z A / opp = celá z B / none), příkaz `opening.setFloorSplit`,
  `opening.list` ji vrací; migrace 29 → 30. Okna s parapetem a niky nic nemění.
- Plocha místnosti (ČSN 73 4301) beze změny; proužek započítá podlaha vázaná na místnost (výkaz desek, 3D),
  povrch podlahy a spárořez (`covering.surfaces`). Posun otvoru / stěny ho přepočítá.
- Sandbox: vybraný otvor → Podlaha v otvoru. Testy `room/floor.test.ts`, AI krok v `scenario-slab-link.test.ts`.

### Typy desek v editoru typů, 2026-11-27 (hlášení uživatele; scéna `?ukazka=typy-desek`, typ P3 i v `?ukazka=dum`)

- Editor typů → záložka **Desky**: seznam rozdělený na Nosné desky a Podlahy (podle funkce), hledání,
  značka, tloušťka a počet desek. Vpravo název, značka, funkce, nosná, skladba (výběr skladeb „pro desku“,
  název, upozornění na sdílení) a vrstvy **shora dolů** (materiál, tloušťka, funkce, ↑ ↓, ×, „+ vrstva
  navrch“); Duplikovat, Smazat (jen nepoužitý typ). Uprostřed náhled řezu deskou (šrafy, kóty, horní líc =
  referenční rovina, klik vybere vrstvu). Info box desky → Konstrukce → „Upravit v editoru typů…“.
- Jádro: příkazy `slabType.addLayer / removeLayer / moveLayer / updateLayer` (vrstvy odspodu, mění skladbu
  a tím všechny typy, které ji sdílejí, i typy stěn – ty se zkontrolují); `slabType.duplicate` má
  `ownComposition`; dotaz `slabType.list` vrací u vrstev i `materialId`.
- Testy: `commands/slab/type-layers.test.ts`, AI `ai/scenario-slab-types.test.ts`, náhled
  `preview-layout.test.ts`, e2e `typy-desek.spec.ts`.

### Vazba desky na místnost a stěny, 2026-11-27 (pokyn uživatele; scéna `?ukazka=desky-vazba`, podlahy po místnostech i v `?ukazka=dum`)

- Jádro: deska nese `link` = `{ kind: 'room', roomId }` (podlaha patří místnosti: obrys od líce k líci,
  ostrovy jako `holes`) nebo `{ kind: 'walls', wallIds, boundary }` (deska podle stěn). Editor po každém
  příkazu obrys přepočítá (`slab/link.ts`, `followSlabs` – jako otvor jde se stěnou); posun stěny, příčka,
  tloušťka i výklenek ho změní. Smazaná místnost / méně než 2 stěny vazbu zruší, deska zůstane.
- Zámek (základ 16): obrys změněný příkazem při nezměněné vazbě (bod, nový obrys, posun, kóta k hraně,
  odstup) = ruční úprava → `locked`; přepočet ji nechá být. Kopie desky je ruční.
- Příkazy `slab.create` s `roomId` (nebo `walls` – vazba se uloží), `slab.linkRoom`, `slab.linkWalls`,
  `slab.unlink`, `slab.restoreLink`; `slab.list` vrací `link` (room / walls / null, locked) a `holes`;
  migrace 28 → 29. AI `scenario-slab-link.test.ts`, testy `slab/link*.test.ts`.
- Ostrovy podlahy: plocha, obvod, výběr (klik do ostrova desku nevybere), půdorys (obrys ostrova), 3D
  (prořízne jako otvor), IFC (IfcArbitraryProfileDefWithVoids).
- Výkaz desek: ruční podlaha (bez vazby na místnost) odečte z plochy a objemu půdorys stěn, které ohraničují
  místnosti podlaží (`slab/floor-area.ts`).
- Přepočet, který změní počet bodů obrysu, smaže kóty k hranám té desky (indexy hran by ukazovaly jinam).
- Sandbox: Deska (S) → metoda **Podle místnosti** (klik do místnosti, náhled obrysu, číslo v trackeru);
  Podle stěn ukládá vazbu. Info box vybrané desky: Vazba obrysu (vázáno na místnost / stěny / ručně, zamčeno),
  Obnovit vazbu, Zrušit vazbu. E2E `desky-vazba.spec.ts`. Dům: podlahy po místnostech vázané na místnost.

### Spárořez (povrchy místností, část 3), 2026-11-27 (scéna `?ukazka=sparorez`, dlažba i v `?ukazka=dum`)

- Jádro `covering/tiling.ts`: mřížka formátu a spáry v rovině plochy (u, v) od bodu zarovnání (od rohu =
  levý dolní roh obálky, na střed = střed dlaždice ve středu, na osu = osa spáry ve středu) + uložený posun,
  ořezaná na obrys minus otvory; celé kusy, odřezy s rozměry, úzké řezy, spáry jako osy (úsečky).
  `tiles.ts`: spárořez všech ploch s formátem v místnosti (podlaha, strop, zóny stěn, ostění), pamatuje se
  pro model – změna stěn a otvorů vše přepočítá.
- Počátek je v místnosti logicky (`coverings.tileOrigins`: `floor` / `ceiling` / `wallId:strana` → posun),
  příkaz `covering.setOrigin`. Dotazy `covering.joints` (spáry + rámec do 3D, pro 3D okno) a `covering.tiles`
  (počty, úzké řezy, počátek). AI `scenario-tiling.test.ts`.
- Výkaz dlaždic (zdroj `tiles`, migrace 27 → 28): po místnostech a typech celé, řezané, celkem a celkem
  s prořezem (`wastePercent` výkazu, výchozí 10 %; `schedule.update`).
- Půdorys: spáry dlažby podlahy jako tenké čáry přes funkci grafiky (kategorie úprav, pero `layerPen`,
  barva spáry typu jako vlastní výchozí grafika); ve stylu `tileJoints`, příkaz `style.setTileJoints`.
- Sandbox: info box místnosti → Povrchy → Spárořez (celé + řezané = celkem, upozornění na úzké řezy, posun
  počátku X / Y podlahy a vybrané stěny); ve vybrané místnosti křížek počátku dlažby, tažením se posune.
  E2E `sparorez.spec.ts`.

### Povrchy místností, část 2, 2026-11-27 (scéna `?ukazka=povrchy`, povrchy i v `?ukazka=dum`)

- Jádro `covering/`: typ úpravy (IfcCovering) = název, druh (malba, omítka, obklad, dlažba, podlahovina,
  podhled, sokl), materiál projektu, u obkladu / dlažby / soklu formát, spára, barva spáry, zarovnání (zatím
  jen uloženo). Knihovna 8 vymyšlených typů + 5 materiálů úprav (stabilní id `cov-…`, `mat-cov-…`), migrace
  26 → 27 (+ Výkaz povrchů). Přiřazení v místnosti: zóny stěn celé místnosti, přepis `wallId:strana`,
  podlaha, strop (základ 14 – posun stěny ho nezničí).
- Jedna spočítaná plocha (`roomSurfaces`): hrany obrysu místnosti → stěna a strana (bod 1 mm za hranou),
  úseky líce rozvinuté (u po líci, v výška; oblouk = válec), minus otvory (polygon-clipping v jádře),
  zóny, ostění (boky, nadpraží, parapet, dno niky), podlaha a strop z obrysu; každá s transformací do 3D.
- Výkaz povrchů (zdroj `coverings`): m² po místnostech, povrchu a typu, odečtené otvory, ostění, délka soklu
  bez dveří; pravidlo `minOpeningArea` + `jambRule`. Razítko a Výpis místností berou povrchy z přiřazení.
- Příkazy `coveringType.create / update / duplicate / delete`, `covering.setZones`, `covering.assign`;
  dotazy `covering.surfaces` (pro 3D okno), `covering.room`, `coveringType.list`; AI `scenario-coverings`.
- Sandbox: info box místnosti, sekce Povrchy (podlaha, zóny stěn, strop, plochy po typech); klik u líce
  ve vybrané místnosti vybere stěnu → Vlastní zóny této stěny. E2E `povrchy.spec.ts`.

### Místnosti, 2026-11-27 (povrchy místností, část 1; scéna `?ukazka=mistnosti`, místnosti i v `?ukazka=dum`)

- Jádro `room/`: místnost = IfcSpace v `model.rooms` (číslo, název, bod uvnitř, vršek, stav, varianta, poloha
  razítka, ruční obrys se zámkem). Obrys se počítá (`arrangement.ts`): obrysy stěn rozložené na hrany, hranice
  volného prostoru, nejmenší smyčka kolem bodu; ostrovy (sloup, komín) se odečtou, výklenky ≥ 0,30 m / ≥ 2,00 m
  k podlaze se vyříznou ze stěn, dveře nic nemění, oblouky rozložené na body. Stav ok / neuzavřená / bod ve
  stěně / nadbytečná. Plocha 2 des. místa, obvod, výška, objem. Migrace 22 → 23 (+ Výpis místností).
- Příkazy `room.create` (N), `room.update`, `room.delete`, `selection.delete` roomIds,
  `element.setGraphicOverride` i pro místnosti; dotaz `room.list`, karta prvku; AI `scenario-rooms.test.ts`.
- Kresba: razítko podle `labels` stylu (číslo, název, plocha), písmo na papíře, výplň jen z grafiky (pravidlo,
  přepis). IFC: IfcSpace s obrysem (ostrovy = vnitřní křivky), výškou, Pset_SpaceCommon, Qto (web-ifc).
- Sandbox: nástroj Místnost (náhled obrysu a plochy pod kurzorem), výběr klikem do místnosti / na razítko,
  rámečkem, filtr „Vybírat místnosti“, info box (číslo, název, plocha jen ke čtení, výška, varování), tažení
  razítka, Del. E2E `mistnosti.spec.ts`.
- Doplnění (pokyn uživatele): kategorie místností `model.roomCategories` (knihovna 6 vymyšlených, barva +
  obytná / užitková plocha; migrace 23 → 24), barva kategorie = výchozí výplň (patro 1), vlastní barva =
  přepis prvku (patro 5), pravidla umí `roomCategory`. Obsah razítka = `Style.roomStamp` (18 údajů v pořadí,
  přenáší se s nastavením zobrazení), příkaz `style.setRoomStamp`, sekce Razítko v info boxu. Zadávané údaje
  (povrchy textem, poznámka, osoby, teplota, výška podlahy) v `room.update`, info boxu i Výpisu místností.
  Příkazy `roomCategory.*`, dotaz `roomCategory.list`. Testy přepočtu: délka, tloušťka, smazání, výklenek.
- Oprava (hlášení uživatele: popisky moc velké): razítko podle ČSN 01 3420 – číslo 2,5 mm tučně, ostatní
  řádky 1,8 mm, řádkování 1,3 × výška; velikosti v `display.paperSizes` (`roomNumberText`, `roomText`,
  `roomLineSpacing`; migrace zobrazení 8 → 9, projektu 24 → 25). Ověřeno v 1:100 i 1:50 (`?ukazka=mistnosti`).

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
  Uživatel krovy dál kontroluje; Krov S4c / S4d spustit až po jeho připomínkách. Návrh rozdělení `STAV-krov.md` čeká na souhlas.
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

0. **Krov S4c → S4d, pak vikýř** (okna a dveře už jsou, vikýř tedy může mít okno v čele) (plné vazby i pro stávající krov, kusovník a výkresy krovu; pultový vikýř) –
   plán v „Další krok“ `docs/STAV-krov.md`, spouštět postupně po vyzkoušení. S4a (trám) a S4b (generátor
   s oknem průvodce, migrace 47 → 48) hotovo 2026-11-28. Zbývá i mansarda, vložení bodu obrysu, vazba střechy na stěny.
1. **Řezy – dál:** výškové kóty terénu (parapety a nadpraží hotové 2026-11-30), tlačítko „plné praporky“ ve stylu, „Řez A / Řez B“ v rozbalovači 3D okna (data:
   `section.list` → `cutPlane3d`), okna a dveře v řezu (etapa 4), terén.
2. **Spáry ve 3D** (3D okno) z dotazu `covering.joints` (tvar ve `docs/STAV-3d.md` / popis dotazu v registru).
3. **Podlahy a stropy** (poslední část povrchů místností) a rozvinutý pohled stěny se spárořezem (Otevřené).
4. Zbylé body „Rozhodl Code (k potvrzení)“ projít s uživatelem (viz výše).
5. **Elektro, krok 2** (po probrání se screenshoty Arditu): nástroj pro vkládání a výběr elektro prvků, vlastní sestavy rámečku,
   vazby vypínač → svítidla, okruhy a rozvaděč, legenda značek (vzor legendy Arditu, nový zdroj výkazu) – podrobně „Další krok“ v `docs/STAV-elektro.md`.

**Uživatel může vyzkoušet** (ukázky `…/BIM-light/?ukazka=<klíč>`): `skupiny`, `prodlouzit-oriznout`, `presun-kopie`, `krov-pudorys`, `skryti-pohled` (s `&3d`), `strechy-pozednice`, `krov-csn`, `krov-generator`, `krov-spojit`, `strechy-typy-rez`, `krov-rez`, `krov`, `strechy-s3`, `vyskove-koty-styly`, `elektro-barvy`, `priority-spojovani`, `strechy-polovalba`, `strechy-nastroj`, `strechy`, `popis-skladeb`, `rezy-uchopy`, `elektro`, `rezy`, `podlaha-dvere`, `typy-desek`, `desky-vazba`,
`sparorez`, `povrchy`, `mistnosti`, `desky-d4`, `desky-presny-otvor`, `desky-otvory`, `desky-kresleni`,
`desky`, `dum` (i s `&3d`). Starší seznam „vyzkouší“ je v `docs/STAV-archiv.md`.

## Otevřené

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
  konstrukční zobrazení, fáze a 3D podle tabulky v koncepci později; na úzké obrazovce lišta zatím
  nepřetéká do „…“; volby okna (přichytávání, trasování…) se po obnovení stránky nepamatují.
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

## Největší soubory (po kótách oken, 2026-11-30)

Výstup `npm run check:size`: bez varování (STAV.md 28 KB). Rozděleno 2026-11-28 se souhlasem uživatele: „Rozhodl Code (k potvrzení)“ je v `docs/STAV-rozhodnuti.md`. `docs/STAV-strechy.md` (42 KB) rozdělen 2026-11-28 se souhlasem uživatele: krov S4 do `docs/STAV-krov.md`.
**Návrh rozdělení (k souhlasu uživatele, 2026-11-30):** `docs/STAV.md` má 41 KB (limit ~40 KB) – sekce „Hotovo“
z 2026-11-28 a starší přesunout do `docs/STAV-archiv.md` (zde nechat jen odkazy na scény), dlouhý řádek
„Poslední změna“ zkrátit na poslední den.
**Návrh rozdělení (k souhlasu uživatele):** `docs/STAV-krov.md` má 39 KB (limit ~40 KB) – starší sekce S4a / S4b
(2026-11-28) a jejich Rozhodl Code přesunout do `docs/STAV-krov-s4.md`, v `STAV-krov.md` nechat K3 a novější.

| Řádky | Soubor |
|---|---|
| 250 | apps/sandbox/src/session/session.ts |
| 249 | packages/core/src/samples/scenes-strechy.ts |
| 248 | apps/sandbox/src/interaction/tools/select/select-tool.ts |
| 247 | apps/sandbox/src/interaction/tools/slab-tool.ts |
| 247 | apps/sandbox/src/ui/infobox/WindowTypeFields.tsx |