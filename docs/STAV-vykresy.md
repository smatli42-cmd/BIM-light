# Stav oblasti: výkresy (informace o projektu, Organizátor, výkresy s razítkem)

Schválený návrh: `docs/navrh-vykresove-listy.md` (2026-12-11, „Schvaluji, spusť V1“). Přepínač `?flags=vykresy`,
mění formát dat → náhled `nahledy/vykresy` (…/BIM-light/nahled/vykresy/).

## Etapy

| Etapa | Stav |
|---|---|
| V1 – informace o projektu | schváleno, v main a zapnuto natrvalo (panel ⌂ bez přepínače) |
| V2 – Organizátor a výkresy (+ výkres interiéru 4.7) | schváleno 2026-12-12 („vykresy jsou OK“), v main a zapnuto natrvalo |
| V3 – vlastní razítko a obsah výkresu | rozpracováno 2026-12-13 (spuštění odsouhlasil uživatel), přepínač `?flags=v3`, náhled `nahledy/v3`; výkres atypu skříně až v N2b |

## V3 – akceptační list (návrh 3.5–3.7, 3.9; zadání koordinátora 2026-12-13)

Náhled 1 – razítko:

1. Výkres si volí razítko v záhlaví okna: *Razítko CZ*, *Razítko CZ – studie* (úzký pruh 180 × 20 mm:
   kancelář s logem, stavba a název výkresu, stupeň a datum, měřítko a číslo) a vlastní razítka projektu.
   → `sheet/title-blocks.test.ts`, e2e `vykresy-v3.spec.ts`.
2. *Duplikovat* vestavěné razítko vytvoří vlastní razítko projektu se stejnou kresbou (čáry + texty s poli);
   na výkrese vypadá stejně jako předloha. → `title-blocks.test.ts`.
3. Editor razítka (okno výkresu › *Upravit razítko*): 2D nástroje Čára, Obdélník, Šrafa, Text (jádro 2D kresby),
   nástroj **Pole** (klik → *Vložit pole* po skupinách → text `{Název pole}`), **Logo** (obdélník, do něj logo
   kanceláře), rozměr razítka, přepínač *ukázat názvy polí*, prázdné pole zvýrazněné jen na obrazovce.
   → e2e.
4. Pole se píší česky `{Číslo výkresu}`, ukládají se klíčem (Rozhodl Code návrhu 6); jeden text smí mít víc polí
   i pevný text („Měřítko: {Měřítko}“); vlastní pole z informací o projektu jsou v nabídce také; neznámé pole
   zůstane vidět. → `sheet/title-blocks.test.ts`.
5. Logo kanceláře: pole *Logo* ve skupině Zpracovatel (obrázek PNG / JPEG / SVG do 300 kB), jde do
   kancelářského standardu; v razítku se vejde do obdélníku loga se zachováním poměru stran.
   → `project-info/logo.test.ts` (i načtení standardu), `title-blocks.test.ts`, e2e.
6. AI: `titleBlock.create / update / duplicate / delete`, `titleBlock.addField`, `sheet.update › titleBlockId`,
   2D kresba do razítka `draft.create › titleBlockId`; dotazy `titleBlock.list`, `titleBlock.fields`; krok
   scénáře `ai/scenario-title-block.test.ts`.
7. Ukázka `?flags=v3&ukazka=vykresy` (výkres se studijním razítkem a vlastním razítkem kanceláře), nápověda
   `zaciname/vykresy` (odstavec Razítko).

Náhled 2 – obsah výkresu:

8. **Text na výkrese** = stávající Text a Popiska 2D kresby (STAV-interier 2, 3) s vlastníkem výkres; nástroj
   T v okně výkresu, posun, přepis, Delete, Zpět. → `sheet/sheet-drafts.test.ts`, e2e.
9. **Výkaz a legenda na výkrese** = kresba druhu `schedule` (stejná tabulka jako okno výkazu, základ 8), tah
   s přichycením jako kresba pohledu, titulek = název výkazu. → `sheet/schedule-drawing.test.ts`.
