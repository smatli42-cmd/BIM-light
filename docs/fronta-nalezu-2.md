# Fronta nálezů 2 – aplikace, 3D, rozhraní, testy

Druhá část `docs/fronta-nalezu.md` (rozděleno 2026-12-08 se souhlasem uživatele, první část měla 42 KB).
Pravidla a ostatní oblasti jsou v `docs/fronta-nalezu.md`.

## Registr druhů (ruční výčty)

| ID | Dopad | Kat. | Co a kde |
|---|---|---|---|
| K5-1 ([stav](STAV-registr-druhu.md)) | střední | B | Zbylé ruční výčty druhů v jádře i sandboxu – seznam v oddílu „Kolo 5 celé – co zbylo“ (vzorec 1). |
| K5-2 ([stav](STAV-registr-druhu.md)) | nízký | B | `selection.delete` má pořadí mazání po druzích ručně, `onDelete` nových druhů je jen popis. |
| K5-3 ([stav](STAV-registr-druhu.md)) | nízký | B | Nečtené sloupce registru (`movable`, `offsettable`, `lockable`…) – napojit na služby, nebo po dohodě zrušit. |
| K5-4 ([stav](STAV-registr-druhu.md)) | nízký | B | Přichytávání schodiště a zábradlí není v registru (sloupec `snaps` prázdný, body dává nástroj). |

## Povrchové šrafy (náhled `nahledy/povrchove-srafy`)

| ID | Dopad | Kat. | Co a kde |
|---|---|---|---|
| PS-2 | nízký | B | P5b ovládání myší: výběr plochy Tabem, křížek počátku s přichycením, Podle hrany klikem, nástroj Přetřít (i do půdorysu a pohledu, navrh 10 bod 22) – zatím info box, příkazy a přetažení povrchu do 3D (navrh 4.7, 6.2, 6.3). |
| PS-4 | vyřešeno | B | ~~Ve 3D jde id sítě přetřené plochy podle materiálu vrstvy (`pattern:<prvek>|<materiál vrstvy>:<n>`), ne přetřeného (`view3d/surface-pattern-lines.ts`).~~ 2026-12-28: Id sítě je `pattern:<prvek>|<materiál vrstvy>`, u přetřené plochy navíc `|<povrch přetření>`; pořadové číslo zaniklo, změna přetření ostatní sítě prvku nepřejmenuje. |

## Spotřebiče (náhled `nahledy/spotrebice`)

| ID | Dopad | Kat. | Co a kde |
|---|---|---|---|

## Odolnost kresby

| ID | Dopad | Kat. | Co a kde |
|---|---|---|---|
| K6-1 ([stav](STAV-odolnost-kresby.md)) | vyřešeno | A | ~~3D okno a výkazy s vadným prvkem (i kótou s neplatným odkazem, 28-1) neověřeny.~~ 2026-12-27: Výkazy, legenda i 3D počítají bez vadné stěny, výkaz to napíše. |
| K6-2 ([stav](STAV-odolnost-kresby.md)) | vyřešeno | A | ~~Vadný prvek jiného druhu než stěna (deska, střecha, schodiště): výběr, úchyty a info box neověřeny.~~ 2026-12-27: Vadná stěna shazovala pohyb myši, Ctrl+A i vlastní smazání – opraveno, stejně jako pád Info boxu u Ctrl+A, otvoru, desky, atiky a schodiště v domě s vadnou stěnou; deska, střecha, trám, schodiště, zábradlí a předmět bez typu prošly. Zbývá: dokud vadná stěna v modelu je, úpravy ostatních stěn se odmítnou. |
| K6-4 ([stav](STAV-odolnost.md)) | vyřešeno | D | ~~Hlášky se kreslí v aktivním okně pohledu – když spadne, je vidět jen hláška hranice chyb.~~ 2026-12-27: Hlášky zůstanou vidět i vedle hlášky o pádu okna. |

## Ukázky

| ID | Dopad | Kat. | Co a kde |
|---|---|---|---|
| 45-3 | nízký | C | Pět scén je celý ukázkový dům – test všech ukázek staví dům šestkrát (`samples/scenes*.ts`). |
| 45-4 | nízký | D | Recepty ukázek potichu přeskočí kroky, když nenajdou, co čekají (14 souborů) (`samples/house.ts` a další). Prověřeno 28. 12.: nečekané tiché přeskočení dnes nenastává (12 případů jsou záměrné filtry), pozdější hlídají zlaté snímky. |
| 45-5 | nízký | D | Ukázkový dům nemá samostatné zábradlí, ruční kóty v řezu a další nové funkce (`samples/house*.ts`). |
| 46-1 | nízký | D | Recepty hledají typy podle názvu, ale materiály a povrchy pevným id z knihovny (`samples/scene-helpers.ts`). |
| 46-2 | nízký | D | Pořadí ukázek „od nejnovější“ drží jen ruční vkládání, pole `date` se nepoužívá (`samples/scenes.ts`). |

## Export IFC

| ID | Dopad | Kat. | Co a kde |
|---|---|---|---|

## Interakce a nástroje (aplikace)

| ID | Dopad | Kat. | Co a kde |
|---|---|---|---|
| 51-2 | vyřešeno | D | ~~Nástroje nemají jednotkové testy (0 testů v 77 souborech), jen e2e (`interaction/tools/`).~~ 2026-12-29: Nejpoužívanější nástroje mají testy myší, čísly, Esc a Zpět přes skutečný řadič (`wall-tool`, `opening-tool` i s oknem a dveřmi, `dimension-tool`, `fixture-tool`, `front-place`; stavebnice `testing/tool-bench.ts`). Našly chybu ve všech kreslicích nástrojích: po čísle, které délkou být nemůže (0, −500, nedopsané „12,“), Enter nakreslil prvek podle myši; teď řekne proč a nic nepoloží (`session/typed-check.ts`, `typed-length.test.ts`). |
| 51-2a | vyřešeno | B | ~~Zbytek po 51-2, jen z čtení kódu: úpravy 2D kresby (`tools/draft-edit/engine.ts`), obdélník a tažení úchopů ve výběru (`tools/select/`) berou nedopsané číslo „12,“ jako prázdné a Enter použije polohu myši nebo minulou hodnotu. Oprava: tatáž pojistka `refuseTyped`.~~ 2026-12-29: Test potvrdil. Úpravy 2D kresby, obdélník (deska, 2D kresba, ostrůvek a úroveň podhledu) a tažení úchopů neplatné číslo odmítnou, řeknou proč a nechají ho rozepsané. Záporné číslo platí dál tam, kde posouvá na druhou stranu; poloměr zaoblení 0 je ostrý roh. |
| 51-2b | vyřešeno | B | ~~Zbytek po 51-2a (u stěny ověřeno pokusem, ostatní z čtení kódu): v kreslicích nástrojích (stěna, trám, deska…) a příkazech hlídá neplatné číslo jen Enter; klik myší s rozepsaným „12,“ bod položí podle myši. Úpravy 2D kresby a úchopy klik hlídají.~~ 2026-12-29: Klik i Enter hlídá společná služba (`controller.ts`, `keyboard.ts`); nástroj jí v `typedFields` řekne, jaká čísla v kroku bere. Neplatné číslo zůstane k opravě, nic se nepoloží. |
| 50-4 | vyřešeno | A | ~~Home a Z (přiblížit) počítají jen se stěnami – v podlaží bez stěn nedělají nic (`interaction/keyboard.ts`).~~ 2026-12-27: Home vezme v podlaží bez stěn celou kresbu, Z i ostatní vybrané prvky (`render/drawing-points.ts`). |
| 53-1 | nízký | B | Dvě cesty pro tytéž úpravy: příkazy jen pro stěny (`wall.copy`, `wall.scale`…) vedle společné služby výběru (`commands/array-tool.ts` a další). |
| 54-3 | vyřešeno | B | ~~Plátno poznává 2D kresbu a šrafy podle českého textu role primitiva (`render/renderer.ts`, viz 36-1).~~ 2026-12-27: Už neplatí: vykreslovač srovnává jen se sdílenými konstantami rolí. |
| K3-2 ([stav](STAV-vykon.md)) | odloženo | C | Hledání pod kurzorem prochází všechny stěny podlaží bez prostorového indexu. 2026-12-27: Změřeno: 600 stěn na podlaží = 1,4 ms na pohyb myši; index zatím nemá smysl. |
| K4-2 ([stav](STAV-zpet-znovu.md)) | vyřešeno | A | ~~Příkaz od AI během rozdělaného nástroje nástroj neohlásí – nástroj může držet prvek, který AI smazala.~~ 2026-12-27: Už neplatí: zápis AI ohlásí změnu nástroji (`ai/live/live-runner.ts`). |
| I1-1 ([stav](STAV-interier.md)) | vyřešeno | A | ~~Odkazová čára popisky 2D kresby padá do hranic kouzelné hůlky jako obyčejná čára (`region/wand.ts`, `drafting/path.ts`).~~ 2026-12-27: Popiska ani kóta 2D hranici oblasti netvoří. |

## 3D

