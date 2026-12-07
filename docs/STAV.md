# BIM-light – stav práce

Aktualizuje Claude Code na konci každého kroku. Poslední změna: 2026-12-07 – schodiště K5 výkres: kóty, řez, úprava značky, detaily, výpis (`docs/STAV-schodiste.md`); výkres obkladu: rozpiska se vzorky, posun počátku spárořezu, volné dělení stěny, křížek na křížení spár a křížek každé části, úzké řezy volitelně, strop vždy a niky v rozpisce (`docs/STAV-povrchy.md`); povrchy v pohledu na stěnu (`docs/STAV-povrchy.md`); schodiště K2 skladba a díly (`docs/STAV-schodiste.md`); řezy dál: kóty terénu v řezu, plné praporky, Řez A / B ve 3D (`docs/STAV-rezy.md`); most k AI K0 (`docs/STAV-ai.md`); 2026-12-06 – schodiště K1a stopa → kostra (`docs/STAV-schodiste.md`), návrh schodiště a AI 2 (`navrh-schodiste-ai-2.md`); 2026-12-04 – schodiště S4a zabíhavé stupně a S5a ocelové (`docs/STAV-schodiste.md`); přejmenování `apps/sandbox` → `apps/web`; průběžná kontrola (`docs/kontrola-kroku.md`, `docs/fronta-nalezu.md`); kola 6–8 oprav z revize; 2026-12-02 – revize kódu (`docs/revize/`), zábradlí S3; starší změny viz Hotovo níže.

Etapa 0 (kroky 1–4, skupina A, doplněk šraf) a její rozhodnutí jsou v `docs/STAV-etapa-0.md`.
Stěny Z1–Z5 (hotovo a rozhodnutí, Z4 a Z5 k potvrzení) jsou v `docs/STAV-steny.md`.
Rozhraní UI1–UI5 je v `docs/STAV-rozhrani.md`, šrafy v `docs/STAV-srafy.md` (hotovo i rozhodnutí k potvrzení).

## Hotovo

### Schodiště K5b – úprava zlomu a popisu, podlaží nad od zlomu, detaily nástupu a výstupu, výpis (2026-12-07) – v `docs/STAV-schodiste.md` (Rozhodl Code 149–154), scény `?ukazka=schodiste-znacka-uprava`, `schodiste-detaily`

- `stair.setPlanMark` / `resetPlanMark` (zlom na stupni, popis posunutý, zámek; tažení myší), styl „Podlaží nad“,
  `stair.details` (1 : 20), výkazy `stairs` a `stair-parts` (fronta 40-3 pro schodiště).

### Schodiště K5a – kóty v půdorysu, řez schodištěm, E6, E7 (2026-12-07) – v `docs/STAV-schodiste.md` (Rozhodl Code 140–148), scény `?ukazka=schodiste-vykres`, `schodiste-rez-tocite`

- `stair.dimension` (kóty ramen, podest, zrcadla a výška podesty; jdou se schodištěm), `stair.section` (řez nástupním
  ramenem 1 : 50 s popisem ramen, zakrytými hranami, výškami podest a světlými výškami), dotaz `stair.drawing`.

### Výkres obkladu – připomínky uživatele: A rozpiska se vzorky, B posun počátku spárořezu, C volné dělení stěny, doplnění 1–3, D strop a niky (2026-12-07) – v `docs/STAV-povrchy.md` (Rozhodl Code 3, 4, 5, 27–36), scény `?ukazka=rozpiska-obkladu`, `?ukazka=pocatek-sparorezu`, `?ukazka=deleni-steny`, `?ukazka=krizek-sparorezu`, `?ukazka=nika-strop`

- Pod výkresem obkladu rozpiska: číslo, čtvereček vzorku jako na stěně (barva + zmenšený spárořez), formát,
  spára, m², kusy; mezery mezi řádky z `paperSizes` (příkaz `display.setPaperSizes`), dotaz `roomElevation.list › legend`.
- Počátek spárořezu: úchyt vždy viditelný, nápověda ve stavovém řádku, tlačítko Posunout počátek (výkres i info box,
  v půdorysu nástroj), přichytávání k rohu, ose a hranám otvoru, hraně zóny a středu; `covering.setOrigin` s bodem
  `at`, dotaz `covering.originPoints`.
- Volné dělení stěny: každá stěna vlastní pruhy, Svislé dělení (klik) a Plocha (obdélník) ve výkresu obkladu – plocha
  s vlastním typem a spárořezem, hrany vázané na roh líce; příkazy `covering.addRegion / updateRegion / removeRegion`.
- Doplnění uživatele: křížek počátku přesně na křížení spár (výkres i půdorys, `covering.setOrigin at` = bod křížení),
  vlastní počátek a křížek každé oddělené části líce (zóna, kus za dveřmi, plocha; `part` v `covering.originPoints`
  a `covering.setOrigin`), úzké řezy ve výkresu bez výplně, přepínač Úzké řezy v liště (`roomElevation.update narrowCuts`).
- Opravy z kontroly C: rozdělení stěny nechá plochy na místě, sokl a otvory pod překrytými plochami jednou, nulová
  šířka plochy se odmítne, poškozená plocha výpočet neshodí (hlásí celistvost).
- D: výkres celé místnosti kreslí strop vždy (i malbu), rozpiska sčítá m² stropu i boků, nadpraží a parapetu nik;
  dno niky je ve výkresu i se spárořezem; nika v koupelně scény i ukázkového domu.

### Schodiště K3b – návrh tvaru z prostoru, skladby podlah u nástupu a výstupu (2026-12-07) – v `docs/STAV-schodiste.md` (Rozhodl Code 117–123), scény `?ukazka=schodiste-navrh`, `schodiste-ai-navrh`