10. **Seznam výkresů** = nový zdroj výkazu `sheets` (číslo, název, formát, měřítko, složka); na výkrese jako
    výkaz. → `schedule/sheets.test.ts`.
11. ***Nejmenší formát*** zvolí nejmenší formát z tabulky (A4 → A0, pak A4×n), do kterého se vejdou kresby, texty
    a razítko; poloha kreseb vůči pravému dolnímu rohu rámečku zůstane. → `sheet/smallest-format.test.ts`.
12. AI: `sheet.place › source schedule`, `sheet.fitFormat`, `draft.create › sheetId`; krok scénáře.
13. Ukázka a nápověda doplněné (text, legenda skladeb, seznam výkresů na titulním listu).

## V1 – akceptační list (návrh 3.2, 3.9, 5)

1. Pravý panel má s `?flags=vykresy` sekci **⌂ Informace o projektu** hned pod Obsahem; bez přepínače není.
   → e2e `informace-o-projektu.spec.ts`.
2. Skupiny Projekt, Stavba, Investor a objednatel, Zpracovatel, Projektanti, Vlastník dokumentu, Prezentace se
   sbalují; popisek vlevo, pole vpravo, (i) = nápověda. → `commands/project/info.test.ts`, e2e.
3. Stupeň dokumentace je výběr (studie, DUR, DSP, DPZ, DPS, DSPS, vlastní…), datum je datum, adresy a parcelní
   čísla mají víc řádků. → `info.test.ts`, e2e.
4. Každé pole = jeden krok Zpět; `project.setInfo` vyplní víc polí jedním krokem; název projektu je
   `project.name`. → `info.test.ts`.
5. + Přidat pole, přejmenovat (klíč zůstane), přesunout, smazat. → `info.test.ts`, e2e.
6. Uložit / načíst kancelářský standard (JSON) – přenese jen Zpracovatel, Projektanti, Vlastník; totéž
   z šablony přes Převzít nastavení. → `project-info/standard.test.ts`, e2e.
7. AI: `project.info` dál vrací přehled a navíc skupiny polí; krok scénáře. → `ai/scenario-project-info.test.ts`.
8. Ukázka `?flags=vykresy&ukazka=informace-o-projektu` (vymyšlená data), nápověda `zaciname/informace-o-projektu`.

## V2 – akceptační list (návrh 3.3–3.7, 3.9; výkres interiéru 4.7)

1. Složky z předvoleb (C, D.1.1, D.1.2, D.1.3, Atypy AT, Interiér I) číslují výkresy samy (`D.1.1.01`);
   přesun přečísluje, ruční číslo zůstane, Nečíslovat; číslo jiného výkresu se odmítne s hláškou. → `sheet/sheet.test.ts`, e2e `vykresy.spec.ts`.
2. Kresba = živý odkaz na uložený pohled, řez / pohled nebo výkres místnosti; změna modelu nebo měřítka se
   na výkrese projeví; smazaný pohled = „chybí pohled“. → `sheet.test.ts`.
3. Razítko CZ se vyplní z informací o projektu a výkresu (část = složka, měřítko / „dle výkresu“, výkres
   X z Y, datum česky); prázdné údaje výkresu berou hodnotu z projektu. → `sheet.test.ts`, e2e.
4. Tah kresby se přichytí k rámečku, k okrajům a osám kreseb a k projekční vazbě; Alt bez, Shift jedna osa,
   šipky 1 / 10 mm, Delete, Ctrl+Z vrátí tah. → `sheet.test.ts`, e2e.
5. Organizátor: Projekt → Pohledy uloží pohled, → Výkresy umístí kresbu (do prázdna / na složku nový výkres);
   Obsah › Výkresy, dvojklik otevře výkres jako záložku okna. → e2e.
   Okno od 27. 12. 2026 přes celou plochu programu, patička v jednom řádku, Export úzký, dlouhý název se zalomí
   (pokyn uživatele „chci mít okno organizátoru větší“; e2e `revize-r1-pripominky.spec.ts`).
6. AI: příkazy `sheetFolder.*`, `sheet.*`, dotazy `sheet.list`, `sheet.drawings`; krok scénáře
   `ai/scenario-sheets.test.ts`.