| ID | Dopad | Kat. | Co a kde |
|---|---|---|---|
| V3-2 ([stav](STAV-3d.md)) | odloženo | C | Změna jen vzhledu (tažení roviny řezu) znovu hledá sousedy hran všech prvků – u velkého modelu může sekat (`view3d/gpu-scene.ts`). 2026-12-28: Změřeno: celý snímek 1,5 ms (dům), 8,7 ms (4 483 těles), zkušební oprava ubrala 0,3 a 2,5 ms; nemá smysl. |
| V3-3 ([stav](STAV-3d.md)) | vyřešeno | D | ~~Jedno přihlášení posluchače kláves 3D okna nehlídá test (`view3d/View3DWindow.tsx`).~~ 2026-12-27: Hlídá e2e `klavesy-3d.spec.ts`. |
| 56-3 | nízký | B | Skládání 3D těles stěn a desek je zvlášť v sandboxu a zvlášť v IFC (`view3d/solids.ts`, `scene-parts.ts` a další). |

## Rozhraní: info box, editory, CSS

| ID | Dopad | Kat. | Co a kde |
|---|---|---|---|
| 58-2 | vyřešeno | A | ~~Číselné pole zapíše hodnotu jen Enterem – po Tab nebo kliku jinam číslo zmizí bez hlášky (`ui/NumberInput.tsx`).~~ 2026-12-27: Už neplatí: pole zapíše i po opuštění. |
| 58-3 | vyřešeno | B | ~~Formulář ze schématu pozná barvu podle slova „barva“ v popisu; smazané číslo pošle chybnou hodnotu (`ui/SchemaForm.tsx`).~~ 2026-12-27: Barva se pozná podle vzoru #rrggbb; prázdné číslo se neposílá. |
| 58-4 | nízký | D | Hlášky (i důvody odmítnutí) zmizí po 4 s a nikde se neukládají (`session/session.ts`, `ui/Overlays.tsx`). |
| 59-1 | vyřešeno | C | ~~Panel střechy počítá geometrii střechy dvakrát při každém vykreslení (`ui/infobox/RoofInfo.tsx`).~~ 2026-12-27: Už neplatí: geometrie střechy je v paměti (`roof/planes.ts`). |
| 59-2 | vyřešeno | D | ~~Výsledek „Zkontrolovat podlaží“ se po úpravě modelu neobnoví ani neoznačí jako starý (`ui/infobox/ModelCheck.tsx`).~~ 2026-12-27: Panel napíše „Model se od kontroly změnil“. |
| 60-3 | vyřešeno | C | ~~Panel místností počítá `roomInfo` každé vybrané místnosti při každém vykreslení (`ui/infobox/RoomInfo.tsx`).~~ 2026-12-27: Už neplatí: `roomInfo` bere uložené sady. |
| 62-2 | vyřešeno | A | ~~3D náhled okna vytváří při každé změně typu nový vykreslovač WebGL bez vynuceného zániku kontextu (`window-editor/Preview3D.tsx`). *(podezření)*~~ 2026-12-27: Už neplatí: `Preview3D.tsx` není, prohlížeč kontext ruší (`viewer-dispose.test.ts`). |
| 62-3 | vyřešeno | B | ~~Editor typů rozlišuje osm druhů ruční řadou podmínek (`type-editor/TypeEditorDialog.tsx`).~~ 2026-12-27: Už neplatí: druhy jsou v tabulce `type-editor/type-kinds.ts`. |
| 63-2 | vyřešeno | B | ~~„Zpět změnu vrstev“ pozná změnu vrstev podle českého popisku kroku historie (`bottom/layer-actions.ts`).~~ 2026-12-27: Krok historie nese jméno příkazu (`editor.lastCommand`). |
| 66-3 | vyřešeno | D | ~~Pořadí vrstev (`z-index`) je rozeseté po šesti CSS souborech bez přehledu (`styles/*.css`).~~ 2026-12-27: Přehled vrstev je v `styles/theme.css` (`--z-…`), pevné číslo od 8 výš hlídá `tools/css-tokeny.test.mjs`; `cabinet-*.css` zbývají. |
| K3-4 ([stav](STAV-vykon.md)) | vyřešeno | C | ~~`Gallery.tsx` a `JoinPreviewView.tsx` volají `drawView` / `drawSection` přímo mimo mezipaměť kresby.~~ 2026-12-27: Už neplatí: kreslí se jen při změně vstupu. |

## Testy, hlídače a CI

| ID | Dopad | Kat. | Co a kde |
|---|---|---|---|
| 00-1 | nízký | D | Funkce delší než 50 řádků (lint varuje): nejdřív `StairPartsFields.tsx` a `StairTypeFields.tsx`, rozdělit při doteku. |
| 67-2 | nízký | D | Stejné malé pomůcky (`at`, `click`, `beams`…) se v e2e píšou znovu v mnoha souborech (`e2e/*.spec.ts`). |
| R1204-10 | nízký | D | Po přejmenování `apps/sandbox` → `apps/web` mají živé návrhy a rozhodnutí starou cestu: `navrh-napovedy.md` (ř. 23, 51, 52, 55), `navrh-ikon.md` (22, 30), `rozhodnuti-platforma-ui-vystupy.md` (66) – opravit na pokyn uživatele. *(kontrola přejmenování)* |
| R1209-3 | nízký | R | Nasazení webu: první pokus `deploy-pages` občas selže (3 z prvních 6 běhů, po `main` i po `nahled`; „No artifacts named github-pages“, balík přitom existuje), druhý po 30 s zatím vždy prošel. Příčina neznámá, zkusit čekání před prvním pokusem – běh je zelený, ale s červenými poznámkami (`.github/workflows/pages.yml`). |
| MV1209-2 | ~~nízký~~ | R | **Opraveno 2026-12-23** (`choosing` v hello, `app_use` › `waiting`; STAV-ai Rozhodl Code 65): Volají-li dvě okna a stránka čeká ve výběru, `app_use` vybere stránku, která most ještě nepřijala – volání skončí po 60 s timeoutem. Most by měl za připojenou brát jen stránku po prvním `status` (`mcp/router.ts`, `live-pages.ts`). *(kontrola výběru mostu)* |
| DS2-2 | vyřešeno | B | ~~Náhled Shift+obvodu se počítá při každém pohybu myši (bod kurzoru mění klíč `editor.preview`; `wallLoop` skládá všechny stěny podlaží) – u velkého domu může trhat. Bod držet, dokud se nezmění stěna nebo strana (`tools/slab-walls-tool.ts`). *(kontrola DS2)*~~ 2026-12-27: Bod se drží, dokud vede ke stejnému obvodu (bylo 45 ms na pohyb myši v ukázkovém domě). |
| DS2-3 | vyřešeno | D | ~~Starší scény `desky-kresleni`, `vikyr` (`mistnost-odkaz` vyřešila oprava DS2-4) mají konec stěny na jiné stěně bez napojení (stěna za posunutou nejde); napojit a vyřadit z výjimek v `samples/wall-joins-sample.test.ts`. *(DS2, hlášení o příčce)*~~ 2026-12-28: `desky-kresleni` napojená; přitom se ukázala a opravila chyba oblouku (zub na druhé straně kružnice, poloviční délka stěny ve výkazu – `junction/arc-far.ts`). `vikyr` zůstává mezi výjimkami: napojení nadezdívky na bočnici by kresbu zhoršilo (R2812-5). |
| R2812-5 | vyřešeno | A | ~~Nižší stěna napojená v T na vyšší ji v půdorysu vyřízne i tam, kde je rovina řezu nad její korunou: nadezdívka 800 mm napojená na bočnici vikýře nechá v bočnici prázdné místo (`junction/`, výška napojení). Ukázka `vikyr` proto napojená není a je mezi výjimkami v `samples/wall-joins-sample.test.ts`. *(oprava DS2-3)*~~ 2026-12-28: Stěna, která v rovině řezu není (koruna níž nebo spodek výš), řezanou stěnu v půdorysu nevyřízne (`wall/plan-absent.ts`) a její obrys se uvnitř proříznutých stěn nekreslí (`wall/draw-outside.ts`). Totéž opravilo bílý klín v rohu štítu s okapovou zdí. Ukázka `vikyr` je napojená a výjimka v hlídači zrušená. |
| DS2-4 | ~~střední~~ | A | **Opraveno 2026-12-27** (`freeEndsOn` v `wall/auto-connect.ts`, STAV-napojeni Rozhodl Code 9–13): Příčka nakreslená **dřív** než stěna, na kterou dosedá, se s ní nenapojí (samočinné napojení řeší jen konce nové stěny; Revit napojí i stávající) – za posunutou stěnou pak nejde (`wall/auto-connect.ts`, `commands/wall/create.ts`). *(DS2, hlášení o příčce)* |
| DS2-5 | vyřešeno | D | ~~e2e `lista-radek` (1366×768, medium) jednou spadl v plné sadě lokálně (Windows), samostatně prošel 6/6 – měří lištu hned po změně velikosti okna; čekat přes `expect.poll` (`e2e/lista-radek.spec.ts`). *(DS2)*~~ 2026-12-27: Test na ustálení lišty čeká. |

## Střešní okna a vikýř