- Dotaz `stair.propose` (3–5 variant tvaru pro prostor, nic nezapisuje) a nosná úroveň dílů podle desek modelu
  s informací o hrubém prvním / posledním stupni a nálezem nesouladu.

### Povrchy v pohledu na stěnu – výška obkladu tažením, štětec, rozsah místnost / stěna (2026-12-07) – v `docs/STAV-povrchy.md` (návrh `navrh-pohled-steny-edit.md`, Rozhodl Code 20–26), scéna `?ukazka=pohled-steny-edit`

- Ve výkresu obkladu klik do pásu zóny vybere zónu, tažení hranice nastaví výšku (přichycení na celé řady, otvory,
  jiné stěny), štětec a přetažení typu; výchozí celá místnost, Ctrl / přepínač jen stěna. Příkazy `covering.setZone /
  splitZone / removeZone / clearOverrides`, dotaz `covering.faceZones`.

### Schodiště K3a – atyp stupně, kolize se stěnami a dveřmi (2026-12-07) – v `docs/STAV-schodiste.md` (Rozhodl Code 107–116 v `STAV-schodiste-rozhodnuti.md`), scény `?ukazka=schodiste-kolize`, `schodiste-atyp`, `schodiste-ai-atyp`

- Vlastní obrys stupně (rozšíření, zaoblení, tvar z 2D kresby, zámek) v půdorysu, 3D i info boxu; kontrola kolizí
  se stěnami a s prostorem dveří s opravami vyzkoušenými nanečisto; dotaz `input.shapes` pro AI; fronta K0-1, K0-2.

### Schodiště K2 – skladba a díly, zakončení, zkouška Z3 (2026-12-07) – v `docs/STAV-schodiste.md` (Rozhodl Code 94–105 v `STAV-schodiste-rozhodnuti.md`), scény `?ukazka=schodiste-skladby`, `schodiste-z3`

- Typ schodiště nese skladbu dílů (těleso pod stupni, schodnice, stupnice, podstupnice) se zakončením dole a nahoře;
  čtyři skladby v knihovně, díly ve 3D, řezu, půdorysu a IFC, info box › Typ › Skladba, příkazy a dotazy pro AI.

### Řezy dál – kóty terénu v řezu, plné praporky, Řez A / B ve 3D (2026-12-07) – v `docs/STAV-rezy.md` (Rozhodl Code „Řezy dál“ 1–6), scény `?ukazka=rezy-praporky`, `?ukazka=rez-3d&3d`

- Kóty terénu v řezu navázané na kóty terénu u nároží v půdorysu (`levelDim.terrain`, Okótovat… v záhlaví okna
  řezu), tlačítko Plné praporky (styl řezu), Řez A / B v rozbalovači řezu 3D okna (`view3d.cutBySection`).

### Most k AI K0 – MCP server, nástroje schodiště pro Claude Code, obrázek půdorysu a řezu (2026-12-07) – v `docs/STAV-ai.md` (Rozhodl Code 1–9 tamtéž), scény `?ukazka=schodiste-ai-hala`, `schodiste-ai-hala-l`

- Balíček `packages/mcp`: AI v Claude Code otevře soubor `.bim`, čte okolí (`stair.context`), zadá schodiště v dávce
  (jeden krok Zpět), každý zápis vrátí rozdíl a nálezy, `drawing.render` pošle PNG půdorysu a řezu; 12 zkušebních
  zadání (`npm run eval:ai`). Nápověda *Most k AI*.

### Schodiště K1b, K1c – nástroj, úchopy, značka podle ČSN, zabíhavé stupně v novém modelu (2026-12-07) – v `docs/STAV-schodiste.md` (Rozhodl Code 82–93 v `STAV-schodiste-rozhodnuti.md`), scény `?ukazka=schodiste-zabihave-zony`, `schodiste-pulkrouzek-cisla`, `schodiste-kresleni`, `schodiste-uchopy`, `schodiste-u-znacka`

- K1c: zabíhavá zóna ze dvou obecných okrajů (b po tětivě), lom podesta / zabíhavé (`stair.setFootprint › turn`),
  půlkroužek výstupní čáry, čísla stupňů průběžně přes podlaží, fronta R1207-1 až 3. Otevřené v `STAV-schodiste.md`.

### Schodiště K1a – stopa ze zón, dělení se špendlíky, kostra (2026-12-06) – v `docs/STAV-schodiste.md` (Rozhodl Code 68–81 v `STAV-schodiste-rozhodnuti.md`), scény `?ukazka=schodiste-z1`, `schodiste-spendlik`, `schodiste-stavajici`

- Schodiště se ukládá jako stopa ze zón a pravidla dělení (migrace 74 → 75, kresba dnešních schodišť beze změny); jádro
  z nich počítá kostru. Stopa je pevná: co nevyjde, hlásí kontrola s opravami jako hotovými příkazy. Příkazy
  `stair.setFootprint / setDivision / setStep`, dotazy `stair.get / check`; v info boxu Dělení stupňů a tlačítka oprav.
  Sada pravidel „Stávající schodiště (bez kontrol)“. Otevřené pro K1b v `docs/STAV-schodiste.md`.

### Oprava U1: nad rovinou řezu dvojčerchovaně (2026-12-06), scéna `?ukazka=cara-nad-rezem`

- `LINE_USE.above = 'dash-double-dot'` (ISO 128-2 typ 05, dvě tečky; zdroj skripta ČVUT FA, Jirka, PS I, 2021); osy a stopa
  řezu zůstávají `dash-dot`, skryté hrany pod řezem `dashed`. Pero čar nad řezem je jedno číslo `ABOVE_PEN` (výchozí 5,
  tlusté) v `line-type/uses.ts`; všechny generátory berou čáru z `aboveStroke()`. Rozhodl Code: pero je konstanta jádra,
  ne nastavení stylu pohledu. Otevřené: uživatel ověří tloušťku (podle něj nebude úplně tlustá) – změna = jedna hodnota.
