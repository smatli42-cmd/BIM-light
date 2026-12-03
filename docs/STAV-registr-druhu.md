# Stav – registr druhů prvků (opravy z revize, kola 5a a 5b)

Zdroj: `docs/revize/99-souhrn.md`. Kolo 5a, hotovo 2026-12-03. Nálezy: 01-10, 06-4, 06-5, 06-1 (sjednocení
seznamu), 07-4, 34-2, 41-2. K vyzkoušení: `?ukazka=registr-druhu`, nápověda Začínáme › Podlaží.
Kolo 5b (výběr v rozhraní, 2026-12-03) je dole v oddílu „Kolo 5b“.

## Co bylo špatně

- Tabulka základu 7 (`CROSS_RULES`) znala 10 druhů; ostatní (schodiště, zábradlí, krov, vikýř, 2D kresba,
  řezy, anotace řezu, značky, skupiny) si každá služba vyjmenovala sama a pokaždé jinak (01-10, 06-4).
- Kopie podlaží neuměla schodiště a zábradlí (06-5); kopie a mazání podlaží měly dva různé seznamy „co patří
  podlaží“ (06-1). Výběr rámečkem vracel 7 druhů (07-4). Skrytí, izolace a „jde vybrat“ v pohledu znaly jen
  stěny, desky, střechy, trámy, otvory a místnosti (34-2). Dotazy `element.graphics` a `element.find` neznaly
  schodiště, zábradlí, místnost ani elektro (41-2).

## Co je teď

**Registr** = tabulka základu 7 rozšířená na **21 druhů** (`packages/core/src/rules/`): `kind-types.ts`
(sloupce), `kinds-build.ts` (stěna, deska, střecha, trám, schodiště, zábradlí, krov, vikýř), `kinds-hosted.ts`
(otvor, otvor v desce, místnost, elektro, skupina), `kinds-annot.ts` (kóta, výšková kóta půdorysu, značka
stěny, 2D kresba, řez, výšková kóta / kóta / popis skladby v řezu), skládá `cross-rules.ts`. Uložený tvar
modelu ani `SCHEMA_VERSION` se nezměnily.

Nové sloupce: `part` (část modelu), `category` (vrstva a grafika), `annotation` (řídí skupina anotací),
`home` (patří podlaží / podlaží nebo řezu / řezu / střeše / budově), `heightBound` (vazba výšky na podlaží),
`typePart` (kde má typy), `selectionKey` (klíč `SELECTION_KEYS`), `groupMember`, `viewHide` (skrývá se sám /
s hostitelem / volná anotace / nikdy). Staré sloupce zůstaly beze změny významu.

Společné funkce (`rules/items.ts`): `itemOf` (prvek podle id), `itemsOfKind`, `allItems`, `storeyItems`
(prvky podlaží), `itemStorey`, `itemSection`, `hostIdsOf`, `selectionByKind` (id → výběr po klíčích),
`updateItems`, `kindName` (česky „kdo, koho“). `rules/parts.ts` = části modelu, které prvky nejsou (typy,
pohledy, nastavení).

**Test úplnosti** (`rules/registry.test.ts`): každá část modelu se záznamy je buď druh, nebo definice; každý
záznam ukázkového domu má řádek; sloupce souhlasí se záznamy; `SELECTION_KEYS` ↔ druhy ↔ `MOVERS`; druhy členů
skupin ↔ sloupec `groupMember`. Nová část modelu nebo klíč výběru bez řádku = červený test nebo chyba překladu.

## Kdo registr čte

