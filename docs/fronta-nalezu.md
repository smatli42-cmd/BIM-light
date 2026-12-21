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
| 01-7 | střední | C | `preview` spouští při každém pohybu myši celý řetěz deseti navázaných přepočtů nad celým modelem (`commands/editor.ts`). *(podezření)* |
| 01-8 | střední | C | `putElements` a ostatní `put*` kopírují celý záznam po každém prvku – vložení k prvků stojí n × k kopií (`model/update.ts`). |
| 01-11 | střední | B | Uloženým vztahem je jen napojení stěn; otvor–hostitel, vršek na desce, trám–stěna a další jsou jen pole s id (`relation/types.ts`). |
| 01-19 | nízký | A | Příkaz, který nic nezmění (např. `wall.moveEndpoint` na totéž místo), přidá prázdný krok Zpět a smaže Znovu – `Editor.execute` zapíše krok vždy (`commands/editor.ts`); test `commands/history-limits.test.ts` (`it.fails`). |
| 01-4 | nízký | A | `lockViolations` kontroluje celý výsledný model, ne rozdíl – jedna dřív porušená zamčená kóta zablokuje všechny další příkazy (`commands/editor.ts`). |
| 01-5 | nízký | A | `follow()` v `execute` běží mimo `try` – `CommandFailure` z navázaného přepočtu vyletí jako výjimka místo odmítnutí (`commands/editor.ts`). *(podezření)* |
| 01-6 | nízký | D | `commit` přidá krok Zpět i pro příkaz, který model nezměnil – prázdné kroky Zpět (`commands/editor.ts`). |
| 01-9 | nízký | A | Kontrola `additionalProperties` najde i zděděné vlastnosti objektu (`constructor`, `__proto__`) a pustí je do parametrů (`commands/schema.ts`). |
| 01-12 | nízký | A | Vložení nebo smazání podlaží přečísluje vršky „podlaží + N“ jen stěnám a místnostem, schodiště vynechá – má brát `heightBound` z registru (`model/storey-stack.ts`). |
| 01-13 | nízký | D | Nový projekt se skládá přes ruční `Omit` a `as unknown as Model` – nové pole modelu se může zapomenout bez chyby překladu (`model/create.ts`). |
| 01-14 | nízký | D | Přejmenování podlaží přejmenuje i uložená okna pohledu, komentář tvrdí opak (`model/storey-names.ts`). |
| 06-2 | nízký | A | Řez se maže dvěma cestami s různou kaskádou: `selection.delete` nechá výškové kóty, kóty a kresbu řezu, `section.delete` je smaže (`commands/edit/delete.ts`). |
| 06-3 | nízký | A | Smazání stěny nebo desky nechá délkové kóty v řezu s odkazem na neexistující prvek (`rules/delete.ts`). |
| 06-6 | nízký | D | Kopie podlaží jde oklikou o 10 km stranou a zpět – sčítání 1e7 mění souřadnice o zaokrouhlení (`commands/project/storey-duplicate.ts`). |
| K4-1 ([stav](STAV-zpet-znovu.md)) | nízký | A | Ostatní dialogy (Editor typů, Nastavení podlaží, krovu…) nemají hranici Zpět – Ctrl+Z v nich jde do celé historie. |
| R1204-8 | nízký | C | Pojistka proti nečíslu (`nonFiniteChange`) běží i v náhledu při pohybu myši a projde všechny záznamy změněných částí podle identity – u velkého modelu O(počet prvků) na náhled (`commands/editor.ts`, `model/non-finite.ts`). *(kontrola kola 9)* |

## Ukládání, migrace a start

| ID | Dopad | Kat. | Co a kde |
|---|---|---|---|
| 02-4 | střední | C | `listVersions` načte při každém průběžném uložení všechny verze i s celým textem (`platform/archive-idb.ts`). |
| 03-1 (zbytek) | nízký | D | Vzory starých verzí (`persistence/vzory/`, kolo 9) jsou jen místnost ze 4 stěn ve verzích 1, 13, 16, 34, 37, 62; chybí bohatá ukázka (`dum`, desky, střechy, elektro) a vzor při každé změně schématu (`tools/vzory/make-sample.mjs`). |
| 03-2 | střední | B | Migrace projektu 30 → 35 mění nastavení zobrazení, ale číslo verze balíčku zobrazení nezvedají (`persistence/migrations.ts`, `style/package.ts`). Ztrátu dat při „nahradit“ opravilo kolo 9 (35-1); zbývá: kombinace vrstev ze starého balíčku nemají stavy vrstev Elektro – po importu jsou elektro vrstvy ve Studii vidět. |
| 02-7 | nízký | B | Záznamy projektů a odkazy na soubory z IndexedDB se čtou přetypováním bez kontroly tvaru (základ 35a) (`platform/archive-idb.ts`). |
| 02-8 | nízký | A | Spojení s IndexedDB se drží napořád; když ho prohlížeč zavře, další zápisy selžou (`platform/idb.ts`). *(podezření)* |
| 02-9 | nízký | A | `deleteByIndex` nemá `onabort` a `removeProject` jsou tři transakce – při chybě zůstane půl smazaný projekt (`platform/idb.ts`). |
| 02-10 | nízký | A | Počítadlo nedokončených startů je společné pro všechny záložky – obnova tří záložek spustí bezpečný režim (`platform/safe-start.ts`). *(podezření)* |
| 02-11 | nízký | A | Původní text souboru před migrací se uklízí jako průběžné verze a po 19 změnách zmizí, sekce 17a chce ponechat (`project-archive.ts`). |
| 02-12 | nízký | D | Klíče projektů a nastavení se liší jen předponou `bim-light.project` bez oddělovače (`platform/stored.ts`). |
| 03-4 | nízký | A | Migrace 62 → 63 a 64 → 65 hledají materiály podle názvu – po přejmenování materiálu uživatelem selžou (`slab-roof/library.ts`, `roof-overhang/library.ts`). |
| 03-5 | nízký | D | Migrace nemají jednotné umístění ani názvy (17 kroků v běžných souborech) (`persistence/migrations.ts`). |
| 03-6 | nízký | D | Pět kroků migrací (49, 51, vikýř…) nemá test, který by je jmenoval. *(podezření)* |
| 05-5 | nízký | A | Hranice chyb nabízí jen „Zkusit znovu“ – když spadne horní lišta, k záchrannému stažení se myší nejde dostat (`ui/guard/Guard.tsx`). |
| 05-6 | nízký | D | Testovací `window.__bim` (i `run`) se instaluje i v nasazené aplikaci (`app/test-hook.ts`). |
| R1204-7 | nízký | A | Kopie souboru se pozná jen podle názvu: soubor přejmenovaný na disku se otevře jako kopie (nové id), řada verzí a nabídka obnovy se rozdělí; nic se neztratí, hláška to řekne; bez testu na přejmenování (`persistence/project-copy.ts`). *(kontrola kola 9)* |