| ID | Dopad | Kat. | Co a kde |
|---|---|---|---|
| SO-1 | vyřešeno | A | ~~Vrstva střechy, jejíž spodek leží pod spodním lícem rámu a vršek nad ním, se řeže celá hranolem otvoru – ostění se v ní neuplatní (`roof-window/body.ts` `layerCuts`). Přesně by se vrstva dělila rovinou `w0`.~~ 2026-12-28: Vrstva se dělí rovinou spodního líce rámu: nad ní řeže hranol, pod ní ostění. |
| SO-2 | ~~nízký~~ | A | **Opraveno 2026-12-22** (`roof/rehost.ts`, STAV-vikyr Rozhodl Code 26): Vikýř je uložený číslem hrany obrysu střechy (`dormer/types.ts` `edge`); po přečíslování obrysu skočí do jiné roviny. Střešní okna to řeší `roof-window/rehost.ts` – stejný postup použít i u vikýře. |
| SO-3 | nízký | A | `standards/fuzz.test.ts` (převzetí nad 220 náhodnými projekty) trvá samostatně ~17 s při limitu 20 s; v rychlé kontrole (Stop hook) pod zátěží vyprší. Vyřešeno 2026-12-11: vlastní limit 60 s (test beze změny). |

## Dělení ploch D2 (kontrola rozdílu 2026-12-14)

| ID | Dopad | Kat. | Co a kde |
|---|---|---|---|
| DP-1 | vyřešeno | A | ~~Spáry dlaždic se přidávají k bodům přichycení panelu bez priority (`room-elevation/regions.ts` `jointSnaps`); při husté spáře vyhraje spára 2 mm od kurzoru před hranou otvoru 3 mm od něj. Dát spárám nižší prioritu (až po rozích, otvorech a hranách).~~ 2026-12-27: Spára jen tam, kde v dosahu není hrana. |
| DP-2 | vyřešeno | A | ~~`panel-parts.ts` `piece` po spojení kusů určí směr hranice z geometrie: šikmá čára s \|dx\| < 0,5 mm se tváří jako svislá (kurzor, snapy). Směr brát z čáry (`seg.dir`), ne z bodů.~~ 2026-12-27: Směr jde s čárou. |
| DP-3 | vyřešeno | A | ~~Rozdělení stěny v místě, kde obrys místnosti nemá vrchol (řez uvnitř jedné hrany obrysu), přenese dělení líce jen na jednu část (`split-regions.ts` – `roomRuns` po řezu); zjištěno testem šikmé čáry při řezu ve 600 mm severní stěny koupelny.~~ 2026-12-28: Nepotvrzeno, viz R1207-14 (`76d31eeba`); test se svislým i šikmým dělením. |

## Atyp A1 (kontrola rozdílu 2026-12-15)

| ID | Dopad | Kat. | Co a kde |
|---|---|---|---|
| AT-1 | ~~nízký~~ | A | **Opraveno dřív, ověřeno 2026-12-27 (`cabinet/board-gone.ts` kótu k zaniklému dílci při přestavbě smaže):** Kóta ukotvená k vygenerovanému dílci, který přestavba skříně (`rebuildCabinet`, `cabinet.setSpace…`) zruší, zůstane v modelu skrytá; přepis čísla už hlásí „odkazuje na dílec, který už ve skříni není“. Uklidit ji v přestavbě nebo v `model.integrity`. |
| AT-2 | ~~nízký~~ | A | **Opraveno 2026-12-27 (`commands/cabinet/dim-value.ts`: zámky berou i dílce posunuté přestavbou):** Po přepisu kóty u příčky / pevné police (`dim-value.ts` přes `cabinet.setSpaceSize`) se zámky kót spouští jen od přímo posunutého dílce; ostatní dílce posunuté přestavbou zámky nevezmou s sebou. |
| AT-3 | ~~nízký~~ | A | **Opraveno dřív, ověřeno 2026-12-27 (`cabinet/mirror.ts` překlápí i výřezy, kóty hranu otvoru prohazují):** Zrcadlení skříně překlopí dílce, ale ne výřezy v nich (`transform/movers-cabinet.ts` `flipped` mění jen `x` dílce) – otvor po zrcadlení leží na nezrcadleném místě dílce. Kóty k otvoru proto hranu otvoru neprohazují (`dim-keep.ts`); po opravě překlápění prohodit i je. |
| AT-4 | ~~nízký~~ | A | **Ověřeno testem 2026-12-27 (zamčená police se posune celá a zůstane u příčky; `cabinet/board-attach.test.ts`):** Přitažení (`cabinet/board-attach.ts`) a zámek kóty: dílec posunutý zamčenou kótou se jako přitažený nenatahuje (akce ho už změnila). Souběh zámku a přitažení k jednomu dílci nemá test. |

## Editor 2D ED2b (kontrola rozdílu 2026-12-15)

| ID | Dopad | Kat. | Co a kde |
|---|---|---|---|
| ED2b-1 | nízký | D | `draft.create` bez `pen` / `lineType` dá pero 1 a plnou čáru (Rozhodl Code 30); AI musí „Dle hladiny“ zadat výslovně `null`. Po schválení ed2b zvážit výchozí null. 2026-12-28: Zůstává (STAV-rozhrani, R8): kreslení myší „Dle hladiny“ má, AI to má v popisu příkazu. |
| ED2b-2 | vyřešeno | A | ~~Náhled kreslené čáry v řezu a na papíře (`ui/section/section-draft.ts`, `ui/sheet/paper-overlay.ts`) má `annotationLayerId: ''` – ukazuje vzhled bez hladiny, ne ten, který čára po dokončení dostane.~~ 2026-12-27: Náhled má hladinu, tloušťku a typ čáry výsledku (`tools/draft/preview-item.ts`); barva náhledu zůstává pomocná modrá jako u všech nástrojů. |
| ED2b-3 | vyřešeno | A | ~~Barva hladiny i kresby se neověřuje na tvar `#rrggbb` (`commands/view/annotation-layers.ts`, `PROP_FIELDS.color`).~~ 2026-12-27: Schéma bere jen #rrggbb. |
| ED2b-4 | vyřešeno | B | ~~Bez přepínače ed2b má starý výběr typu čáry volbu „Dle hladiny“ – nutná kvůli datům s `lineType: null`; zmizí se zapnutím ed2b.~~ 2026-12-27: Už neplatí: přepínač ed2b je pryč, volba patří do hotového panelu. |
| ED5-1 | vyřešeno | B | ~~Kóta poloměru samostatného oblouku v profilu, na který navazuje čára jen z jedné strany, změní jen poloměr – obrys se přeruší a hlásí ho až kontrola (`profile/drive.ts`, Rozhodl Code 54).~~ 2026-12-27: Konec u čáry stojí, posune se volný konec. |

## Atyp A3b (kontrola rozdílu 2026-12-16)

| ID | Dopad | Kat. | Co a kde |
|---|---|---|---|
| A3b-1 | ~~nízký~~ | A | **Opraveno 2026-12-27 (oblouk přes polovinu se posune celý, poloměr drží; půlkruhový konec roste s rozměrem):** Natažení obrysu při změně rozměru dílce (`cabinet/board-outline.ts` `fitContour`) posouvá body za polovinou – oblouk, který přes polovinu dílce zasahuje, se deformuje (změní poloměr). |
| A3b-2 | ~~nízký~~ | A | **Opraveno 2026-12-27 (pokos míří k průsečíku vnitřních hran obou pásů):** Pokos hrany dvou sousedních hran s různými profily (různá hloubka, `cabinet/edge-profile.ts` `edgeStrips`) se řeže rovinou půlící úhel – u různých hloubek pásy v rohu nedosednou přesně. |
| A3b-3 | ~~nízký~~ | B | **Opraveno 2026-12-27 (kresby dráhy a obrysu bez vlastníka se zahodí při načtení, `dropUnusedOutlines`):** Smazání profilového dílce / dílce s obrysem nechá jeho pracovní blok (Dráha lišty, Obrys dílce) bez vlastníka – v Knihovně 2D skrytý, zůstane v souboru (`commands/cabinet/profile-parts.ts`, `face-tool.ts`). |
| A3b-4 | ~~nízký~~ | A | **Neplatí (Rozhodl Code v kódu: blok je jen pracovní kresba, data nese dílec, chybějící se založí znovu):** Kontrola celistvosti neověřuje `pathBlockId` ani `outlineBlockId` proti `model.blocks`; chybějící blok Nakreslit dráhu / Upravit obrys tiše založí znovu (`integrity/check-hosted.ts`, `check-types.ts`). |

## Atyp A3d (kontrola rozdílu 2026-12-17)

