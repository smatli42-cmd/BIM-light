# 16 – Příkazy oken a dveří, mřížka polí, značky typu stěn

Rozsah: `packages/core/src/commands/window/` (8), `panel-grid/` (5), `tag/` (5), `commands/tag/` (1) – 19 souborů.
Cesty jsou od `packages/core/src/`.

Obecně: změna rozměru typu okna přepíše rozměr všech instancí a celá se odmítne, když se některá instance
do stěny nevejde (`syncInstances` + `assertOpenings`) – žádná tichá oprava. Typ s instancemi smazat nejde.
Mřížka polí (`panel-grid`) je čistá datová struktura bez vazby na okno, připravená pro další použití (základ 18).

## Nálezy

**16-1 | commands/window/tags.ts:12–35 proti opening/spec.ts:8–11, transform/movers-hosted.ts:15–26, commands/opening/copy.ts:16–27 | A | střední | jisté**
Označení okna / dveří (O01, D01…) má být jedinečné – `opening.setTag` stejné označení u jiného okna odmítne.
Každá kopie ale označení převezme: kopie otvoru (`opening.copy`, `selection.copy`), kopie stěny s oknem
(popis otvoru `openingSpecOf` nese celé `fill` včetně `tag`), vložení ze schránky, duplikace podlaží i přenos
změny mezi propojenými skupinami. Po zkopírování stěny s oknem O01 jsou v projektu dvě O01 – ve výkrese
i ve Výpisu oken a dveří. Návrh: při kopii `fill.tag` vynechat (kopie dostane nejmenší volné číslo), nebo
přidělit `nextTag`; test „kopie stěny s oknem nedá duplicitní označení“.

**16-2 | commands/window/grid.ts:107–131 (`windowType.setGrid`) a commands/window/type.ts:99–103 (`props`) | A | nízký | jisté**
Dva vstupy typu okna mají ve schématu jen „objekt“. U `setGrid` se kontroluje tvar stromu a otevírání pole,
ale ne obsah `sizes` (projde řetězec nebo záporné číslo → rozvržení polí vyjde `NaN`) ani hodnoty `hinge`
a `fill` (uloží se cokoli). U `props` (reference, výrobek, zasklení…) projde libovolný klíč i ne-text.
Návrh: `sizes` jen čísla ≥ 0 nebo `null`, `hinge` a `fill` z výčtu; `props` jako objekt s danými textovými poli.

**16-3 | commands/window/grid.ts:151–159 (`windowType.copyGrid`) | A | nízký | jisté**
Převzetí členění z jiného typu zkopíruje i rám a tvar, ale nespustí kontrolu `checkType` (rám se spárou širší
než otvor) ani přepočet instancí. Úzký typ tak může dostat rám širší než sám je. Návrh: po kopii zavolat
stejnou kontrolu jako `windowType.update`.

**16-4 | commands/window/type.ts:149–164 | D | nízký | jisté**
`windowType.update` hlídá jedinečnou značku typu, ale ne název (a `windowType.duplicate` dá „… kopie“
i podruhé). Typy stěn název hlídají (`putValidType`). Návrh: stejné pravidlo pro všechny typy – buď jedinečný
název, nebo jen jedinečná značka, ale všude stejně.

## Bez nálezů

`commands/window/fill.ts`, `sill.ts`, `shared.ts`, `all.ts`; `panel-grid/types.ts`, `layout.ts` (velikosti
polí se přepočítají do šířky otvoru), `edit.ts` (neplatná cesta v mřížce = srozumitelná chyba);
`tag/types.ts`, `tag/draw.ts`; `commands/tag/tag.ts` (jedna značka na stěnu, značka zaniká se stěnou).
