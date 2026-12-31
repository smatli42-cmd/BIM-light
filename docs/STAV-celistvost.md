# Kontrola celistvosti modelu – stav (revize 2026-12-02, kolo 2 oprav, 2026-12-03)

Zadání: TOP 5 bod 2 v `docs/revize/99-souhrn.md`. Celistvost = každý odkaz v modelu (na prvek, typ, podlaží,
hostitele, materiál, člena skupiny) míří na záznam, který existuje. Nápověda: `docs/napoveda/zaciname/kontrola-modelu.md`.
Scény: `?ukazka=kontrola-modelu`, `?ukazka=skupiny-schodiste`.

## Hotovo (2026-12-03)

- **Funkce jádra a dotaz (41-1)** – `packages/core/src/integrity/`: `checkIntegrity(model)` vrací seznam porušení
  (druh, část modelu, id, pole, cíl, česká hláška, chyba / varování). Druhy: odkaz do prázdna, odkaz na prvek
  jiného druhu, zdvojené id, klíč ≠ id, zdvojený díl generátoru, zdvojené označení okna, prvek ve dvou skupinách,
  nečíslo, chybějící část modelu, poškozený tvar; varování = neškodný zbytek v pohledu. Nic neopravuje.
  Dotaz `model.integrity` (skupina Kontrola). Testy `integrity/integrity.test.ts` (15).
- **Kontrola po každém AI scénáři a po stavbě každé ukázky (43-2)** – `testing/integrity-setup.ts` (po každém
  testu s `aiClient()`), `samples/samples.test.ts` (všech 92 ukázek). **Nález:** jen jeden – trám se zakončením ke
  smazané střeše (`roof-frame/follow.test.ts`); opraveno (`beam/follow.ts` `followBeamCuts`). Ukázky: bez nálezu.
- **08-1 (vysoký) schodiště ve skupině** – mazání skupiny, přenos změn do propojených instancí, kopie na podlaží
  a seskupení znají schodiště, jeho zábradlí a otvor ve stropě (`group/stairs.ts`). Testy `group/stair.test.ts` (5).
- **06-1 smazání podlaží** – „je podlaží prázdné?“ počítá vše se `storeyId` (schodiště, zábradlí, otvory v deskách,
  skupiny, výškové kóty půdorysu, značky typu); po smazání se uklidí 3D pohledy, výkazy a výškové kóty na úroveň
  podlaží (`model/storey-use.ts`). Testy `commands/project/storey-delete.test.ts` (3).
- **07-1, 18-2 kopie otvoru schodiště** – kopie je samostatný otvor; kopíruje-li se i schodiště, patří kopii
  schodiště (`slab-opening/copy.ts`). Testy `transform/slab-opening-copy.test.ts` (4).
- **13-1 smazání materiálu** – jedna tabulka míst, kde typ drží materiál (`material/holders.ts`): skladby, typy
  stěn, trámů, povrchů, schodišť, zábradlí, podbití přesahu střechy; `material.delete` ji použije pro dotaz i náhradu.
  Testy `material/delete.test.ts` (4, i „každý materiál projektu“).
- **16-1 označení kopií oken** – každá kopie okna / dveří dostane vlastní označení (`window/tags.ts`
  `putOpeningCopies`): kopie otvoru, stěny, zrcadlení, otočení, schránka, duplikace podlaží, propojené skupiny.
  Testy `window/copy-tags.test.ts` (4).
- **09-2 sloučení stěn** – elektro, značka typu, výškové kóty, popis skladby, vazba obrysu desky, pozednice
  a vetknuté schodiště druhé stěny přejdou na sloučenou; stěny s různou výškou, stavem nebo polohou těla se
  nesloučí (`wall/merge-refs.ts`). Testy `commands/wall/merge.test.ts` (4).
- **02-1 kontrola při otevření souboru** – `parseProject` vrací `issues`; sandbox ukáže pruh „Kontrola modelu“
  se seznamem (`ui/project/IntegrityBanner.tsx`), v info boxu Kontrola › Zkontrolovat celý model. Testy
  `persistence/project-audit.test.ts` (5), e2e `kontrola-modelu.spec.ts` (3).