7. Ukázka `?flags=vykresy&ukazka=vykresy` (vymyšlená data, zlatý snímek), nápověda `zaciname/vykresy`.
8. Připomínky uživatele k 38bc8750: texty razítka a titulku kresby leží nad čarou o odsazení, dlouhá hodnota se
   zmenší (`sheet/text-place.test.ts`); řez a spárořez jdou do Pohledů a na výkres (`organizer.addView`,
   scénář AI, e2e); přejmenování F2 / dvojklikem u pohledů, výkresů a složek (e2e).

9. Výkres pro truhláře (požadavek 2026-12-12): úchopy rámečku ořízne každou kresbu (`sheet.cropDrawing`;
   `sheet/crop.test.ts` pro půdorys, řez, obklad a pohledy atypu skříně; e2e úchopem; scénář AI); titulek
   kresby zobrazit / skrýt (`sheet.setDrawingTitle` › showTitle, výchozí zobrazit). Ukázka má výkres atypu
   skříně AT.02 (A1 Šatní skříň). Text a legenda na výkrese = V3.

10. Připomínky k ba35eb3e (2026-12-12): titulek kresby je celý řádek s poli `{Číslo kresby} {Název pohledu}
    {Měřítko}` – přepis celého řádku dvojklikem nebo v panelu jen pro kresbu, vzor výkresu
    (`sheet.setTitleTemplate`), výchozí vzor v grafice listu (šablona); tah titulku s přichycením pod / nad
    kresbu, k levému okraji a ke středu, poloha vůči kresbě (`sheet.setTitlePos`), *Vrátit polohu titulku*
    (`sheet/title.test.ts`, e2e, scénář AI).

## Odloženo

- Tisk rovnou na tiskárnu. Export do PDF a 3D pohled na výkrese jsou na konci dokumentu.

## Rozhodl Code (k potvrzení)

V3:

1. **Data:** `model.titleBlocks` (vlastní razítka `{ name, width, height, logo? }`); kresba razítka i textu
   na výkrese je běžná 2D kresba s vlastníkem `titleBlock` / `sheet` (mm papíru, měřítko 1) – stejné nástroje,
   výběr, úchopy a Zpět jako u kresby v podlaží. `SCHEMA_VERSION` 98 → 99 (nad H1; při sloučení znovu +1 nad main).
2. **Pole v textu** se píší česky `{Číslo výkresu}`, ukládají se klíčem `{sheetNumber}` (přejmenování popisku
   text nerozbije); jeden text smí mít víc polí; pole bez hodnoty je na obrazovce žluté, v tisku prázdné.
3. **Vestavěná razítka** (CZ, CZ – studie) zůstávají tabulkou buněk v jádře; *Upravit* vestavěné nejdřív
   duplikuje na vlastní (jeden krok Zpět) a přiřadí ho výkresu. Smazané vlastní razítko → výkresy se vrátí na CZ.
4. **Razítko CZ – studie** = pruh 180 × 20 mm, dva řádky po 10 mm: logo | Zpracovatel, Stavba, Stupeň, Datum |
   Název výkresu, Měřítko, Číslo výkresu (vzor: běžné studijní pruhy kanceláří).
5. **Logo** = pole `officeLogo` v ⌂ Informace o projektu › Zpracovatel (obrázek PNG / JPEG / SVG jako data URL,
   do ~300 kB); razítko drží jen obdélník loga. Pole se ukazuje jen s `?flags=v3`. Logo CZ razítka 26 × 11 mm.
6. **Vrstva:** kresba na papíře patří do stromu Anotace z H1 podle tvaru (Anotace › Texty / Čáry a šrafy);
   skupina anotací „Kresba 2D“. Papír nemá pohled ani styl, takže ji skrytí vrstvy v pohledu neschová.
7. **Riziko:** vlastní razítka zatím nejdou převzít ze šablony / standardu (`standards/parts.ts` je vynechává);
   přibude spolu se šablonami výkresů.
