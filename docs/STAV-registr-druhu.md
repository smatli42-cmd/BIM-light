# Stav – registr druhů prvků (opravy z revize, kolo 5a)

Zdroj: `docs/revize/99-souhrn.md`. Kolo 5a, hotovo 2026-12-03. Nálezy: 01-10, 06-4, 06-5, 06-1 (sjednocení
seznamu), 07-4, 34-2, 41-2. K vyzkoušení: `?ukazka=registr-druhu`, nápověda Začínáme › Podlaží.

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

**Kolo 5b – výběr v rozhraní (04-3, 52-2, 52-1, 50-5):** `apps/sandbox` – `Selection` (pole po druzích,
`set`, `deleteParams`), Ctrl+A (`interaction/keyboard.ts`), rámeček (`tools/select/drag-modes.ts` bere 7
starých klíčů + `draftsInRect`), Shift+rámeček. V jádře `FILTERED` v `selection/box.ts` (filtr má jen čtyři
přepínače).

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
6. Dotaz pro AI „výběr rámečkem“ (`boxSelect` je zatím jen funkce jádra) – přidat s kolem 5b.
7. 34-4: množina skrytých se staví při každém volání (výkon, neřešeno).
