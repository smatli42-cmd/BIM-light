# BIM-light – archiv hotových kroků 2 (podlaha pod dveřmi, desky – vazba a typy, místnosti, povrchy, spárořez; 2026-11-27)

Přesunuto z `docs/STAV.md` 2026-11-30 (základ 33: STAV.md přerostl ~40 KB; rozdělení schválil uživatel 2026-11-30).
`docs/STAV-archiv.md` je už u limitu, proto samostatný soubor. Aktuální stav je dál v `docs/STAV.md`.

## Hotovo (starší)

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
