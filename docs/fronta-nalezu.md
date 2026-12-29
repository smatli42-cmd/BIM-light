# Fronta nálezů

Neopravené nálezy z revize kódu (`docs/revize/`, uzavřená 2026-12-04) a chyby či rizika z otevřených bodů
stavových dokumentů kol 1–8. Nové nálezy sem zapisuje kontrola rozdílu na konci kroku (`docs/kontrola-kroku.md`).

Založeno 2026-12-04: z 235 nálezů revize je 66 opravených v kolech 1–8 (vyřazeno), 5 v kole 9 a 164 ve frontě (kolo 9 vzalo navíc 35-2, 02-6 a většinu 03-1)
(27 střední, 137 nízký, žádný vysoký); k tomu 24 bodů ze stavových dokumentů kol (1 střední, 23 nízký). Zkušební kontrola rozdílu kola 8 přidala 6 nálezů `R1204-*`.

## Pravidla

- **Fronta má dvě části.** Oblasti Registr druhů, Odolnost kresby, Ukázky, Export IFC, Interakce a nástroje,
  3D, Rozhraní a Testy, hlídače a CI jsou v `docs/fronta-nalezu-2.md` (rozděleno 2026-12-08); ostatní zde.

- **Session, která pracuje v některé oblasti, si na začátku přečte otevřené nálezy té oblasti** a malé
  (do zhruba hodiny práce, stejné soubory) vezme s sebou. Velké jen zmíní v závěrečné zprávě.
- Hotový nález se **z fronty smaže** (historie je v gitu); commit má v popisu „fronta NN-N“ (u bodů kol „fronta K7-3“).
- Nález, který se může opakovat, dostane kromě opravy i hlídač (test nebo pravidlo ESLint).
- Nový nález z kontroly rozdílu: řádek do své oblasti, ID `R<datum>-<n>` (např. `R1204-1`), dopad a kategorie
  jako v revizi. Oprava chyby = nejdřív test, který ji chytí.
- ID `NN-N` = nález v `docs/revize/NN-*.md` (odkazy pod nadpisem oblasti); `K<kolo>-<n>` = otevřený bod
  stavového dokumentu kola (odkaz v řádku); `R<MMDD>-<n>` = nález kontroly rozdílu.
- Pořadí: v oblasti podle dopadu (střední před nízkým), pak podle ID. Kategorie: **A** chyba a riziko pro data,
  **B** architektura, **C** výkon, **D** čitelnost a testy. „Podezření“ = ověřit testem před opravou.
- Každá část má limit dokumentů (~40 KB / 500 řádků). Když ho přeroste, návrh rozdělení po oblastech do
  `docs/STAV.md`; sám ji nerozděluj.

## Čeká na rozhodnutí uživatele (jen odkazy)

- Zachování id prvků při přenosu skupin (08-2 zbytek) – `STAV-chyby-prikazu.md`, Otevřené.
- Opravný příkaz na sirotky („Vyčistit sirotky“) – `STAV-celistvost.md`, Otevřené.
- Pozednice na dělené stěně (Rozhodl Code 13) – `STAV-chyby-prikazu.md`; zbytky v IFC po vynechaném prvku
  (rozhodnutí 6) – `STAV-odolnost-kresby.md`; samotné okno vložené na jiné podlaží – `STAV-schranka-koty.md`.

## Příkazy, Zpět a model

| ID | Dopad | Kat. | Co a kde |
|---|---|---|---|
| 01-11 | střední | B | Uloženým vztahem je jen napojení stěn; otvor–hostitel, vršek na desce, trám–stěna a další jsou jen pole s id (`relation/types.ts`). |
| 01-13 | vyřešeno | D | ~~Nový projekt se skládá přes ruční `Omit` a `as unknown as Model` – nové pole modelu se může zapomenout bez chyby překladu (`model/create.ts`).~~ 2026-12-29: Nový projekt má všechna povinná pole od začátku, doplňují se jen knihovny střech a trámů; zapomenuté pole ohlásí překladač. Obsah nového projektu beze změny. |
| 06-6 | nízký | D | Kopie podlaží jde oklikou o 10 km stranou a zpět – sčítání 1e7 mění souřadnice o zaokrouhlení (`commands/project/storey-duplicate.ts`). |
| K4-1 ([stav](STAV-zpet-znovu.md)) | vyřešeno | A | ~~Ostatní dialogy (Editor typů, Nastavení podlaží, krovu…) nemají hranici Zpět – Ctrl+Z v nich jde do celé historie.~~ 2026-12-28: Pera, Kóty, Zobrazení a Podlaží hotové natrvalo (R8); Knihovna a okno Obsahu zbývají (soubory R6). |
| R1204-8 | odloženo | C | Pojistka proti nečíslu (`nonFiniteChange`) běží i v náhledu při pohybu myši a projde všechny záznamy změněných částí podle identity – u velkého modelu O(počet prvků) na náhled (`commands/editor.ts`, `model/non-finite.ts`). *(kontrola kola 9)* 2026-12-28: Změřeno: 0,2 ms na náhled u domu i u 468 prvků; nemá smysl. |

## Ukládání, migrace a start

