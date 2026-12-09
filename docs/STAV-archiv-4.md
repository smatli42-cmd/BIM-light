# BIM-light – stav práce, archiv 4 (podrobnosti hotových kroků 2026-11-30 až 2026-12-08)

Přesunuto z `docs/STAV.md` 2026-12-07 se souhlasem uživatele (základ 33, STAV.md měl 42 KB). V `STAV.md` zůstaly nadpisy.

Přesunuto z `docs/STAV.md` 2026-12-08 (druhé rozdělení téhož dne, se souhlasem uživatele; STAV.md měl 41,5 KB):
kroky 2026-12-06 a 2026-12-07 (schodiště K1a–K5b, výkres obkladu, povrchy v pohledu, řezy, most k AI).

Přesunuto z `docs/STAV.md` 2026-12-08 (třetí rozdělení, se souhlasem uživatele; STAV.md měl 42,6 KB): kroky
2026-12-08 (dělení ploch D1, most k AI naživo M1–M2, nastavení zobrazení NZ1, kopie mezi projekty, skladba × úprava,
okno AI K6, nástroj Materiály).

Čtvrté rozdělení 2026-12-09 (se souhlasem uživatele; STAV.md měl 40,7 KB): v `STAV.md` už nejsou ani nadpisy kroků
2026-11-30 až 2026-12-02, zůstal jeden souhrnný řádek; nadpisy i podrobnosti jsou zde.

### Dělení ploch D1 – stěny svisle a vodorovně, n × m, slučování do L (2026-12-08) – v `docs/STAV-povrchy.md` (Rozhodl Code D1 1–7), scéna `?ukazka=deleni-ploch`, stěna C v `?ukazka=dum`

- Jádro `division/` (čáry, buňky, podpisy, díly), migrace 79 → 80, příkazy `covering.divide` … `removeDivider`,
  dotaz `covering.division`; výkres obkladu: Dělit (X), výběr a Shift+klik, menu pravého tlačítka, info box díl.

### Most k AI naživo M1 a M2 – zápis a ověření snímkem v otevřeném programu (2026-12-08) – v `docs/STAV-ai.md` (Rozhodl Code 22–38), scény `?ukazka=most-nazivo`, `most-nazivo-snimek`

- M1: most (MCP) je server WebSocket na 127.0.0.1 (porty 17321–17325); *Soubor › Připojit AI*, pruh; `app_list`,
  `app_use`, `app_state`; nástroje schodiště nad živým modelem, dávka = jeden krok Zpět „AI: …“, zámek, Přerušit.
- M2: `app_capture` (PNG plátna 2D / 3D, jak ho vidí uživatel, nejvýš 1 600 px, k AI jako obrázek), `app_view`
  (pohled, podlaží, 2D / 3D, přiblížení), `app_selection`, chyby programu od připojení v `app_state`; pokyny AI:
  po každém zápisu snímek + stav, nejvýš tři kola oprav. 3D okno už nemá trvalý `preserveDrawingBuffer`.

### Nastavení zobrazení NZ1 – jádro a významy čar (2026-12-08) – v `docs/STAV-zobrazeni.md` (Rozhodl Code 1–13, návod pro NZ2–NZ8), scéna `?ukazka=nastaveni-zobrazeni`

- Katalog položek kresby a významy čar jako data (projekt, styl), funkce grafiky zná položku (`g.item`), šest
  pater i „proč“; migrace 78 → 79, balíček zobrazení 12 → 13. `LINE_USE` a `ABOVE_PEN` zrušeny (nález U1-1).
- Příkazy `display.setItems` / `resetItems` / `setLineMeanings`, dotazy `display.items` / `display.compare`;
  okno Nastavení zobrazení (styly vedle sebe, pero, typ čáry, viditelnost, upraveno, obnovit výchozí).
