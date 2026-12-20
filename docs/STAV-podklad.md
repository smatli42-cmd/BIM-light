# STAV – PDF výkres pro AI (a později podklad)

Návrh: `navrh-pdf-podklad.md` (průzkum praxe, pojetí, etapy PM1–PM6), **schválen 2026-12-18** („PDF schvaluji“;
PDF čte AI přes MCP, import do programu až později a volitelně).
Rozhodnutí `rozhodnuti-platforma-ui-vystupy.md` kap. 20 upraveno na pokyn uživatele 2026-12-18.

## Rozhodl Code (potvrzeno uživatelem 2026-12-18)

Seznam 1–14 je v návrhu, část 10 (pdf.js jen v mostu, rozbor v jádře `sheet/`, měřítko volí AI s ověřením
kótami, odkaz `$sheet` místo opisování obrysů, `pdf_compare` a `element.outline2d`, hlavní cesta bez
přepínače…).

## Etapy

PM1 čtení listu v mostu · PM2 měřítko a kóty · PM3 obrysy, fakta, odkaz `$sheet` · PM4 porovnání,
postup AI, eval · PM5 třetí pokus pult recepce (jen lokálně) · PM6 import jako podklad (volitelné, později).
PM1 hotovo (2026-12-18): `pdf_open`, `pdf_query`, `pdf_render` v mostu (bez přepínače, RC 12), rozbor
v jádře `ref-sheet/`. PM2 hotovo (2026-12-18): `pdf_dims`, měřítko u oblastí v `pdf_open`, rámec `frame`
v `pdf_query`, oblasti listu (popisky, značky, titul listu), čárkovaný oblouk. PM3 hotovo (2026-12-18): `pdf_outlines`, `pdf_facts` a odkaz `$sheet` v libovolném příkazu
mostu (testy `packages/mcp/src/pdf/pm3.test.ts`, jádro `ref-sheet/outlines.test.ts`). PM4 hotovo
(2026-12-19): dotaz `element.outline2d`, `pdf_compare`, eval pultu z výkresu, pokyny AI. Další: PM5.

### PM1 – akceptační list (testy `packages/mcp/src/pdf/tools.test.ts`, `read.test.ts`, jádro `ref-sheet/*.test.ts`)

1. `pdf_open` vymyšleného pultu → 9 hladin s rolí (žádná „other“) a 4 oblasti s nadpisy: půdorys, pohled,
   řez, razítko.
2. Zpráva čištění: duplicita a spojené čáry nahlášené; oblouk R 1000 (1:25) = jeden oblouk 40 mm papíru
   ±0,04; kružnice ze 4 křivek = kružnice; rozsekaná čára = jedna čárkovaná.
3. `pdf_query` oblast půdorysu + hladina NABYTEK → jen modré položky, odpověď < 30 kB, další stránka `cursor`.
4. PDF bez hladin → hladiny „barva …“; PDF jen obrázek → varování „PDF bez vektorů“, `pdf_render` funguje.
5. Týž soubor = totéž id listu, změněný soubor = nové id.

### PM2 – akceptační list (testy `packages/mcp/src/pdf/dims.test.ts`, jádro `ref-sheet/dims.test.ts`,
`regions-layout.test.ts`, `dash-arcs.test.ts`; vymyšlený stůl 1:20 `test-pdf-pm2.ts` a pult 1:25 z PM1)

1. `pdf_open` stolu → půdorys „1:20 z kót · 3 souhlasí, 1 nesouhlasí (D3 o 50 mm)“, pohled „1:20 z kót ·
   2 souhlasí“, razítko bez měřítka; kóty patří k pohledu, ne do vlastní oblasti.
2. `pdf_dims` půdorysu → kandidát 1:20 s důkazy „kóty 3/4 souhlasí“ a „text „Meritko 1:20“ na listu“; kóta
   měří vzdálenost značek (přesahy čáry se nepočítají); nesouhlasící kóta je otázka „kóta 1 050 měří 1 000
   při 1:20 (rozdíl 50 mm)“ s polohou; u kóty hrana kresby, kterou měří.
3. `pdf_dims` s rámcem 1:25 → zdroj „rámec“, ověření tímto měřítkem (4 otázky), polohy v mm rámce.
4. `pdf_query` s rámcem → obrys desky 0 0 / 1600 0 / 1600 800 / 0 800 ve skutečných mm od rohu.
5. Stránkování kót (limit, cursor jen s oblastí) a chyby vstupu (špatný rámec, neznámá oblast) jako chyba
   dotazu, ne výjimka.