| ID | Dopad | Kat. | Co a kde |
|---|---|---|---|
| A3d-1 | ~~střední~~ | A | **Opraveno 2026-12-17** (`commands/cabinet/follow-remap.ts`, Rozhodl Code A3d 12): vazba `follow` se po změně obrysu přemapuje podle geometrie hran; zmizí-li hrana, dráha zůstane pevná s hláškou. |
| A3d-2 | ~~nízký~~ | A | **Opraveno 2026-12-27 (podklad se odsazuje po stejném líci jako lamely):** Pás podkladu (`cabinet/slat-clad.ts` `backingBand`, `backingLength`) měří `from` / `to` po líci hostitele, lamely po líci podkladu – na oblouku s odsazením se filc a krajní lamely o pár mm rozcházejí, m² a panely z hostitele. |
| A3d-3 | ~~nízký~~ | A | **Opraveno 2026-12-27 (`integrity/check-furniture.ts`):** `integrity/check-types.ts` u těla typu skříně ověřuje jen `profileParts`, ne `bentBoards` / `slatClads` (materiál, profil). |
| A3d-4 | ~~nízký~~ | B | **Opraveno 2026-12-27 (ztracený dílec dráhy a hostitel lamel jsou varování v `model.integrity`; hlášky ohybu zůstávají ve výpisu):** `bentWarnings` / `slatWarnings` volá jen výpis a dotazy, ne kontrola modelu; ztráta dílce u `follow` se ukáže jen „dílec chybí“, lamely s `host: path` ji neohlásí vůbec. |

## Rozhraní R5 (kontrola rozdílu 2026-12-18)

| ID | Dopad | Kat. | Co a kde |
|---|---|---|---|
| R5-1 | vyřešeno | B | ~~Karta prvku (`ui/hover-avoid.ts` `selectionAvoid`) se vyhýbá jen vybraným stěnám; okna, dveře, desky a kóty ve výběru zatím ne. Test chybí (Rozhodl Code R5).~~ 2026-12-27: Karta se vyhýbá všem vybraným prvkům; test v `ui/nalezy-rozhrani.test.tsx`. |

## Posuvné dveře skříně (kontrola rozdílu 2026-12-18)

| ID | Dopad | Kat. | Co a kde |
|---|---|---|---|
| PD-1 | ~~nízký~~ | B | **Vyřešeno 2026-12-18** zapnutím přepínače. Bez přepínače `posuvne-dvere` je panel posuvných dveří skrytý, takže skříň, která je už má (z ukázky nebo od AI), v UI nejde vrátit na dvířka (`ui/cabinet-panel/sliding.tsx`). Zmizí se zapnutím přepínače. |
| PD-2 | ~~nízký~~ | D | **Ověřeno testem 2026-12-27 (hrot míří ke středu skříně i při opačném směru čáry pohledu; zezadu ji zakrývají záda a nekreslí se):** Šipka posunu v pohledu ze zadní strany nebo při opačném směru řezu: směr hrotu po zrcadlení pohledu není otestovaný, test hlídá jen pohled zepředu (`cabinet/section.ts`, `sliding-draw.test.ts`). |

## Jednotný předmět J1 (2026-12-18)

| ID | Dopad | Kat. | Co a kde |
|---|---|---|---|
| PR-J1-1 | ~~nízký~~ | A | **Opraveno 2026-12-27 (chybějící dílec je varování, skříňka desky už varování byla):** Kontrola celistvosti uložení na ploše (`integrity/check-hosted.ts`) ověřuje jen skříň hostitele (`mount.host.board[0]`), ne konkrétní dílec (`board[1]`) ani skříňku pracovní desky (`host.cabinet`). Smazaný dílec za běhu ošetří sledování uložení (`item/mount-follow.ts`, kus zůstane volně s hláškou); chybí jen hlášení u souboru poškozeného zvenku. |

## PDF podklad PM5 (2026-12-19)

Třetí pokus o pult recepce přes most z vektorového PDF (výkres jen mimo repo). Zpráva s tabulkou čtení a kol oprav
zůstala u výkresu; sem jen nálezy bez obsahu výkresu.

| ID | Dopad | Kat. | Co a kde |
|---|---|---|---|
| PM5-2 | ~~střední~~ | A | **Opraveno 2026-12-19** (`pdf_dims` › `refined`): `pdf_dims`: soustavná odchylka všech kót +0,5–0,6 % projde tolerancí 1 % jako „ok“; chybí upřesněné měřítko z kót (medián poměru) a varování „všechny kóty jedním směrem“. |
| PM5-3 | nízký | A | `pdf_open`: titul oblasti se bere z nejbližšího textu – dvě oblasti ze čtyř dostaly titul jiného pohledu / popisky zařízení. Chybí kontrola duplicitních titulů a přednost textu pod oblastí s podtržením / měřítkem. |
| PM5-4 | nízký | A | `pdf_dims`: text poloměru („R…“) se čte jako délková kóta bez čáry; krátká čísla bez čáry jen jako `noLine` bez nabídky, k čemu patří. |
| PM5-5 | ~~střední~~ | A | **Opraveno 2026-12-19** (výchozí hladina nábytku, odpověď `layers`): `pdf_outlines` s výchozími hladinami v půdorysu: desítky zlomků židlí, hlavní deska stolu chybí a `at` na ní nic nenajde; projde až s ruční hladinou nábytku. Výběr hladin podle legendy / názvu hladiny nebo hlášení „velký obrys rozpadlý přes hladiny“. |
| PM5-6 | ~~střední~~ | A | **Opraveno 2026-12-19** (`hidden: true`): `pdf_outlines` přeskočí čárkované (skryté) díly – skříňky pod deskou nejdou použít ani porovnat. Volba `hidden: true`. |
| PM5-7 | ~~střední~~ | A | **Opraveno 2026-12-19** (compare porovná viditelnou část): Obrys částečně zakrytého dílu je jen jeho viditelná část (deska stolu pod horní deskou pultu = L): `$sheet` by postavil špatný tvar a `pdf_compare` hlásí 249 mm u správného modelu. Compare by měl zakrýt model stejně (viditelná část) nebo obrys označit „zakrytý“. |
| PM5-8 | ~~nízký~~ | A | **Opraveno 2026-12-19** (`pdf_facts` › `lineRows`; vazby chyběly kvůli sloučené oblasti a rozpadlé diakritice, viz PK-4, PK-12): `pdf_facts` nenajde řadu lamel kreslenou jen svislými čarami (51 čar v pravidelné rozteči) a nemá žádné vazby pohled ↔ půdorys; lamely pak v compare nesedí (0 z 26) a z výkresu nejde rozhodnout, zda čára = lamela, nebo hrana. |
| PM5-9 | ~~střední~~ | B | **Opraveno 2026-12-19** (`coercePoints`, chyba s důvodem): Body z `pdf_outlines` jsou pole `[x,y]`, příkazy (`cabinet.setBoardOutline` …) chtějí `{x,y}`; chyba „params.contour: neodpovídá žádné z povolených podob“ neřekne proč. Přijímat obojí, nebo hláška s příkladem. |
| PM5-10 | ~~střední~~ | B | **Opraveno 2026-12-19** (`worktop.setCorners`): Pracovní deska (`worktop.create`) nemá zaoblení rohů ani vlastní obrys – zaoblený roh stolu z výkresu nejde postavit (horní deska pultu jako dílec skříně ano). |
| PM5-11 | ~~nízký~~ | A | **Opraveno 2026-12-19** (`axes: world` výchozí, posun podle největších dílů): `pdf_compare`: souřadnice v soustavě prvního prvku (pořadí `elementIds` rozhoduje, natočený první prvek zamíchá osy); automatické zarovnání se chytí pravidelných lamel a posune celý pohled o šířku jiné zóny – správně až `align: frame` s ručně dopočteným počátkem. Volba `elementIds` = „soustava světa“ a zarovnání podle největších dílů. |
| PM5-12 | ~~nízký~~ | A | **Opraveno 2026-12-19** (porovnají se viditelné kusy dílu, „díl (část k)“): `pdf_compare` v čelním pohledu bere panel zakrytý lamelami a plsť jako „navíc“; zákryt v pohledu se neodečítá (souvisí s PM5-7). |
| PM5-13 | ~~nízký~~ | B | **Opraveno 2026-12-19** (alias `slatsId`): `cabinet.deleteSlats` má parametr `id`, ostatní příkazy dílců `boardId` / `slatsId`-like názvy; agent zkusil `slatsId` a dočasně nechal v modelu dvě sady lamel. Sjednotit název nebo přijmout alias. |
| PM5-14 | ~~nízký~~ | B | **Vyřešeno dřív, ověřeno 2026-12-27 (výsuvná police existuje, ručně zúžená dvířka přežijí `cabinet.setCorpus`, hlídá test):** Chybí výsuvná police / výsuv pod tiskárnu (náhrada nastavitelnou policí) a `cabinet.setCorpus` přestaví dvířka zpět na plnou šířku (ruční zúžení podle výkresu nepřežije). |
| PS3-1 | ~~nízký~~ | A | **Neplatí 2026-12-27 (předmět se pod střechou neořezává vůbec, ani kvádr; ořez mají jen dílce skříně):** Tělesa šablony předmětu jiného tvaru než kvádr (válec, obrys, profil po dráze; `item/solids.ts` `pieceSolids`) se pod šikmou střechou neořezávají (`clipped: false`, bez `clipBoxByRoof`), kvádry ano. Ořez konvexních hranolů střechou doplnit s PS4. |
| A5c-1 | ~~nízký~~ | B | **Změřeno 2026-12-27, bez úpravy (příkaz v projektu se sestavou 40 skříní se soklem a krycí deskou trval asi 20 ms; nedotčené díly zůstanou beze změny, hlídá test):** Společné díly (`furniture-assembly/shared-follow.ts`): `followSharedParts` po každém příkazu se změnou atypů přepočítá všechny díly (obálka kusů, průnik se stěnami, porovnání dílců) – při tažení kusu ve velké sestavě změřit, případně přepočítat jen díly dotčených sestav. |
| A5c-2 | ~~nízký~~ | B | **Ověřeno testem 2026-12-27 (kus z jiného podlaží se nepřidá a hláška dojde):** Režim „+ Přidat kus“ (`session/assembly-add.ts`): atyp z jiného podlaží příkaz `assembly.addMember` odmítne – ověřit, že chyba dojde uživateli jako hláška, případně takové atypy přeskočit už v UI. |
| A5d-1 | ~~nízký~~ | B | **Opraveno 2026-12-27 (popisek bere kus otevřený v témž okně):** Editor sestavy: popisek záložky okna hledá sestavu podle id, ne podle okna – stejná sestava otevřená ve dvou oknech by mohla ukázat popisek z jiného okna (nález kontroly rozdílu A5d, drobnost). Tah konce: `assemblyView` a hrany přichycení jsou od A5d v paměti podle modelu (A5c-1 pro editor sestavy vyřešeno). |
| J5-1 | ~~nízký~~ | B | **Opraveno 2026-12-27 (parametr `model` je povinný):** Úchytky z modelu (`cabinet/handles.ts`): `cabinetFittings(c)` bez modelu nevypíše řádky úchytek a úchytka s chybějícím `typeId` se tiše nekreslí (hlásí jen celistvost). Dnešní volající model předávají; při novém volání model nevynechat, případně parametr `model` udělat povinný. |
| PS8-1 | ~~nízký~~ | B | **Opraveno 2026-12-27 (přepsaný profil přepočítá kusy i stoly šablon, které ho používají):** Převzít nastavení (`standards/transfer.ts` `refitOverwritten`): přepsaný parametrický profil (část Profily) mění díly kusů vlastních šablon, ale kusy se přepočítají jen při přepsání šablony – jako dnes u profilů skříní. Doplnit refit kusů šablon, které přepsaný profil používají. |