- **Pojistky pro všechny sessions:** zlaté snímky kresby (`tools/golden-drawings.test.mjs` – změněný i chybějící
  otisk je chyba; nová scéna nebo záměrná změna kresby = `ZLATE_SNIMKY=zapis npx vitest run tools/golden-drawings`)
  a ráčna ESLint (v generátorech nesmí přibýt pevné pero, typ čáry ani podmínka na podrobnost).

### Kopie prvků mezi projekty (2026-12-08) – v `docs/STAV-kopie-mezi-projekty.md` (průzkum Revit / Archicad, Rozhodl Code), scéna `?ukazka=kopie-mezi-projekty`

- Balíček výběru s typy, skladbami, materiály a šrafami (závislosti podle kontroly celistvosti), příkaz
  `clipboard.paste` (jedno Zpět; stejný obsah = cílový typ, jiný obsah = „Název (2)“), dotazy `clipboard.pack`,
  `clipboard.inspect`; Ctrl+C / Ctrl+V mezi kartami, *Soubor › Uložit výběr do souboru… / Vložit ze souboru…*;
  most k AI `clipboard_saveFile`, `clipboard_pasteFile` (schodiště z jednoho `.bim` do druhého).

### Skladba × úprava povrchu (2026-12-08) – v `docs/STAV-povrchy.md` (Rozhodl Code 37–47), scéna `?ukazka=skladba-uprava`

- Kategorie materiálu Povrchové úpravy (migrace 77 → 78), upozornění na omítku a dlažbu zadané dvakrát
  (`covering.finishCheck`), kód odstínu NCS / RAL u typu úpravy, Výpis povrchových úprav místností.

### Okno AI K6b – kresba zpět AI jako obrázek, kolo a čas běhu, cena rozhovoru, opravy z kontroly (2026-12-08) – v `docs/STAV-ai.md` (Rozhodl Code 19–21), scéna `?ukazka=schodiste-ai-okno&ai`

- AI si výsledek nechá nakreslit a prohlédne obrázek PNG; odolnost: výjimka nástroje, chyba API, změna projektu.

### Okno AI K6a – vlastní klíč, zadání slovy, náhled dávky, Potvrdit / Zahodit (2026-12-08) – v `docs/STAV-ai.md` (Rozhodl Code 10–18), scéna `?ukazka=schodiste-ai-okno&ai`

- Pravá lišta › AI: rozhovor s Claude přes vlastní klíč (jen v prohlížeči), nástroje registru nad kopií projektu,
  náhled (kresba, n × h × b, nálezy, příkazy), Potvrdit = jeden krok Zpět; nápověda *Okno AI* (klíč, cena).

### Nástroj Materiály – záložka v Editoru typů, „…“ u výběru, λ ρ c μ, knihovna, hromadné přidání (2026-12-08) – v `docs/STAV-materialy.md` (Rozhodl Code 1–13), scéna `?ukazka=materialy`

- Editor typů › Materiály (seznam po kategoriích s λ, náhled, Načíst z knihovny, vlastnosti, Nový / Duplikovat /
  Smazat s náhradou); „…“ u všech výběrů materiálu vrátí vybraný materiál stejným příkazem; migrace 76 → 77;
  příkazy `material.createMany`, `material.load`, dotaz `material.library`; fronta 13-2.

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

Přesunuto z `docs/STAV.md` 2026-12-08 se souhlasem uživatele (STAV.md měl 42 KB): kroky 2026-12-03 až 2026-12-06.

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

### Schodiště S4a – zabíhavé stupně (2026-12-04) – v `docs/STAV-schodiste.md` (Rozhodl Code 62–67 v `STAV-schodiste-rozhodnuti-s.md`), scéna `?ukazka=schodiste-zabihave`

- Zabíhavé stupně v lomu (do L, do U, každý lom zvlášť podesta / zabíhavé), výstupní čára podle ČSN 73 4130,
  vyrovnání metodou úměrnosti / rozvinutí, kontrola nejužšího stupně; půdorys, 3D, řez, zábradlí, IFC; migrace
  73 → 74. Točité a vřetenové zbývají.