8. **Riziko (TX):** text na výkrese je text 2D kresby s výškou a perem přímo v prvku; typy textu (TX) ho později
   převedou na typ – žádná vlastnost textu se nezakládá jen pro výkres.
9. **Výkaz na výkrese** = kresba druhu `schedule` (bez nového formátu dat) v měřítku 1: tabulka v mm papíru,
   písmo a pera z grafiky listu, šířka sloupce podle nejdelšího textu. Titulek je název výkazu nad tabulkou bez
   čísla a měřítka (Revit: název v hlavičce výkazu); dá se přepsat a přesunout jako titulek kresby.
10. **Seznam výkresů** = zdroj `sheets`; nový výkaz má sloupce Číslo, Název, Formát, Měřítko a řadí se pořadím
    Organizátoru (skryté pole Pořadí); sloupec Část = složka. Zdroj může mít výchozí sloupce a řazení.
11. **Nejmenší formát** zkouší formáty v pořadí tabulky, u každého nejdřív dnešní orientaci. Ruční změna
    formátu kresbami nehýbe (jako ve V2); polohu u razítka drží jen *Nejmenší*.
12. Kresba výkresu (text, čáry) se na papíře nefiltruje vrstvami ani stylem – papír nemá pohled.
13. **Kóty v razítku** (pokyn uživatele 2026-12-13, Revit – kóty v rodině razítka) = pomocné kóty uložené
    v razítku (`titleBlock.dims`, vodorovná / svislá mezi úchyty jeho 2D kresby nebo okraji razítka), ne kóty
    podlaží. Kreslí se jen v editoru (modře), na výkrese ani v tisku ne. Změna čísla posune druhý bod a s ním
    všechny úchyty položky na stejné souřadnici (čára se posune nebo protáhne, obdélník roztáhne hranou); kóta
    mezi dvěma okraji a kóta 0 mm se odmítnou. Oblouk, kružnice a text se posunou celé; zamčenou kresbu kóta
    neposune. Smazaná čára smaže i své kóty; duplikát razítka je zkopíruje. Zámek kóty jako v Revitu zatím není. → `sheet/block-dims.test.ts`, e2e.
14. **V3b – kóty se chytí všude** (připomínka 2026-12-13): konec a roh, čára kdekoli po délce (odkaz = bližší
    konec úseku), text klikem do textu (vložný bod; jeho bod už nepřebije čáru vedle), okraj razítka; osa kóty
    podle polohy kurzoru jako v Revitu. Přichycení a značka = společná služba (bod 18). → `sheet/block-dim-pick.test.ts`, e2e.
15. **V3b – Nové razítko** = `titleBlock.create › sheetId` (jeden krok Zpět); výchozí 180 × 40 mm. **Náhled na
    listu** jen v editoru (A4 / A3, na šířku), formát dat se nemění; razítko vpravo dole v rámečku. Editor se
    otevře rovnou na celém listu ve formátu výkresu, ze kterého se otevřel (bez výkresu A3 na šířku).
16. **V3b – zarovnání textů** (připomínka 2026-12-13): řádky účaří, středu výšky a horní hrany každého textu;
    vkládaný / tažený text se srovná svým účařím (středem, horní hranou) – písma různých výšek na jednu linku.
    Je to část společné služby (`snap/text-rows.ts`), platí i pro body čar. → `snap/paper-snap.test.ts`.
17. **V3b – posun o zadaný rozměr** (pokyn 2026-12-13: absolutní X / Y ne, uživatel souřadnice nezná): v info
    boxu kresby razítka / listu pole *Posun o* (výchozí 5 mm, pamatuje se v otevřeném programu) a ↑ ↓ ← →;
    šipky na klávesnici 0,5 mm, Shift = hodnota z pole. Příkaz je stávající `selection.move › draftIds` (zámek
    hlídá); nástroj Posun s napsanou vzdáleností editor razítka zatím nemá. Dotaz `titleBlock.list` vrací `at`
    (první úchyt) pro AI.