| Služba | Soubor | Nález |
| --- | --- | --- |
| Kopie podlaží (vše, co má v `MOVERS` kopii) | `commands/project/storey-duplicate.ts` | 06-5 |
| Mazání podlaží – „co na něm leží“ a „co k němu sahá“ | `model/storey-use.ts` | 06-1 |
| Kopie skupiny na podlaží | `group/storeys.ts`, `group/copy.ts` | 06-1 |
| Druh člena skupiny | `group/members.ts` | 06-4 |
| Výběr rámečkem (všech 14 klíčů) | `selection/box.ts`, `box-pickers.ts`, `rect.ts` | 07-4 |
| Dočasné a trvalé skrytí, izolace | `view/temporary.ts`, `view/hidden.ts`, `commands/view/*` | 34-2 |
| „Jde vybrat“ v pohledu | `view/selectable.ts` | 34-2 |
| Dotazy `view.hidden`, `view.temporary` (vrací druh) | `queries/hidden.ts` | 34-2 |
| `element.info` (obecná karta), `element.graphics`, `element.find` | `selection/element-info-other.ts`, `queries/element-graphics.ts`, `selection/find.ts` | 41-2 |
| `selection.delete` (parametry = klíče výběru) | `commands/edit/delete.ts` | 06-4 |

Části závislé na geometrii nejsou v tabulce (jádro registru je jen data), ale v typované tabulce u služby:
`BOX_PICKERS` (obrys pro rámeček po klíčích), `FACTS` (vlastnosti pro grafiku po druzích), `FOUND` (mazání).
Chybějící řádek v nich neprojde překladem.

## Rozhodl Code (k potvrzení)

1. **Registr je rozšíření `CROSS_RULES`**, ne druhá tabulka; druhem je i skupina, krov, vikýř, značka stěny
   a anotace řezu. Základ 7 se nemění.
2. **Opravené sloupce:** deska hostí otvor v desce; střecha otvor, krov a vikýř; schodiště zábradlí.
   Elektro prvek je v jádře vybíratelný (má klíč `electroIds`).
3. **Izolace (Alt+I) skryje i schodiště, zábradlí a elektro** (Revit HI), ale volné anotace nechá – kóty,
   výškové kóty, 2D kresbu a značky řezů. Ty skryje jen výslovné skrytí. Značka stěny se skryje sama nebo se
   svou stěnou.
4. **`view.hidden` a `view.temporary` vrací u každého prvku `kind` a `category`**; smazaný prvek má `kind: null`
   (dřív se hlásil jako otvor). Skupinu, krov a vikýř skrýt nejde – hláška řekne proč.
5. **Výběr rámečkem:** nové druhy se vybírají vždy (filtr kategorií má jen čtyři přepínače); výškové kóty
   půdorysu jdou s přepínačem Kóty; rámeček vrací i značky automatických pohledů.
6. **`element.info`:** druh bez vlastní karty dostane obecnou (`kind: 'other'`: název druhu, podlaží nebo řez,
   typ, vrstva). V aplikaci se proto karta ukáže i nad schodištěm, zábradlím a dalšími.
7. **`element.graphics`** bere jako `viewId` i řez; druh bez grafiky (skupina, krov, vikýř) odpoví „nemá
   vlastní grafiku“. **`element.find`:** kategorie = všechny druhy, výsledek má navíc `others`; bez kategorií
   hledá ve všech.
8. **Kopie podlaží** bere vše, co má kopii v `MOVERS`: nově schodiště, zábradlí, 2D kresbu a výškové kóty.
   Nekopíruje značky stěn, řezy a skupiny (členové se zkopírují jako samostatné prvky – jako dřív).
9. **`selection.delete`** přijímá všechny klíče `SELECTION_KEYS` (nově `electroIds`, `planLevelDimIds`) a starší
   `levelDimIds`. Pořadí mazání a kaskády zůstaly ruční (viz Otevřené 2).

## Zbylé ruční výčty (další kola)

**Kolo 5b – výběr v rozhraní:** hotovo, viz oddíl „Kolo 5b“ dole.

**Kolo 5c – info box, vrstvy, Skrýt / Izolovat (59-3, 63-1):** `session/temporary.ts` `selectedElements`
(7 druhů – schodiště myší skrýt nejde, příkazem ano), názvy v `session/hidden.ts`, směrovač info boxu,
`drawnSince`.