## Sezení aplikace

| ID | Dopad | Kat. | Co a kde |
|---|---|---|---|
| 04-4 | nízký | B | Pouhé prohlížení zapisuje do modelu: otevření podlaží spustí `view.create`, přepnutí sady `view.setStyle` – kroky Zpět navíc (`session/sets.ts`). |
| 04-5 | nízký | D | Hláška „Změněno ve všech N instancích“ pozná nový krok podle délky historie – po limitu 200 kroků zmizí (`session/group-watch.ts`). |
| 04-6 | nízký | D | Po Zpět nebo smazání typu se opraví jen zapamatovaný typ stěny a desky, ostatní výchozí typy mohou mířit na neexistující typ (`session/slab-defaults.ts`). |

## Přesun, kopie, schránka

| ID | Dopad | Kat. | Co a kde |
|---|---|---|---|
| 07-3 | nízký | D | `mapOpenings` páruje otvory originálu a kopie stěny podle pořadí, ne podle původu (`transform/movers-build.ts`). *(podezření)* |
| 07-5 | nízký | A | `boundsOf` volá `Math.min(...xs)` nad všemi body – nad ~100 000 hodnot spadne (`selection/box.ts`). *(podezření)* |
| 07-6 | nízký | D | Přesun a kopie nemají testy pro otvor v desce, elektro, místnost a další druhy (`transform/*.test.ts`). *(podezření)* |
| R1208-3 | nízký | C | Každé Ctrl+C (i Ctrl+D v témže projektu) synchronně balí výběr pro kopii mezi projekty (`clipboard.pack`: uzávěr přes kontrolu celistvosti, převod na text) – u velkého výběru zdrží stisk klávesy; šlo by balit až při přepnutí karty nebo na pozadí (`apps/web/src/interaction/keyboard.ts › copyKey`). *(kontrola kopie mezi projekty)* |
| R1208-4 | nízký | D | Nečitelná sdílená schránka (jiná verze, poškozená) se při Ctrl+V tiše přeskočí a vloží se vlastní starší výběr bez hlášky (`clip-share.ts › pullShared`). *(kontrola kopie mezi projekty)* |
| R1208-5 | nízký | D | Most naživo: `LivePages.closeAll()` se nevolá – při konci mostu stránka pozná odpojení jen z ukončení procesu, ne řízeným zavřením (kód 1001); funguje, ale bez důvodu v hlášce (`packages/mcp/src/main.ts`). *(kontrola most naživo M1)* |
| R1208-6 | nízký | D | Most naživo M2: obalení `console.error` pro `app_state › errors` zůstane po odpojení mostu natrvalo (zapisuje se jen během připojení, funguje); šlo by vracet původní funkci při odpojení (`apps/web/src/ai/live/live-errors.ts › install`). *(kontrola most naživo M2)* |
| K7-2 ([stav](STAV-schranka-koty.md)) | nízký | A | Seříznutí trámu střechou se při kopii na jiné podlaží zruší. |
| K7-3 ([stav](STAV-schranka-koty.md)) | nízký | A | `storey.duplicate` dá kopii místnosti číslo zdrojového podlaží („1.02“ ve 2.NP). |

## Skupiny

| ID | Dopad | Kat. | Co a kde |
|---|---|---|---|
| 08-2 | střední | A | Zbytek: přenos změny skupiny maže a znovu kopíruje prvky ostatních instancí (nová id, GlobalId, ztráta kót a značek); hláška už hotová, zachování id čeká na rozhodnutí (`group/follow.ts`). |
| 08-3 | střední | C | `followGroups` běží i při každém náhledu tažení – každý pohyb myši znovu zkopíruje obsah všech instancí (`group/follow.ts`). *(podezření)* |
| R1204-6 | nízký | D | `followRailings` při přenosu skupin běží bez `notes` – zaniklé zábradlí se neohlásí, na rozdíl od kót a značek (`group/follow.ts:180`). *(kontrola kola 8)* |
| 08-4 | nízký | A | Změní-li příkaz dvě propojené instance naráz, vyhraje první a změna druhé se tiše přepíše (`group/follow.ts`). *(podezření)* |
| 08-5 | nízký | D | Kopie skupiny na podlaží má stejnou okliku o 10 km jako `storey.duplicate` – kód dvakrát (`group/storeys.ts`, viz 06-6). |
| 08-6 | nízký | D | `group.create` s 2D kresbou nebo zábradlím skončí hláškou „Prvek neexistuje“ – `memberKind` je nezná (`group/copy.ts`, `group/members.ts`). |