### Schodiště S5a – ocelové: sloupek pod podestou, patky, kotvení zábradlí ke schodnici (2026-12-04) – v `docs/STAV-schodiste.md` (Rozhodl Code 51–61 v `STAV-schodiste-rozhodnuti-s.md`), scéna `?ukazka=schodiste-ocelove`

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

### Kola 2–4 oprav z revize (2026-12-03)

- Kolo 4, Zpět / Znovu: `docs/STAV-zpet-znovu.md`, scéna `?ukazka=zpet-znovu`. Kola 3a + 3b, překreslování:
  `docs/STAV-vykon.md`. Kolo 2, kontrola celistvosti modelu: `docs/STAV-celistvost.md`, scény
  `?ukazka=kontrola-modelu`, `?ukazka=skupiny-schodiste`.

### Revize kódu a oprava 05-1 – pojistky ukládání během lekce (2026-12-02)

- **Revize kódu** (jen analýza): 71 částí a souhrn v `docs/revize/` – 234 nálezů, 4 s vysokým dopadem, TOP 5 doporučení
  v `docs/revize/99-souhrn.md`. Opravy jdou podle souhrnu, každá nejdřív testem.
- **Oprava 05-1:** Ctrl+S / Uložit během cvičné lekce nic neuloží (hláška „Cvičný projekt lekce se neukládá“) –
  dřív přepsal soubor projektu cvičným projektem. Nový / Otevřít / ukázka a „Stáhnout projekt (záchrana)“ během
  lekce nejdřív lekci ukončí, takže pracují s projektem uživatele; před začátkem cvičné lekce se rozpracovaný
  projekt uloží do prohlížeče (zavření záložky během lekce). Stav „neuloženo“ se u průběžného uložení zjišťuje
  hned, ne až při zápisu. Testy: `e2e/lekce.spec.ts` „revize 05-1“ (2). Zkusit: Lekce › Výběr a úpravy › Ctrl+S.
  Bez testovací scény – chyba se netýká modelu, ale sezení.
- **Opravy 05-2 a 05-3:** návrat k verzi z prohlížeče se zastaví, když uložení do prohlížeče selže a uživatel na
  dotaz „Zahodit neuložené změny?“ zvolí Zrušit (dřív proběhl stejně); otevření projektu z prohlížeče jde vždy přes
  odchod z projektu (05-2 se z rozhraní vyvolat nedala – jen pojistka, bez testu). Test: `e2e/ukladani-pojistky.spec.ts`.
- **Opravy 04-2, 05-4, 02-5 (ukládání do prohlížeče):** zápisy verzí jednoho archivu jdou ve frontě v pořadí volání
  (`ProjectArchive.save`), ruční uložení nejdřív dokončí rozdělané průběžné – ruční verze je vždy poslední a příznak
  „neuloženo“ sedí; chyba jednoho průběžného uložení (i výjimka z rozhraní) už nezastaví další; když dochází místo,
  uklidí se průběžné verze projektu nad 3 (`MIN_AUTO_VERSIONS`) a zápis se zkusí znovu, teprve pak hláška. Ruční verze
  se dál nemažou. Testy: `persistence/project-archive-queue.test.ts` (3), `session/project.test.ts` (1).

### Schodiště – čtyři konstrukce, oprava přepínání typu (připomínka uživatele 2026-12-02) – v `docs/STAV-schodiste.md` (Rozhodl Code 46–50), scéna `?ukazka=schodiste-konstrukce`

- Typy monolitické / schodnicové / konzolové (vazba na stěnu) / s bočními schodnicemi v knihovně, kresba 3D,
  řez, půdorys, IFC IfcStair + díly; Kontrola ČSN v info boxu na konci; migrace 72 → 73.