| ID | Dopad | Kat. | Co a kde |
|---|---|---|---|
| 03-1 (zbytek) | nízký | D | Vzory starých verzí (`persistence/vzory/`, kolo 9) jsou jen místnost ze 4 stěn ve verzích 1, 13, 16, 34, 37, 62; chybí bohatá ukázka (`dum`, desky, střechy, elektro) a vzor při každé změně schématu (`tools/vzory/make-sample.mjs`). |
| 03-2 | střední | B | Migrace projektu 30 → 35 mění nastavení zobrazení, ale číslo verze balíčku zobrazení nezvedají (`persistence/migrations.ts`, `style/package.ts`). Ztrátu dat při „nahradit“ opravilo kolo 9 (35-1); zbývá: kombinace vrstev ze starého balíčku nemají stavy vrstev Elektro – po importu jsou elektro vrstvy ve Studii vidět. |
| 02-12 | nízký | D | Klíče projektů a nastavení se liší jen předponou `bim-light.project` bez oddělovače (`platform/stored.ts`). |
| 03-4 | nízký | A | Migrace 62 → 63 a 64 → 65 hledají materiály podle názvu – po přejmenování materiálu uživatelem selžou (`slab-roof/library.ts`, `roof-overhang/library.ts`). |
| 03-5 | nízký | D | Migrace nemají jednotné umístění ani názvy (17 kroků v běžných souborech) (`persistence/migrations.ts`). |
| 03-6 | nízký | D | Pět kroků migrací (49, 51, vikýř…) nemá test, který by je jmenoval. *(podezření)* |
| 05-5 | vyřešeno | A | ~~Hranice chyb nabízí jen „Zkusit znovu“ – když spadne horní lišta, k záchrannému stažení se myší nejde dostat (`ui/guard/Guard.tsx`).~~ 2026-12-27: Hláška horní lišty má i „Stáhnout projekt (záchrana)“. |
| 05-6 | nízký | D | Testovací `window.__bim` (i `run`) se instaluje i v nasazené aplikaci (`app/test-hook.ts`). |
| R1204-7 | nízký | A | Kopie souboru se pozná jen podle názvu: soubor přejmenovaný na disku se otevře jako kopie (nové id), řada verzí a nabídka obnovy se rozdělí; nic se neztratí, hláška to řekne; bez testu na přejmenování (`persistence/project-copy.ts`). *(kontrola kola 9)* |

## Sezení aplikace

| ID | Dopad | Kat. | Co a kde |
|---|---|---|---|
| 04-4 | vyřešeno | B | ~~Pouhé prohlížení zapisuje do modelu: otevření podlaží spustí `view.create`, přepnutí sady `view.setStyle` – kroky Zpět navíc (`session/sets.ts`).~~ 2026-12-28: Hotovo natrvalo (R8). |
| 04-5 | vyřešeno | D | ~~Hláška „Změněno ve všech N instancích“ pozná nový krok podle délky historie – po limitu 200 kroků zmizí (`session/group-watch.ts`).~~ 2026-12-27: Krok se pozná podle čísla, ne podle délky historie. |
| 04-6 | vyřešeno | D | ~~Po Zpět nebo smazání typu se opraví jen zapamatovaný typ stěny a desky, ostatní výchozí typy mohou mířit na neexistující typ (`session/slab-defaults.ts`).~~ 2026-12-27: Už neplatí: všechny výchozí typy se před použitím ověřují (`session/*-defaults.ts`, `window-state.ts`). |

## Přesun, kopie, schránka

| ID | Dopad | Kat. | Co a kde |
|---|---|---|---|
| 07-3 | nízký | D | `mapOpenings` páruje otvory originálu a kopie stěny podle pořadí, ne podle původu (`transform/movers-build.ts`). *(podezření)* |
| R1208-3 | odloženo | C | Každé Ctrl+C (i Ctrl+D v témže projektu) synchronně balí výběr pro kopii mezi projekty (`clipboard.pack`: uzávěr přes kontrolu celistvosti, převod na text) – u velkého výběru zdrží stisk klávesy; šlo by balit až při přepnutí karty nebo na pozadí (`apps/web/src/interaction/keyboard.ts › copyKey`). *(kontrola kopie mezi projekty)* 2026-12-27: Změřeno: 92 prvků ukázkového domu = 13–38 ms; zatím nemá smysl. 2026-12-28: celý dům 24 ms, celý model se 468 prvky 146 ms, jedna stěna 2 ms; dál nemá smysl. |
| R1208-4 | vyřešeno | D | ~~Nečitelná sdílená schránka (jiná verze, poškozená) se při Ctrl+V tiše přeskočí a vloží se vlastní starší výběr bez hlášky (`clip-share.ts › pullShared`). *(kontrola kopie mezi projekty)*~~ 2026-12-27: Program napíše, že výběr z jiné karty nejde vložit. |
| R1208-5 | ~~nízký~~ | D | **Opraveno 2026-12-23** (most při konci Claude Code zavře spojení i port): Most naživo: `LivePages.closeAll()` se nevolá – při konci mostu stránka pozná odpojení jen z ukončení procesu, ne řízeným zavřením (kód 1001); funguje, ale bez důvodu v hlášce (`packages/mcp/src/main.ts`). *(kontrola most naživo M1)* |
| R1208-6 | vyřešeno | D | ~~Most naživo M2: obalení `console.error` pro `app_state › errors` zůstane po odpojení mostu natrvalo (zapisuje se jen během připojení, funguje); šlo by vracet původní funkci při odpojení (`apps/web/src/ai/live/live-errors.ts › install`). *(kontrola most naživo M2)*~~ 2026-12-27: Odpojení vrátí původní `console.error`. |

## Skupiny

| ID | Dopad | Kat. | Co a kde |
|---|---|---|---|
| 08-2 | střední | A | Zbytek: přenos změny skupiny maže a znovu kopíruje prvky ostatních instancí (nová id, GlobalId, ztráta kót a značek); hláška už hotová, zachování id čeká na rozhodnutí (`group/follow.ts`). |
| 08-5 | nízký | D | Kopie skupiny na podlaží má stejnou okliku o 10 km jako `storey.duplicate` – kód dvakrát (`group/storeys.ts`, viz 06-6). |

## Stěny a napojení