- Chyba byla v zadání U1 (jedna tečka); dokumenty, nápověda, testy a scéna opraveny.

### Čára nad rovinou řezu čerchovaně – U1 (2026-12-06; typ čáry viz oprava výše)

- Rozhodnutí uživatele U1: vše nad rovinou řezu je v půdorysu čerchované (původně `dash-dot`, opraveno výše na `dash-double-dot`) u všech
  prvků; otvor nad řezem se kreslí čerchovaně, pod řezem (skrytá hrana) čárkovaně. Opraveny dokumenty (katalog typů čar,
  prvky stavby, okna a dveře, schodiště, nápověda) a testy; nový test `line-type/u1-above-cut.test.ts`.

### Přejmenování pískoviště (2026-12-04)

- Složka `apps/sandbox` → `apps/web` (balíček `@bim-light/web`), adresa webu beze změny; nový prázdný projekt
  při startu se jmenuje „Nový projekt“ (dřív „Pískoviště“). Starší dokumenty mají starou cestu.

### Schodiště S4a – zabíhavé stupně (2026-12-04) – v `docs/STAV-schodiste.md` (Rozhodl Code 62–67 v `STAV-schodiste-rozhodnuti.md`), scéna `?ukazka=schodiste-zabihave`

- Zabíhavé stupně v lomu (do L, do U, každý lom zvlášť podesta / zabíhavé), výstupní čára podle ČSN 73 4130,
  vyrovnání metodou úměrnosti / rozvinutí, kontrola nejužšího stupně; půdorys, 3D, řez, zábradlí, IFC; migrace
  73 → 74. Točité a vřetenové zbývají.

### Schodiště S5a – ocelové: sloupek pod podestou, patky, kotvení zábradlí ke schodnici (2026-12-04) – v `docs/STAV-schodiste.md` (Rozhodl Code 51–61 v `STAV-schodiste-rozhodnuti.md`), scéna `?ukazka=schodiste-ocelove`

- Sloupek (profil z ocelových typů trámů) a betonové patky jako díly schodiště – 3D, řez, půdorys, IFC, příkazy,
  úchop, info box; ocel v řezu vyčerněná; zábradlí z boku za lícem schodnice; fronta 24-1, 07-2.

### Kolo 8 oprav z revize – chyby v příkazech a geometrii (2026-12-04) – v `docs/STAV-chyby-prikazu.md` (Rozhodl Code 1–14), scény `?ukazka=rozdeleni-steny`, `?ukazka=zabradli-hrana-desky`

- Rozdělení stěny drží skupinu, kóty, značku, elektro a desku (09-3); zábradlí drží hrany desky (25-1); vadná
  kóta nevynechá řadu (28-1); čistá plocha desky (18-1); `wall.paste` hlídá tvar (09-1); řetěz stěn (51-3).
- Příkaz řekne hláškou, co cestou smazal (`notes`: elektro se stěnou 39-1, přenos skupin 08-2 – část).

### Kolo 7 oprav z revize – schránka na jiném podlaží, kóty při sloučení stěn (2026-12-04) – v `docs/STAV-schranka-koty.md` (Rozhodl Code 1–15), scény `?ukazka=schranka-podlazi`, `?ukazka=slouceni-koty`

- Ctrl+V vloží výběr všech druhů do podlaží aktivního pohledu (`selection.copy` + `storeyId`, 50-1); kopie kót
  při Duplikovat podlaží už neposouvá kótovací čáru.
- Smazat uzel: půdorysné kóty přejdou na sloučenou stěnu a zůstanou na místě, kóty k uzlu se spojí (09-2).

### Kolo 6 oprav z revize – odolnost kresby a testy ukázek (2026-12-04) – v `docs/STAV-odolnost-kresby.md` (Rozhodl Code 1–12), zkusit `?ukazka=vikyr-strecha` (pohled Východní)

- Vadný prvek nezruší výkres: přeskočí se, okno ukáže hlášku Nevykresleno s výběrem prvku, AI má dotaz
  `drawing.skipped` (34-1); export IFC řekne počet zapsaných a vynechaných prvků (48-1).
- Testy: každá ukázka se vykreslí v jádře (45-1) i otevře v prohlížeči se všemi okny (68-1); každý e2e test
  selže při chybě stránky (67-1). Oprava pohledu `vikyr-strecha` (47-1), záhlaví výkazu (66-1), CI (71-3).

### Kolo 5 (5a–5c) oprav z revize – registr druhů prvků (2026-12-03) – v `docs/STAV-registr-druhu.md` (Rozhodl Code 1–9, 5b-1 až 5b-8, 5c-1 až 5c-8), scéna `?ukazka=registr-druhu`

- 5a: tabulka základu 7 rozšířená na 21 druhů (`rules/`); čtou ji kopie a mazání podlaží, výběr rámečkem, skrytí
  a izolace, dotazy `element.*` a `selection.delete` (01-10, 06-4, 06-5, 06-1, 07-4, 34-2, 41-2).
- 5b: výběr v sandboxu je jeden záznam po klíčích registru; rámeček, Shift + rámeček a Ctrl+A berou všechny
  druhy; dotaz `selection.box` (04-3, 52-2, 52-1, 50-5).
- 5c: rozhraní čte druhy z registru – Skrýt / Izolovat myší, nakreslené v úpravách skupiny (i schodiště), tabulka
  panelů info boxu, vrstvy označených, obrys vybraného schodiště a zábradlí (04-3, 59-3, 63-1).

Podrobnosti následujících kroků jsou v `docs/STAV-archiv-4.md` (starší v `STAV-archiv*.md`):