6. Pult z PM1 → půdorys 1:25 z kót, pohled a řez 1:25 z textu.
7. Oblasti: popisek s odkazovou čarou mezi pohledy je nespojí; značka pohledu patří oblasti; titul listu je
   text listu; SPECIFIKACE = legenda; druhy ze slovníku dat; samotný nadpis dál od kresby patří kresbě.
8. Rozsekaný čárkovaný oblouk → jeden čárkovaný oblouk (i přes úhel 0); kousky dotčené čarami zůstanou.

### PM4 – akceptační list (testy `packages/mcp/src/pdf/pm4.test.ts`, `src/eval-pdf.test.ts`, jádro
`ref-sheet/compare.test.ts`, `outline2d/outline2d.test.ts`, scénář `ai/scenario-pdf-pm4.test.ts`; vymyšlený
pult 1:25 `test-pdf-pm4.ts`)

1. Postavený pult → `pdf_compare` v půdorysu i pohledu zepředu: každý díl ≤ 1 mm, nic nechybí ani nepřebývá.
2. Bok posunutý o 40 mm → „bok levý vlevo 40 mm (hrana 1)“, `move` [40, 0]; po opravě odchylka 0.
3. Smazané lamely → `missing` drží 14 obrysů lamel (20 × 40 v půdorysu, 20 × 650 v pohledu).
4. Eval: tabulka „co jsem přečetl“ (2 pohledy 1:25, díly Deska / Bok / Lamela z legendy, přepsaná kóta
   2 000 jako otázka); pult postavený přes `command_run`, `pdf_compare` ≤ 5 mm nejvýš ve třech kolech.
5. Krok scénáře AI pro `element.outline2d`, nápověda „AI a PDF výkres“ (`most-k-ai.md`), pokyny pro AI.

## Rozhodl Code (PM1, 2026-12-18)

15. Složka jádra je `packages/core/src/ref-sheet/` (ne `sheet/` z návrhu): `sheet/` už nese výkresový list
    programu. Typy a funkce mají předponu `Ref`/`ref` (`RefSheet`, `RefRect`, `refItemBox`), ať se neplete
    s listem výkresu.
16. Tolerance čištění 0,05 mm papíru (`REF_TOL`, 1,25 mm ve skutečnosti při 1:25); AI ji může změnit
    `pdf_open › clean.tol`, každý krok čištění jde vypnout.
17. Oblasti: shluky položek s mezerou ≥ 6 mm papíru; druh podle slov v nadpisu (půdorys / pohled / řez /
    detail / legenda / razítko), nadpis = nejvyšší text se slovem druhu; razítko i podle hladiny nebo
    ≥ 5 textů vpravo dole. Pořadí shora dolů, zleva doprava (R1…).
18. `pdf_render` kreslí pdf.js na plátno `@napi-rs/canvas` (volitelná závislost pdf.js, v Node bez prohlížeče),
    delší strana výchozí 1600 px; `highlight` = červený rámeček kolem položek.
19. Id listu = otisk cesty, času změny, velikosti, stránky a voleb čištění; most drží nejvýš 8 listů.

## Rozhodl Code (PM2, 2026-12-18)

20. Kóty se čtou v mm (číslo bez jednotky); „R“ = poloměr, „Ø“ = průměr; značky pohledů („01“), výšky
    („+0,450“), měřítka („1:25“) a věty kótou nejsou. Tolerance ověření 1 % čísla, nejméně 5 mm.
21. Měří se vzdálenost značek (vynášecí čára, čárka, šipka, tečka), ne délka kótovací čáry. Čárka =
    samostatná úsečka 0,4–2,5 × výška textu, šikmá 30–60° nebo kolmá, a nedotýká se jiné čáry (hrana
    šipky nebo trojúhelníku výškové kóty čárkou není).
22. Text malé kóty bývá posunutý za značku: když hlavní úsek nesouhlasí, zkusí se sousední (příznak
    `shifted`); text mimo značky = `outside`, bez značek = `noMarks` (délka čáry). Text kóty nad čarou
    i svislý; pod textem se vybírá nejbližší rovnoběžná čára.
23. Kandidáti měřítka: z kót (číslo ÷ vzdálenost značek, zaokrouhleno na řadu 1:1 … 1:1000) a z textu
    „1:xx“ v oblasti nebo na listu; pořadí podle počtu souhlasících kót. Měřítko volí AI (rámec `frame`).