| ID | Dopad | Kat. | Co a kde |
|---|---|---|---|
| 11-1 | ~~nízký~~ | A | **Opraveno 2026-12-22** (`wall-type/usage.ts`, `wallType.delete` přepíše i typ vikýře): „Použití typu stěny“ nezná typy vikýře – `wallType.purgeUnused` smaže typ, na který vikýř odkazuje (`commands/wall-type/edit.ts`). |
| 12-2 | odloženo | C | Tři mezipaměti napojení jsou globální proměnné modulu společné všem editorům a drží staré stěny (`junction/wall.ts`, `solve.ts`, `absent.ts`). 2026-12-28: Změřeno: 200 náhledů posunu přidá 1 MB paměti (záznam stěny se přepisuje, strop 20 000); nemá smysl. |

## Materiály a skladby

| ID | Dopad | Kat. | Co a kde |
|---|---|---|---|
| 13-3 | odloženo | C | Náhled priorit spojování staví pro každé vykreslení celý malý projekt s editorem (`join-priority/preview.ts`). *(podezření)* 2026-12-28: Změřeno: model náhledu 14 ms, jen při otevřeném okně a změně modelu; nemá smysl. |
| 13-4 | vyřešeno | A | ~~Výběr materiálu přes „…“ si pamatuje cíl (typ, vrstvu) z doby otevření; smaže-li se cíl nebo vrátí Zpět během výběru, Použít skončí chybou příkazu (nic se nepoškodí) (`apps/web/src/session/material-pick.ts`).~~ 2026-12-27: Změnil-li se typ, Použít nic nezapíše a řekne proč. |

## Otvory, okna a dveře

| ID | Dopad | Kat. | Co a kde |
|---|---|---|---|
| 15-1 | střední | B | Okna a dveře stojí mimo systém materiálů: barva rámu napevno, materiál jen text (`window/solids.ts`, `window/types.ts`). |
| 14-1 | odloženo | C | `openingsOf` při každém volání filtruje a řadí všechny otvory modelu; volá se pro každou stěnu (`opening/geometry.ts`). 2026-12-28: Změřeno: všechny stěny modelu 0,02 ms (dům), 0,7 ms (468 prvků, 88 otvorů); nemá smysl. |
| 15-2 | odloženo | C | `tagOf` pro jedno okno projde všechny otvory a sestaví mapu označení – popisky stojí okna × otvory (`window/tags.ts`). 2026-12-28: Změřeno: všechny otvory 0,1 ms (dům), 4,4 ms (88 otvorů), jen v dotazu a panelu, ne v kresbě; nemá smysl. |

## Desky

| ID | Dopad | Kat. | Co a kde |
|---|---|---|---|
| 17-1 | nízký | B | Díra v desce existuje dvakrát: pole `holes` desky a samostatný otvor v desce (`slab/types.ts`, `slab-opening/types.ts`). |
| 17-2 | nízký | C | Kontrola křížení hran obrysu desky porovnává každou hranu s každou – u obloukových obrysů tisíce porovnání (`slab/geometry.ts`). |
| R1225-2 | vyřešeno | A | ~~Deska, která výškou přesahuje hranici soklu a hlavního pásu stěny, se ořízne jen podle pásu v polovině společné výšky; ve zbytku tloušťky zůstane překryv nebo mezera o rozdíl líců (`junction/slab-wall.ts` `pairCuts`). Řez, výkaz desky a IFC čtou z výřezu jen obrys, ne výšky.~~ 2026-12-28: Každý výškový pás stěny ořízne desku ve své výšce; stejné úseky čte řez, 3D, výkaz i IFC (`junction/slab-cut-levels.ts`). Zkušební deska 4 × 4 m přes hranici soklu: objem 4,004 → 3,996 m³ (o 20 mm silnější hlavní pás v horních 100 mm). |

## Střechy, krov, trámy, vikýř

| ID | Dopad | Kat. | Co a kde |
|---|---|---|---|
| 19-2 | ~~nízký~~ | A | **Opraveno 2026-12-22** (podezření potvrzeno testem; `roof/copy.ts`): Kopie střechy přebírá `generator` a `joinRoof` – kopie střechy vikýře tvrdí, že patří témuž vikýři (`commands/roof/edit.ts`). |
| 19-3 | ~~nízký~~ | A | **Opraveno 2026-12-22** (podezření potvrzeno testem; `roof/rehost.ts`): Na roviny a hrany střechy se odkazuje pořadovým číslem – úprava obrysu posune vazby vikýře a stropu (`commands/roof/outline.ts`). |
| 19-4 | ~~nízký~~ | A | **Opraveno 2026-12-22** (`roof/queries.ts` › `roofTypeUsage`): Použití typu střechy nezná typy vikýře – nepoužitý typ jde smazat, i když na něj vikýř odkazuje (`roof/queries.ts`). |
| 20-1 | vyřešeno | C | ~~Tři mezipaměti ořezu stěn střechou jsou klíčované celým `Model` (`wall-roof/attach.ts`, `underside.ts`).~~ 2026-12-28: Ořez se drží podle stavby (`wall/built-model.ts`): kóta, nábytek ani místnost ho nepočítají znovu. |
| 21-2 | odloženo | C | Trámy krovu a krov střechy se hledají průchodem všech prvků při každém volání (`roof-frame/generate.ts`). 2026-12-28: Změřeno: jedno hledání 0,01 ms (dům), 0,2 ms (468 prvků); nemá smysl. |
| 23-2 | ~~nízký~~ | A | **Opraveno 2026-12-22** (podezření potvrzeno testem u přepisu grafiky a náhrady typu; `dormer/follow.ts`): Za „ruční úpravu“ dílu vikýře se bere i hromadná změna, kterou uživatel na vikýři nedělal (`dormer/follow.ts`). |
| 23-3 | ~~nízký~~ | D | **Opraveno 2026-12-22** (`placeWindows` vrací důvod, `dormer.create` ho ohlásí): Okno, které se do čela vikýře nevejde, se tiše vynechá bez hlášky (`commands/dormer/shared.ts`). |
| 23-4 | ~~nízký~~ | D | **Opraveno 2026-12-22** (`ui/type-editor/usage-text.ts`: typy vikýře se vypisují zvlášť): Editor typů: „Použití: N stěn / střech“ a důvod zakázaného Smazat neznají typy vikýře, i když se od 2026-12-22 do počtu berou (`ui/type-editor/RoofTypes.tsx`, `WallTypeEditor.tsx`); doplnit text. |