## Stěny a napojení

| ID | Dopad | Kat. | Co a kde |
|---|---|---|---|
| R1204-2 | střední | A | `OPENING_SCHEMA` ve `wall.paste` kontroluje jen offset, width, height, sill a nemá `additionalProperties: false` – otvor bez `kind` / `profile` / `side` nebo s cizím typem výplně a značkou generátoru projde do modelu (`commands/wall/paste.ts:18`). *(kontrola kola 8)* |
| 10-1 | střední | C | `connectionsOf` pokaždé projde všechny vztahy modelu; volá se z 30 míst ve smyčkách (`wall/queries.ts`). |
| 10-2 | střední | C | `connectionAt` při každém volání počítá geometrii všech stěn podlaží včetně napojení (`wall/auto-connect.ts`). |
| 12-1 | střední | C | `slabWallCuts` počítá řezy všech dvojic stěna × deska a drží je podle objektu `Model` (`junction/slab-wall.ts`). *(podezření)* |
| R1204-4 | nízký | A | Obrys stěny ve `wall.paste` projde se dvěma body (plocha 0) i sám se protínající; kontroluje se jen počet `bulges` (`commands/wall/paste.ts:33`, `:71`). *(kontrola kola 8)* |
| 09-4 | nízký | A | `wall.fromDraft` s `deleteDraft` smaže 2D čáru bez kontroly zámku a bez úklidu kót na ni (`commands/wall/outline-convert.ts`). |
| 09-5 | nízký | A | `wall.connect` uloží napojení bez kontroly, že konec už napojený není a že se stěny stýkají (`commands/wall/connect.ts`). |
| 09-6 | nízký | D | `wall.setThickness` při každé tloušťce založí nový typ stěny bez původu; staré nepoužité typy zůstávají (`commands/wall/thickness.ts`). |
| 10-3 | nízký | A | Chybějící stěna nebo typ vyhodí obyčejnou výjimku místo odmítnutí příkazu (`wall/queries.ts`, `wall/propagate.ts`). |
| 11-1 | nízký | A | „Použití typu stěny“ nezná typy vikýře – `wallType.purgeUnused` smaže typ, na který vikýř odkazuje (`commands/wall-type/edit.ts`). |
| 11-2 | nízký | C | Mezipaměť spodku a vršku stěn vůči deskám je klíčovaná celým `Model` – každý příkaz i náhled ji zahodí (`wall-height/base-slab.ts`). *(podezření)* |
| 11-3 | nízký | D | `wallType.setProperties` a `setMark` zapisují typ mimo společnou `putValidType` (`commands/wall-type/properties.ts`). |
| 12-2 | nízký | C | Tři mezipaměti napojení jsou globální proměnné modulu společné všem editorům a drží staré stěny (`junction/wall.ts`, `solve.ts`, `absent.ts`). |
| 12-3 | nízký | A | Kříž dvou stěn se řeší jen v prvním průsečíku – oblouk protínající stěnu dvakrát se napojí jen jednou (`junction/solve.ts`). |
| K8-2 ([stav](STAV-chyby-prikazu.md)) | nízký | D | Neověřeno testem: zrcadlení stěny s nahrazením a elektro (39-1), zrcadlení desky s body na ose (25-1), rozdělení obloukové stěny s kótou po oblouku (09-3). |

## Materiály a skladby

| ID | Dopad | Kat. | Co a kde |
|---|---|---|---|
| 13-3 | nízký | C | Náhled priorit spojování staví pro každé vykreslení celý malý projekt s editorem (`join-priority/preview.ts`). *(podezření)* |
| 13-4 | nízký | A | Výběr materiálu přes „…“ si pamatuje cíl (typ, vrstvu) z doby otevření; smaže-li se cíl nebo vrátí Zpět během výběru, Použít skončí chybou příkazu (nic se nepoškodí) (`apps/web/src/session/material-pick.ts`). |

## Otvory, okna a dveře

| ID | Dopad | Kat. | Co a kde |
|---|---|---|---|
| 15-1 | střední | B | Okna a dveře stojí mimo systém materiálů: barva rámu napevno, materiál jen text (`window/solids.ts`, `window/types.ts`). |
| 14-1 | nízký | C | `openingsOf` při každém volání filtruje a řadí všechny otvory modelu; volá se pro každou stěnu (`opening/geometry.ts`). |
| 15-2 | nízký | C | `tagOf` pro jedno okno projde všechny otvory a sestaví mapu označení – popisky stojí okna × otvory (`window/tags.ts`). |
| 16-2 | nízký | A | `windowType.setGrid` a druhý vstup typu okna mají ve schématu jen „objekt“ – neplatné `sizes` projdou (`commands/window/grid.ts`). |
| 16-3 | nízký | A | `windowType.copyGrid` zkopíruje rám a tvar bez kontroly `checkType` a přepočtu instancí (`commands/window/grid.ts`). |
| 16-4 | nízký | D | `windowType.update` nehlídá jedinečný název typu, `duplicate` dá podruhé stejné „… kopie“ (`commands/window/type.ts`). |

## Desky