### Zábradlí – úchopy konců, profily, přesah, kotvení z boku (připomínky uživatele 2026-12-02) – v `docs/STAV-schodiste.md` (Rozhodl Code 41–45), scéna `?ukazka=zabradli-upravy`

- `railing.setEnd` a úchopy konců, vršek sloupku podle madla, `railingType.setProfile` + `railingProfile.list`,
  přesah madla na začátku / konci (typ i instance), oprava kotvení z boku (test napřed); migrace 71 → 72.

### Oprava zábradlí – sloupky na stupních, Editor typů › Zábradlí (připomínka uživatele 2026-12-02) – v `docs/STAV-schodiste.md` (Rozhodl Code 38–40), scéna `?ukazka=zabradli`

- Sloupky na rameni na každém n-tém stupni vždy na stejném místě, spodek na nášlapu nebo kotvení z boku
  (`railing/stair-posts.ts`, typ `posts.mount / onTread / anchor`, migrace 70 → 71); záložka Editoru typů Zábradlí s náhledem.

### Schodiště S3 – zábradlí (2026-12-02) – v `docs/STAV-schodiste.md` (Rozhodl Code 28–37), scéna `?ukazka=zabradli`, zábradlí i v `dum`

- `railing/` (trasa z úseků: strana schodiště, hrana desky, volně; typy madlo / sloupky / výplň, ČSN 74 3305 jako
  data), příkazy `railing.*`, `railingType.*`, `railingRules.update`, dotazy `railing.list`, `railingType.list`,
  `railingRules.list`, zábradlí po nakreslení schodiště; půdorys, řez, 3D, IFC `IfcRailing`; nástroj Zábradlí
  (Shift+R), info box s Kontrolou ČSN 74 3305; migrace 69 → 70. Řez konvexních těles společný se schodištěm
  (`section/convex-solids.ts`).

### Schodiště S2c – výběr, úchopy, přesun, schodiště v domě (2026-12-01) – v `docs/STAV-schodiste.md` (Rozhodl Code 24–27), `?ukazka=dum`

### Schodiště S2b – nástroj Schodiště a info box (2026-12-01) – v `docs/STAV-schodiste.md` (Rozhodl Code 21–23)

### Schodiště S2a – kresba v půdorysu, otvor ve stropě, řez (2026-12-01) – v `docs/STAV-schodiste.md` (Rozhodl Code 18–20), scény `?ukazka=schodiste-pudorys`, `?ukazka=schodiste-otvor`

### Schodiště S1 – jádro a výpočet (2026-12-01) – v `docs/STAV-schodiste.md` (Rozhodl Code 1–17), scény `?ukazka=schodiste-rovne`, `?ukazka=schodiste-u`

- Rozbor a katalog `docs/schodiste-rozbor.md`, `docs/katalog-schodiste-zabradli.md` (+ rozbor screenshotů Arditu 9a).
- `stair/`: schodiště čárou, typ „Schodiště 170/290“, sady pravidel ČSN jako data k ověření, výpočet a kontroly,
  předvolby rovné / mezipodesta / L / U, 3D; příkazy `stair.*`, `stairType.*`, `stairRules.update`, dotazy
  `stair.list`, `stair.solve`; migrace 67 → 68. Kresba v půdorysu, nástroj a info box v S2.
- Cílový vzor uživatele – venkovní ocelové schodiště (katalog 9b): data otevřených stupňů, schodnic, podesty
  rámem, sloupku a patky (migrace 68 → 69); pořadí etap S2 → S3 → S5a → S4 → S5b.

### Oprava: šrafa izolace v lichoběžníkové stěně (připomínka uživatele 2026-12-01) – v `docs/STAV-steny-tvar.md` (Rozhodl Code 15–18), scéna `?ukazka=stena-lichobeznik`

- Vlnovka izolace leží v pásu se šikmými líci (`hatch/band.ts` › `end`), u proměnné izolace výška smyček podle
  místní tloušťky, rozteč stálá; zaškrtávátko Proměnná vrstva v editoru typů, `wallType.updateLayer` › `variable`.