- AI scénář `ai/scenario-integrity.test.ts`; `slabOpening.list` nově vrací `generatorId`.
- Migrace nebyla potřeba (tvar dat se nezměnil).

Všechny nálezy z kola 2 při ověření proti dnešnímu kódu platily (každý nejdřív chytil červený test).

## Rozhodl Code (k potvrzení)

1. **Kontrola nic neopravuje** a model nemění (vzor Revit Audit bez opravy). Zbytky v pohledech (skrytí nebo
   přepis grafiky už smazaného prvku) jsou jen **varování**.
2. **Zábradlí na schodišti a otvor ve stropě patří schodišti** (jako otvor své stěně): do skupiny jde jen
   schodiště, zábradlí a otvor jdou s ním; samotné zábradlí ze schodiště do skupiny nejde (hláška). Volné zábradlí je od 31. 12. 2026 členem samo (A20).
3. Po přenosu změny mezi propojenými skupinami se otvory schodišť přepočítají znovu (bez zamknutí).
4. **Zakončení trámu** k prvku nebo střeše, které zanikly, se zruší (čelo zůstane kolmé – tak se kreslilo i dřív).
5. **Smazání podlaží:** 3D pohled smazané podlaží vypustí z výběru (pohled jen s ním ukáže zase všechna podlaží),
   výkaz ho vypustí z filtru, výškové kóty a kóty v řezu na úroveň podlaží zaniknou (jako kóty smazaného prvku).
6. **Kopie otvoru schodiště** je obyčejný ruční otvor; zkopíruje-li se zároveň schodiště, je to otvor kopie.
7. **Použití materiálu:** číslo „skladeb“ v hlášce a v panelu Materiály = skladby a typy, které materiál drží
   (dřív jen typy stěn a desek). Nad nulou jde materiál smazat jen s náhradou.
8. **Kopie okna / dveří** dostane nejmenší volné označení a uloží si ho (Revit: Mark kopie je nový). Platí i pro
   instance propojené skupiny a pro duplikaci podlaží; originál si označení nechá.
9. **Sloučení stěn:** odmítne se při různé výšce (spodek, vršek, horní profil, připojení ke střeše), stavu,
   variantě nebo poloze těla. Značka typu a popis skladby druhé stěny přejdou, jen když sloučená stěna vlastní
   nemá (jedna stěna = jedna značka), jinak zaniknou. Půdorysné kóty druhé stěny od kola 7 přecházejí na
   sloučenou stěnu (`docs/STAV-schranka-koty.md`, Rozhodl Code 10–15).
10. Kontrola při otevření souboru – viz `docs/STAV-odolnost.md`, Rozhodl Code 10–13.

## Otevřené

- **09-2 zbytek:** hotovo v kole 7 (2026-12-04) – půdorysné kóty se při sloučení převádějí, viz
  `docs/STAV-schranka-koty.md`.
- **Opravný příkaz** („Vyčistit sirotky“) není. Zadání ho připouští jen jako pojmenovaný příkaz s Undo; chce
  rozhodnutí uživatele, co se má s kterým druhem porušení stát (smazat / přepojit / nechat).
- **Starší soubory** mohou mít zdvojená označení oken z dřívějších kopií – pruh je ohlásí; oprava: Přečíslovat
  okna / dveře.
- Mimo zadání, stejné vzorce (nálezy revize): 06-5 (`storey.duplicate` nekopíruje schodiště a zábradlí), 07-2
  (kopie konzolového schodiště nese vazbu na původní stěnu), 01-12 (převázání výšek při vložení podlaží nezná
  schodiště), 19-2 (kopie střechy vikýře nese `generator`), 08-6 (zbytek skupin); 08-2 viz `docs/STAV-chyby-prikazu.md`.
- `commands/editor.ts` má 237 řádků (limit 250) – další navázaný přepočet už do vlastního souboru.
