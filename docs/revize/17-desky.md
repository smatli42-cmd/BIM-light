# 17 – Desky (strop, podlaha)

Rozsah: `packages/core/src/slab/` (20 souborů) a `commands/slab/` (10 souborů), z toho 7 testů a 2 migrace
(část 03). Cesty jsou od `packages/core/src/`.

Obecně: deska je prvek s obrysem v půdorysu a horním lícem vázaným na podlaží; tloušťku dává typ přes
skladbu. Obrys se při každém zápisu normalizuje (směr, zdvojené body) a kontroluje (křížení hran, plocha).
Vazba obrysu na místnost nebo stěny je uložená (`link`), deska se přepočítá sama a ruční úprava vazbu
zamkne (základ 16). Kresba nemá pevné barvy ani pera.

## Nálezy

**17-1 | slab/types.ts:47–51 (`holes`) proti slab-opening/types.ts | B | nízký | jisté**
Díra v desce existuje ve dvou podobách: jako pole `holes` u desky (vzniká jen z vazby na místnost – sloupy
a ostrůvky uvnitř místnosti) a jako samostatný prvek „otvor v desce“ (`slabOpenings`). Základ 19 žádá jeden
mechanismus otvorů. Každý výpočet nad deskou (plocha, 3D, řez, výkaz, IFC) tak musí odečíst obojí a snadno se
jedno opomene. Návrh: díry z vazby na místnost zapisovat jako generované otvory v desce (s odkazem na původce
jako u schodiště), nebo aspoň jednu funkci „všechny díry desky“ a tu používat všude.

**17-2 | slab/geometry.ts:46–58 (`outlineError`) | C | nízký | jisté**
Kontrola křížení hran porovnává každou hranu s každou. U desky podle místnosti s oblouky (obrys rozložený na
stovky úseček) je to desítky tisíc porovnání, a u desek s vazbou se kontrola opakuje po každém příkazu
i náhledu (`slab/link.ts` – `linkedShape`). Návrh: u přepočtu vazby kontrolu přeskočit, když se obrys
nezměnil, nebo porovnávat jen hrany s překrývajícími se obálkami.

**17-3 | commands/slab/type.ts:66–86 (`slabType.update`), :40–58 (`duplicate`) | D | nízký | jisté**
Typ desky nehlídá jedinečnou značku ani název (typ stěny hlídá obojí, typ okna značku). Dva typy desek mohou
mít stejnou značku „S1“ ve výkresu i výkazu. Stejný vzorec jako 16-4.
Návrh: jedna společná kontrola názvu a značky pro všechny druhy typů.

## Bez nálezů

`slab/types.ts`, `geometry.ts`, `from-walls.ts` (obrys z lící nebo jádra stěn, oblouk se rozloží na úsečky),
`link.ts`, `library.ts`, `queries.ts`, `pick.ts`, `plan.ts`, `floor-area.ts`, `draw.ts`, `draw-view.ts`;
`commands/slab/create.ts`, `edit.ts` (kopie desky odebere vazbu obrysu), `link.ts`, `type.ts` (použitý typ
smazat nejde), `type-layers.ts`, `distance.ts`, `roof-join.ts`, `shared.ts`, `all.ts`. Smazaná střecha u stropu
napojeného na střechu se při výpočtu vynechá (`slab-roof/joint.ts:47–50`), nic nespadne.