### Stěna z obrysu (úkol uživatele 2026-12-01, vzor Archicad mnohoúhelníková stěna) – v `docs/STAV-steny-tvar.md` (Rozhodl Code 10–14), scéna `?ukazka=stena-obrys`, záhon v `dum`

- `outline` u stěny (obrys v místních souřadnicích ref. čáry), jen jednovrstvý typ, překryv podle priority
  (`junction/outline.ts`); `wall.fromOutline` / `setOutline` / `fromDraft` / `fromRegion` (kouzelná hůlka
  `region/wand.ts`); metody Z obrysu a Kouzelná hůlka, Převést na stěnu u 2D čáry, úchyty uzlů obrysu; migrace 66 → 67.

### Lichoběžníková stěna (úkol uživatele 2026-12-01, vzor Archicad) – v `docs/STAV-steny-tvar.md` (Rozhodl Code 1–9), scéna `?ukazka=stena-lichobeznik`, zídka u terasy v `dum`

- `taper` u stěny (tloušťka proměnné vrstvy na koncích), řez v místě po délce, šikmé hranice vrstev v napojení
  (`junction/frame.ts`, `junction/band.ts`); příkazy `wall.setTaper` / `wall.removeTaper`, `wall.create`
  › `thicknessStart` / `thicknessEnd`; metoda Lichoběžníková, sekce Geometrie stěny, úchyty tloušťky;
  migrace 65 → 66. Rozděleno: `commands/opening/all.ts`, `junction/band.ts`,
  `persistence/migrations.ts` (seznam migrací z `project-file.ts`).

### Typy čar podle ISO 128-20 a měřítko (úkol uživatele 2026-12-01) – v `docs/katalog-typu-car.md` (nastudováno, Rozhodl Code 1–5, Otevřené 1–4), scéna `?ukazka=typy-car`

- Knihovna `line-type/` (10 typů: plná, čárkovaná + krátká / dlouhá / řídká, čerchovaná + krátká / s čárkou,
  dvojčerchovaná, tečkovaná), vzor v mm na papíře (prvky ISO 128-20 pro d = 0,5 mm); vzor se přizpůsobí délce,
  aby čára začínala a končila čárkou; použití v generátorech na jednom místě (`LINE_USE`).
- Sandbox kreslí čárky v mm na papíře (`render/line-dash.ts`), dřív pevné px obrazovky – proto se neměnily
  s měřítkem. Typ čáry u 2D kresby ze seznamu s číslem ISO a náhledem; dotaz `lineType.list`; bez migrace.

### Přesah střechy jen z části skladby a podbití (pokyn uživatele 2026-12-01, P1 + P2) – v `docs/STAV-strechy.md` (Rozhodl Code 1–7), scéna `?ukazka=presah-strechy`, přesah i v `dum`

- Izolace, parozábrana a SDK končí v líci zdi, do přesahu okapu i štítu jdou jen vrstvy nad krokvemi; volba
  *V přesahu* u vrstvy, podbití okapu (rovnoběžně / vodorovně) a štítu u typu; řez, 3D, popis skladby, IFC;
  `roofType.setOverhang`, `roofType.setLayerOverhang`, dotaz `roof.overhang`; migrace 64 → 65.

### 2D kresba – pomocné čáry a kóty na čarách (připomínka uživatele 2026-12-01) – v `docs/STAV-kresba-2d.md` (Rozhodl Code 11–14), scéna `?ukazka=kresba-2d`

- Pomocné čáry z bodů řetězu i v tečném oblouku, kroky 15°, rovnoběžky a kolmice k hranám; kóty na body
  a úseky 2D čar (vzdálenost, délka, poloměr, oblouk) v půdorysu, výšková kóta a kóta v řezu na body kresby
  řezu; kóta se přepočítá po posunu čáry a smaže se s ní.