### Kola 2–4 oprav z revize (2026-12-03)
### Revize kódu a oprava 05-1 – pojistky ukládání během lekce (2026-12-02)
### Schodiště – čtyři konstrukce, oprava přepínání typu (připomínka uživatele 2026-12-02) – v `docs/STAV-schodiste.md` (Rozhodl Code 46–50 v `STAV-schodiste-rozhodnuti.md`), scéna `?ukazka=schodiste-konstrukce`
### Zábradlí – úchopy konců, profily, přesah, kotvení z boku (připomínky uživatele 2026-12-02) – v `docs/STAV-schodiste.md` (Rozhodl Code 41–45 v `STAV-schodiste-rozhodnuti.md`), scéna `?ukazka=zabradli-upravy`
### Oprava zábradlí – sloupky na stupních, Editor typů › Zábradlí (připomínka uživatele 2026-12-02) – v `docs/STAV-schodiste.md` (Rozhodl Code 38–40 v `STAV-schodiste-rozhodnuti.md`), scéna `?ukazka=zabradli`
### Schodiště S3 – zábradlí (2026-12-02) – v `docs/STAV-schodiste.md` (Rozhodl Code 28–37 v `STAV-schodiste-rozhodnuti.md`), scéna `?ukazka=zabradli`, zábradlí i v `dum`
### Schodiště S2c – výběr, úchopy, přesun, schodiště v domě (2026-12-01) – v `docs/STAV-schodiste.md` (Rozhodl Code 24–27 v `STAV-schodiste-rozhodnuti.md`), `?ukazka=dum`
### Schodiště S2b – nástroj Schodiště a info box (2026-12-01) – v `docs/STAV-schodiste.md` (Rozhodl Code 21–23 v `STAV-schodiste-rozhodnuti.md`)
### Schodiště S2a – kresba v půdorysu, otvor ve stropě, řez (2026-12-01) – v `docs/STAV-schodiste.md` (Rozhodl Code 18–20 v `STAV-schodiste-rozhodnuti.md`), scény `?ukazka=schodiste-pudorys`, `?ukazka=schodiste-otvor`
### Schodiště S1 – jádro a výpočet (2026-12-01) – v `docs/STAV-schodiste.md` (Rozhodl Code 1–17 v `STAV-schodiste-rozhodnuti.md`), scény `?ukazka=schodiste-rovne`, `?ukazka=schodiste-u`
### Oprava: šrafa izolace v lichoběžníkové stěně (připomínka uživatele 2026-12-01) – v `docs/STAV-steny-tvar.md` (Rozhodl Code 15–18), scéna `?ukazka=stena-lichobeznik`
### Stěna z obrysu (úkol uživatele 2026-12-01, vzor Archicad mnohoúhelníková stěna) – v `docs/STAV-steny-tvar.md` (Rozhodl Code 10–14), scéna `?ukazka=stena-obrys`, záhon v `dum`
### Lichoběžníková stěna (úkol uživatele 2026-12-01, vzor Archicad) – v `docs/STAV-steny-tvar.md` (Rozhodl Code 1–9), scéna `?ukazka=stena-lichobeznik`, zídka u terasy v `dum`
### Typy čar podle ISO 128-20 a měřítko (úkol uživatele 2026-12-01) – v `docs/katalog-typu-car.md` (nastudováno, Rozhodl Code 1–5, Otevřené 1–4), scéna `?ukazka=typy-car`
### Přesah střechy jen z části skladby a podbití (pokyn uživatele 2026-12-01, P1 + P2) – v `docs/STAV-strechy.md` (Rozhodl Code 1–7), scéna `?ukazka=presah-strechy`, přesah i v `dum`
### 2D kresba – pomocné čáry a kóty na čarách (připomínka uživatele 2026-12-01) – v `docs/STAV-kresba-2d.md` (Rozhodl Code 11–14), scéna `?ukazka=kresba-2d`
### 2D kresba – čáry, oblouky, šrafy (úkol uživatele 2026-12-01, základ 22) – v `docs/STAV-kresba-2d.md` (Rozhodl Code 1–10), scéna `?ukazka=kresba-2d`, terasa a osa v `dum`
### Rovina řezu v místě otvoru (pokyn uživatele 2026-12-01, vzor Revit / Archicad / ČSN) – v `docs/STAV-rovina-rezu.md` (průzkum, Rozhodl Code 1–5), scéna `?ukazka=rovina-rezu`, okno koupelny v `dum`
### Strop podkroví napojený na střechu (pokyn uživatele 2026-12-01, vzor Archicad) – v `docs/STAV-strechy.md` (Rozhodl Code 1–8), scéna `?ukazka=strop-strecha`, strop i v `dum`
### Nástroj ve 3D okně (připomínka uživatele 2026-12-01) – v `docs/STAV-3d.md` (Rozhodl Code), scéna `?ukazka=nastroj-3d`
### Vikýř na hřeben bez otvoru u hřebene (připomínka uživatele 2026-12-01) – v `docs/STAV-vikyr.md` (Rozhodl Code 23), scéna `?ukazka=vikyr-strecha`
### Zlom střechy vikýře a hlavní střechy (hlášení uživatele 2026-12-01) – v `docs/STAV-vikyr.md` (nastudováno, Rozhodl Code 21–22), scéna `?ukazka=vikyr-strecha`
### Trasování podlaží – šedý odkaz a přichytávání (připomínka uživatele 2026-12-01) – v `docs/STAV-rozhrani.md` (Rozhodl Code), scéna `?ukazka=trasovani`
### Oprava vikýře v řezu (hlášení uživatele 2026-12-01) – v `docs/STAV-vikyr.md` (Rozhodl Code 18–20), scéna `?ukazka=vikyr-strecha`
### Správa podlaží – okno Nastavení podlaží (připomínka uživatele 2026-12-01) – v `docs/STAV-podlazi.md` (Rozhodl Code 1–7), scéna `?ukazka=podlazi`, 1.PP v `dum`
### Vikýř – etapa 1: typ vikýře a skladby (cesta A schválena uživatelem 2026-12-01) – v `docs/STAV-vikyr.md` (Rozhodl Code 12–17 k potvrzení), scéna `?ukazka=vikyr-typ`, typ i v `dum`
### Výšková kóta šipkou s odkazovou čarou (pokyn uživatele 2026-11-30, vzor detailu R1) – v `docs/STAV-rezy.md` (Rozhodl Code), scéna `?ukazka=vyskova-sipka`
### Odkazová čára popisky místnosti (pokyn uživatele 2026-11-30) – scéna `?ukazka=mistnost-odkaz`, komora ve 2.NP v `dum`
### Ikony – pravidla stylu, galerie, obecné akce z Lucide (připomínka uživatele 2026-11-30) – zkusit `…/BIM-light/#ikony` (Nastavení ▸ Galerie ikon)
### Tab a karta prvku (připomínka uživatele 2026-11-30) – scéna `?ukazka=tab-karta`
### Trám v řezu – šrafa konstrukce obtéká trám, pozednice ořízne krokev (pokyn uživatele 2026-11-30) – v `docs/STAV-krov.md` (Rozhodl Code), scéna `?ukazka=tram-v-rezu`
### Oprava: krov v pohledu prosvítal střechou (hlášení uživatele 2026-11-30) – v `docs/STAV-krov.md` (Rozhodl Code), scéna `?ukazka=krov-pohled-zakryt`
### Vikýř – pultový vikýř, otvor ve střeše, výměny v krovu (2026-11-30) – v `docs/STAV-vikyr.md` (průzkum, Rozhodl Code 1–11), scéna `?ukazka=vikyr`, vikýř i v `dum`
### Spodní lišta v jednom řádku, nahoře o řádek méně (připomínka uživatele 2026-11-30) – výchozí stránka
### Krov S4d – výstupy pro tesaře (2026-11-30) – v `docs/STAV-krov.md`, scéna `?ukazka=krov-kusovnik`, výkresy i v `dum`
### Krov S4c – plné vazby: ležatá stolice, stávající krov podle zaměření (2026-11-30) – v `docs/STAV-krov.md`, scény `?ukazka=krov-vazby`, `?ukazka=krov-lezata`
### Nastavení kót ve stylu (pokyn uživatele 2026-11-30) – v `docs/STAV-koty-nastaveni.md` (průzkum Revit / Archicad / ČSN, Rozhodl Code 1–9), scéna `?ukazka=nastaveni-kot`
### Písmo kót ISOCPEUR a číslo 1 mm nad kótou (pokyn uživatele 2026-11-30), scéna `?ukazka=koty-oken`
### Kótování oken a dveří podle ČSN 01 3420 (pokyn uživatele 2026-11-30) – v `docs/STAV-okna-dvere.md` (i Rozhodl Code 20–23), scéna `?ukazka=koty-oken`
### Nápověda N1 – panel, stránky v markdownu, přehledy příkazů a kláves (2026-11-30) – v `docs/STAV-napoveda.md` (i Rozhodl Code 1–5), zkusit `?napoveda`
### Okna a dveře – popisky O01 a dveří, zateplení přes rám (2026-11-30) – v `docs/STAV-okna-dvere.md` (Rozhodl Code 5, 24–26), scéna `?ukazka=okna-popisky`
### Okna a dveře – směr otevírání a kování v pohledech, co je vidět ve stylu (2026-11-30) – v `docs/STAV-okna-dvere.md` (Rozhodl Code 13, 18, 19), scéna `?ukazka=okna-otevirani`
### Připomínky k oknům a dveřím 1–7 (2026-11-30) – v `docs/STAV-okna-dvere.md` (i Rozhodl Code 6, 7, 15–17), scéna `?ukazka=okna-oblouk`
### Pásek zadaný výškou napojení na sloupek od podlahy a úhlem (pokyn uživatele 2026-11-30) – v `docs/STAV-krov.md` (i Rozhodl Code), scéna `?ukazka=krov-pasek-vyska`
### Připomínky k rozhraní – aktivní ikony, karta prvku u všech prvků, tlačítka Zobrazení v okně, záhlaví 3D (2026-11-30) – v `docs/STAV-rozhrani.md` (i Rozhodl Code), scéna `?ukazka=ui-pripominky`
### Starší kroky 2026-11-26 až 2026-11-29 (okna a dveře F1–F4, ukládání, krov, skupiny, střechy, řezy, desky, stěny, šrafy) – nadpisy v `docs/STAV-archiv-2.md`