## Test obslužný pult knihovny (2026-12-19)

Čtvrtý pokus přes most z vektorového PDF: tvarovaný pult s obkladem z lamel, pultíkem na vracení knih (vlastní
šablona předmětu) a pojízdným kontejnerem. Výkres a zpráva zůstaly mimo repo; sem jen obecné nálezy.

| ID | Dopad | Kat. | Co a kde |
|---|---|---|---|
| PK-1 | ~~střední~~ | A | **Opraveno 2026-12-19** (otvory jako body i pole `[x,y]`): `pdf_compare` spadne s „Cannot read properties of undefined (reading 'map')“ na skříni s ohýbanou deskou (`cabinet.addBentBoard`), lamelami a profilovými díly (`addProfilePart`); stejně i se skříní mezi více prvky. Porovnání hlavního prvku pak nejde vůbec. Podezření: díl bez obrysu v půdoryse – ověřit testem. |
| PK-2 | ~~střední~~ | A | **Opraveno 2026-12-19** (`axes: world` / `element`, soustava podlaží výchozí): `pdf_compare` u předmětu (item) a otočené skříně porovnává v místních osách prvku (díly šablony vyjdou v záporném y) a `frame.at` ani `align: frame` je do soustavy půdorysu nepřevedou → 0 párů i u správného modelu. Navazuje na PM5-11: volba „soustava světa“. |
| PK-3 | ~~střední~~ | A | **Opraveno 2026-12-19** (slepení textů po znacích, měřítko z kót jen 1:1–1:500, `conflict` s textem měřítka): `pdf_dims`: otočené texty kót se rozpadnou na jednotlivé číslice, z nich vyjde nesmyslné měřítko (řádově 1:0,x) hlášené jako shoda; chybí kontrola rozumnosti (1:1–1:500) a nabídka měřítka z rámce / razítka. Text razítka s jiným měřítkem než kresba se nehlásí jako rozpor. |
| PK-4 | ~~střední~~ | A | **Opraveno 2026-12-19** (oblast s víc nadpisy pohledů se rozdělí, `pdf_outlines` › `outer`, `pdf_compare` › `limit` a `missing` jen u prvku): `pdf_open` u PDF bez hladin: jedna oblast obsáhne celý list (všechny pohledy), `pdf_outlines` slije desku se židlí, technikou a zuby lamel; `$sheet` z toho nejde použít. Chybí volba „vnější obálka“ / sloučení podle uzavřené vnější hranice. Výpis `pdf_compare` pak vrací stovky obrysů (`missing`) – chybí omezení na oblast prvku a `limit`. |
| PK-5 | ~~nízký~~ | B | **Opraveno 2026-12-20** (f71e9497 `cabinet.createTop`: atyp bez korpusu s deskou s obrysem): Volná pracovní deska jiného tvaru (L s oblouky, bez skříněk pod ní) nejde přes `worktop.create` (jen nad skříněmi); obejito prázdnou skříní a `cabinet.setBoardOutline`. Návrh: deska samostatně s obrysem (navazuje na PM5-10). |
| PK-6 | nízký | B | Předmět kabelového žlabu (`cableTray`) je jen rovný – v oblouku desky obejito profilem. Chybí žlab po dráze (oblouk / lomená čára). Výčet šablon v `item.place` (popis parametru) `cableTray` neuvádí. |
| PK-7 | ~~nízký~~ | B | **Opraveno 2026-12-20** (5b2767ef `cabinet.setSpace` › `drawerHeights`, `cabinet.addFitting` › `caster` / `foot`): Chybí kolečka / nožky jako díl nebo položka knihovny (`command_find` „kolečka“ nic) – u kontejneru obejito válcovými profily. `cabinet.setSpace` drawers dělí výšku rovnoměrně; nestejné zásuvky (n malých + 1 velká) jedním příkazem nejdou zadat. |
| PK-8 | ~~nízký~~ | B | **Opraveno 2026-12-20** (265494e3 `cabinet.addBoard` › `triangle` / `contour`; e1d04d27 šablona `lamela-20x20`): Chybí trojúhelníková noha / konzola pod desku (obejito uzavřenou cestou profilu) a lamela 20 × 20 v knihovně profilů. |
| PK-9 | ~~nízký~~ | A | **Opraveno 2026-12-27 (hláška rozměru 0 řekne, že díl jde vynechat podmínkou `when`):** `itemTemplate.flex` hlásí rozměr 0 jako chybu, i když parametr s min 0 znamená „díl vynechat“ (hák pultíku); chybí `when` / vynechání dílu při nule nebo jasná hláška, jak to zapsat. |
| PK-10 | ~~nízký~~ | D | **Opraveno 2026-12-19** (jména dílů ze záznamu a šablony, `cabinet.addBoard` vrací `created`): Díly šablony předmětu se ve výpisech (`pdf_compare` › `extra`) jmenují podle role („korpus:N“), ne podle jména dílu ze šablony – nejde poznat, který díl nesedí. `cabinet.addBoard` nevrací id nového dílce (`created: []`). |
| PK-11 | ~~nízký~~ | A | **Opraveno 2026-12-26** (hloubka obkladu se bere v každém místě z lamely, která tam je; `cabinet/slat-occlusion.test.ts`; výkres kusu okolí nekreslí vůbec): Podezření: ve vlastním pohledu skříně (`cabinet.createDrawingViews`) se jiný prvek za obkladem (kontejner) kreslí plnou čarou přes lamely – zákryt mezi prvky se zřejmě neodečítá. Ověřit testem. |
| PK-12 | ~~nízký~~ | D | **Opraveno 2026-12-19** (složení diakritiky `accentsFixed`, `lineRows`, oblasti viz PK-4; PM5-1 trvá): Diakritika v názvech oblastí z PDF se rozpadá; `pdf_facts` nenajde řady lamel ani vazby půdorys ↔ pohled (jako PM5-8). Program nebyl připojen, kontrola jen přes `drawing_render` (PM5-1 trvá). |

## Test obslužný pult knihovny 2 (2026-12-19)

Druhý pokus téhož pultu s připomínkami uživatele. První pokus hlásil „tvar odpovídá“, ale většina dílů byla
špatně (obklad, pultík, polička, nohy, žlab). Příčiny: hlavně čtení výkresu (díl z jednoho pohledu, chybný
detail dostal přednost před řezem a celkem) a kontrola okem bez srovnání po dílech; méně chybějící funkce.
Výkres, model a snímky zůstaly mimo repo.