**Jen poznámka (mimo kola 5):** 3D (`view3d/reveal.ts` – 55-3), IFC (57-2), editor typů (62-3, 48-2) mohou
brát `itemOf` a `typePart`; 09-2 a 06-6 beze změny.

## Otevřené

1. **Nečtené sloupce** `movable`, `offsettable`, `lockable`, `lengthDimension`, `angularDimension`,
   `deletable`, `hosts` zůstaly (zadání: nemazat). U nových druhů jsou vyplněné podle skutečného chování, ale
   žádná služba je nečte. Návrh: buď je napojit (přesun, odsazení, zámek kót), nebo po dohodě zrušit.
2. **Mazání po druzích:** `onDelete` nových druhů je jen popis; `selection.delete` má pořadí kroků ručně
   (kaskáda stěn, otvory, 2D kresba se zámkem). Úplné řízení registrem = „mazač“ u každého druhu.
3. **Skrytí anotací v okně řezu:** výšková kóta, kóta a popis skladby v řezu mají `viewHide: 'never'` – kresba
   řezu je neumí vynechat.
4. **01-12:** vršky po vložení podlaží (`rebindTops`, `keepTops`) by měly brát `heightBound`; schodiště tam
   chybí. Také 06-2, 06-3.
5. Přichytávání schodiště a zábradlí není v tabulce (sloupec `snaps` mají prázdný, body dává nástroj).
6. Dotaz pro AI „výběr rámečkem“ – hotovo v kole 5b (`selection.box`).
7. 34-4: množina skrytých se staví při každém volání (výkon, neřešeno).

## Kolo 5b – výběr v rozhraní po druzích (2026-12-03)

Nálezy 04-3 (část o výběru), 52-2, 52-1, 50-5 a otevřený bod 6. K vyzkoušení: `?ukazka=registr-druhu` (bod 5
v popisu scény), nápověda Začínáme › Ovládání › Výběr rámečkem a Ctrl+A.

**Co bylo špatně:** `Selection` měla 13 samostatných polí a `set(…)` s 13 pozičními parametry (49 volání, často
řada prázdných polí). Shift + rámeček předával jen 11 parametrů, takže zrušil vybraná schodiště a zábradlí
(52-1); rámeček a Ctrl+A uměly 7 druhů (50-5).

**Co je teď:**

- **Klíče výběru** `PICK_KEYS` (`packages/core/src/selection/keys.ts`) = `SELECTION_KEYS` z registru + jeden klíč
  `levelDimIds` pro anotace okna řezu (druhy s `home: 'section'`). Stejné klíče bere `selection.delete`.
  `pickKeyOf` / `pickIdsOf` rozdělí id libovolných druhů podle klíčů.
- **`Selection`** (`apps/sandbox/src/session/selection.ts`) drží jeden záznam „klíč → id“. Zápis jen přes
  `setKinds({ wallIds, slabIds })`, `only('stairIds', [id])`, `add` (sloučí po klíčích), `remove`, `toggle(klíč,
  id)`, `clear`; čtení `of(klíč)`, `byKind()` (= parametry `selection.delete`), `ids()`, `sole(klíč)`.
  Pohodlné čtení (`walls`, `stairs`, `singleRoof`…) je odvozené z téhož záznamu. Poziční `set` a třináct
  `toggleX` je pryč. Pročištění po změně modelu jde přes registr (`pickKeyOf`), přesun přes `SELECTION_KEYS`.
- **Rámeček, Shift + rámeček a Ctrl+A** (`interaction/tools/select/box-pick.ts`) berou výsledek jádra
  `boxSelect` / `selectAll` pro všechny druhy; Shift slučuje po klíčích.
- **Výběr podle id** (`selectIds` v `session/groups.ts`: skupiny, Tab, 3D, kontrola modelu) a výběr v okně řezu
  určují klíč každého prvku registrem.