18. **Kreslení na papíře = služba z půdorysu** (pokyn 2026-12-13, základ 20: „standardy běžné při kreslení 2D“):
    razítko i výkres přichytávají přes `resolveSnap` (`ui/sheet/paper-snap.ts`), ne přes přichycení řezu.
    Konec, střed, průsečík, kolmo, na čáře, roh razítka / rámečku; čára drží směr (kroky 15°, Shift 0 / 90°,
    rovnoběžně a kolmo k čarám kresby), pomocné čáry vodorovně a svisle od bodů kresby; značka a pomocné čáry
    vykresluje stejná funkce jako půdorys (`drawSnapMarker`, `drawGuideLines`). Rozšíření služby pro papír:
    `roundStep` (volná délka a bod po 0,5 mm místo 10 mm), řádky textů, popisek „vložný bod textu“ / „roh
    razítka“, délka v trackeru na desetiny (`DraftHost.fine`). Tracker ukazuje jen délku a úhel (x, y ne).
    Tah úchytu konce čáry drží směr od druhého konce. Text se vybere i klikem kolem rámečku v toleranci
    (i v půdorysu). Vodítka od bodu „podrženého kurzorem“ (AutoCAD) a dočasné kóty u 2D kresby služba zatím
    nemá ani v půdorysu – patří do obecného standardu kreslení (souběžná session), ne do editoru razítka.
19. **Zámek a kóta razítka** (připomínka 2026-12-13): obrys nového razítka je zamčená 2D kresba; kóta posune
    nezamčený konec (druhý, je-li zamčený, pak první), dva zamčené konce odmítne. Zámek = `draft.update ›
    locked`, v info boxu 🔒 Zamčeno, klávesa Shift+Z (editor razítka i výkres; Revit PN zde nejde – jedna klávesa).
20. **Posun celého razítka** = `TitleBlock.offset` (mm od pravého dolního rohu rámečku; platí pro všechny výkresy
    s tím razítkem, jako vlastnost razítka). V editoru tah za obrys razítka posune celé razítko (pohled se
    posune s ním, list stojí); přichytí se k rámečku listu. Pole *Od rohu vodorovně / svisle* v panelu razítka.
21. **Rámeček výkresu** = vlastnost výkresu `Sheet.frame` (šablonu výkresů zatím nemáme): okraje nahoře / dole /
    vlevo / vpravo (výchozí 10 / 10 / 20 na vazbu / 10), pero čáry (chybí = pero rámečku z grafiky listu), ořez
    listu = tenká čára na okraji papíru (zapnuto). `sheet.setFrame` nastaví víc výkresů najednou; razítko se drží
    rohu rámečku. `SCHEMA_VERSION` 101 (main 100 + 1, bez migrace – vývojová fáze).

V2:

1. **Data:** `model.sheets` a `model.sheetFolders` (`SCHEMA_VERSION` 88 → 89). Kresba nese `anchor` (bod
   kresby) a `at` (mm papíru od levého dolního rohu); měřítko a výřez patří pohledu. Šablona složky drží,
   výkresy ne; sady výkresy zatím nefiltrují.
2. **Výkres interiéru 4.7 je ve V2:** zdroj kresby `roomElevation` + předvolby složek Atypy a Interiér – stálo
   to jen druh zdroje a dvě předvolby. Výkres atypu skříně zůstává na V3 / I1.
3. **Projekční vazba** jen mezi kresbami stejného měřítka; řez se váže ve vodorovné ose jen při pohledu ve
   směru osy x modelu, ve svislé vždy (výšky). Stejný pohled dvakrát na jednom výkrese se odmítne.
4. **Grafika výkresu** (pera rámečku, razítka, výšky písma) v `display.sheetGraphics`, výchozí pera 5 / 5 / 2.
5. Organizátor zatím bez klávesové zkratky; klávesy okna výkresu (šipky, Delete, Zpět) jen v aktivním okně.
6. **Texty výkresu:** kotva textu je střed velkých písmen; nad čarou se staví s odsazením 0,6 mm a rezervou
   0,3 výšky na dolní tahy (`sheet/text-place.ts`); hodnota delší než pole se zmenší (rezerva 25 % na širší
   písmo). Řádky razítka 14 / 9 / 9 / 9 / 13 / 7 mm (výška 61 mm).