| ID | Dopad | Kat. | Co a kde |
|---|---|---|---|
| PK2-1 | ~~střední~~ | D | **Opraveno 2026-12-19** (`verdict` ok / differs / unverified s `reason` v `pdf_compare`, selhání = unverified; nástroj `pdf_overlay` – výřez PDF s očíslovanými díly modelu po dílech; viz Rozhodl Code 42 ve STAV-podklad): Kontrola mostu: když `pdf_compare` spadne nebo vrátí 0 párů, AI to snadno přejde a ohlásí shodu podle celkového snímku. Návrh: výsledek „neověřeno“ jako samostatný stav ve výstupu i v pokynech mostu; nástroj na překryv výřezu PDF a `drawing_render` ve stejném měřítku (půdorys, řez, pohled) po dílech. |
| PK2-2 | ~~střední~~ | D | **Opraveno 2026-12-19** (pravidla v pokynech mostu, Rozhodl Code 43): Pokyny mostu pro čtení výkresu: každý díl ověřit ze dvou pohledů (půdorys + řez / pohled); při rozporu detailu s celkem (např. jiný počet přihrádek) rozpor nahlásit a dát přednost řezu a celkovému výkresu, ne mlčky vybrat. |
| PK2-3 | ~~střední~~ | A | **Opraveno 2026-12-20** (b7525953: vlastní obrys se klade počátkem 0,0, `profile.create` / `update` › `insert` = počátek, střed, roh, bod): `cabinet.addProfilePart`: vlastní profil se na dráhu klade středem své obálky, ne počátkem (0,0) obrysu – v řezu vyšel o polovinu šířky a výšky jinde. Popis příkazu ani `profile.create` neříká, kde je bod vložení; chybí volba zarovnání (počátek / střed / roh). Ověřit testem. |
| PK2-4 | ~~nízký~~ | B | **Opraveno 2026-12-20** (83322f77 `follow` › `fromAt` / `toAt` / `fromLength` / `toLength`): `cabinet.addBentBoard` › `follow` (hrany from / to) končí jen na celé hraně; konec uprostřed oblouku (obklad do poloviny půlkruhu) jde jen vlastní `path` s ručně spočtenými body a `arcs`. Návrh: konec jako podíl / délka na hraně. |
| PK2-5 | ~~nízký~~ | B | **Opraveno 2026-12-20** (c27e0c03 `cabinet.createDrawingViews` › `sectionAt`, `sections`; `cabinet.drawing` je vrací): `cabinet.createDrawingViews` dělá svislý řez jen středem skříně; řez jinde (přes nástavbu na desce) jde jen samostatným `section.create`, který se ke skříni nepřiřadí (`cabinet.drawing` ho nevrací). Návrh: poloha řezu / více řezů ve výkresu skříně. |
| PK2-6 | ~~nízký~~ | B | **Opraveno 2026-12-20** (e1d04d27: ocel lakovaná černá, nerez a LTD dub černý v paletě; PK-6 trvá): Plechové díly (trojúhelníková noha z plechu, zahnutý kryt) jdou jen jako deska s obrysem nebo profil s dekorem lamina – v paletě chybí kov (ocel lakovaná, nerez) a některé dekory dřeva (černý dub). Kabelový žlab po oblouku dál jen profilem (PK-6). |

## Test pult knihovny 3 (2026-12-19)

Třetí pokus: oprava poličky na kabelky podle připomínky uživatele („oblouček je jen bočnice, ne přes celou délku“).
Příčina chyby ve 2. pokusu: čtení výkresu – zaoblení se modelovalo jako profil po dráze, který se táhne po celé
délce; jen díly ze tří pohledů ukázaly, že zaoblené jsou pouze boční plechy. Zbytek pultu zůstal z pokusu 2.
Výkres, model a snímky zůstaly mimo repo.

| ID | Dopad | Kat. | Co a kde |
|---|---|---|---|
| PK3-2 | ~~nízký~~ | B | **Opraveno 2026-12-20** (265494e3: výstup `boardId` vedle `created`): `cabinet.addBoard` vrací prázdné `created` – id nového dílce (d17…) se zjistí až z `cabinet.parts`; při `setBoardOutline` hned potřebuji id. Návrh: vracet `boardId`. |
| PK3-3 | nízký | B | Plechová skříňka bez čela (bočnice + horní plech) nemá jednoduchý prvek: skládá se z desek s obrysem. Souvisí s PK2-6 (kov v paletě); návrh: šablona „plechový kryt“ (bočnice se zaobleným rohem + víko). |
| PK3-5 | ~~nízký~~ | B | **Opraveno 2026-12-20** (066223e7: ruční dílce se sečtou jen se shodným názvem): Po `setBoardOutline` se v `cabinet.parts` dva stejné černé plechy sloučí pod názvem role („podnož“) místo vlastního názvu dílu („polička bočnice L / P“). Návrh: seskupovat jen díly se shodným názvem. |
| Z1-2 | ~~nízký~~ | B | **Opraveno dřív, ověřeno 2026-12-27 (pořadí s maskou je v jádře, `drawing/paint-order.ts`, i pro SVG a PDF):** Maska značky (`SYMBOL_MASK_ROLE`) se řadí jen v plátně (`render/primitives.ts`); export SVG / tisk ji kreslí v pořadí výplně → čáry pod maskou mohou prosvítat. |
| Z4-1 | nízký | B | Import DXF: mez 60 000 prvků je společná pro celý soubor (`dxf/types.ts › DXF_LIMITS.total`); velká knihovna výrobce (např. 70 bloků po 800 čarách) nenabídne poslední bloky. Řešení: rozkládat a kreslit náhledy bloků až při zobrazení řádku. |
| Z1-3 | ~~nízký~~ | B | **Opraveno 2026-12-27 (kopie na vlastní místo se přeskočí; skupiny anotací jsou společné celému projektu, ta část neplatí):** `symbol.copyTo` kopíruje `annotationLayerId` bez kontroly cílového vlastníka a dovolí duplikát na stejný cíl. |
| MS-1 | ~~nízký~~ | B | **Opraveno 2026-12-27 (`worktop/marks.ts` počítá značky jednou na model a desku; stará nabídka skupiny zanikla):** Menu skupiny (`ui/worktop/JunctionMarks.tsx`, `WorktopMenu.tsx`): značky spojů a geometrie desky se počítají při každém překreslení překryvů vybrané desky; u velkých desek mezipaměť podle desky a skříněk. |
| S2-2 | ~~nízký~~ | B | **Neplatí 2026-12-27 (deska přes dvě sestavy už nejde založit, Tab píše „Pracovní deska“, Enter v okně Seskupit potvrzuje):** Deska přes skříňky dvou nesloučených sestav ve skupině zůstane přímým členem skupiny; ověřit kopii takové skupiny (dvojí cesta). Tab nad deskou ukazuje „Prvek“ místo „Deska“; Enter nepotvrdí okno Seskupit. |
| T1-1 | ~~střední~~ | B | **Opraveno 2026-12-29 (úsečky obrysu se porovnávají jen v pruzích se sousedními, `mesh/segment-stripes.ts`; výsledek je bod po bodu stejný. Měřeno na 19 320 trojúhelnících, šum v každé ose: ±0,15 mm 0,6 → 0,2 s, ±1 mm 3,6 → 0,5 s, ±4 mm 188 → 4,3 s):** 3D tvary, silueta sítě (kontrola rozdílu T1): u zvlněného povrchu (import GLB, sken) roste čas s počtem přehybů – šum ±0,15 mm na 19 320 trojúhelnících 0,5 s, ±1 mm 3,7 s, ±4 mm přes 80 s. Tvary z T2 trvají jednotky ms. Před importem GLB (fáze B) zjednodušit síť nebo siluetu počítat z rastru. |
| T1-2 | ~~nízký~~ | B | **Opraveno 2026-12-27 (oddělená tělesa dají v `element.outline2d` každé svůj obrys):** `outline2d/outline2d.ts`: obrys předmětu ze sítě bere jen největší část; kus ze dvou oddělených těles má přichytávání a výběr podle větší z nich. |
| T2-1 | ~~nízký~~ | B | **Opraveno 2026-12-27 (`item-template/tube-crossing.ts`; konec přivařený k vlastní noze a uzavřený rám projdou):** `item-template/shapes-tube.ts`: samoprůnik dráhy trubky se nehlídá (profil rotace ano); zkřížená dráha projde a řez v místě křížení může být chybný. |
| N1-1 | ~~nízký~~ | B | **Opraveno 2026-12-22** (etapa 2 soklu: hláška `plinth-locked`, Opravit zruší zámek): Zamčený společný sokl (nožky, etapa 1): u myčky se nepřeruší a v rohu nepřepočte pokos; chybí hláška. |
| N1-2 | ~~nízký~~ | B | **Opraveno 2026-12-22** (etapa 2 soklu: osa nožky = líc lišty + tloušťka + poloměr, hlídá i kontrola): Skříň na nožkách bez naložených dvířek: výchozí osa nožky je lišta + 20 mm (`LEG_CLEARANCE`), lišta má 16 mm a nožka poloměr 20 mm – zasahuje do lišty o 16 mm a kontrola „nožka před soklem“ to nehlásí. Návrh: rezerva = tloušťka lišty + poloměr nožky. |
| N2-1 | ~~nízký~~ | B | **Opraveno 2026-12-22** (bok se nad vratku zkrátí, jinak má výřez – navrh-nozky 6.1): Společný sokl (etapa 2): vratka zapuštěného a předsazeného soklu leží ve stejném místě jako bok, který stojí na podlaze (dva dílce přes sebe ve 3D; u nožek ne). Návrh: u strany, kterou sokl obchází, bok zkrátit nad sokl. |
| N2-2 | nízký | B | Dvě nespojené skupiny řad v jedné sestavě (linky proti sobě): odsazení konců a vratky vlevo / vpravo platí jen na první skupině (`furniture-assembly/rows.ts`). Posouzeno 2026-12-27: mění pravidlo navrh-nozky 19 a různá odsazení chtějí nová data – čeká na rozhodnutí. |
| N2-3 | nízký | B | Sokl, který vede jen pod kolmým ramenem (Od – Do kusu), nemá v editoru úchop ani kótu zapuštění; jde zadat číslem v panelu (`shared-setback.ts`). Posouzeno 2026-12-27: nové ovládání, čeká na pokyn. |
| N2-4 | ~~nízký~~ | B | **Neplatí, ověřeno testem 2026-12-27 (kóta se chytá hran jednotlivých lišt):** Přichycení kót v půdorysu bere u soklu do L obálku celého dílu, ne hrany jednotlivých lišt. |