- **Dotaz pro AI `selection.box`**: rohy `a`, `b` + `viewId` (+ `crossing`, `filter`) → id po klíčích výběru,
  stejně jako myší; bez rohů = Ctrl+A. Výsledek jde rovnou do `selection.move / copy / delete`.

**Testy:** jádro `selection/keys.test.ts` (3), krok ve scénáři `ai/scenario-registr-druhu.test.ts`; sandbox
`session/selection.test.ts` (5), `interaction/box-select.test.ts` (5); e2e `vyber-druhy.spec.ts` (3).

### Rozhodl Code v kole 5b (k potvrzení)

- **5b-1 Výškové kóty půdorysu mají vlastní klíč** `planLevelDimIds` (dřív ležely ve společném seznamu
  s anotacemi řezu). `selection.levelDims` je vrací dohromady, takže info box a zvýraznění se nezměnily.
- **5b-2 Ctrl+A = rámeček přes celý pohled** (`selectAll` v jádře), ne `storeyItems` + „jde vybrat“. Důvod:
  musí platit totéž co pro rámeček – filtr kategorií, viditelnost kót, schodiště kreslené i na horním podlaží,
  značky řezů. Jde to přes registr (`BOX_PICKERS` po klíčích).
- **5b-3 Elektro značky rozhraní nevybírá** (rámeček, Ctrl+A ani výběr skupiny), i když je jádro vrací: sandbox
  je neumí zvýraznit, vybrat klikem ani ukázat v info boxu, a Delete by mazal něco, co není vidět jako vybrané.
  Jediný ruční seznam: `NOT_PICKED` v `session/selection.ts`. Dotaz `selection.box` je vrací.
- **5b-4 Značky pohledů (elevation) rámeček nebere**, jen značky řezů – stejně jako klik. Jinak by Ctrl+A
  a Delete smazaly automatické pohledy. Jádro (`boxSelect`, `selection.box`) je vrací dál (rozhodnutí 5 z 5a).
- **5b-5 Izolovat popisy:** rámeček a Ctrl+A vyberou jen kóty (model je nevybíratelný, stejně jako klikem).
  Dřív rámeček v tomto režimu vybíral stěny a desky, klik ne.
- **5b-6 Shift nic neubere ani jinde:** Shift+klik na prvek skupiny, Tab + Shift a Shift ve 3D nechají vybranou
  2D kresbu a řezy (dřív je zrušily); panel Najít – Přidat / Odebrat – mění jen nalezené druhy.
- **5b-7 Kontrola modelu** („ukázat prvek“) vybere prvek pod jeho klíčem (dřív desku nebo střechu uložila mezi
  stěny). Po vložení ze schránky a po Obdélníku se vyberou jen nové stěny (id jiných druhů se už neukládají
  mezi stěny).
- **5b-8 Test háček** `__bim.selection()` má navíc `kinds` = celý výběr po klíčích.

### Zbývá (kolo 5c a později)

- **5c:** `session/temporary.ts` `selectedElements` (Skrýt / Izolovat myší), názvy v `session/hidden.ts`,
  směrovač info boxu (`ui/layout/InfoBox.tsx`, `InfoContent.tsx` – čtou druhy výběru ručně), vrstvy (63-1),
  `drawnSince` v `session/groups.ts`.
- **Elektro v rozhraní** (5b-3) a **značky pohledů** (5b-4): až budou mít zvýraznění a klik, stačí je vyjmout
  z `NOT_PICKED` / filtru v `box-pick.ts`.
- Ruční výčty mimo výběr samotný: zvýraznění obrysem (`render/renderer.ts` `outlined`, `overlay.ts`
  `outlinesOf` – schodiště a zábradlí obrys nemají), 3D (`view3d/state.ts`), `UNGROUPED` v `session/groups.ts`
  (řezy a 2D kresba členem skupiny být nemohou).
- Filtr výběru má dál jen pět přepínačů (`FILTERED` v jádře); střecha se klikem řídí přepínačem Desky,
  rámečkem se vybírá vždy.
