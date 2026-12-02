# 34 – Pohledy (půdorys podlaží, skrývání, uložené pohledy)

Rozsah: `packages/core/src/view/` (19 souborů) a `commands/view/` (13 souborů), z toho 10 testů a 3 migrace
(část 03). Cesty jsou od `packages/core/src/`.

Obecně: pohled = podlaží + výřez + měřítko + styl + místní úpravy (základ 26); styl jde přepnout jedním příkazem
a mění jen vzhled. Kresba půdorysu vrací seznam primitiv s perem, barvou a typem čáry, plátno nezná
(struktura podle `CLAUDE.md`). Pracovní okno podlaží smazat nejde, uložený pohled ano.

## Nálezy

**34-1 | view/draw-view.ts:146–190 (`drawView`) | A | střední | jisté**
Kresba půdorysu skládá výstupy všech druhů prvků a anotací za sebou bez zachycení chyb. Výjimka v kresbě
jediného prvku nebo kóty (28-1: kóta s neplatným odkazem; 10-3: stěna s neexistujícím typem; schodiště,
zábradlí, elektro…) zruší kresbu celého podlaží a uživatel nevidí nic, tedy ani prvek, který chybu působí.
Hranice chyb v rozhraní (základ 35d) okno ochrání před pádem aplikace, ale práce na podlaží je zablokovaná.
Návrh: každý druh (lépe každý prvek) kreslit v zachycení chyby – vadný prvek přeskočit, zapsat do seznamu
„nevykreslené prvky“ a ukázat uživateli (s možností vybrat a smazat).

**34-2 | view/draw-view.ts:192–213 (`isSelectable`), view/temporary.ts:17–26 (`tempOwners`), commands/view/hidden.ts:36–37 (`exists`) | B | nízký | jisté**
Výběr, dočasné skrytí a trvalé skrytí v pohledu znají jen stěny, desky, střechy, trámy, místnosti, otvory
a (u skrytí) značky stěn. Schodiště, zábradlí, elektro a 2D kresbu skrýt nejde; `view.hideElements` na ně
odpoví „žádný ze zadaných prvků neexistuje“. Další ruční výčet druhů (06-4, 04-3).
Návrh: použít společnou funkci „prvek podle id“ pro všechny druhy.

**34-3 | view/visible-walls.ts:28, 44–46 | C | nízký | jisté**
Seznam viditelných stěn pohledu má mezipaměť podle objektu `Model` (zahodí se každým příkazem i náhledem,
viz 11-2) a klíč v ní neobsahuje podlaží pohledu ani přepisy prvků v pohledu – spoléhá na to, že pohled
se stejným id je vždy tentýž objekt z modelu. Kdyby někdo kreslil s odvozeným pohledem (jiné podlaží,
stejné id), dostane výsledek pro první z nich. Návrh: klíčovat identitou objektu pohledu.

**34-4 | view/draw-view.ts:183–186 | C | nízký | jisté**
Když je v pohledu něco skryté, projde se po vykreslení každé primitivum a pro každé se znovu sestaví množina
skrytých prvků (`isHiddenInView` vytváří `new Set` při každém volání). U kresby s tisíci primitivy je to
tisíce množin na jedno překreslení. Návrh: množinu skrytých sestavit jednou před filtrem.

## Bez nálezů

`view/types.ts`, `effective.ts`, `working.ts`, `rejoin.ts`, `hidden.ts` a `temporary.ts` (kromě výše uvedeného);
`commands/view/view.ts`, `saved.ts`, `display.ts`, `parts.ts`, `overrides.ts`, `phase.ts`, `cut-plane.ts`,
`wall-drawing.ts`, `dimension-settings.ts`, `hidden.ts`, `temporary.ts`. To, že přepínání oken a sad zapisuje
do modelu a tvoří kroky Zpět, je nález 04-4.