## Rozhodl Code (k potvrzení)

V `docs/STAV-rozhodnuti.md` (vyčleněno 2026-11-28 kvůli velikosti); přesun a kopie (K1) v `docs/STAV-presun-kopie.md`; napojení stěn 1–8 v `docs/STAV-napojeni.md`; odolnost 1–8 v `docs/STAV-odolnost.md`; rovina řezu v místě otvoru 1–5 v `docs/STAV-rovina-rezu.md`. Kontrola celistvosti 1–10 v `docs/STAV-celistvost.md`, kontrola při otevření souboru 10–13 v `docs/STAV-odolnost.md`.

## Další krok

**Opravná kola revize jsou ukončená** (kola 1–9, poslední 2026-12-04: ukládání, migrace a styly –
`docs/STAV-ukladani-migrace.md`). Další práce podle etap; nálezy se berou průběžně z `docs/fronta-nalezu.md`
(oblast kroku, malé s sebou). Na konci každého kroku kontrola rozdílu (`docs/kontrola-kroku.md`, pomocník
`kontrola-rozdilu`) a řádek do `docs/modely-chybovost.md`. K vyzkoušení z kol 7–8: `?ukazka=rozdeleni-steny`,
`zabradli-hrana-desky`, `schranka-podlazi`, `slouceni-koty` (08-2 zachování id čeká na rozhodnutí).
Aplikace je od 2026-12-04 v `apps/web` (dřív `apps/sandbox`).
**Schodiště (nové pojetí):** K1a hotové 2026-12-06, K1b a K1c 2026-12-07 (`?ukazka=schodiste-zabihave-zony`, `schodiste-pulkrouzek-cisla`); K0, K2 a K3 hotové 2026-12-07; K4 (točité a vřetenové, `?ukazka=schodiste-tocite`, `schodiste-vretenove`) hotové 2026-12-07; K5 (výkres: kóty, řez, úprava značky, detaily, výpis – `?ukazka=schodiste-vykres`, `schodiste-detaily`) hotové 2026-12-07; další etapa na pokyn uživatele – `docs/navrh-schodiste-ai-2-rozhodnuti.md` část 4. Stará řada S je zastavená.

