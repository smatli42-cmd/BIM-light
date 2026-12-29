# BIM-light – stav práce: tvary stěny (lichoběžníková, z obrysu)

Úkol uživatele 2026-12-01 („Ano, obojí“): stěna různé tloušťky, v půdorysu kónická; vzor Archicad
Geometrie stěny (rovná / lichoběžníková / mnohoúhelníková / zakřivená). Screenshot z Arditu nemáme, rozhraní
drží Archicad (`docs/koncepce-rozhrani.md` – metoda v info boxu nástroje Stěna).

## Hotovo

### Lichoběžníková stěna (2026-12-01) – scéna `?ukazka=stena-lichobeznik`, zídka u terasy v `dum`

- **Data:** instance stěny `taper: { start, end }` = tloušťka **proměnné vrstvy** na začátku a na konci;
  vrstva typu smí mít příznak `variable` (bez něj nejtlustší jádro). Migrace 65 → 66 (`wall/migrate-v65.ts`,
  data beze změny).
- **Jádro:** `crossSection` / `wallSection` počítají řez v místě `u` (0..1 po délce, `taperedBand`);
  `wall/taper.ts` (šikmé čáry líců `wallLine`, převod celkových tlouštěk `taperFromTotals`,
  `wallThicknesses`). Napojení (`junction/frame.ts`): hranice vrstvy je přímka se sklonem `k`
  (`slopeAt`, `lineDirAt`, `frameAt`), pás vrstvy `junction/band.ts` (`slantedBand`). Roh, T (i na šikmý
  líc), kříž, v přímce, volný konec (omítky obalí čelo podle tloušťky na konci) bez dalších změn.
- **Navazující výpočty v místě:** otvory (ostění, zahnutí omítek, nika, poloha okna v tloušťce), kóty
  k hranám otvorů a dočasné kóty, hostitel pod kurzorem, místnosti (výklenek, proužek podlahy), povrchy,
  elektro na stěně, deska ze stěn, stěna pod střechou (půdorys hranolů), pozednice, pohledy, kontrola stěn,
  výkaz (tloušťka vrstvy v místě otvoru, plocha líce z průměrné tloušťky). Řez, 3D a IFC tělo berou obrys
  vrstev po napojení – lichoběžník projde sám.
- **Příkazy:** `wall.setTaper` (celkové tloušťky), `wall.removeTaper`; `wall.create` má `thicknessStart`,
  `thicknessEnd`. Rozdělení (`wall.split`) dá každé části tloušťku v místě řezu, sloučení (`wall.deleteNode`)
  složí lichoběžník z vzdálených konců. Dotaz `wall.list` › `taper` (celkové tloušťky).
- **Rozhraní:** nástroj Stěna › metoda **Lichoběžníková** (sekce tlouštěk v info boxu, tloušťky v trackeru,
  náhled klínu); vybraná přímá stěna › sekce **Geometrie stěny** (tloušťka na začátku a na konci, Rovná);
  kosočtverečné úchyty na rozích šikmého líce (`taper-mode.ts`).
- **Testy:** `wall/taper.test.ts`, `ai/scenario-wall-taper.test.ts`, `ifc/src/taper.test.ts`,
  `samples/stena-tvar-sample.test.ts`, `e2e/stena-tvar.spec.ts`; nápověda `docs/napoveda/prvky/steny-tvar.md`.
- Rozděleno: `commands/opening/all.ts` (z `commands/all.ts`), `junction/band.ts` (z `junction/wall.ts`).

### Stěna z obrysu (2026-12-01) – scéna `?ukazka=stena-obrys`, záhon u terasy v `dum`

- **Data:** instance stěny `outline` = uzavřený obrys (body a bulge) v **místních souřadnicích referenční
  čáry** (x po ref. čáře, y ke straně tloušťky; `wall/outline.ts`). Referenční čára = nejdelší rovná hrana
  obrysu proti směru hodin. Přesun, otočení, zrcadlení, kopie i pole tak obrys nesou samy (kopie nově nese
  i `taper` a `outline` – `commands/wall/instantiate.ts`). Migrace 66 → 67 (`wall/migrate-v66.ts`, data beze změny – jen aby starší program soubor s obrysem neotevřel).
- **Napojení:** `junction/outline.ts` – stěna z obrysu se nenapojuje vrstvami; překryv ořízne priorita
  materiálu (polygon-clipping). Auto-napojení a kříž stěnu z obrysu přeskakují; kontrola stěn ji nebere jako
  osu. Řez, 3D, výkaz, místnosti (obrys jako pevná překážka), IFC tělo – z obrysu po ořezu.
- **Příkazy:** `wall.fromOutline`, `wall.setOutline`, `wall.fromDraft` (uzavřená řetězová čára, obdélník,
  kružnice, obrys šrafy; `deleteDraft`), `wall.fromRegion` (kouzelná hůlka, `region/wand.ts`). Dotaz
  `wall.list` › `outline` (body v půdorysu).
- **Rozhraní:** metody nástroje Stěna **Z obrysu** (kreslení jako řetězová čára 2D kresby – `DraftEngine`
  s `commit`) a **Kouzelná hůlka**; u vybrané uzavřené 2D čáry **Převést na stěnu**; úchyty uzlů obrysu;
  info box „Geometrie stěny: z obrysu“.
- **Testy:** `wall/outline.test.ts`, `wall/shape-outputs.test.ts`, `ai/scenario-wall-outline.test.ts`,
  `ifc/src/taper.test.ts` (obrys), `samples/stena-tvar-sample.test.ts`, `e2e/stena-tvar.spec.ts`.

## Rozhodl Code (k potvrzení)

