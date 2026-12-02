# 24 – Schodiště

Rozsah: `packages/core/src/stair/` (28 souborů) a `commands/stair/` (6 souborů), z toho 5 testů.
Cesty jsou od `packages/core/src/`.

Jak jsem část četl: data, příkazy, výpočet stupňů (`calc.ts`), kontroly ČSN (`checks.ts`), otvory ve stropě
(`opening.ts`, `follow.ts`) a vazbu na stěnu (`wall.ts`) řádek po řádku; rozvržení ramen a podest
(`layout.ts`, `path.ts`), kresbu v půdorysu a tělesa (`draw.ts`, `plan-lines.ts`, `solids*.ts`, `section.ts`)
na stavbu, výjimky a pevné hodnoty grafiky.

Obecně: schodiště je zadaná čára + typ + vazba výšky na podlaží; ramena, stupně a podesty se počítají
(základ 4, 12). Výpočet odpovídá zadání: počet výšek z největší dovolené výšky stupně, 2h + b = 630,
podchodná výška 1500 + 750 / cos α. Normové hodnoty jsou data v sadě pravidel, ne čísla v kódu. Neplatné
schodiště (špatná čára, výška, typ) příkaz odmítne; chybějící typ nebo podlaží vrátí geometrie jako text
chyby, ne výjimku. Otvor ve stropě je generovaný prvek se zámkem (základ 16) a nezměněný otvor se při přepočtu
nepřepisuje. Kresba nemá pevné barvy, pera ani typy čar.

Širší nálezy ke schodišti jsou v jiných částech: schodiště ve skupině (08-1, vysoký), smazání podlaží se
schodištěm (06-1), přečíslování vazby výšky při vložení podlaží (01-12), kopie otvoru schodiště (07-1, 18-2).

## Nálezy

**24-1 | stair/types.ts:179 (`wallId`) + stair/follow.ts | A | nízký | jisté**
Vazba konzolového schodiště na stěnu (`wallId`) se po smazání stěny neuklidí – schodiště dál nese id stěny,
která není. Kontrola to ukáže jen jako „nemá stěnu pro vetknutí“ (`checks.ts:115–120`), pole ale zůstane
v datech. Při kopii se vazba nepřemapuje (07-2). Návrh: v `followStairs` vazbu na neexistující stěnu vynulovat.

**24-2 | stair/opening.ts:55–62 (klíč `stair-hole:<podlaží>:<pořadí>`) | A | nízký | podezření**
Klíč otvoru ve stropě obsahuje pořadí mnohoúhelníku ve výsledku sjednocení. Když se po úpravě schodiště
počet nebo pořadí otvorů na podlaží změní (dva otvory se spojí, přibude podesta), dostane stejný klíč jiný
otvor. Ručně upravený (zamčený) otvor pak blokuje přepočet jiného místa, než ke kterému patřil.
Návrh: klíč odvodit od toho, které rameno / podesta otvor vyvolaly, ne od pořadí.

**24-3 | commands/stair/type.ts:178–196 (`stairRules.update`) | D | nízký | jisté**
Sada normových pravidel se dá přepsat libovolnými čísly ≥ 0 bez kontroly smyslu (nejmenší krok větší než
největší, nulová nejmenší šířka). Výsledkem jsou kontroly, které projdou vždy nebo nikdy.
Návrh: zkontrolovat pořadí mezí (min ≤ ideál ≤ max) a kladné hodnoty.

## Bez nálezů

`types.ts`, `calc.ts`, `geometry.ts`, `path.ts`, `layout.ts`, `presets.ts`, `library.ts`, `project.ts`,
`checks.ts`, `headroom.ts`, `wall.ts`, `opening.ts` (kromě 24-2), `follow.ts`, `pick.ts`, `prism.ts`,
`plan-lines.ts`, `plan-structure.ts`, `draw.ts`, `draw-view.ts`, `section.ts`, `solids.ts`,
`solids-assembled.ts`; `commands/stair/shared.ts`, `create.ts`, `edit.ts`, `type.ts` (použitý typ smazat
nejde), `type-parts.ts`, `all.ts`.
