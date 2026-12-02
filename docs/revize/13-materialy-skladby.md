# 13 – Materiály, skladby, priority spojování

Rozsah: `packages/core/src/material/`, `commands/material/`, `composition/`, `commands/composition/`,
`join-priority/` – 26 souborů. Cesty jsou od `packages/core/src/`.

Obecně: materiál odkazuje šrafu z knihovny (základ 34), barvu má u sebe; tabulka priorit se při každém zápisu
kontroluje celá (`join-priority/validate.ts:29–39` – každá kategorie i každý materiál musí mít existující
úroveň). Skladba je sdílená položka, smazat jde jen nepoužitá. Chybějící materiál čtou výpočty bezpečně
(pořadí priority 0, bez šrafy), nespadnou.

## Nálezy

**13-1 | material/usage.ts:13–21 (+ commands/material/edit.ts:65–103) | A | střední | jisté**
`material.delete` žádá náhradu jen tehdy, když materiál používá typ stěny nebo typ desky (`use.types`).
Materiál použitý jen ve skladbě střechy, v typu trámu (`beamTypes[].materialId`), v typu povrchu, v podbití
přesahu střechy, v typu schodiště nebo zábradlí se smaže bez dotazu a tyto typy zůstanou s odkazem na
neexistující materiál (prvky ztratí šrafu, barvu a prioritu spojování; ve výkazech a v IFC bude materiál
prázdný). I když je náhrada zadaná, `replaceInTypes` přepíše jen typy stěn a skladby – typy trámů, povrchů,
schodišť a zábradlí ne. Test `material.test.ts:75` kryje jen stěnu.
Návrh: jedna funkce „kde všude se materiál používá“ přes všechny typy; `material.delete` ji použije pro dotaz
i pro náhradu. Test: smazání dřeva C24 při existujícím krovu se bez náhrady odmítne.

**13-2 | commands/material/shared.ts:9–20 | A | nízký | jisté**
Barva materiálu (`color`, `lineColor`, `fillColor`) je ve schématu jen „řetězec“. Hodnota, která není barva
(„červená“, „#12“), se uloží do modelu; kreslení ji předá plátnu, které neplatnou barvu tiše ignoruje a použije
předchozí – prvek se nakreslí barvou jiného prvku. Návrh: kontrolovat tvar `#rrggbb` v `putMaterial`.

**13-3 | join-priority/preview.ts:65–110 | C | nízký | podezření**
Náhled priorit spojování si pro každé vykreslení postaví celý malý projekt: nový editor, registr všech příkazů
a řada příkazů (stěny, strop, řez). Když se náhled překresluje při každé změně v okně priorit, je to znát.
Návrh: registr vytvořit jednou a náhled ukládat do mezipaměti podle tabulky priorit a typů (ověřím v části 64,
kde se volá).

## Bez nálezů

`material/types.ts`, `library.ts`; `commands/material/edit.ts` (název jedinečný, šrafa i úroveň musí existovat),
`layer.ts`, `priorities.ts`; `composition/types.ts`, `store.ts`; `commands/composition/composition.ts`;
`join-priority/types.ts`, `rank.ts`, `check.ts`, `validate.ts`.