## Schodiště a zábradlí

| ID | Dopad | Kat. | Co a kde |
|---|---|---|---|
| DS1b-1 | vyřešeno | A | ~~Dotyk od stěny filtruje stěny dřív, než se spojí hrana.~~ DS2 (2026-12-09): `only` v `slab/contact-edges.ts` omezuje jen stěnu, která vazbu zakládá; hrana nese i stěny za ní. |
| DS1b-2 | vyřešeno | A | ~~`splitDiverged` dělí jen hrany s jednou úsečkou.~~ DS2 (2026-12-09): `slab/edge-split.ts` dělí i obloukové hrany. |
| DS1a-1 | vyřešeno | A | ~~Kontrola celistvosti ověřuje u desky jen existenci stěn ve vazbách hran, ne `edgeSegmentCount(edges) === outline.length` ani že deska nemá zároveň `link` (místnost) a `edges`; poškozený soubor tiše přepočítá až `followEdges` (`integrity/check-elements.ts`).~~ DS1b (2026-12-09): `integrity/check-elements.ts` hlásí obojí (`malformed`). |
| R1204-1 | vyřešeno | A | ~~`followRailings` běží před `followSlabs`.~~ DS1a (2026-12-09): `followSlabs` běží před `followRailings` (`commands/follow.ts`). |
| S5a-1 | nízký | B | Stupně konzolového schodiště ve 3D nezasahují do stěny (vetknutí); řez by potřeboval odečíst schodiště od stěny a IFC otvor pro vetknutí – s detaily otvorů (`stair/solids-assembled.ts`, STAV-schodiste 61). |
| K3-1 | nízký | D | Ukázkový dům: schodiště má nástup i výstup u líce nosné zdi (přístup jen z boku) – po přestavbě mezi příčku a nosnou zeď (rozhodl Code 114) ověřit dispozici s uživatelem, případně posunout příčku (`samples/house-stair.ts`). |
| K4-2 | nízký | D | Točité schodiště není v ukázkovém domě (`samples/house.ts`) – jen ve scénách `schodiste-tocite`, `schodiste-oblouk-rameno`; dům má schodiště na místě podle K3-1 (čeká na uživatele). *(K4a)* |
| R1222-9 | vyřešeno | D | ~~Řez a pohled kreslí v pohledu na podhled monolitu hrany dělení na plošky (oblouk po 3°, trojúhelníky kosých stupňů) – 3D je skrývá (lom pod 20°, `stair/solid-edges.ts`), řez ne (`stair/section.ts`). *(oprava K2-1)*~~ 2026-12-28: Řez a pohled kreslí jen hrany, kde se povrch schodiště láme nebo končí (mez 20° jako ve 3D, podhled jednoho ramene je jedna plocha – `section/smooth-seams.ts`); zmizely i svislé spáry mezi stupni rovného ramene a přibyly skutečné hrany uvnitř obrysu (okraj podhledu, svislé konce podstupnic). |
| R2812-3 | vyřešeno | D | ~~Šroubový podhled točitého ramene a podhled kosých stupňů kreslí 3D dál po ploškách: dvojice trojúhelníků se láme asi o 30°, mez ve `stair/solid-edges.ts` je 20° (ukázka `schodiste-rez-tocite`: 112 šikmých a desítky vodorovných hran podhledu). Řez je od R1222-9 nekreslí. Zábradlí po oblouku má v řezu hrany dělení také. *(oprava R1222-9)*~~ 2026-12-28: Plošky podhledu jednoho ramene jsou ve 3D jedna plocha (`stair/solid-edges.ts` `isSoffit`), hrana zůstává tam, kde podhled dosedá na podlahu. Dílky madla po oblouku se pro pohled v řezu spojí (`railing/joined.ts`) a spáry se nekreslí; tělesa pro výkaz, 3D a IFC beze změny. |

## Místnosti a povrchy

