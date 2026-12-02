# 41 – Dotazy (jen čtení), 1. část

Rozsah: `packages/core/src/queries/`, soubory `all.ts` až `level-dims.ts` – 28 souborů.
Cesty jsou od `packages/core/src/`.

Jak jsem část četl: společný typ a registr dotazů (`types.ts`, `all.ts`) a vzorek dotazů (`project.ts`,
`element-graphics.ts`, `check.ts`, `coverings.ts`) řádek po řádku; ostatní soubory jsem prohledal na zápis
do modelu, výjimky místo odmítnutí, náhodu a čas a porovnal jejich seznam s testy.

Obecně: dotaz je funkce `(model, parametry) → data` se schématem parametrů ve stejném registru jako příkazy
(základ 15); editor ho spouští bez Undo a model nemění. V jádru je 150 dotazů. Žádný nezapisuje do modelu,
nepoužívá náhodu ani hodiny; neexistující prvek hlásí odmítnutím (`fail`), ne výjimkou.

## Nálezy

**41-1 | queries/ (celá složka) | B | střední | jisté**
Chybí dotaz na celistvost modelu. Revize našla řadu cest, kterými vznikají záznamy s odkazem na neexistující
prvek nebo zdvojené prvky (06-1, 06-2, 06-3, 07-1, 08-1, 13-1, 24-1, 27-4), a žádná funkce je neumí najít –
ani AI, ani test, ani kontrola při načtení souboru (02-1). Existující dotaz `model.check` hlídá jen geometrii stěn (překryv, nenapojený konec, krátká stěna).
Návrh: jedna funkce jádra „kontrola celistvosti“ (každý odkaz míří na existující prvek, žádné dva generované
prvky se stejným klíčem, žádná nečísla) vystavená jako nový dotaz (např. `model.integrity`); spouštět ji v testech po každém
scénáři a při otevření souboru.

**41-2 | queries/element-graphics.ts:14–20, queries/element-info.ts, queries/find.ts | B | nízký | jisté**
Obecně pojmenované dotazy `element.graphics`, `element.info` a `element.find` znají jen část druhů prvků
(grafika: stěny, desky, střechy, trámy a otvory; hledání: stěny, otvory a kóty). Schodiště, zábradlí, místnost
nebo elektro vrátí „prvek neexistuje“. Stejný vzorec ručních výčtů jako 06-4.
Návrh: společná funkce „prvek podle id“ pro všechny druhy.

## Bez nálezů

`types.ts`, `all.ts`, `index.ts`, `beams.ts`, `check.ts`, `composition-tags.ts`, `compositions.ts`,
`covering-room.ts`, `covering-tiles.ts`, `coverings.ts`, `dimensions.ts`, `dormers.ts`, `drafts.ts`,
`electro.ts`, `element-graphics.ts` a `element-info.ts` (kromě 41-2), `extend-trim.ts`, `find.ts`, `groups.ts`,
`hidden.ts`, `level-dims.ts`.
