# BIM-light – stav práce

Aktualizuje Claude Code na konci každého kroku. Poslední změna: 2026-12-06 – schodiště K1a stopa → kostra (`docs/STAV-schodiste.md`), návrh schodiště a AI 2 (`navrh-schodiste-ai-2.md`); 2026-12-04 – schodiště S4a zabíhavé stupně a S5a ocelové (`docs/STAV-schodiste.md`); přejmenování `apps/sandbox` → `apps/web`; průběžná kontrola (`docs/kontrola-kroku.md`, `docs/fronta-nalezu.md`); kola 6–8 oprav z revize; 2026-12-02 – revize kódu (`docs/revize/`), zábradlí S3; starší změny viz Hotovo níže.

Etapa 0 (kroky 1–4, skupina A, doplněk šraf) a její rozhodnutí jsou v `docs/STAV-etapa-0.md`.
Stěny Z1–Z5 (hotovo a rozhodnutí, Z4 a Z5 k potvrzení) jsou v `docs/STAV-steny.md`.
Rozhraní UI1–UI5 je v `docs/STAV-rozhrani.md`, šrafy v `docs/STAV-srafy.md` (hotovo i rozhodnutí k potvrzení).

## Hotovo

### Schodiště K1b – nástroj, úchopy hranic, značka podle ČSN, díly podle kostry (2026-12-07) – v `docs/STAV-schodiste.md` (Rozhodl Code 82–88), scény `?ukazka=schodiste-kresleni`, `schodiste-uchopy`, `schodiste-u-znacka`, `schodiste-zabradli-okraje`

- Kreslení čárou se šířkou (klik = konec ramene, podesta sama, náhled zbytku), úchopy hranic hotového schodiště,
  půdorysná značka podle ČSN 01 3420 jako nastavení stylu (`style.setStairSymbol`), zábradlí a díly po okrajích
  a stupních kostry. Otevřené pro K1c v `docs/STAV-schodiste.md`.

### Schodiště K1a – stopa ze zón, dělení se špendlíky, kostra (2026-12-06) – v `docs/STAV-schodiste.md` (Rozhodl Code 68–81), scény `?ukazka=schodiste-z1`, `schodiste-spendlik`, `schodiste-stavajici`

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

### Schodiště S4a – zabíhavé stupně (2026-12-04) – v `docs/STAV-schodiste.md` (Rozhodl Code 62–67), scéna `?ukazka=schodiste-zabihave`

- Zabíhavé stupně v lomu (do L, do U, každý lom zvlášť podesta / zabíhavé), výstupní čára podle ČSN 73 4130,
  vyrovnání metodou úměrnosti / rozvinutí, kontrola nejužšího stupně; půdorys, 3D, řez, zábradlí, IFC; migrace
  73 → 74. Točité a vřetenové zbývají.

### Schodiště S5a – ocelové: sloupek pod podestou, patky, kotvení zábradlí ke schodnici (2026-12-04) – v `docs/STAV-schodiste.md` (Rozhodl Code 51–61), scéna `?ukazka=schodiste-ocelove`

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

## Rozhodl Code (k potvrzení)

V `docs/STAV-rozhodnuti.md` (vyčleněno 2026-11-28 kvůli velikosti); přesun a kopie (K1) v `docs/STAV-presun-kopie.md`; napojení stěn 1–8 v `docs/STAV-napojeni.md`; odolnost 1–8 v `docs/STAV-odolnost.md`; rovina řezu v místě otvoru 1–5 v `docs/STAV-rovina-rezu.md`. Kontrola celistvosti 1–10 v `docs/STAV-celistvost.md`, kontrola při otevření souboru 10–13 v `docs/STAV-odolnost.md`.

## Další krok