9. **Ořez kresby patří kresbě na výkrese** (`SheetDrawing.crop`, mm pohledu), ne pohledu: řez ani výkres
   obkladu vlastní 2D výřez nemají a stejný pohled může mít na dvou výkresech jiný ořez (Ardit). Výřez
   uloženého pohledu zůstává jako výchozí rámeček, ořez kresby ho na výkrese nahradí; obsah se nehne.
11. **Titulek = text s poli jako razítko**; uložený přepis `title` je celý řádek (dřív jen název). Neznámé pole
    zůstane v textu vidět. Prázdný řádek = výchozí vzor (skrýt jde zaškrtávátkem). Přichycení titulku:
    levým koncem k levému okraji (zarovnání vlevo), středem ke středu kresby (zarovnání na střed).
10. `SCHEMA_VERSION` po sloučení main (nábytek 89) = 90; při sloučení do main znovu +1 nad aktuální main.
7. **Sloupec Pohledy** = uložené pohledy podlaží + řezy a výkresy místností s příznakem `inViews` (nepovinný,
   bez migrace); odebrání z Pohledů nic nemaže.
8. Na V3: vlastní razítko, text a výkaz na výkrese, Nejmenší formát, export / tisk.

V1:


1. **Data:** `project.info` = `{ values: { klíč: text }, custom: [{ key, label, group, multiline? }] }`;
   název projektu zůstává v `project.name` (pole `projectName`). Prázdná hodnota se neukládá.
   `SCHEMA_VERSION` 87 → 88 (prázdný krok migrace, vývojová fáze).
2. **Kancelářský standard** = skupiny Zpracovatel, Projektanti a Vlastník dokumentu včetně jejich vlastních polí;
   načtení je nahradí celé (co standard nemá, se vymaže), ostatní skupiny nechá. Soubor `.biminfo.json`
   (`format: bim-light-project-info`). V převzetí ze šablony je to položka *Informace o projektu – kancelář
   a projektanti* v části „Pera, čáry a obecná nastavení“; šablona bez údajů kanceláře projekt nevymaže.
3. **Vlastní pole** dostane klíč `customN` (nebo zadaný AI); přidá se na konec skupiny s názvem „Nové pole“,
   který se hned označí k přepsání. Přesun = šipky mezi vlastními poli skupiny (pevná pole se nepřesouvají).
4. **Logo kanceláře odloženo:** program nemá úložiště obrázků (ani `Platform`, ani model). Přibude s editorem
   razítka (V3) jako obrázek v projektu; pole „logo“ zatím ve skupině Zpracovatel není.
5. Hodnota se zapisuje při opuštění pole (change), ne při každém písmenu – jedno pole = jeden krok Zpět.
6. Ardit „řádky oddělit ;“ se nepřevádí – import z Arditu program nemá; víceřádková pole jsou opravdu víc řádků.

## Souběh

V2 zvedá `SCHEMA_VERSION` na 89. Náhled nábytku (`nahledy/nabytek`) také zvyšuje `SCHEMA_VERSION`; co se sloučí do main druhé, zvýší o +1 znovu
(prázdný krok migrace + otisky v `persistence/vzory/otisky-migraci.json`).

## Rozhodl Code (ukázka dům s podkrovím 2026-12-22, k potvrzení)

1. Rozsah kresby na výkrese obsahuje celé texty (šířka i otočení), ne jen jejich vztažný bod (DP-7).
2. Změna listu, složky nebo rohového razítka pohledy znovu nekreslí – platí kresba předchozího modelu (DP-10).

## 3D pohled na výkrese (2026-12-22, schváleno uživatelem 23. 12. 2026, v main bez přepínače)

Kamera v uloženém 3D pohledu, zdroj kresby `view3d`, čárová vektorová kresba (`packages/core/src/hidden-lines/` =
viditelné čáry a plochy z trojúhelníků, `view-3d-drawing/` = tělesa pohledu, pera a barvy). Formát 149.
Ukázka `?ukazka=3d-na-vykrese`, nápověda `anotace/3d-na-vykrese`. Rozložený pohled zatím ne; tělesa jdou do
kresby jako seznam, takže je půjde před výpočtem posunout.