| ID | Dopad | Kat. | Co a kde |
|---|---|---|---|
| 27-2 | vyřešeno | C | ~~Mezipaměti ploch povrchů a spárořezu jsou klíčované celým `Model` (`covering/surfaces.ts`, `tiles.ts`).~~ 2026-12-28: Plochy a spárořez se drží podle stavby a povrchů (`covering/finish-model.ts`). |
| R1207-11 | nízký | D | Chybí testy posunu počátku na stropu (`flipV` v `room-elevation/origins.ts › toPlane`), u stěny navázané přes roh s `at` a nástroje `tileOrigin` v půdorysu mimo e2e. *(kontrola kroku B)* |
| R1207-12 | vyřešeno | C | ~~Najetí myší ve výkresu obkladu volá `elevationRegions` bez paměti.~~ Dělení ploch D1 (2026-12-08): díly a hranice z rozvržení v paměti po panelu a místnosti (`room-elevation/panel-parts.ts › panelLayout`), panely v paměti po modelu. |
| R1207-13 | vyřešeno | A | ~~`originUnder` vybírá část líce podle obálky, ne podle obrysu (`room-elevation/origins.ts`); u části ve tvaru L kolem plochy může klik „Posunout počátek“ trefit jinou část, než pod kterou je. *(doplnění 2)*~~ 2026-12-27: Rozhoduje obrys části, obálka jen mezi částmi. |
| R1207-14 | vyřešeno | A | ~~Po `wall.split` obrys místnosti v místě řezu nemá vrchol, takže celý líc (zóny, plochy, spárořez) dál patří jedné části (`covering/faces.ts › classify`); plochy se proto přesouvají jen tam, kde líc opravdu leží (`covering/split-regions.ts`). *(kontrola kroku C)*~~ 2026-12-28: Nepotvrzeno, opravil už commit `76d31eeba` z 22. 12. (líc se dělí na styku stěn v jedné přímce); přibyl test řezu ve 600 mm. |
| R1208-2 | vyřešeno | A | ~~Jádrová omítka se pozná podle kategorie Omítky; vrstva skladby z materiálu kategorie Povrchové úpravy (např. stará „Omítka“ z knihovny úprav po migraci 77 → 78 použitá ve stěně) se nepozná (`covering/finish-check.ts › isPlasterLayer`). *(kontrola skladba × úprava)*~~ 2026-12-28: Omítka mezi materiály úprav se pozná podle původu z knihovny, nebo podle typu úpravy omítka z téhož materiálu. |
| R1208-7 | vyřešeno | A | ~~Přečíslování hranic zón pro dělení ploch páruje podle výšek jen při změně počtu zón; zápis zón se stejným počtem, který jednu hranici smaže a jinou přidá (`covering.setZones`), nechá odkazy čar `zone:i` na pořadí – čára se naváže na jinou hranici (`division/zone-remap.ts › boundaryMap`). *(kontrola dělení ploch D1)*~~ 2026-12-28: Páruje se podle výšek i při stejném počtu zón; jen posunutá hranice drží dál své pořadí. |
| R1208-8 | nízký | A | Ovládání výkresu obkladu VO1 / VO2 ještě nemá: výběr hranice zóny a křížku počátku do panelu výběru, klikatelnou dočasnou kótu (teď jen text), sbalení panelu (⟩) a posuvnou hranu panelu; zámek nástroje zůstane i po Esc (`ElevationProps.tsx`, `region-overlay.ts › tempDim`). *(kontrola ovládání výkresu obkladu)* 2026-12-27: Dočasné kóty s číslem má výkres od RK4. Zbytek mění ovládání, čeká na rozhodnutí uživatele. |
| R1207-15 | nízký | A | Id části líce je pořadí zleva a zdola (`covering/tile-parts.ts › partId`, `r0z1p<k>`); přidání, posun nebo smazání otvoru či plochy může vlastní posun části přesunout na jinou část nebo ho nechat viset (pak platí posun líce). Stabilní identita části (např. podle sousedního otvoru) až na pokyn. *(kontrola doplnění 2)* |
| R2812-1 | vyřešeno | A | ~~Místnost pod bouranou střechou: světlá výška, objem a povrchy šikmin s ní počítají, nový podhled už ne (`wall-roof/underside.ts` nefiltruje stav střechy).~~ 2026-12-28: Střecha k místnosti patří stavem jako stěny (nová místnost bouranou nevidí, stávající a bouraná nevidí novou). Zkušební podkroví 5 × 6 m, vše nové, střecha bouraná: plocha 29,76 → 30,00 m², objem 67,5 → 78,0 m³, stěny 37,9 → 57,2 m², šikminy 22,4 → 0 m² (`wall-roof/room-faces.ts`). |
| R2812-2 | vyřešeno | A | ~~Nová skříň pod bouranou střechou se jí dál zkosí (`cabinet/slope.ts` bere všechny střechy budovy bez ohledu na stav); u místnosti opraveno v R2812-1. *(oprava R2812-1)*~~ 2026-12-28: Skříň vidí jen střechy, které k ní patří stavem jako k místnosti (nová nevidí bouranou, stávající nevidí novou; `wall-roof/room-faces.ts` `roofsFor`). |

## Kóty

| ID | Dopad | Kat. | Co a kde |
|---|---|---|---|
| 28-3 | nízký | B | „Zamčeno“ znamená u kót dvě věci: omezení modelu (půdorys) a jen ochranu před úpravou (výškové kóty, řez) (`constraints/locks.ts`). |
| 29-1 | vyřešeno | A | ~~Zadání hodnoty kóty nevěří výsledku – když žádný pokus hodnotu nedá, uloží se nepřesná bez hlášky (`commands/dimension/set-value.ts`).~~ 2026-12-27: Hodnota, na kterou posun nedosáhne, se odmítne s hláškou. |
| 29-2 | nízký | D | Číslem kóty v řezu jde posunout jen trám, stěna a deska ne (`commands/section-dim/set-value.ts`). 2026-12-28: Není drobnost, ale nová funkce (STAV-rozhrani, R8). |
| 30-2 | nízký | D | Pod názvem „výšková kóta“ (`levelDimIds`) se skrývají čtyři různé záznamy (`commands/level-dim/level-dim.ts`). |
| K7-5 ([stav](STAV-schranka-koty.md)) | vyřešeno | A | ~~„Okótovat celou stěnu“ nejde na stěnu spojenou v přímce s další (konec není kolmý líc).~~ 2026-12-28: Kde stěna v přímce pokračuje další, kótuje se k jejich spoji. |
| K7-6 ([stav](STAV-schranka-koty.md)) | nízký | A | Úhlová kóta ke stěně může po sloučení ukázat vedlejší úhel (potvrzeno 2026-12-28, 116,6° → 63,4°). Program na to upozorní hláškou; aby kóta stranu držela, potřebuje nový údaj v souboru (kvadrant). |
| NJ-2 | vyřešeno | A | ~~Sloučení dvou stěn kreslených proti sobě přehodí u podhledu stranu ukončení ref ↔ opp (`ceiling/wall-refs.ts`).~~ 2026-12-28: Ukončení zůstane na svém líci; projevilo se jen u příčky vybíhající do místnosti, kterou podhled vidí z obou stran. Drží i volba, kterou má druhá stěna na opačném líci. |