1. **Jen přímá stěna** (Archicad: lichoběžníková stěna je vždy rovná). Zakřivit lichoběžníkovou stěnu editor
   odmítne s vysvětlením; nejdřív „Rovná“.
2. **Referenční čára stojí, šikmý je líc na straně tloušťky** (Archicad). U referenční čáry v ose jsou šikmé
   oba líce souměrně, u líce jádra se posouvá jen to, co leží za proměnnou vrstvou. Plyne to z jednoho
   pravidla: hranice vrstev se počítají z řezu v každém místě délky (lineárně mezi konci).
3. **Mění se jedna proměnná vrstva** (výchozí nosná = nejtlustší jádro, příznak `variable` ji změní), jako
   vrstva „Variable“ v Revitu u střech. Ostatní vrstvy drží tloušťku. Tloušťky se zadávají **celkem**
   (uživatel myslí „450 → 300“), ukládá se tloušťka proměnné vrstvy, takže výškové pásy typu se mění stejně.
4. **Ostění otvoru kolmo na referenční čáru** (rovné ostění, jako u rovné stěny); poloha okna v tloušťce
   a zahnutí omítek se počítají ze řezu ve středu otvoru.
5. **Změna délky** (protažení, Prodloužit / Oříznout, posun uzlu) **drží tloušťky na koncích** (Archicad);
   rozdělení drží tloušťku v místě řezu, sloučení bere vzdálené konce.
6. **IFC:** `IfcWall` s tělem vytaženým z lichoběžníku; `IfcMaterialLayerSetUsage` zůstává podle typu
   (IFC4 neumí lineárně proměnnou vrstvu – Archicad exportuje stejně).
7. **Výkaz:** plocha líce vrstvy = objem / průměrná tloušťka; odpočet otvoru tloušťkou v místě otvoru.
8. **Tracker** tloušťky jen ukazuje; píší se v info boxu (Archicad Info box), aby Tab v trackeru zůstal
   délka ↔ úhel. Úchyt tloušťky přijímá číslo (tloušťka, Enter).
9. **Kontrola stěn** (překryvy) bere lichoběžník jako stěnu průměrné tloušťky s osou ve středu délky.

10. **Stěna z obrysu = stejný prvek Stěna** s obrysem (Archicad: geometrie stěny), ne nový druh prvku –
    výška, vazby, stav, varianta, výkaz stěn, IFC `IfcWall` zůstávají. **Jen typ s jednou vrstvou**
    (Archicad: mnohoúhelníková stěna nesmí mít vrstvenou skladbu); jiný typ editor odmítne.
11. **Překryv podle priority materiálu** (Archicad průnik prvků): vyšší priorita vyhraje; při shodě vyhraje
    obyčejná stěna (vrstvy jdou dál), mezi dvěma obrysy starší (menší id). Díry, které by vznikly uvnitř
    obrysu (stěna celá uvnitř), se zanedbají.
12. **Referenční čára** = nejdelší rovná hrana obrysu (bez rovné hrany tětiva prvního oblouku); konce ani
    zakřivení se netáhnou (editor odmítne), obrys se mění úchyty uzlů nebo `wall.setOutline`.
13. **Kouzelná hůlka** bere hranice: 2D čáry podlaží (bez šraf) a obrysy stěn podlaží; vybere nejmenší
    uzavřenou oblast kolem bodu, ostrůvky uvnitř neodečte; oblouky po tětivách (do 0,5 mm).
14. **Převod 2D čáry** čáru nechá (Revit „Vybrat čáry“ i Archicad hůlka čáry nemažou); AI může `deleteDraft`.
    Obrys šrafy se převede bez ostrůvků.

15. **Šrafa izolace v lichoběžníkové stěně** (připomínka uživatele 2026-12-01): vlnovka (ČSN 01 3420, rodina
    „pás“) leží v pásu vrstvy, jehož líce se po délce lineárně posouvají; dřív se brala poloha líců ze
    začátku stěny, takže u posunuté izolace vlnovka ležela ve zdivu a obrys vrstvy z ní nechal jen okraj
    („zmenšovala se“). Proměnná vrstva byla správně zdivo – izolace drží 150 mm, jen se posouvá ven.
16. **Izolace jako proměnná vrstva** (spádová, příznak `variable`): výška smyček sleduje místní tloušťku,
    **rozteč je stálá** (z průměrné tloušťky vrstvy), smyčky se nezmenšují. Vzor: Archicad kreslí izolaci
    přizpůsobenou tloušťce vrstvy, Revit u proměnné vrstvy střechy drží šrafu v rovině vrstvy; přesný vzhled
    Archicadu v klínu nemám ověřený screenshotem – k potvrzení uživatelem.
17. **Ostatní šrafy** (zdivo, beton) v proměnné vrstvě mají pevnou velikost na papíře (základ 29) a jen se
    oříznou obrysem klínu.
18. Příznak **Proměnná vrstva** jde nastavit v editoru typů (rozbalení vrstvy) i příkazem
    `wallType.updateLayer` › `variable`; v pásu je jen jedna, ostatním se zruší.

19. **Oblouk stěny nejvýš 1 km** (revize testů 2026-12-29): delší oblouk (překlep v mírách, násobené měřítko)
    se odmítne s hláškou. Rozpadl by se na tolik bodů, že kreslení spojů zastaví program. Starší soubor
    s delším obloukem se otevře beze změny.

## Otevřené

- **Otvor ve stěně z obrysu** (zatím odmítnut; ostění kolmo na hranu obrysu).
- Kóty k hranám stěny z obrysu (dočasné i trvalé) a přichytávání k jejím hranám jako k lícům stěny.