| ID | Dopad | Kat. | Co a kde |
|---|---|---|---|
| 17-1 | nízký | B | Díra v desce existuje dvakrát: pole `holes` desky a samostatný otvor v desce (`slab/types.ts`, `slab-opening/types.ts`). |
| 17-2 | nízký | C | Kontrola křížení hran obrysu desky porovnává každou hranu s každou – u obloukových obrysů tisíce porovnání (`slab/geometry.ts`). |
| 17-3 | nízký | D | Typ desky nehlídá jedinečnou značku ani název (`commands/slab/type.ts`). |
| 18-3 | nízký | A | `slabOpening.create` s ručními `slabIds` nekontroluje, že otvor do desek zasahuje (`commands/slab-opening/create.ts`). |

## Střechy, krov, trámy, vikýř

| ID | Dopad | Kat. | Co a kde |
|---|---|---|---|
| 19-1 | střední | C | Geometrie střechy (kostra, roviny) nemá mezipaměť a volá se ze 42 míst (`roof/planes.ts`). |
| 21-1 | střední | C | Přepočet krovu vytvoří každý nezamčený trám znovu jako nový objekt, i když vyjde stejně (`roof-frame/generate.ts`). *(podezření)* |
| 23-1 | střední | C | Přepočet vikýře zapíše všechny nezamčené díly znovu, i když vyjdou stejně (`dormer/generate.ts`). *(podezření)* |
| 19-2 | nízký | A | Kopie střechy přebírá `generator` a `joinRoof` – kopie střechy vikýře tvrdí, že patří témuž vikýři (`commands/roof/edit.ts`). *(podezření)* |
| 19-3 | nízký | A | Na roviny a hrany střechy se odkazuje pořadovým číslem – úprava obrysu posune vazby vikýře a stropu (`commands/roof/outline.ts`). *(podezření)* |
| 19-4 | nízký | A | Použití typu střechy nezná typy vikýře – nepoužitý typ jde smazat, i když na něj vikýř odkazuje (`roof/queries.ts`). |
| 20-1 | nízký | C | Tři mezipaměti ořezu stěn střechou jsou klíčované celým `Model` (`wall-roof/attach.ts`, `underside.ts`). |
| 20-2 | nízký | A | Výchozí materiál podbití se hledá podle názvu „Dřevo“ – po přejmenování příkaz selže (`commands/roof/overhang.ts`). |
| 21-2 | nízký | C | Trámy krovu a krov střechy se hledají průchodem všech prvků při každém volání (`roof-frame/generate.ts`). |
| 22-1 | nízký | B | Značky trámů mají typ čáry napevno `solid` místo funkce grafiky (`beam/draw.ts`, `beam/section-tags.ts`). |
| 22-2 | nízký | A | Použití typu trámu nezná typy z nastavení krovu u vypnutých částí – typ jde smazat (`beam/queries.ts`). |
| 23-2 | nízký | A | Za „ruční úpravu“ dílu vikýře se bere i hromadná změna, kterou uživatel na vikýři nedělal (`dormer/follow.ts`). *(podezření)* |
| 23-3 | nízký | D | Okno, které se do čela vikýře nevejde, se tiše vynechá bez hlášky (`commands/dormer/shared.ts`). |

## Schodiště a zábradlí

