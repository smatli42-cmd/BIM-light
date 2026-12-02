# 18 – Otvory v deskách, strop napojený na střechu

Rozsah: `packages/core/src/slab-opening/` (10), `commands/slab-opening/` (2), `slab-roof/` (10) – 22 souborů.
Cesty jsou od `packages/core/src/`.

Jak jsem část četl: data a příkazy otvorů v deskách celé; u stropu napojeného na střechu (`slab-roof/joint.ts`,
`solids.ts`, `section.ts`, `clip.ts`, `layers.ts`, `zone.ts`) stavbu výpočtu, chování při chybějící střeše
a pevné hodnoty grafiky, ne správnost každého řezu rovinou.

## Nálezy

**18-1 | slab-opening/geometry.ts:42–46 (`slabNetArea`) | A | střední | jisté**
Čistá plocha desky odečítá od každé hostitelské desky celou plochu otvoru. Otvor, který leží přes dvě desky
(má obě v `hostIds`) nebo přesahuje okraj desky, se odečte celý u každé z nich – výkaz ploch desek vyjde
menší, než je skutečnost (u malé desky až nula). Návrh: odečítat plochu průniku otvoru s obrysem dané desky
(průnik mnohoúhelníků už v jádru je – `overlapArea`).

**18-2 | commands/slab-opening/edit.ts:57–66 (`slabOpening.move` s `copy`) | A | střední | jisté**
Třetí místo se stejnou chybou jako 07-1: kopie otvoru v desce přebírá `generator`. Kopie otvoru vytvořeného
schodištěm se po příkazu vrátí na místo schodiště a v desce zůstanou dva stejné otvory.
Návrh: opravit společně s 07-1 (u kopie `generator` odebrat).

**18-3 | commands/slab-opening/create.ts:44–47 | A | nízký | jisté**
Když volající zadá hostitele ručně (`slabIds`), nekontroluje se, že otvor do těchto desek vůbec zasahuje
ani že jsou desky ve stejné budově. Otvor pak v desce „je“, ale nic nevyřízne. Bez `slabIds` se hostitelé
hledají jen ve stejném podlaží – otvor přes více podlaží (šachta, základ 19) jde založit jen ručním výčtem.
Návrh: u ručního výčtu ověřit překryv; doplnit volbu „všechny desky mezi podlažími od–do“.

## Bez nálezů

`slab-opening/types.ts`, `geometry.ts` (kromě 18-1), `cross.ts`, `draw.ts`, `draw-view.ts`, `pick.ts`;
`commands/slab-opening/create.ts`, `edit.ts`; `slab-roof/joint.ts`, `layers.ts`, `zone.ts`, `clip.ts`,
`solids.ts`, `section.ts`, `library.ts`. Kresba nemá pevné barvy ani pera; smazaná deska zmizí z hostitelů
a otvor bez hostitele zanikne (`rules/delete.ts:40–51`).