## A5b-2 knihovna nábytku (kontrola rozdílu 2026-12-21)

Vyřízeno 2026-12-27 (testy `atyp-library/a5b2-fronta.test.ts`, `session/atyp-link.test.ts`):

- ~~riziko~~ odznak dlaždice: kopie se počítají jednou na model.
- ~~riziko~~ `updateAtyp`: opraveno už dřív (revize 2026-12-24), kóty, přepis grafiky i řez zůstanou.
- ~~riziko~~ falešné „Upraveno“ po otočení sestavy: platilo i u kusů na půl milimetru; hranice zaokrouhlení je jinde.
- ~~drobnost~~ import: poškozený soubor zůstane vedle a ohlásí se; stejný název v souboru dvakrát = druhá „(2)“;
  Vybrat ve výkresu bere i společné díly sestavy.

## 3D tvary – mezery z testu sanity (2026-12-22)

- 5: vlastní půdorysná značka šablony vzorcem (zavřené víko WC schová otvor mísy) – čáry vázané na míry, asi 1 den.
- 7: zavěšení předmětu s výškou na stěnu (umyvadlo se stěnou se nepohne) – úchyt „na stěnu“, 0,5–1 den.

## Osazení do nábytku (2026-12-22)

- fronta: polozápustné umyvadlo přes přední hranu desky (výřez otevřený do hrany; uživatel: teď ne).
- fronta: polodrážka pro dřez a varnou desku do roviny (zahloubení místo průchozího otvoru pod lemem).
- fronta: výchozí dřez jako dutá vana (dnes plné těleso, dutý jen pod deskou).
- fronta: elektro přístroje v nábytku podle popisu, který připravuje uživatel.

## Ukázka dům s podkrovím (2026-12-22)

Nalezeno při stavbě `?ukazka=dum-podkrovi`; opraveno 2026-12-22, obejití v ukázce jsou zrušená.