| ID | Dopad | Kat. | Co a kde |
|---|---|---|---|
| DS1b-1 | vyřešeno | A | ~~Dotyk od stěny filtruje stěny dřív, než se spojí hrana.~~ DS2 (2026-12-09): `only` v `slab/contact-edges.ts` omezuje jen stěnu, která vazbu zakládá; hrana nese i stěny za ní. |
| DS1b-2 | vyřešeno | A | ~~`splitDiverged` dělí jen hrany s jednou úsečkou.~~ DS2 (2026-12-09): `slab/edge-split.ts` dělí i obloukové hrany. |
| DS1a-1 | vyřešeno | A | ~~Kontrola celistvosti ověřuje u desky jen existenci stěn ve vazbách hran, ne `edgeSegmentCount(edges) === outline.length` ani že deska nemá zároveň `link` (místnost) a `edges`; poškozený soubor tiše přepočítá až `followEdges` (`integrity/check-elements.ts`).~~ DS1b (2026-12-09): `integrity/check-elements.ts` hlásí obojí (`malformed`). |
| R1204-1 | vyřešeno | A | ~~`followRailings` běží před `followSlabs`.~~ DS1a (2026-12-09): `followSlabs` běží před `followRailings` (`commands/follow.ts`). |
| S5a-1 | nízký | B | Stupně konzolového schodiště ve 3D nezasahují do stěny (vetknutí); řez by potřeboval odečíst schodiště od stěny a IFC otvor pro vetknutí – s detaily otvorů (`stair/solids-assembled.ts`, STAV-schodiste 61). |
| R1204-11 | nízký | C | Zabíhavé rameno se počítá při každém `stairGeometry` (pásmo vyrovnání zkouší rozšíření s průsečíky) bez mezipaměti – výběr a pohyb myši volají opakovaně; neměřeno (`stair/winders.ts`, `stair/geometry.ts`). *(kontrola S4a)* |
| 24-2 | nízký | A | Klíč otvoru ve stropě obsahuje pořadí mnohoúhelníku – po spojení otvorů se klíče posunou (`stair/opening.ts`). *(podezření)* |
| 25-2 | nízký | A | Změna podlaží zábradlí přepíše jen `storeyId`, úseky dál odkazují na schodiště a desky původního podlaží (`commands/railing/edit.ts`). *(podezření)* |
| K1a-2 | nízký | A | Zbytek po K1c: horní hrana **boční schodnice přímého ramene** (`sideStringerTop`) počítá sklon z průměru ramene; ostatní díly (i zabíhavé zóny – nášlapy, podstupnice, sloupky, schodnice, podhled) berou výšku a polohu stupně z kostry. |
| K1a-3 | nízký | B | Zbytek po K1c: připíchnutá hrana stupně (`steps`) se u zabíhavé zóny nepoužije (`stair/skeleton-flight.ts` › `buildFlight`); `division.walkline` a oprava délky ramene při 2h + `treadMin` > `stepMax` už hotové. *(kontrola K1a)* |
| K1c-1 | nízký | A | Přepnutí lomu (`setTurnKind`) ruší připíchnutí: `toWinders` zahodí `level` podesty a `risers` obou ramen, `toLanding` dá oběma ramenům `risers: null` – tiše, bez hlášky a bez testu (`stair/footprint-turn.ts`). *(kontrola K1c)* |
| K1c-2 | nízký | A | `stairTurns` bere zónu jen s výškou (`isRiserOnly`) jako rameno – směr z jejích dvou bodů nemá s ramenem nic společného; chybí test lomu u takové zóny (`stair/footprint-turn.ts`). *(kontrola K1c)* |
| K1c-3 | nízký | D | Schodiště z čáry se zabíhavými stupni: madlo a výplň jdou dál z osy + šířka / 2 (`railing/stair-side.ts` › `stairSidePath`), sloupky po okrajích ramene (`stair-posts.ts`) – dvě trasy pro totéž (dnes se kryjí, test chybí). *(kontrola K1c)* |
| K2-1 | střední | A | Dosavadní monolit (konstrukce `slab` bez skladby) měří tloušťku desky od čáry předních hran, ne od kořenů stupňů – v kořenu zbývá jen pár mm (`stair/solids.ts` › `runSolids`, `solids-winders.ts` › `winderMonolith`). Díl `body` skladby už měří od kořenů (Rozhodl Code 98); oprava dosavadního změní ukázky a IFC, proto zvlášť. *(K2)* |
| K3-1 | nízký | D | Ukázkový dům: schodiště má nástup i výstup u líce nosné zdi (přístup jen z boku) – po přestavbě mezi příčku a nosnou zeď (rozhodl Code 114) ověřit dispozici s uživatelem, případně posunout příčku (`samples/house-stair.ts`). |
| K4-1 | nízký | C | Monolit po oblouku: podhled se u každého stupně ořízne 10 mm pod stupnicí; je-li deska kolmo ke sklonu tlustší než výška stupně, podhled mezi stupni skočí (jen vzhled, `stair/solids-arc.ts`). *(K4a)* |
| K4-2 | nízký | D | Točité schodiště není v ukázkovém domě (`samples/house.ts`) – jen ve scénách `schodiste-tocite`, `schodiste-oblouk-rameno`; dům má schodiště na místě podle K3-1 (čeká na uživatele). *(K4a)* |
| K5a-1 | nízký | A | Kóty a výškové kóty schodiště odkazují na pořadí zóny stopy (hrana = zóna · 32 + k, `zone`): vložení nebo odebrání zóny uprostřed (`stair.setFootprint`) přečísluje další zóny a ruční / zamčené kóty tiše ukážou na jinou hranu nebo podestu; chráněné je jen přidání na konec (Rozhodl Code 140). Přečíslovat odkazy v příkazech stopy, nebo trvalé id zón (`stair/dim-edges.ts`, `stair/levels.ts`). *(kontrola K5a)* |
| K5a-2 | nízký | D | `pruneStairAnnotations` běží jen při změně `stairs`; změna typu, podlaží nebo desek, která zneplatní podestu, nechá výškovou kótu s prázdnou hodnotou (kreslí se „?“ / nic) – chybí test (`stair/follow.ts`). *(kontrola K5a)* |
| K5b-1 | nízký | A | Úprava značky (`planMark`) ukládá číslo stupně a pořadí ramene: po změně počtu stupňů nebo ramen se zlom tiše vrátí na výchozí a popis se může přilepit na jiné rameno; příkaz ani celistvost to nehlídá (`stair/draw.ts` › `planBreak`, `plan-labels.ts`). *(kontrola K5b)* |
| K5b-2 | nízký | D | `stair.details` při opakování založí další dva řezy (bez vazby na schodiště); po smazání schodiště detaily zůstanou – vazba detailu na schodiště, nebo tlačítko otevře existující (`commands/stair/details.ts`). *(kontrola K5b)* |
| K5b-3 | nízký | D | Výběr v řezu: přesný zásah má nově přednost před tolerancí (Rozhodl Code 154) – chybí samostatný test „blízký přední prvek × přesný zadní“; dnes hlídá jen test přes řezy domu (`section/pick.ts`). *(kontrola K5b)* |
| K5b-4 | nízký | D | E12: v podlaží nad se výška roviny řezu bere z pohledu podlaží nad (přenesená na podlaží nástupu), ne z pohledu podlaží nástupu – při různých výškách řezu pohledů je zlom jinde (`stair/draw-view.ts`). *(kontrola K5b)* |
| PS1209-1 | střední | B | Zabíhavé a točité rameno končící na podestě nedostane klín pod podestu – zub na podhledu tam zůstává (`solids-winders.ts`, `solids-arc.ts`, `parts/winder.ts`; rovná ramena opravena 2026-12-09, Rozhodl Code 167). *(kontrola opravy podesty)* |
| PS1209-2 | nízký | C | 3D hrany schodiště a zábradlí se počítají při každém sestavení scény bez mezipaměti a úhel hladkého lomu 20° je pevný (`stair/solid-edges.ts`, `view3d/stair-solids.ts`); výkonový test hlídá jen vřetenové schodiště. *(kontrola opravy 3D)* |