## Řezy a okno řezu

| ID | Dopad | Kat. | Co a kde |
|---|---|---|---|
| R1222-1 ([stav](STAV-rezy.md)) | vyřešeno | A | ~~Rámeček v řezu nevybere kóty, popisy ani 2D kresbu (kóty 12) (`interaction/section/select/pick.ts`).~~ 2026-12-27: Rámeček i Ctrl+A berou kóty, popisy a kresbu řezu; neviditelné prvky už nevyberou (`section/annotation-box.ts`). |
| R1222-2 | vyřešeno | B | ~~Zoom ve spodní liště řídí i u aktivního řezu půdorys (`ui/bottom/groups.tsx`).~~ 2026-12-27: Zoom i procento patří aktivnímu oknu, Oknem jde i v řezu. |
| 31-2 | odloženo | C | Po každém příkazu i náhledu se počítá obálka celé budovy kvůli automatickým pohledům (`commands/section/auto.ts`). 2026-12-28: Změřeno: 0,1 ms (dům), 1 ms (468 prvků) na příkaz; nemá smysl. |
| K3-1 ([stav](STAV-vykon.md)) | vyřešeno | C | ~~Okno řezu se kreslí při každém oznámení „stav“, i když se ho změna netýká (asi 5 ms).~~ 2026-12-28: Neaktivní okno řezu se kreslí, jen když se ho změna týká. |
| K5-5 ([stav](STAV-registr-druhu.md)) | vyřešeno | B | ~~Anotace okna řezu (výšková kóta, kóta, popis skladby) mají `viewHide: 'never'` – v řezu nejdou skrýt.~~ 2026-12-28: Skryjí je příkazy i rozhraní, natrvalo (R8). |

## Pohledy, styly, grafika, šrafy

| ID | Dopad | Kat. | Co a kde |
|---|---|---|---|
| R1209-1 | vyřešeno | B | ~~Čáry schodiště a zábradlí v půdorysu mají vlastní významy s číselným perem, takže pero pohledu z pravidla grafiky nebo z místní úpravy kategorie (`effect.projectionPen`) na ně nepůsobí (u stěn ano) a migrace 83 → 84 ho z těchto míst nepřenáší (`style/migrate-v83.ts`). *(kontrola tenkých čar schodiště)*~~ 2026-12-28: Pero pohledu z vyššího patra (styl, pravidlo, úprava pohledu, přepis prvku) přebije pero významu čáry i u schodiště a zábradlí (`ownPen` ve `style/items/meanings.ts`); na stejném patře platí význam, takže tovární kresba zůstává tenká a migrace se nemění. |
| R1209-2 | nízký | D | Migrace 83 → 84: vlastní pero kategorie jen u zábradlí (nebo jen u schodiště) nechá na peru pohledu obojí; ručně nastavené pero řezu schodiště se na sloupek v řezu nepřenese (`style/migrate-v83.ts`). V programu tyto hodnoty nejdou nastavit z rozhraní. *(kontrola tenkých čar schodiště)* |
| NZ5-1 | vyřešeno | B | ~~Půdorys schodiště do U v měřítku 1 : 100: u druhého ramene leží čísla stupňů na stejné straně výstupní čáry jako popis n × h × b a překrývají ho (ukázky `schodiste-u`, `schodiste-u-znacka`; v 1 : 50 se vejdou) – čísla kreslit na opačné straně, než je popis (`stair/plan-labels.ts`). Bylo tak i před NZ5. *(prohlídka náhledu NZ5)*~~ 2026-12-28: Číslo přímého stupně leží na opačné straně výstupní čáry než popis ramene. |
| SP4-1 | odloženo | V | Dialog Převzít nastavení počítá přesný náhled synchronně při každém zaškrtnutí (dva běhy `applyStandards`, kontrola celistvosti a počty použití přes všechny prvky); u velkého projektu se může zadrhávat – zpozdit, nebo kontrolu celistvosti nechat až na potvrzení (`ui/standards/StandardsDialog.tsx`, `standards/preview.ts`). 2026-12-27: Změřeno: ukázkový dům = 50 ms na zaškrtnutí; zatím nemá smysl. |
| 35-3 | odloženo | C | `resolveGraphics` při každém volání vytváří objekty efektu a „proč“ – volá se pro každý prvek (`style/graphics.ts`). 2026-12-28: Změřeno: 0,02 ms na volání, 4 % kresby půdorysu a 2 % řezu; nemá smysl. |
| RD-43z | nízký | C | 3D pohled domu na výkrese se na vytíženém počítači počítá 1,1–1,7 s (řez domem, podkroví bez střechy, režim Materiály; `tools/mereni-skrytych-car.mjs`), na webu mimo hlavní vlákno. Čas je rozprostřený: barevné plochy 27–40 %, nejbližší plochy vedle čar 20–27 %, tabulka trojúhelníků a mřížka 12–25 %. Pomohlo by: pamatovat si trojúhelníky a hrany těles mezi překresleními (mění se jen dotčené), plochy počítat v hrubším obraze a zjemnit jen u hranic, pohledy listu počítat ve více vláknech. |
| 36-1 | nízký | D | Role primitiva je volný český text a kód se podle něj rozhoduje (`drawing/primitives.ts`, viz 54-3). |
| 37-1 | vyřešeno | A | ~~Odsazení oblouku o víc než poloměr dá záporný poloměr a oblouk se překlopí bez hlášky (`geometry/path.ts`).~~ 2026-12-27: Oblouková stěna se přes střed neodsadí, 2D kresba to hlídala už dřív. |
| 37-2 | vyřešeno | A | ~~Neplatná knihovna šraf vyhodí výjimku při načtení modulu – před bezpečným režimem (`hatch/registry.ts`).~~ 2026-12-27: Už neplatí: knihovna je součást programu a neplatnou zastaví `hatch.test.ts` v CI. |
| K3-3 ([stav](STAV-vykon.md)) | nízký | B | `Store` v `draw-cache/cache.ts` a `ModelLru` v `memo/` dělají totéž – dvě cesty. |