| ID | Dopad | Kat. | Co a kde |
|---|---|---|---|
| DP-1 | ~~střední~~ | A | **Opraveno 2026-12-22** (`9677d7ac3`: výška stěny se na sebe neptá). **Nekonečná rekurze (Maximum call stack)** ve výšce stěny: `wall-height/base-slab.ts` onWall → `wallGeometry` → `openingPlanCut` → výška stěny. Vyvolání: dvě podlaží se stropem, v obvodové zdi podkroví (nad zdí 1.NP) okno s parapetem 1 150–1 500, pak `roofWindow.place`. |
| DP-2 | ~~střední~~ | A | **Opraveno 2026-12-22** (`eaf3215eb`, `76d31eeba`: povrchy končí pod šikminou, líc přes dvě stěny se dělí). `covering/wall-surfaces.ts` faceHeights nezná připojení ke střeše: malba a obklad podkroví jsou obdélník do výšky místnosti a ve 3D trčí nad střechu. Vyvolání: místnost v podkroví se štítem, `covering.assign` na stěny. |
| DP-3 | ~~střední~~ | A | **Opraveno 2026-12-22** (`eaf3215eb`: podlaha, podhled a výměra bez otvoru, STAV-desky Rozhodl Code). Podlaha a podhled místnosti neznají otvor schodiště (3D: podlaha přes schodišťovou díru) a plocha horní haly díru započítá. Vyvolání: schodiště s otvorem ve stropě, místnost kolem něj, podlaha místnosti. |
| DP-4 | ~~střední~~ | A | **Opraveno 2026-12-22** (`4c76f490b`, `865c51df8`: štít jde ke krytině). Po `slab.joinRoof` končí štítová zeď připojená ke střeše vodorovně u podhledu: `wall-roof/underside.ts` roofFaces bere jen nejnižší vrstvu. Vyvolání: strop podkroví spojit se střechou, pak `wall.attachRoof` na štít. |
| DP-5 | ~~střední~~ | A | **Opraveno 2026-12-22** (`e0e2858e5`: otvor se zrcadlem a obkladem podstupnice). Vygenerovaný otvor schodiště do U je o 20 mm kratší než obklad poslední podstupnice a nad mezerou mezi rameny nechá pruh desky. Obejití: `slabOpening.setOutline`. |
| DP-6 | ~~střední~~ | A | **Opraveno 2026-12-22** (`f2aeeb2d9`: příčka se napojí na zeď pod obvodem). Příčka podkroví ze stropu (pod skladbou podlahy −150) ve 3D prochází obvodovou zdí 1.NP do fasády, když zeď 1.NP končí na úrovni podlaží. Obejití: zdi 1.NP do horního líce stropu. |
| DP-7 | ~~střední~~ | A | **Opraveno 2026-12-22** (`32411a223`: rozsah s celými texty). Rozsah kresby na výkrese počítá z textu jen vztažný bod (`sheet/source.ts` envelope): výšková kóta u hřebene a popis skladby na kraji řezu jsou na listu seříznuté. Vyvolání: pohled s výškovou kótou hřebene dát na list. Obejití: `sheet.cropDrawing` s větším obdélníkem. |
| DP-8 | ~~střední~~ | A | **Opraveno 2026-12-22** (`fd99ca57e`: společná krokev). `roofWindow.place` s `fitRafters`: okna v sousedních polích dostanou dvě krajní krokve přes sebe (o 63 mm; `roof-frame/trimmers.ts` holeRafterPositions). |
| DP-9 | ~~střední~~ | A | **Opraveno 2026-12-22** (`fd99ca57e`: volba platí). `roofFrame.create` / `update` › `gableRafters: false` se nikde nečte (`roof-frame/rafters.ts` planePositions). |
| DP-10 | ~~střední~~ | C | **Opraveno 2026-12-22** (`32411a223`: změna listu pohledy nekreslí). `sheet.place` kreslí pokaždé celý pohled znovu (mezipaměť platí pro jeden model): v zařízeném domě ~0,36 s na kresbu, 9 kreseb ~3,3 s. |
| DP-11 | ~~nízký~~ | A | **Opraveno 2026-12-22** (`b6b16d6fa`: překryv hledí na výšku). `model.check › overlap` nehledí na výšku: rovnoběžné zdi jednoho podlaží nad sebou hlásí jako překryv (`check/walls.ts`). |
| DP-12 | ~~nízký~~ | A | **Opraveno 2026-12-22** (`fd0e4b9db`, `d89d783e8`: výška za rovinou, zakrytí střechou). Řez rovnoběžný s hřebenem: štít zčásti za rovinou řezu se promítne celý (`section/projection.ts` wallProjection). Obejití: `range.top` řezu. |
| DP-13 | ~~nízký~~ | A | **Opraveno 2026-12-22** (`17f9436df`: jen desky pod rovinou řezu). `planLevelDim.create` v podkroví bez `ref` vezme sádrokartonový podhled (+5,564 místo +3,000). |
| DP-14 | ~~nízký~~ | A | **Opraveno 2026-12-22** (`17176dd2a`, `4b6a6a49a`: popis jde posunout a je nad stěnami). Popisek střešního okna leží na hraně zdi a nejde posunout (`opening.setTagOffset` střešní okna odmítá). |
| DP-15 | ~~nízký~~ | A | **Opraveno 2026-12-22** (`36edb1521`, `ca416f741`: čára okapu, neprůhledné sklo, 3D štít bez schodů). Pohled na střechu: šrafa krytiny nedojde k okapu; přes skla oken je v pohledu vidět celý interiér; ve 3D má štít u okapu navíc schodovité hrany dílků. |
| DP-16 | nízký | A | **Opraveno 2026-12-22** (spára stejných zdí `40d891b0e`; pozednice po rozhodnutí uživatele „Ano, dotáhnout“: rovná je jen koruna přímo pod trámem, vrstvy vedle něj jdou k šikmině). **Část o pozednici nahrazuje rozhodnutí uživatele z 1. 1. 2027** („Ano, u všech“, „Schvaluji obojí“): nosná vrstva končí rovně v celé šířce, viz `STAV-steny.md` bod 5. Pozednice zastavila připojenou nadezdívku přes celou tloušťku – pod šikmým podhledem zůstala mezera; rovnoběžně napojené zdi stejného typu měly v řezu a pohledu viditelnou spáru. |
| DP-17 | nízký | A | **Opraveno 2026-12-22** (`c2ea906cb`: kde podél stěny není podlaha, sokl chybí v délce, ploše i kresbě a pás převezme úprava nad ním). Soklová lišta podél otvoru schodiště: délka lišty a pás 80 mm ve výkazu povrchů jdou i přes stěnu nad otvorem, kde podlaha není. |
| DP-18 | nízký | A | **Opraveno 2026-12-22** (`b97409f69`: hloubka se u šikmé střechy porovnává v bodě i pro šrafu a barvu; čelo vikýře a koruna zdi pod střechou mají obrys). Šrafa krytiny v pohledu na střechu má mezery nad krokvemi a u bočních stěn vikýře (`strechy-pozednice`, `stresni-okna`, `vikyr` › Jižní); bylo i před opravami. |
| DP-19 | nízký | A | **Opraveno 2026-12-22** (Kontrola modelu › Zkontrolovat podlaží, `roofWindowGap`: která okna, jaká mezera, kolik je potřeba; jen upozorní). Dvě střešní okna blíž u sebe, než je šířka krokve: společná krokev mezi nimi se u otvorů přeruší a výměny nemají o co opřít. |
| ZAK-1 | vyřešeno | A | ~~Kontrola rozdílu Z1c/Z1d, jen z čtení kódu: `footing/foundation.ts` disjoint dělí překryv mezi všechny pasy i s bouranými a variantními a dá ho dřívějšímu. Nový pas na místě bouraného tak může přijít o objem i ve výkazu s filtrem „nový“. Vyvolání: bouraný a nový pas přes sebe. Oprava: dělit jen mezi pasy téže varianty a stavu, ohlídat kresbu.~~ 2026-12-28: Potvrzeno jen u variant: bouraný a nový pas si beton neberou už od Z3, základ z varianty ale hlavnímu pasu objem vzal, byl-li v seznamu dřív, a dvě varianty si ho braly navzájem. Teď hlavní model bere variantě vždy, varianta jiné nikdy (`footing/bands.ts`). |
| R2812-6 | vyřešeno | A | ~~Dva totožné pasy kreslené čarou přesně na sobě (stejné konce) se spojí jako roh a vyjdou s nesmyslným objemem: pas 5 m má 23,7 m³ místo 1,59 (`footing/free-joins.ts`, roh dvou čar téhož směru). *(oprava ZAK-1)*~~ 2026-12-29: Pasy téhož směru ze společného bodu leží na sobě a roh netvoří (`footing/free-joins.ts`); totožné, obrácené i delší pasy mají objem jednou (23,7 → 1,59 m³). Příkaz takový pas nezaloží, týká se starších souborů a úprav. |
| MCP2312-1 | nízký | A | E2e `most-nazivo` ve worktree vždy spadne: místní port náhledu je podle worktree (4320–4379), most pouští jen adresy z `LIVE_ORIGINS` (port 4317 z CI). Obejití: pustit s `CI=1`. Oprava: v tomto testu pevný port 4317; seznam adres v programu nerozšiřovat. |
| VO2612-1 | střední | A | **Opraveno 2026-12-26** (Kontrola modelu › „základ nemá výšku“, `footingFlat`; výjimka v zátěžové zkoušce zrušena, geometrie se nemění). Zátěžová zkouška (semínko 7, ukázka `zaklady`): vrstva desky na terénu tlustší, než je základ hluboký (`slabType.addLayer`, 12 m), stáhne horní líc základu pod jeho spáru. Základ nemá výšku a zmizí z kresby, 3D, výkazu i IFC bez upozornění; `footing/check.ts` ho nehlásí. Oprava: kontrola modelu „základ nemá výšku“ a zrušit výjimku v `testing/stress/checks.ts`. |
| VK2612-1 | střední | A | **Opraveno 2026-12-27** (`section-dim/spread.ts`, test `cabinet/chain-numbers.test.ts`: žádná dvě čísla se nekryjí v 1 : 10, 1 : 20 a 1 : 25, ani na otočeném listu). Automatické kóty nábytku po dílcích: čísla krátkých úseků vedle sebe se překryla („20“ a „18“ vypadalo jako „2018“), i na výkresu kusu v PDF. |
| VK2712-1 | střední | A | **Opraveno 2026-12-27** (`cabinet/assembly-dims.ts`, test `cabinet/assembly-dims.test.ts`: žádná kóta přes kresbu a žádná dvě čísla na sobě v 1 : 10, 1 : 20 a 1 : 25, ve všech pohledech i na otočeném listu). Výkres sestavy z více skříní: každá skříň měla vlastní řetězy kót, svislé řady ležely přes kresbu a čísla sousedů se kryla („1118“). |
| RN2712-1 | vyřešeno | A | ~~Položky stylu nábytku, které v řezu a pohledu jen zapínají a vypínají díly: pojezdy (`cabinet.viewTrack`), kolečka (`viewRoller`), nožky (`viewLegs`), klipy (`viewClips`), tvary desek (`viewShapes`), grafika (`viewGraphics`), čalounění (`viewUpholstery`). Panel u nich nabízí pero, typ čáry a barvu, kresba je zahodí a bere pero pohledu (`cabinet/section.ts` perBoard, `section/draw.ts` drawProjection). Oprava: předat položku dílce jako `edge`, nebo pero v panelu nenabízet. Nalezeno při opravě pera řezu (`cabinet.cutBold`).~~ 2026-12-28: Pohledové hrany dílu se kreslí perem, typem čáry a barvou své položky (`cabinet/section-shapes.ts` `partItem`), obrys grafiky také; výchozí kresba beze změny. Řezaný kus drží čáru položky „Řez nábytkem tlustou čarou“. |
| ZN2812-1 | ~~střední~~ | A | **Opraveno 2026-12-28** (jedna lišta `ui/safe/UpdateBanner.tsx`, poznání příčiny `platform/program-part.ts`, test `e2e/nova-verze.spec.ts`): Zkouška nanečisto: po vydání nové verze webu stará otevřená stránka nestáhne části načítané až na vyžádání. Export PDF to nově řekne a poradí (uložit, načíst znovu); 3D na výkrese (`platform/view3d-drawer.ts`) a odečítání těles (`solid-kernel.ts`) zatím jen zapíšou chybu do konzole nebo napíšou obecnou hlášku. Oprava: jedna lišta „Vyšla nová verze“ podle `verze.txt`. |
| ZN2812-2 | nízký | A | **Opraveno 2026-12-28** (`commands/assembly/row-create.ts`, test `furniture/numbering.test.ts`; čísla stojících kusů se nemění). První kuchyňská linka po skříni A01 dostane číslo A14 (nebo A10), protože čísla spotřebují její členové. Ve výkresech čísla nejdou za sebou. |
| ZN2812-3 | nízký | D | **Opraveno 2026-12-28** (`assembly-editor/assembly-dims.tsx` a na výkresu kusu `cabinet/assembly-dims.ts`, testy vedle). Editor sestavy: když se horní řada liší šířkou od spodní, chybí u ní celková kóta šířky. |
| ZN2812-4 | nízký | A | **Opraveno 2026-12-28** (`ceiling/section.ts` rámeček pod plochy za řezem s odkazovou čárou, `ceiling-sheet/main-section.ts` posun čísla, test `ceiling-sheet/sheet.test.ts`; listy založené dřív si polohu čísla nechají). Výkres podhledu na list, řez 1 : 50: kóta „150“ mezi podhledem a stropem leží přes výškovou značku „+3,000“ a rámeček „+2,850“ přes čáru pásu. Vyvolání: místnost 4 200 × 3 000, strop 3 000, předloha *Pás s LED*, *Výkres na list*. |
| ZN2812-5 | nízký | A | **Opraveno 2026-12-28** (`appliance/problems.ts` heightFix, test `appliance/linka.test.ts`: *Snížit* / *Zvýšit linku na 900*). Linka vysoká 920 mm: myčka hlásí niku 882 mm místo 815–875 mm, ale na rozdíl od ostatních hlášek nenabídne opravu (vyšší sokl nebo nižší linka). |

## Rychlost příkazů (měření 2026-12-31)

Na ukázkovém domě a domě s podkrovím je běžný příkaz pod 100 ms. Přes 300 ms trvá jen ten, který poprvé po změně
potřebuje kresbu pohledu nebo řezu (*Popsat vše* v pohledu, vložení pohledu na list, *Skrýt čáru*).

| ID | Dopad | Kat. | Co a kde |
|---|---|---|---|
| RP3112-1 | nízký | B | První kresba fasády nebo řezu domu trvá 0,5–2 s. Čas je rozprostřený: průniky ploch asi 30 % (`section/nearer.ts`, `covering/robust-clip.ts`), kusy nábytku asi 15 % (`section/furniture.ts`), zakrývání hran asi 25 % (`section/occlude.ts`). Další zrychlení by chtělo jiný postup, ne drobnou opravu. |
| RP3112-2 | vyřešeno | B | ~~Pas po vlastní obloukové čáře nemá mez úhlu, stěna ji má (350°); obří oblouk se v půdorysu kreslí asi 10 s.~~ 2027-01-01: Pas má stejnou mez jako stěna (350°, 1 km), hlídá se jen nově zadaná čára (`commands/footing/place-new.ts`). Test opakovatelnosti zátěžové zkoušky běží zase na všech příkazech. |
