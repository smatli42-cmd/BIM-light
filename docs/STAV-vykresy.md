# Stav oblasti: výkresy (informace o projektu, Organizátor, výkresy s razítkem)

Schválený návrh: `docs/navrh-vykresove-listy.md` (2026-12-11, „Schvaluji, spusť V1“). Přepínač `?flags=vykresy`,
mění formát dat → náhled `nahledy/vykresy` (…/BIM-light/nahled/vykresy/).

## Etapy

| Etapa | Stav |
|---|---|
| V1 – informace o projektu | schváleno, v main a zapnuto natrvalo (panel ⌂ bez přepínače) |
| V2 – Organizátor a výkresy (+ výkres interiéru 4.7) | hotovo v náhledu `nahledy/vykresy` za `?flags=vykresy`, čeká na schválení |
| V3 – vlastní razítko, výkres atypu skříně | nezačato |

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

- **3D pohled na výkrese** (připomínka V2-2, pokyn uživatele 2026-12-11: „není nutné momentálně řešit obrázek,
  když se potom bude dělat vektor“): až vektorově spolu s exportem do PDF. Patří k tomu uložení kamery do
  uloženého 3D pohledu (poloha, cíl, projekce; nepovinné pole), druh kresby `view3d` (axonometrie v měřítku,
  perspektiva se zadanou šířkou), výpočet 3D hran v jádře (dnes jen ve webu) a zařazení do Pohledů
  (`inViews` jako u řezu).

## Rozhodl Code (k potvrzení)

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