Rozhodl Code (schváleno s funkcí):

1. Hotový směr i otáčení natočí jen okno; pohled a výkres změní až *Uložit pohled kamery*. Směry z rohů jsou
   izometrie (axonometrie, do uložení jen v okně), ostatní nechají projekci. Zepředu = od jihu.
2. Měřítko (výchozí 1:100) a šířka perspektivy (150 mm) patří pohledu, na všech výkresech stejné.
3. Pera: vnitřní hrana = pero pohledu, řez = pero řezu, obrys mezi nimi; výplň řezu = výplň materiálu jako v řezu.
4. Skica a Čárový se kreslí jako Skryté hrany; stíny, šrafy a spáry povrchů a šikmá rovina řezu se nekreslí. Panel
   kresby to napíše.
5. Kresba respektuje i dočasné skrytí a izolaci pohledu (jako půdorys). Skříň po dílcích = pohled s izolací skříně
   (F4 › *Uložit jako nový pohled*) a s uloženou volbou otevřených dvířek.
6. Uložení kamery zařadí pohled do sloupce *Pohledy* v Organizátoru.
7. Na místě zůstává cíl kamery. Změna projekce zruší ořez kresby, změna šířky perspektivy ho přepočítá.
8. Kresba se počítá ve vedlejším vlákně; do té doby je na výkrese poslední hotová se štítkem *počítá se*.
9. „+ Nový pohled z okna“ ve 3D okně = *Uložit jako nový pohled* (jeden příkaz `view3d.create`); původní pohled se
   nezmění.
10. Každá čára i plocha nese prvek a roli (`obrys`, `hrana`, `obrys řezu`, `vrstva`, `výplň řezu`, `pohledová plocha`,
    `povrch`) pro pozdější vrstvy v PDF. Hranu, kterou mají dva prvky, dostane ten, jehož plocha je vedle ní blíž
    kameře; při shodě (izometrie) ten, který je blíž jako celek. Hranu jen jednoho prvku (skříň na podlaze) drží on.
    Co je vidět přes sklo, má v ploše barvu okna, čáry za ním patří svým prvkům. Barva stěny v místnosti (`povrch`)
    nese místnost, ne stěnu.

## Export výkresů do PDF (2026-12-23, schváleno uživatelem 23. 12. 2026, zapnuto natrvalo)

Hotový výkres (`composeSheet`) → PDF v jádře (`packages/core/src/pdf/`, vstup `@bim-light/core/pdf`), web ho počítá ve
vedlejším vlákně (`platform/pdf-worker.ts`), most k AI v Node (`packages/mcp/src/pdf-export/`). Formát dat beze změny.
Ukázka `?ukazka=export-pdf`, nápověda `anotace/export-pdf`.

Akceptační list (zadání 2026-12-22):

1. Jeden výkres, vybrané, složka i všechny; jeden soubor, nebo každý zvlášť; názvy z čísla a názvu; tlačítko i na
   výkresu. → `sheet/export-plan.test.ts`, e2e `export-pdf.spec.ts`.
2. Skutečná velikost stránky, měřítko, pera v mm, typy čar, průhlednost, ořez a pořadí. → `pdf-export/geometry.test.ts`.
3. Vše vektorově, obrázek jen tam, kde je obrázkem zdroj. → `pdf-export/geometry.test.ts`, `pdf/svg.test.ts`.
4. Texty s diakritikou jdou hledat, písmo jen v použitých znacích. → `pdf-export/text-layers.test.ts`.
5. Vrstvy podle Vrstev programu bez zdvojení a bez prázdných; skrytá v PDF není. → `pdf-export/text-layers.test.ts`.
6. Barevně, nebo černobíle. → `pdf-export/geometry.test.ts`.
7. Záložky podle složek, v údajích jen název projektu. → `pdf-export/text-layers.test.ts`.
8. Průběh, zrušení, okno se nezasekne; vadná kresba se ohlásí jménem. → e2e, `pdf-export/geometry.test.ts`.
9. Příkaz `sheet.exportPdf` se stejnými volbami, volby se pamatují. → `ai/scenario-export-pdf.test.ts`,
   `pdf-export/tool.test.ts`, e2e.

