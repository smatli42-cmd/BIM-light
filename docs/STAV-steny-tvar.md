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

## Otevřené

- Stěna z obrysu (mnohoúhelníková) – druhý krok tohoto úkolu.