Stav k 2026-12-02 (sedmý přechod na jiný počítač): vše je v `main`, CI zelené, žádná session neběží.
Na novém počítači stačí napsat „pokračuj“ (postup v `CLAUDE.md`), pracovní pokyny jsou v `docs/pracovni-postup.md`.
Na počítači z 2026-12-02 stačilo nainstalovat přes winget `Git.Git`, `OpenJS.NodeJS.LTS`, `GitHub.cli` a `gh auth login`.
**Hotovo 2026-12-02, k vyzkoušení** (podrobnosti v Hotovo výše a v `docs/STAV-schodiste.md`):
- **Zábradlí S3** – nástroj Shift+R, výška podle ČSN 74 3305, trasa schodiště → hrana balkonu (`?ukazka=zabradli`);
  připomínky uživatele 1–6: úchopy konců, sloupek seříznutý podle madla, profily sloupku a madla (kov / dřevo),
  přesah madla na každém konci, oprava kotvení z boku (`?ukazka=zabradli-upravy`).
- **Schodiště – čtyři konstrukce** a **S5a ocelové** (sloupek pod podestou, patky; `?ukazka=schodiste-konstrukce`,
  `?ukazka=schodiste-ocelove`). Ikony schodiště a zábradlí čekají na odsouhlasení (`#ikony`).
**Hotovo 2026-12-01:** schodiště S1 + S2, podlaží, tvary stěn, 2D kresba, typy čar ISO 128, rovina řezu u otvorů,
strop podkroví, přesah střechy, nástroj ve 3D, ikony (podrobně v Hotovo).
**Odloženo / pozastaveno:**
- Schodiště S4b a dál – nahrazuje návrh 2 (stopa → kostra → díly, AI); závazné shrnutí a další kroky
  `docs/navrh-schodiste-ai-2-rozhodnuti.md` (2026-12-06), zdůvodnění `navrh-schodiste-ai-2*.md`. Čeká na pokyn.
- Vikýř etapy 2–4 – uživatel studuje skladby (`docs/STAV-vikyr.md`).
- Formulář pravidel kresby oken – uživatel promýšlí zadání (`docs/formular-okna-dvere*.json`); okna v řezu
  hotová 2026-12-07 podle výchozích hodnot formuláře.
Nábytek na míru (skříně, kuchyně, vestavby): koncepční rozbor k rozhodnutí v `docs/navrh-nabytek-na-miru.md` (upřesněno uživatelem: místo truhlářského výkresu zjednodušený výkres s kótami a všemi prvky; doporučena varianta A – skříň z dílců, etapy N1–N4; rozbor dvou vzorových výkresů uživatele, měřítko 1:25, označení dílců pro AI v 3ds Max).
Zapsáno do plánu (pokyn uživatele, zatím nedělat): režim řezu / pohledu skryté hrany / čárový / stínovaný se
sluncem a povrchy zap./vyp. (`katalog-pohledy-styly-zobrazeni.md`), šrafa řezu a povrchu zvlášť (`katalog-sraf-materialu.md`).
Zbývá ze skrývání: skryté prvky červeně i v půdorysu a řezu (dnes jen 3D).
Nově k potvrzení (2026-12-01): podlaží 1–7, trasování (potvrzeno), rovina řezu 1–5, 2D kresba 1–14, typy čar 1–5,
tvar stěny 1–14, přesah střechy 1–7, schodiště a zábradlí 1–37 (STAV-schodiště), vikýř 12–23.

**Čeká na rozhodnutí uživatele:** (body z 2026-11-27 a 2026-11-28 vyřízeny 2026-11-28)
- Zbylé body „Rozhodl Code“ bez potvrzení: napojení stěn 1–8 (`docs/STAV-napojeni.md`), Prodloužit / Oříznout 1–11 (`docs/STAV-upravy.md`), elektro 1, 4–9 (`docs/STAV-elektro.md`), řezy – automatické
  pohledy, uložení stropu, kóty v řezu, záložky (`docs/STAV-rezy.md`).
- Nově k potvrzení: ukládání 1–14 (`docs/STAV-ukladani.md`), okna a dveře 1–14 (`docs/STAV-okna-dvere.md`),
  krov – pásky, Tab, kóty trámů (`docs/STAV-krov.md`).
- Nápověda: pravidlo „ke každé nové funkci odstavec nápovědy“ do `CLAUDE.md` (rozhodnutí 4a, text v
  `docs/navrh-napovedy.md` 4.4) čeká na pokyn uživatele; ostatní body návrhu schváleny 2026-11-30.