**Opravná kola revize jsou ukončená** (kola 1–9, poslední 2026-12-04: ukládání, migrace a styly –
`docs/STAV-ukladani-migrace.md`). Další práce podle etap; nálezy se berou průběžně z `docs/fronta-nalezu.md`
(oblast kroku, malé s sebou). Na konci každého kroku kontrola rozdílu (`docs/kontrola-kroku.md`, pomocník
`kontrola-rozdilu`) a řádek do `docs/modely-chybovost.md`. K vyzkoušení z kol 7–8: `?ukazka=rozdeleni-steny`,
`zabradli-hrana-desky`, `schranka-podlazi`, `slouceni-koty` (08-2 zachování id čeká na rozhodnutí).
Aplikace je od 2026-12-04 v `apps/web` (dřív `apps/sandbox`).
**Schodiště (nové pojetí):** K1a hotové 2026-12-06, K1b 2026-12-07 (`?ukazka=schodiste-kresleni`, `schodiste-uchopy`, `schodiste-u-znacka`, `schodiste-zabradli-okraje`); další krok **K1c** (obecné zabíhavé zóny, zbytky značky – seznam v `docs/STAV-schodiste.md`), pak K0 a K2 – `docs/navrh-schodiste-ai-2-rozhodnuti.md` část 4. Stará řada S je zastavená.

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
- Okna a dveře v řezu a formulář pravidel kresby – uživatel promýšlí zadání; rozdělaná práce jen v lokální větvi
  `claude/okna-v-rezu-0515ea` na původním počítači (nepushnutá), formulář `docs/formular-okna-dvere*.json`.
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
1. **Řezy – dál:** výškové kóty terénu (parapety a nadpraží hotové 2026-11-30), tlačítko „plné praporky“ ve stylu, „Řez A / Řez B“ v rozbalovači 3D okna (data:
   `section.list` → `cutPlane3d`), okna a dveře v řezu (etapa 4), terén.
2. ~~**Spáry ve 3D**~~ hotovo 2026-12-07 (tlačítko Spáry v liště 3D, `view3d.setTileJoints`, scéna `?ukazka=sparorez-3d&3d`) – v `docs/STAV-3d.md`.
3. **Podlahy a stropy** (poslední část povrchů místností) a rozvinutý pohled stěny se spárořezem (Otevřené).
4. Zbylé body „Rozhodl Code (k potvrzení)“ projít s uživatelem (viz výše).
5. **Elektro, krok 2** (po probrání se screenshoty Arditu): nástroj pro vkládání a výběr elektro prvků, vlastní sestavy rámečku,
   vazby vypínač → svítidla, okruhy a rozvaděč, legenda značek (vzor legendy Arditu, nový zdroj výkazu) – podrobně „Další krok“ v `docs/STAV-elektro.md`.

**Uživatel může vyzkoušet** (ukázky `…/BIM-light/?ukazka=<klíč>`): `schodiste-ocelove`, `zpet-znovu`, `schodiste-konstrukce`, `zabradli-upravy`, `zabradli`, `nastroj-3d`, `trasovani`, `vikyr`, `skupiny`, `prodlouzit-oriznout`, `presun-kopie`, `krov-pudorys`, `skryti-pohled` (s `&3d`), `strechy-pozednice`, `krov-csn`, `krov-generator`, `krov-spojit`, `strechy-typy-rez`, `krov-rez`, `krov`, `strechy-s3`, `vyskove-koty-styly`, `elektro-barvy`, `priority-spojovani`, `strechy-polovalba`, `strechy-nastroj`, `strechy`, `popis-skladeb`, `rezy-uchopy`, `elektro`, `rezy`, `podlaha-dvere`, `typy-desek`, `desky-vazba`,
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

## Největší soubory (po K1a, 2026-12-06)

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
| 250 | packages/core/src/stair/library.ts (K1a: sada „Stávající schodiště“ – další sada nebo typ do vlastního souboru) |

Rozděleno 2026-12-04 (kolo 8): `commands/editor.ts` → `commands/follow.ts`, `commands/wall/copy.ts` → `paste.ts`. Kolo 6: `section/draw.ts` (249 → 200) → `section/items.ts`. Rozděleno 2026-12-03 (kolo 4): `commands/editor.ts` → `history.ts` (247), `session/session.ts` → `snap-cache.ts` (243). Kolo 5c: obrysy výběru z `render/overlay.ts` (248 → 220) do `outlines.ts`.

Rozděleno 2026-12-01: `commands/all.ts` (příkazy podlaží do `commands/project/all.ts`), `samples/scenes.ts` (scény Z9 / Z10
do `scenes-steny-z.ts`). Zábradlí S3: `session/selection.ts` zkrácen (seznamy výběru jedním polem), `select-tool.ts`
zůstal na 250. **Rozděleno 2026-12-02 se souhlasem uživatele:** STAV.md měl 41 KB – nadpisy Hotovo z 2026-11-26 až 2026-11-29 jsou v
`docs/STAV-archiv-2.md` (sekce Přehled kroků 2026-11-26 až 2026-11-29).