24. Oblasti listu: odkazová čára popisku oblasti nespojuje (popisek patří, kam čára ukazuje); drobný shluk
    značky (≤ 3 texty, položky ≤ 10 mm, rozpětí ≤ 20 mm) patří nejbližší oblasti do 5 × mezera; největší
    osamělý text je titul listu; samotný nadpis pohledu patří nejbližší kresbě bez nadpisu (do 5 × mezera).
    Druhy oblastí ze slovníku `region-words.ts` (data).
25. Čárkovaný oblouk: kousky stejného vzhledu na jedné kružnici (střed a poloměr do 2 × tolerance),
    nejméně 3, pravidelné čárky a mezery jako u čárkované čáry a volné vnitřní konce → jeden oblouk
    s čárkováním; zpráva čištění `dashedArcs`, `dashArcPieces`.
26. Pokyny AI a popis nástrojů zatím `pdf_compare` nezmiňují – přibude v PM4 i s pokynem.

## Rozhodl Code (PM3, 2026-12-18)

27. Obrysy se skládají z čar, oblouků a křivek oblasti kromě hladin s rolí razítko, kóty, text, šrafy,
    elektro a osy a kromě čárkovaných čar (zadané `layers` filtr nahradí); úsečky se rozdělí v průsečících
    a T-stycích (tolerance 0,05 mm papíru) a z rovinného grafu se vezmou nejmenší uzavřené plochy.
28. Obrysy oblasti jsou číslované 1…n podle plochy sestupně; otvor = vnější hranice jiné skupiny čar uvnitř
    obrysu; obrys je zjednodušený (navazující rovné úseky a oblouky jedné kružnice spojené) a začíná
    vrcholem s nejmenším x, pak y. `at` vybere nejmenší obrys, který bod obsahuje (ne v otvoru).
29. `pdf_facts`: tloušťky = dvojice rovnoběžek do 100 mm skutečných, skupiny po 0,5 mm (nad 3 000 čar se
    nehledají); řada = nejméně 3 shodné obrysy (plocha do 2 %) s roztečí; legenda = texty po řádcích podle
    účaří; vazba pohled ↔ půdorys = shoda šířky kresby (do 1 %, nejméně 5 mm) v ose x nebo y, řez ↔ půdorys
    = písmeno z nadpisu řezu („REZ A-A“) jako značka nebo samostatný text v oblasti.
30. Odkaz `{ "$sheet": {sheet, region, outline | at, frame} }` nahradí most v argumentech kteréhokoli
    nástroje před spuštěním (soubory skříně se neměnily); výchozí měřítko = měřítko oblasti z kót, výchozí
    počátek = levý dolní roh obrysu (deska tak zůstane na místě). Chybný odkaz = chyba `sheet-ref`
    s rozsahem čísel a příkaz se nespustí; úspěch přidá do odpovědi `resolved`.

## Rozhodl Code (PM4, 2026-12-19)

31. `element.outline2d {elementIds, view}`: obrysy dílů skříně, předmětu a pracovní desky v pohledu plan /
    front / back / left / right v osách prvního prvku (pracovní deska v osách světa). Obrys dílu = sjednocení
    konvexních obalů jeho kusů; díl celý zakrytý bližšími = `hidden` (částečné zakrytí se neořezává). Druhy
    prvků větví `if` v `outline2d/element-parts.ts` – výjimka z registru, dokud nemá registr obrysy dílů.
32. `compareOutlines` páruje díl a obrys podle polohy a velikosti (každý rozměr do max(50 mm, 25 %), středy
    do max(60 mm, 25 % největšího rozměru), hladově od nejlevnějšího), ne podle překryvu – posunutý tenký bok
    se tak spáruje a nahlásí. Odchylka páru = největší vzdálenost hran oběma směry (vzorky po 10 mm, oblouky
    po křivce); tolerance páru výchozí 3 mm; hrany číslované od 1 (hrana 1 = bod 1 → 2), otvory hrana 0.
33. Zarovnání `align: auto` (výchozí): výkres posunutý na model podle největšího obrysu, pak medián posunů
    spárovaných středů; `frame` = věř rámci. Nesedící pár má `move` (posun středu na výkres v souřadnicích
    pohledu), `missing` a `extra` mají `at` (střed v souřadnicích modelu) – AI z nich spočítá opravu.
34. `pdf_compare` volá dotaz modelu Router mostu (funguje v programu i nad souborem); zakryté díly se
    nepočítají. Přednost kóty před kresbou při jejich rozporu zatím ne – PM5.

## Rozhodl Code (oprava po testu pultu knihovny, PK, 2026-12-19)