- Legenda značek uživatele (Corel SVG, zdroj tvarů elektro značek) je jen na původním počítači
  v `D:\Download\legenda elektro znacek.svg` (mimo repo, repo je veřejné); tvary už jsou v knihovně jádra.

0. **Vikýř: Etapy 2–4 pozastaveny 2026-12-01 – uživatel studuje skladby vikýře; nepokračovat bez jeho pokynu.** Vikýř hotový 2026-11-30 (`docs/STAV-vikyr.md`, `?ukazka=vikyr`) – čeká na vyzkoušení uživatelem; další
   typy vikýřů, oplechování a otvor ve střeše v IFC v Otevřené `docs/STAV-vikyr.md`. Krov S4c a S4d hotové. S4a (trám) a S4b (generátor
   s oknem průvodce, migrace 47 → 48) hotovo 2026-11-28. Zbývá i mansarda, vložení bodu obrysu, vazba střechy na stěny.
1. **Řezy – dál:** ~~kóty terénu, plné praporky, Řez A / B ve 3D~~ hotovo 2026-12-07 (`?ukazka=rezy-praporky`,
   `rez-3d&3d`); ~~okna a dveře v řezu s překladem~~ hotovo 2026-12-07 (`?ukazka=rez-okno-dvere`, v `docs/STAV-rezy.md`);
   zbývá terén jako prvek (situace).
2. ~~**Spáry ve 3D**~~ hotovo 2026-12-07 (tlačítko Spáry v liště 3D, `view3d.setTileJoints`, scéna `?ukazka=sparorez-3d&3d`) – v `docs/STAV-3d.md`.
3. ~~**Výkres obkladu**~~ (rozvinutý pohled místnosti se spárořezem) hotovo 2026-12-07 (`?ukazka=vykres-obkladu`) – v `docs/STAV-povrchy.md`.
3b. ~~**Povrchy v pohledu na stěnu**~~ (výška obkladu tažením, štětec, rozsah místnost / stěna) hotovo 2026-12-07 (`?ukazka=pohled-steny-edit`) – v `docs/STAV-povrchy.md`; zbývá svislé dělení zóny (obklad jen v části délky stěny).
3a. ~~**Povrchy – typy úprav**~~ (okno typů, vazba a natočení, ostění a spáry přes roh, kazetový podhled) hotovo 2026-12-07 (`?ukazka=povrchy-typy`) – v `docs/STAV-povrchy.md`.
4. Zbylé body „Rozhodl Code (k potvrzení)“ projít s uživatelem (viz výše).
5. **Elektro, krok 2** (po probrání se screenshoty Arditu): nástroj pro vkládání a výběr elektro prvků, vlastní sestavy rámečku,
   vazby vypínač → svítidla, okruhy a rozvaděč, legenda značek (vzor legendy Arditu, nový zdroj výkazu) – podrobně „Další krok“ v `docs/STAV-elektro.md`.

**Uživatel může vyzkoušet** (ukázky `…/BIM-light/?ukazka=<klíč>`): `vykres-bez-steny`, `rez-okno-dvere`, `schodiste-ocelove`, `zpet-znovu`, `schodiste-konstrukce`, `zabradli-upravy`, `zabradli`, `nastroj-3d`, `trasovani`, `vikyr`, `skupiny`, `prodlouzit-oriznout`, `presun-kopie`, `krov-pudorys`, `skryti-pohled` (s `&3d`), `strechy-pozednice`, `krov-csn`, `krov-generator`, `krov-spojit`, `strechy-typy-rez`, `krov-rez`, `krov`, `strechy-s3`, `vyskove-koty-styly`, `elektro-barvy`, `priority-spojovani`, `strechy-polovalba`, `strechy-nastroj`, `strechy`, `popis-skladeb`, `rezy-uchopy`, `elektro`, `rezy`, `podlaha-dvere`, `typy-desek`, `desky-vazba`,
`sparorez`, `povrchy`, `mistnosti`, `desky-d4`, `desky-presny-otvor`, `desky-otvory`, `desky-kresleni`,
`desky`, `dum` (i s `&3d`). Starší seznam „vyzkouší“ je v `docs/STAV-archiv.md`.

## Otevřené

- **Kontrola celistvosti (kolo 2 oprav z revize):** opravný příkaz na sirotky, 06-5, 07-2, 01-12, 19-2 –
  v `docs/STAV-celistvost.md` (Otevřené).
- **Chyby příkazů (kolo 8):** 08-2 zachování id při přenosu skupin (čeká na rozhodnutí), kóta k hraně desky
  po rozdělení stěny, pozednice na dělené stěně – v `docs/STAV-chyby-prikazu.md` (Otevřené).
- **Schránka a kóty při sloučení (kolo 7):** samotné okno na jiné podlaží, číslo místnosti při Duplikovat
  podlaží – v `docs/STAV-schranka-koty.md` (Otevřené).
- **Odolnost kresby (kolo 6):** 3D okno a výkazy s vadným prvkem, jiné druhy než stěna – v
  `docs/STAV-odolnost-kresby.md` (Otevřené).
- **Rovina řezu:** místní rovina řezu (Revit Plan Region), pás vícepásové stěny ve zvednuté rovině, výšková
  kóta parapetu v půdorysu – v `docs/STAV-rovina-rezu.md` (Otevřené).
- **Okna a dveře v řezu a formulář pravidel kresby** odloženy 2026-12-01 (uživatel promýšlí zadání); rozdělaná
  práce ve větvi `claude/okna-v-rezu-0515ea`, formulář `docs/formular-okna-dvere*.json`.

- **Podlaží:** smazání podlaží, ke kterému vedou vršky stěn zespodu, a přichytávání úrovně v řezu – v
  `docs/STAV-podlazi.md` (Otevřené).