## Místnosti a povrchy

| ID | Dopad | Kat. | Co a kde |
|---|---|---|---|
| 26-1 | střední | C | Obrysy místností se hledají porovnáním každé hrany každé stěny s každou (`room/arrangement.ts`). |
| 26-2 | střední | C | `roomInfo` pro jednu místnost počítá geometrii všech místností podlaží a volá se v cyklech (`room/queries.ts`). |
| 26-3 | nízký | A | Kopie místnosti přebírá výjimky povrchů klíčované id stěn původní místnosti (`transform/movers-hosted.ts`). |
| 26-4 | nízký | B | Odkazová čára popisky místnosti má typ čáry napevno `solid` (`room/draw-leader.ts`). |
| 27-2 | nízký | C | Mezipaměti ploch povrchů a spárořezu jsou klíčované celým `Model` (`covering/surfaces.ts`, `tiles.ts`). |
| 27-3 | nízký | B | Náhradní barva povrchu bez materiálu je napevno `#d8d8d8` mimo funkci grafiky (`covering/color.ts`). |
| 27-4 | nízký | A | Výjimky povrchů pro stěnu zůstávají v místnosti i po smazání stěny (`covering/types.ts`, `rules/delete.ts`). |
| R1207-11 | nízký | D | Chybí testy posunu počátku na stropu (`flipV` v `room-elevation/origins.ts › toPlane`), u stěny navázané přes roh s `at` a nástroje `tileOrigin` v půdorysu mimo e2e. *(kontrola kroku B)* |
| R1207-12 | vyřešeno | C | ~~Najetí myší ve výkresu obkladu volá `elevationRegions` bez paměti.~~ Dělení ploch D1 (2026-12-08): díly a hranice z rozvržení v paměti po panelu a místnosti (`room-elevation/panel-parts.ts › panelLayout`), panely v paměti po modelu. |
| R1207-13 | nízký | A | `originUnder` vybírá část líce podle obálky, ne podle obrysu (`room-elevation/origins.ts`); u části ve tvaru L kolem plochy může klik „Posunout počátek“ trefit jinou část, než pod kterou je. *(doplnění 2)* |
| R1207-14 | nízký | A | Po `wall.split` obrys místnosti v místě řezu nemá vrchol, takže celý líc (zóny, plochy, spárořez) dál patří jedné části (`covering/faces.ts › classify`); plochy se proto přesouvají jen tam, kde líc opravdu leží (`covering/split-regions.ts`). *(kontrola kroku C)* |
| R1208-1 | nízký | A | Kontrola „omítka dvakrát“ bere krajní vrstvu každého výškového pásu stěny, ne jen pásu, kde zóna úpravy leží – omítka jen v jednom pásu (sokl) se ohlásí i pro zónu nad ním (`covering/finish-check.ts › outerLayers`). *(kontrola skladba × úprava)* |
| R1208-2 | nízký | A | Jádrová omítka se pozná podle kategorie Omítky; vrstva skladby z materiálu kategorie Povrchové úpravy (např. stará „Omítka“ z knihovny úprav po migraci 77 → 78 použitá ve stěně) se nepozná (`covering/finish-check.ts › isPlasterLayer`). *(kontrola skladba × úprava)* |
| R1208-7 | nízký | A | Přečíslování hranic zón pro dělení ploch páruje podle výšek jen při změně počtu zón; zápis zón se stejným počtem, který jednu hranici smaže a jinou přidá (`covering.setZones`), nechá odkazy čar `zone:i` na pořadí – čára se naváže na jinou hranici (`division/zone-remap.ts › boundaryMap`). *(kontrola dělení ploch D1)* |
| R1208-8 | nízký | A | Ovládání výkresu obkladu VO1 / VO2 ještě nemá: výběr hranice zóny a křížku počátku do panelu výběru, klikatelnou dočasnou kótu (teď jen text), sbalení panelu (⟩) a posuvnou hranu panelu; zámek nástroje zůstane i po Esc (`ElevationProps.tsx`, `region-overlay.ts › tempDim`). *(kontrola ovládání výkresu obkladu)* |
| R1207-15 | nízký | A | Id části líce je pořadí zleva a zdola (`covering/tile-parts.ts › partId`, `r0z1p<k>`); přidání, posun nebo smazání otvoru či plochy může vlastní posun části přesunout na jinou část nebo ho nechat viset (pak platí posun líce). Stabilní identita části (např. podle sousedního otvoru) až na pokyn. *(kontrola doplnění 2)* |

## Kóty

