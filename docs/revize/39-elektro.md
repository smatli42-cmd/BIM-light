# 39 – Elektro

Rozsah: `packages/core/src/electro/` (31 souborů) a `commands/electro/` (6 souborů), z toho 7 testů a 4 migrace
(část 03). Cesty jsou od `packages/core/src/`.

Jak jsem část četl: data (`types.ts`), umístění na stěně a navázaný přepočet (`place.ts`, `follow.ts`), příkazy
prvků (`commands/electro/element.ts`, `shared.ts`) řádek po řádku; knihovnu značek, kresbu značek a legendu
(`library-*.ts`, `glyphs*.ts`, `symbol.ts`, `draw*.ts`, `legend*.ts`) a příkazy typů a skupin na stavbu
a pevné hodnoty grafiky.

Obecně: elektro prvek je instance typu značky s hostitelem – líc stěny (stěna + poloha po délce + strana,
základ 4) nebo volný bod. Po změně stěny se poloha přepočítá, po smazání stěny prvek zanikne nebo se přehostí
na stěnu vzniklou v tomtéž příkazu. Barvy skupin legendy a šedý podklad jsou data projektu (sada Elektro je
předvolba, základ 27). Nástroj pro vkládání a výběr ve výkresu je podle STAV další krok, proto ho nehodnotím.

## Nálezy

**39-1 | electro/follow.ts:39–47 (`newHostAt`) | A | střední | jisté**
Když hostitelská stěna zanikne, hledá se náhradní hostitel jen mezi stěnami, které v modelu před příkazem
nebyly. Funguje to pro rozdělení stěny (nová část), ale ne pro příkazy, kde stěna zanikne a prvek má přejít
na stěnu, která už existovala: sloučení dvou stěn (09-2), oříznutí do rohu, náhrada stěny jinou. Zásuvky
a vypínače na zaniklé stěně se pak smažou bez hlášky, i když na jejich místě stěna stojí.
Návrh: náhradního hostitele hledat mezi všemi stěnami podlaží pod bodem prvku (nové mají přednost); když se
nenajde, prvek nemazat potichu, ale ohlásit počet smazaných.

**39-2 | commands/electro/element.ts (`withProps`) | D | nízký | jisté**
Úprava vlastností prvku jde přes obecný `Record<string, unknown>` a přetypování `as unknown as ElectroElement`
– překladač tu nehlídá tvar prvku (stejný vzorec jako 01-13). Návrh: skládat prvek typovaně po polích.

## Bez nálezů

`electro/types.ts`, `groups.ts`, `project.ts`, `display.ts`, `place.ts`, `follow.ts` (kromě 39-1), `library-*.ts`,
`glyphs*.ts`, `symbol.ts`, `draw.ts`, `draw-shapes.ts`, `draw-view.ts`, `legend.ts`, `legend-order.ts`;
`commands/electro/element.ts` (kromě 39-2), `edit.ts`, `type.ts`, `shared.ts`, `all.ts`.