Rozhodl Code (schváleno s funkcí):

1. Knihovna **pdf-lib** (MIT) drží jen stavbu souboru; obsah stránek, vrstvy i vložení písma zapisuje jádro. jsPDF
   a PDFKit vrstvy neumí, MuPDF má licenci AGPL. Knihovna se stahuje až při exportu.
2. Písmo výkresu osifont smí být vložené (LGPL s výjimkou pro písma, příznak vložení 0). Jiné písmo z počítače se
   vloží, když ho prohlížeč dovolí přečíst a písmo vložení nezakazuje; jinak osifont a poznámka v okně.
3. Vrstva = hlavní vrstva stromu, u anotací druhá úroveň (Kóty, Popisky, Značky řezů…). Výplň nebo šrafa je vidět,
   jen když jsou zapnuté obě vrstvy: prvku i *Šrafy a výplně*; popisek prvku stejně s *Popisky*. Barva stěny v místnosti
   patří ke stěnám. Přejmenovaná vrstva má v PDF své jméno.
4. Černobíle: čáry a texty černé (i šedě potlačené), bílá zůstane bílá, ostatní výplně šedé podle světlosti.
5. Texty mají jako na obrazovce bílý okraj, tady v mm papíru (0,5 mm). Tučné = zesílený obrys, kurzíva = zkosení
   (písmo výkresu má jen obyčejný řez).
6. Sousední výplně mají přesah 0,05 mm ve své barvě, aby mezi nimi prohlížeč neukázal bílou vlásenku.
7. Název jednoho výkresu je číslo a název, složky a celku *Projekt – složka* a *Projekt – výkresy*. Výkresy bez složky
   jsou poslední. Soubor žádá tisk bez zmenšení.
8. Logo SVG z jednoduchých tvarů je vektorové; s textem nebo přechodem se převede na obrázek v tiskové jemnosti.
9. Zavření okna export nezruší; výsledek pak řekne hláška.
10. Okno AI v aplikaci umí jen schodiště, takže export přes AI jde z Claude Code (most).
11. Logo JPEG se vloží bez údajů o fotce (autor, přístroj, poloha); otočení fotky zůstane. Čára s neplatnou
    souřadnicí se vynechá a výkres s kresbou se ohlásí, zbytek výkresu v PDF je.

Od obrazovky se PDF liší jen: tenké čáry mají skutečnou tloušťku i při přiblížení, chybí pomůcky editoru (žlutá
prázdná pole, podtržení přepsaných kót, štítek *počítá se*) a krátké čárky mají skutečnou délku v mm (obrazovka je
při oddálení natahuje na nejméně 8 pixelů).

Rozhodl Code (revize 2026-12-29, k potvrzení): titulek kresby delší než místo do okraje papíru se zmenší jako hodnoty
razítka (neláme se a nezkracuje). Krátké titulky mají dál výšku z nastavení.

Rozhodl Code (zkušební stavby 2026-12-29, k potvrzení): automatický název výkresu dává první kresba; tabulka jen
tehdy, když na výkrese žádná kresba není. Výkres z vydání 1 a 2, který se jmenoval po
tabulce, si při převodu souboru starý název zapíše, aby se hotový výkres nepřejmenoval; vymazáním pole se název vrátí
na automatický. Text dílce v kusovníku se zalomí až od 90 mm, běžné kusovníky na výkresech zůstanou stejně vysoké. Home, Z a přiblížení ve spodní liště patří na výkrese listu.

Rozhodl Code (zkušební stavby 2026-12-29, k potvrzení): výkres založený přetažením nebo umístěním jedné kresby
dostane nejmenší formát od A3 výš, na který se kresba vejde; nevejde-li se ani na A0, zůstane A3. Tažení do prázdna
pod seznamem výkresů v Organizátoru založí nový výkres.