| ID | Dopad | Kat. | Co a kde |
|---|---|---|---|
| R1204-3 | nízký | A | Kóta délky líce (`length`) dělené stěny zůstane u první části a ukáže jen její délku; zamčená zablokuje `wall.split`; bez testu (`wall/split-refs.ts:70`). *(kontrola kola 8)* |
| 28-2 | nízký | A | Kóty k hranám desek, otvorů v deskách a 2D kresby odkazují pořadovým číslem hrany – po změně obrysu přeskočí (`dimension/types.ts`). *(podezření)* |
| 28-3 | nízký | B | „Zamčeno“ znamená u kót dvě věci: omezení modelu (půdorys) a jen ochranu před úpravou (výškové kóty, řez) (`constraints/locks.ts`). |
| 29-1 | nízký | A | Zadání hodnoty kóty nevěří výsledku – když žádný pokus hodnotu nedá, uloží se nepřesná bez hlášky (`commands/dimension/set-value.ts`). |
| 29-2 | nízký | D | Číslem kóty v řezu jde posunout jen trám, stěna a deska ne (`commands/section-dim/set-value.ts`). |
| 30-1 | nízký | B | Typ čáry anotací je napevno `solid` na 14 místech ve 13 souborech jádra – přepis typu čáry nefunguje (`level-dim/`, `section/`). |
| 30-2 | nízký | D | Pod názvem „výšková kóta“ (`levelDimIds`) se skrývají čtyři různé záznamy (`commands/level-dim/level-dim.ts`). |
| K7-4 ([stav](STAV-schranka-koty.md)) | nízký | A | Kopie v témže podlaží: kóta terénu zůstane navázaná na roh původní stěny (vedle 07-2). |
| K7-5 ([stav](STAV-schranka-koty.md)) | nízký | A | „Okótovat celou stěnu“ nejde na stěnu spojenou v přímce s další (konec není kolmý líc). |
| K7-6 ([stav](STAV-schranka-koty.md)) | nízký | A | Úhlová kóta k druhé stěně může po sloučení ukázat doplňkový úhel (neověřeno testem). |
| K7-7 ([stav](STAV-schranka-koty.md)) | nízký | A | Kóty po oblouku (`arc`) k čelu v uzlu se při sloučení stěn nespojují, jen mažou. |
| K8-1 ([stav](STAV-chyby-prikazu.md)) | nízký | A | Kóta k hraně desky vázané na stěny se po rozdělení nebo sloučení stěny může posunout o hranu (vedle 28-2). |

## Řezy a okno řezu

| ID | Dopad | Kat. | Co a kde |
|---|---|---|---|
| 31-1 | střední | C | Kresba řezu se počítá celá znovu při každém volání bez mezipaměti v jádře (`section/draw.ts`). |
| 61-1 | střední | B | Okno řezu má vlastní druhou obsluhu myši a kláves vedle společné služby půdorysu (základ 20) (`ui/section/section-input.ts`). |
| 61-3 | střední | D | 2 700 řádků stavové logiky okna řezu nemá jednotkový test (`ui/section/`). |
| 31-2 | nízký | C | Po každém příkazu i náhledu se počítá obálka celé budovy kvůli automatickým pohledům (`commands/section/auto.ts`). |
| 31-3 | nízký | B | Čára výškových úrovní v řezu má typ čáry napevno (součást 30-1) (`section/levels.ts`). |
| 32-1 | nízký | C | Skrytý prvek v řezu vytvoří upravenou kopii modelu – mezipaměti podle `Model` se tím zahodí (`section/visible.ts`). |
| 32-2 | nízký | C | Mezipaměti výběru a přichytávání v řezu jsou klíčované celým modelem (`section/pick.ts`, `section/snap.ts`). |
| 32-3 | nízký | B | Značka řezu v půdorysu má typ čáry napevno, norma chce čerchovanou (součást 30-1) (`section/mark.ts`). |
| 33-1 | nízký | A | `section.move` posune čáru řezu bez `checkSection` a bez ohledu na anotace řezu (`commands/section/section.ts`). |
| K3-1 ([stav](STAV-vykon.md)) | nízký | C | Okno řezu se kreslí při každém oznámení „stav“, i když se ho změna netýká (asi 5 ms). |
| K5-5 ([stav](STAV-registr-druhu.md)) | nízký | B | Anotace okna řezu (výšková kóta, kóta, popis skladby) mají `viewHide: 'never'` – v řezu nejdou skrýt. |

## Pohledy, styly, grafika, šrafy

| ID | Dopad | Kat. | Co a kde |
|---|---|---|---|
| R1209-1 | nízký | B | Čáry schodiště a zábradlí v půdorysu mají vlastní významy s číselným perem, takže pero pohledu z pravidla grafiky nebo z místní úpravy kategorie (`effect.projectionPen`) na ně nepůsobí (u stěn ano) a migrace 83 → 84 ho z těchto míst nepřenáší (`style/migrate-v83.ts`). *(kontrola tenkých čar schodiště)* |
| R1209-2 | nízký | D | Migrace 83 → 84: vlastní pero kategorie jen u zábradlí (nebo jen u schodiště) nechá na peru pohledu obojí; ručně nastavené pero řezu schodiště se na sloupek v řezu nepřenese (`style/migrate-v83.ts`). V programu tyto hodnoty nejdou nastavit z rozhraní. *(kontrola tenkých čar schodiště)* |
| 34-3 | nízký | C | Mezipaměť viditelných stěn pohledu je podle `Model` a klíč nemá podlaží ani přepisy prvků (`view/visible-walls.ts`). |
| 34-4 | nízký | C | Při skrytých prvcích se pro každé primitivum znovu staví množina skrytých (`view/draw-view.ts`). |
| SP2-1 | nízký | D | Zámek pohledu hlídá `editableViewOf` jen v dnešních příkazech místních úprav; nový příkaz s `viewId`, který zapíše `local` nebo fázi, ho může obejít – chybí hlídač (`commands/lookup.ts`, `commands/view/*.ts`). |
| SP4-1 | nízký | V | Dialog Převzít nastavení počítá přesný náhled synchronně při každém zaškrtnutí (dva běhy `applyStandards`, kontrola celistvosti a počty použití přes všechny prvky); u velkého projektu se může zadrhávat – zpozdit, nebo kontrolu celistvosti nechat až na potvrzení (`ui/standards/StandardsDialog.tsx`, `standards/preview.ts`). |
| SP4-2 | nízký | T | Schránka mezi projekty po sjednocení slučování hlídá jedinečnost názvu pohledu jen v rámci podlaží (dřív v celé části); chybí na to test ve `clipboard/definitions.test.ts` (`clipboard/def-rules.ts`). |
| 35-3 | nízký | C | `resolveGraphics` při každém volání vytváří objekty efektu a „proč“ – volá se pro každý prvek (`style/graphics.ts`). |
| 36-1 | nízký | D | Role primitiva je volný český text a kód se podle něj rozhoduje (`drawing/primitives.ts`, viz 54-3). |
| 37-1 | nízký | A | Odsazení oblouku o víc než poloměr dá záporný poloměr a oblouk se překlopí bez hlášky (`geometry/path.ts`). |
| 37-2 | nízký | A | Neplatná knihovna šraf vyhodí výjimku při načtení modulu – před bezpečným režimem (`hatch/registry.ts`). |
| K3-3 ([stav](STAV-vykon.md)) | nízký | B | `Store` v `draw-cache/cache.ts` a `ModelLru` v `memo/` dělají totéž – dvě cesty. |