- **Výšková kóta šipkou:** polohu hrotu po hraně mění zatím jen příkaz (`levelDim.move` s `at`); úchop hrotu
  v okně řezu, až o to uživatel řekne. Výchozí tvar ve stylu (Projekt = šipka v detailech) nezaveden – viz
  Rozhodl Code v `docs/STAV-rezy.md`.
- **Ikony:** nepoužité ikony (rezerva v `ui/icons/catalog.ts`) ponechat, nebo smazat – rozhodne uživatel.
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
- **Řezy – zbývá:** čára terénu v řezu (dnes jen praporky terénu z kót u nároží; přijde s terénem jako
  prvkem), hloubka pohledu řezu ve 3D (kvádr místo roviny), výběr řezu rámečkem, přidání / ubrání zalomení u hotového
  řezu, úchyty hloubky pohledu v půdorysu, popis skladby v půdorysu, materiály a terén
  ve fasádě, okolní zástavba, šikmé střechy a schodiště (až budou prvky), hrany prvků za
  rovinou podrobněji (rohy šikmo viděných stěn, ostění u fasády), místnosti a kóty v řezu, výškové kóty
  parapetů a nadpraží na fasádě, uložení vlastní polohy výškových kót.

- **Povrchy – zbývá:** zbytek výkresu obkladu a typů úprav
  v `docs/STAV-povrchy.md` (Otevřené), navázání natočeného obkladu přes roh a do ostění,
  IfcCovering v exportu IFC, ostění u otvoru s obecným obrysem, plochy nad započítaným výklenkem,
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

## Největší soubory (po K2, 2026-12-07)

**Návrh rozdělení (K5, 2026-12-07, čeká na souhlas uživatele):** `docs/STAV-schodiste-rozhodnuti.md` má 40 KB –
Rozhodl Code 1–67 (stará řada S1–S5) přesunout do `docs/STAV-schodiste-rozhodnuti-s.md`, zde nechat K1a dál.

**Návrh rozdělení (2026-12-06, čeká na souhlas uživatele):** `docs/STAV.md` má 43 KB – podrobné Hotovo kroků
z 2026-12-01 a 2026-12-02 přesunout do `docs/STAV-archiv-4.md` (zde nechat jen nadpisy s odkazem).

**Rozděleno 2026-12-01 se souhlasem uživatele (základ 33):** `docs/STAV.md` měl 41 KB – podrobné Hotovo kroků
2026-11-29 a 2026-11-30 je v `docs/STAV-archiv-3.md` (zde jen nadpisy); STAV.md teď 29 KB. Tabulka níže beze změny
(session.ts po trasování dál 250 řádků).

Dřív: Rozděleno 2026-11-28 se souhlasem uživatele: „Rozhodl Code (k potvrzení)“ je v `docs/STAV-rozhodnuti.md`. `docs/STAV-strechy.md` (42 KB) rozdělen 2026-11-28 se souhlasem uživatele: krov S4 do `docs/STAV-krov.md`.
**Rozděleno 2026-11-30 se souhlasem uživatele:** podrobnosti kroků z 2026-11-27 v `docs/STAV-archiv-2.md`
(`STAV-archiv.md` je u limitu); krov S4a / S4b a jejich Rozhodl Code (2026-11-28) v `docs/STAV-krov-s4.md`.

| Řádky | Soubor |
|---|---|
| 250 | apps/web/src/interaction/tools/select/select-tool.ts (u limitu – další úchyty přes vlastní soubory, `taper-mode.ts`) |
| 250 | packages/core/src/dimension/layout.ts (kolo 8 – další změna rozvržení kót do vlastního souboru) |
| 249 | apps/web/src/ui/section/section-input.ts (po kole 4: zrušení rozdělané operace po Zpět) |
| 249 | packages/core/src/commands/wall/merge-dims.test.ts (kolo 7 – další test do nového souboru) |
| 250 | packages/core/src/commands/all.ts (další skupina příkazů do vlastního `all.ts` složky) |

Povrchy v pohledu (2026-12-07): `apps/web/src/session/session.ts` 250 (pole `elevationEdit`; další stav okna do vlastního souboru `session/*.ts`), `samples/house.ts` 245.
Okna v řezu (2026-12-07): tabulka beze změny; `WindowTypeFields.tsx` (247, se skupinou Překlad by přerostl 250 → 187) – popisky do `window-type-labels.ts`, díly okna z `window/solids.ts` do `window/prisms.ts` (společné pro 3D a řez).

K2: `stair/library.ts` (252 → 249) – název typu `stairTypeName` přesunut do `stair/parts/sync.ts`.

Rozděleno 2026-12-04 (kolo 8): `commands/editor.ts` → `commands/follow.ts`, `commands/wall/copy.ts` → `paste.ts`. Kolo 6: `section/draw.ts` (249 → 200) → `section/items.ts`. Rozděleno 2026-12-03 (kolo 4): `commands/editor.ts` → `history.ts` (247), `session/session.ts` → `snap-cache.ts` (243). Kolo 5c: obrysy výběru z `render/overlay.ts` (248 → 220) do `outlines.ts`.

Rozděleno 2026-12-01: `commands/all.ts` (příkazy podlaží do `commands/project/all.ts`), `samples/scenes.ts` (scény Z9 / Z10
do `scenes-steny-z.ts`). Zábradlí S3: `session/selection.ts` zkrácen (seznamy výběru jedním polem), `select-tool.ts`
zůstal na 250. **Rozděleno 2026-12-02 se souhlasem uživatele:** STAV.md měl 41 KB – nadpisy Hotovo z 2026-11-26 až 2026-11-29 jsou v
`docs/STAV-archiv-2.md` (sekce Přehled kroků 2026-11-26 až 2026-11-29).