### 2D kresba – čáry, oblouky, šrafy (úkol uživatele 2026-12-01, základ 22) – v `docs/STAV-kresba-2d.md` (Rozhodl Code 1–10), scéna `?ukazka=kresba-2d`, terasa a osa v `dum`

- Jádro `drafting/` (položky v `model.drafts`, vlastník podlaží nebo řez, pero a typ čáry, šrafa z knihovny,
  ostrůvky), příkazy `draft.*`, `draftIds` ve službě výběru, `element.extend` / `trim` i pro 2D čáry, dotaz
  `draft.list`; přichytávání ke kresbě; nástroje Shift+L / P / A / K / B / H v paletě, v půdorysu i v řezu;
  Stěna z čáry (V) po 2D čáře; migrace 63 → 64. Rozděleno: anotace řezu do `section/annotations.ts`,
  stisk na anotace do `select/annotation-press.ts`, zkratky řezu do `section-tool-key.ts`.

### Rovina řezu v místě otvoru (pokyn uživatele 2026-12-01, vzor Revit / Archicad / ČSN) – v `docs/STAV-rovina-rezu.md` (průzkum, Rozhodl Code 1–5), scéna `?ukazka=rovina-rezu`, okno koupelny v `dum`

- Okno, dveře, nika i otvor celé nad rovinou řezu (parapet pod 2 000) se řežou ve středu své výšky: stěna
  přerušená, okno kreslené; nadsvětlík čárkovaně. `opening/plan-cut.ts`, příkaz `opening.setPlanDisplay`
  (info box *Zobrazení v půdorysu*), dotaz `opening.list` › `planCutHeight`; bez migrace.

### Strop podkroví napojený na střechu (pokyn uživatele 2026-12-01, vzor Archicad) – v `docs/STAV-strechy.md` (Rozhodl Code 1–8), scéna `?ukazka=strop-strecha`, strop i v `dum`

- Funkce desky **Strop** a typ S1 (SDK, parozábrana, krokve s TI); `slab.joinRoof` / `slab.unjoinRoof`, dotaz
  `slab.roofJoins`; Spojit prvky (E) strop × střecha, info box *Napojení na střechu*; společné vrstvy v pokosu
  bez čáry, nad stropem jen krytina a podklad (řez, 3D, výkaz, popis skladby, IFC); migrace 62 → 63.
  Otvor v napojeném stropu (půdní schody) se vyřízne i ve 3D (dodělávka 2026-12-01).

### Nástroj ve 3D okně (připomínka uživatele 2026-12-01) – v `docs/STAV-3d.md` (Rozhodl Code), scéna `?ukazka=nastroj-3d`

- Ve 3D jen Výběr, Trám, Spojit; jiný nástroj se při aktivaci 3D přepne na Výběr, v paletě zašedlý, návrat do půdorysu ho vrátí.

### Vikýř na hřeben bez otvoru u hřebene (připomínka uživatele 2026-12-01) – v `docs/STAV-vikyr.md` (Rozhodl Code 23), scéna `?ukazka=vikyr-strecha`

- Střecha vikýře na hřeben se s protější rovinou spojí jako hřeben (pokos přes všechny vrstvy), otvor sahá
  k hřebeni, žádný klín; s posunem pod hřeben zůstává zlom.

### Zlom střechy vikýře a hlavní střechy (hlášení uživatele 2026-12-01) – v `docs/STAV-vikyr.md` (nastudováno, Rozhodl Code 21–22), scéna `?ukazka=vikyr-strecha`

- Vrstvy nad izolací se ve zlomu spojí pokosem (krytina hlavní střechy pod vikýř nepokračuje), izolace obou
  střech jedna plocha, svislá hrana otvoru na horní výměně; vikýř na hřeben nepřeleze hřeben.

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

Podrobnosti kroků z 2026-11-29 a 2026-11-30 jsou v `docs/STAV-archiv-3.md`.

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