## Přichytávání a 2D kresba

| ID | Dopad | Kat. | Co a kde |
|---|---|---|---|
| 38-1 | střední | C | Při každém pohybu myši se počítají průsečíky lící každé stěny s každou (`snap/candidates.ts`). |
| 38-2 | nízký | A | Barva 2D čáry a šrafy je ve schématu jen „řetězec“ (jako 13-2) (`commands/draft/draft.ts`). |

## Elektro

| ID | Dopad | Kat. | Co a kde |
|---|---|---|---|
| 39-2 | nízký | D | Úprava vlastností elektro prvku jde přes `Record<string, unknown>` a přetypování (`commands/electro/element.ts`). |

## Výkazy

| ID | Dopad | Kat. | Co a kde |
|---|---|---|---|
| R1204-5 | nízký | A | Výkaz desek odečítá otvory po jednom – překryv dvou otvorů odečte dvakrát, liší se od `slabNetArea` (`schedule/source-slabs.ts:60`). *(kontrola kola 8)* |
| 40-1 | nízký | A | Export CSV nechrání texty začínající `=`, `+`, `-`, `@` – Excel je vyhodnotí jako vzorec (`schedule/csv.ts`). |
| 40-2 | nízký | A | Objem stěny odečítá otvor jako kvádr i u oblouku a kruhu (`schedule/quantities.ts`). *(podezření)* |
| 40-3 | nízký | B | Zdroje výkazů nemají střechy, zábradlí ani elektro (`schedule/types.ts`); schodiště a díly schodiště hotové v K5b. |

## Dotazy a AI

| ID | Dopad | Kat. | Co a kde |
|---|---|---|---|
| 42-1 | nízký | D | Dotazy `railingType.list` a dva další nemají v testech žádné volání (`queries/`). |
| 42-2 | nízký | D | `project.info` vrací počty jen stěn a kót – AI se o ostatních druzích nedozví (`queries/project.ts`). |
| 43-1 | nízký | D | Testovací klient AI předává kopii parametrů přes JSON – žádný test nespustí příkaz s živým objektem (`testing/ai-client.ts`, viz 01-3). |
| 44-1 | nízký | D | Test úplnosti schémat kontroluje jen nejvyšší úroveň – vnořené „objekt“ bez vlastností projde (`ai/tools.test.ts`). |
| 44-2 | nízký | B | Jádro exportuje všechno včetně pomocníků „jen pro příkazy“ (`putElements`…) (`index.ts`). |

## Atyp A3c (kontrola rozdílu 2026-12-17)

| ID | Dopad | Kat. | Co a kde |
|---|---|---|---|
| A3c-1 | ~~střední~~ | A | **Opraveno 2026-12-17**: 3D (`view3d/cabinet-solids.ts`) předává model do `cabinetFacts` – grafika podle materiálu vidí materiály stylu čela. |
| A3c-2 | ~~nízký~~ | A | **Opraveno 2026-12-17**: celistvost i `checkStyleFits` procházejí `styleId` i v těle typu skříně (`integrity/check-types.ts`, `commands/cabinet/front-style-fields.ts`). |
| A3c-3 | ~~nízký~~ | A | **Opraveno 2026-12-17** (`cabinet/clip-solid.ts`, test `atyp-a3c-sikmina.test.ts`): Pokosové vlysy (`cabinet/front-style-solids.ts`) se pod šikminou střechy neořezávají (`cut: false`, jako dílec z obrysu E4e 9) – pokosový rám pod šikminou přečnívá oproti tupému. |
| R7-1 | nízký | B | Panel skříně R7 A (`ui/cabinet-panel/CabinetPanel.tsx`, `summary.ts`): 8 souhrnů skupin, obrázek a `currentLeaf` počítají přihrádky (`laidSpaces`) zvlášť – asi 10× na překreslení; u velkých skříní spočítat jednou a předat. |
| R7-2 | nízký | B | Panel skříně R7 A: krokovač „Přihrádek vedle sebe“ mění počet jen u stejných přihrádek (sloučení + nové dělení); různé přihrádky se upravují v kresbě. Chybí příkaz jádra „přidat / ubrat sloupec“ se zachováním obsahu. |
| Z3-1 | nízký | B | Značky 2D Z3 (kontrola rozdílu 2026-12-21): blok itemSymbol po itemType.delete zůstane s neplatným typeId (bez úklidu, model.integrity ho nezná); otevření Editoru 2D založí blok mimo Zahodit. |