35. `pdf_compare`: otvory dílu smí být i pole bodů `[x,y]` (PK-1). `axes: world` (výchozí v půdoryse) =
    souřadnice podlaží, `element` = osy prvního prvku (PK-2). Posun `auto` podle kandidáta s největší plochou
    modelu, medián jen z velkých párů (PM5-11). Částečně zakrytý díl se porovná po viditelných kusech
    „díl (část k)“ (PM5-12). Jména dílů ze záznamu a šablony; `cabinet.addBoard` vrací `created` (PK-10).
36. `missing` jen v obalu prvku + okraj, nejvýš `limit` (30), zbytek `missingMore`, mimo prvek `outside`.
37. Texty rozložené na znaky se slepí podél svého směru; měřítko z kót jen v rozsahu 1:1–1:500, jinak se
    nehlásí; text měřítka v oblasti / razítku jiný než z kót = `conflict` (PK-3).
38. Rozpadlá diakritika: samostatný znak akcentu se složí s písmenem před ním, jinak za ním, a jen do
    českého / slovenského písmene; akcent jako samostatný text patří znaku pod ním; počet `accentsFixed`.
39. `lineRows` v `pdf_facts`: aspoň 6 rovnoběžných čar stejného rozsahu se stálým nebo střídavým rozestupem
    (lamela + mezera); uzavřené obrysy hlásí dál `rows`. Jen fakta – co je lamela, rozhoduje AI (PM5-8).
40. Oblast se dvěma a více nadpisy pohledů (půdorys, pohled, řez, detail; aspoň 0,8 výšky největšího) se
    rozdělí: čáry delší než 0,6 skupiny (podlaha, osa) se vynechají, zbytek se shlukne s mezerou 1/4 mezery
    oblastí a shluky připadnou nejbližšímu nadpisu; dlouhá spojovací čára nepatří žádné oblasti (PK-4).
41. `pdf_outlines` › `outer` (i v `$sheet`): obálka každé souvislé skupiny čar proti směru hodin bez
    trčících čar; skupina uvnitř jiné je otvor (PK-4).
42. `pdf_compare` vrací `verdict`: `ok`, `differs`, nebo `unverified` s `reason` (model nemá viditelný díl,
    výkres nemá obrys, žádný pár); chyba dotazu `element.outline2d` nebo porovnání = `unverified` s chybou.
    `pdf_overlay` se stejnými parametry kreslí přes výřez oblasti obrysy dílů ve stejném posunu (`shift`)
    a rámci (`framePaper` = opak `framePoint`): zelená sedí, červená odchylka, oranžová bez obrysu, modrá
    zakrytý; číslo `n` odpovídá legendě `parts`. Překryv s `drawing_render` (kresba pohledu programu)
    nedělá – porovnává tytéž obrysy dílů, ze kterých kresba vzniká, a neplete se kótami (PK2-1).
43. Pokyny mostu: `unverified` není shoda; každý díl ověřit ze dvou pohledů (půdorys + řez / pohled); rozpor
    detailu s celkem nahlásit, přednost má řez a celkový výkres (PK2-2).

## Rozhodl Code (k potvrzení; nástroje nábytku po testu pultu knihovny, 2026-12-20)

44. Volná deska (PK-5) = atyp bez korpusu s jedním vodorovným dílcem role deska stolu (`cabinet.createTop`);
    konzoly a nohy jsou další dílce téhož atypu, ne samostatné prvky.
45. Nestejné zásuvky (PK-7): `drawerHeights` = poměry výšek čel zdola; nový počet zásuvek bez poměrů vrátí
    stejné výšky. Kolečka (výška 75) a nožky (100) jsou kování pod vodorovným dílcem: 4 = rohy 40 mm od hran,
    6 = navíc středy předku a zadku; kolečko je otočné, ve výpisu kování.
46. Konec ohýbané desky uvnitř hrany (PK2-4): poměr hrany (`fromAt` / `toAt`) se ukládá a sleduje změnu
    obrysu; mm (`fromLength` / `toLength`) mají přednost a ukládají se jako mm od začátku hrany.
47. Řezy výkresu atypu (PK2-5): poloha od levého konce atypu; nová `sectionAt` přesune existující řez B (značka
    zůstane), `sections` doplní řezy na polohách, které ještě řez nemají (C, D …, první volné písmeno).

## Otázky

- **Zodpovězeno 2026-12-18 (část 12 návrhu):** AI staví rovnou; tabulku „co jsem přečetl“ ukáže spolu
  s výsledkem a `pdf_compare`, čeká jen při nejasnosti.