## Přichytávání a 2D kresba

| ID | Dopad | Kat. | Co a kde |
|---|---|---|---|
| 38-2 | vyřešeno | A | ~~Barva 2D čáry a šrafy je ve schématu jen „řetězec“ (jako 13-2) (`commands/draft/draft.ts`).~~ 2026-12-27: Schéma bere jen #rrggbb. |

## Elektro

| ID | Dopad | Kat. | Co a kde |
|---|---|---|---|
| 39-2 | vyřešeno | D | ~~Úprava vlastností elektro prvku jde přes `Record<string, unknown>` a přetypování (`commands/electro/element.ts`).~~ 2026-12-29: Vlastnosti se skládají s kontrolou typu, bez přetypování; chování beze změny. |

## Výkazy

| ID | Dopad | Kat. | Co a kde |
|---|---|---|---|
| 40-1 | vyřešeno | A | ~~Export CSV nechrání texty začínající `=`, `+`, `-`, `@` – Excel je vyhodnotí jako vzorec (`schedule/csv.ts`).~~ 2026-12-27: Text ve tvaru vzorce dostane apostrof. |
| 40-3 | nízký | B | Výkaz zábradlí a výpis elektro prvků chybí (`schedule/types.ts`); střechy, schodiště a legenda elektro už jsou. Je to nový zdroj výkazu = funkce, ne oprava (28. 12. 2026). |

## Dotazy a AI

| ID | Dopad | Kat. | Co a kde |
|---|---|---|---|
| 43-1 | nízký | D | Testovací klient AI předává kopii parametrů přes JSON – žádný test nespustí příkaz s živým objektem (`testing/ai-client.ts`, viz 01-3). |
| 44-2 | nízký | B | Jádro exportuje všechno včetně pomocníků „jen pro příkazy“ (`putElements`…) (`index.ts`). |

## Atyp A3c (kontrola rozdílu 2026-12-17)

| ID | Dopad | Kat. | Co a kde |
|---|---|---|---|
| A3c-1 | ~~střední~~ | A | **Opraveno 2026-12-17**: 3D (`view3d/cabinet-solids.ts`) předává model do `cabinetFacts` – grafika podle materiálu vidí materiály stylu čela. |
| A3c-2 | ~~nízký~~ | A | **Opraveno 2026-12-17**: celistvost i `checkStyleFits` procházejí `styleId` i v těle typu skříně (`integrity/check-types.ts`, `commands/cabinet/front-style-fields.ts`). |
| A3c-3 | ~~nízký~~ | A | **Opraveno 2026-12-17** (`cabinet/clip-solid.ts`, test `atyp-a3c-sikmina.test.ts`): Pokosové vlysy (`cabinet/front-style-solids.ts`) se pod šikminou střechy neořezávají (`cut: false`, jako dílec z obrysu E4e 9) – pokosový rám pod šikminou přečnívá oproti tupému. |
| R7-1 | ~~nízký~~ | B | **Neplatí 2026-12-27 (starý panel skříně zanikl s novým menu):** Panel skříně R7 A (`ui/cabinet-panel/CabinetPanel.tsx`, `summary.ts`): 8 souhrnů skupin, obrázek a `currentLeaf` počítají přihrádky (`laidSpaces`) zvlášť – asi 10× na překreslení; u velkých skříní spočítat jednou a předat. |
| R7-2 | ~~nízký~~ | B | **Neplatí 2026-12-27 (krokovač zanikl se starým panelem; přihrádky se dělí v kresbě a rychlým skládáním):** Panel skříně R7 A: krokovač „Přihrádek vedle sebe“ mění počet jen u stejných přihrádek (sloučení + nové dělení); různé přihrádky se upravují v kresbě. Chybí příkaz jádra „přidat / ubrat sloupec“ se zachováním obsahu. |
| Z3-1 | ~~nízký~~ | B | **Opraveno 2026-12-27 (`itemType.delete` uklidí i kresbu značky, celistvost ztracený typ hlásí):** Značky 2D Z3 (kontrola rozdílu 2026-12-21): blok itemSymbol po itemType.delete zůstane s neplatným typeId (bez úklidu, model.integrity ho nezná); otevření Editoru 2D založí blok mimo Zahodit. |
| P3-1 | vyřešeno | D | ~~Popisky oken a dveří (kontrola rozdílu 2026-12-22): počet u typu a `visible` v `label.list` (`label/usage.ts` `openingLabelShown`) neberou v úvahu skrytí jednoho prvku v pohledu, jeho přepis ani okno nad rovinou řezu.~~ 2026-12-28: Kresba i počty popisek se ptají na stejném místě (`view/shown-openings.ts`): okno skryté v pohledu, na skryté stěně nebo nad rovinou řezu se u typu popisky počítá jako skryté a `label.list` u něj vrací `visible: false`. |
| P5-2 | vyřešeno | B | ~~Popisky v řezech: oblouková stěna, kterou rovina řezu protne dvakrát, dostane jen jednu značku (`section-label/stands.ts` `tallest`).~~ 2026-12-28: Oblouková stěna má značku u každého místa řezu; ruční posun platí pro obě stejně (uložený je u stěny). |
| R1224-1 | vyřešeno | A | ~~Dům s odskokem (po revizi 24. 12.): přesahuje-li mírnější střecha nad strmější, vrstvy se v malém klínu prostupují v kresbě řezu a 3D. Výkaz podle čtení kódu dvojí množství nemá: počítá plochy krytiny rovin (nad sebou jsou tam opravdu dvě) a objem vrstev střech nevykazuje. Prostup neměřen, odhad 0,5 × 0,65 m v půdorysu.~~ 2026-12-28: Přesah mírnější roviny končí v každé vrstvě na horním líci krytiny strmější roviny (`roof/solids.ts` `landing`). Změřený prostup vrstev u sklonů 30° a 45° s přesahem 500: 102 l → 0; 40° a 45°: 202 l → 0. Výkaz se nemění. |
| R1224-3 | nízký | C | Test nabídky kóty v Editoru 2D (`apps/web/e2e/editor-2d.spec.ts`) prošel v CI 24. 12. až napodruhé; příčina nezjištěna. Prověřeno 28. 12.: 30× po sobě prošel, příčina neznámá. |
| R2812-4 | vyřešeno | A | ~~Dům s odskokem, kde se roviny nad přesahem neprotnou (strmější vedle mírnější, nebo skoro stejné sklony): přesah leží nad sousední střechou níž, než je tloušťka její skladby, a vrstvy se prostupují dál (změřeno: 45° a 30° s přesahem 500 mm 33 l, s přesahem 1000 mm 171 l; 44° a 45° 15 l). Není tu čára, na kterou by přesah dosedl; rozhodnout, jestli ho oříznout zdola, nebo posunout okap. *(oprava R1224-1)*~~ 2026-12-28: Okap zůstává, přesah se ořízne zdola o krytinu sousední roviny (`roof/overlap-cut.ts`); kde by zbyl klín tenčí než krytina, skončí. Prostup 33, 171, 15 a 18 l → 0. Zbývá R2812-7. |
| R2812-7 | vyřešeno | A | ~~Dům s odskokem, přesah oříznutý o nižší krytinu (R2812-4): podbití, závětrná lišta, okapové prkno a žlab jdou v řezu a 3D dál po celém přesahu, i kde skladba skončila nebo se zvedla; půdorys kreslí celý přesah. *(oprava R2812-4, kontrola rozdílu 28. 12.)*~~ 2026-12-29: Podbití, lišta, prkno a žlab končí s přesahem v půdorysu, řezu, 3D, IFC i výkazu (`roof/overlap-zones.ts`); co by leželo v sousední krytině, se zkrátí zdola. Doplněn i ořez vrstev při stejných sklonech. |
| V2-1 | vyřešeno | A | ~~Dům s odskokem, společná zadní rovina obou střech (zkouška vydání 2, bylo i ve vydání 1): přesah štítu vyšší střechy se u hřebene nižší střechy klínem prostupuje s její skladbou (posledních ~0,5 m, nejvýš 220 mm v izolaci); `gablesOver` tenhle úsek vynechá, protože rovina pokračuje za přesah. Vidět jen v řezu vedeným tím pruhem.~~ 2026-12-29: Přesah společné zadní roviny se u hřebene nižší střechy ořízne a za hřebenem naváže pokosem (`roof/overlap-cut.ts`); výkaz a půdorys odečtou jen pruh, který skončil. |
| V2-2 | vyřešeno | A | ~~Dva odskoky za sebou, prostřední díl užší než přesah střechy (zkouška vydání 2, bylo i ve vydání 1): přesah vyšší střechy se neořízne o třetí, nejnižší střechu a prostupuje se s ní (až 231 mm).~~ 2026-12-29: Přesah se ořízne i o třetí střechu za úzkým dílem, ať je strmější, nebo mírnější. |
| R1225-1 | ~~střední~~ | A | **Opraveno 2026-12-25** (`18821fa09` a zbytek v etapě Z3, test `footing/buried.test.ts`): Základové pasy pod stěnami, které leží přes sebe: `wall.rectangle` přes stávající stěny ukázky `zaklady` a `foundation.createUnderWalls` (bottom −1300, `strip-600-blocks`) založily pasy bez tvaru a příkaz prošel. Export IFC nepadal, takový pas vynechal se špatným důvodem („nemá tvar, chybí stěna“). Dnes pas bez tvaru nezaloží ani `footing.create`, okno řekne důvod předem a bouraný základ novému beton nebere. |
| UK-1 | vyřešeno | C | ~~Nabídka Soubor s více posledními projekty je v nižším okně (1117 × 791, 9 projektů) delší než stránka: objeví se posuvník celé stránky a obsah uhne o 10 px. Je i bez přepínače `zalohy` (`styles/priorities.css` `.settings-list`); omezit výšku nabídky na okno a posouvat uvnitř.~~ 2026-12-28: Nabídka končí na okraji okna a posouvá se uvnitř. |
| Z4-1 | vyřešeno | A | ~~Předstěna (kontrola rozdílu 2026-12-28): zadá-li příkaz kraje přes okno s nízkým parapetem, ostění za předstěnou se do výkazu počítá celé (`covering/surfaces.ts` `jambSurfaces`) a polička o okně neví. Myší to nevznikne, předstěna se oknu vyhne.~~ 2026-12-29: Příkaz kraje i výšku přes otvor odmítne a řekne, kde otvor je. Okno vložené za předstěnu později má ostění jen nad ní, i s obloukem nebo šikminou. |
| Z4-2 | vyřešeno | B | ~~Předstěna: *Přehodit stranu* na ní nic nezmění (`wall-front/follow.ts` ji hned usadí zpátky) a neřekne proč; v historii zůstane prázdný krok Zpět.~~ 2026-12-29: Přehození strany i jinou referenční čáru předstěna odmítne s důvodem, bez kroku Zpět. |
