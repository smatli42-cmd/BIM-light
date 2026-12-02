# 40 – Výkazy

Rozsah: `packages/core/src/schedule/` (26 souborů) a `commands/schedule/` (1 soubor), z toho 6 testů a 3 migrace
(část 03). Cesty jsou od `packages/core/src/`.

Jak jsem část četl: obecný výpočet tabulky (`compute.ts`), data, příkazy, výměry stěn (`quantities.ts`) a export
CSV řádek po řádku; jednotlivé zdroje řádků (`source-*.ts`) na stavbu.

Obecně: výkazy jsou jeden mechanismus podle základu 8 – zdroj řádků (stěny, vrstvy, typy, desky, místnosti,
povrchy, dlaždice, trámy, skupiny, okna a dveře) + popis polí; sloupce, seskupení, řazení, filtr a součty řeší
jedna funkce. Definice výkazu je uložená v modelu a kontroluje se (neznámé pole se odmítne). Vyloučené prvky
skupin se nepočítají. Hodnoty se zaokrouhlí po řádcích a součty se sčítají ze zaokrouhlených čísel, takže
vytištěná tabulka sedí na součet.

## Nálezy

**40-1 | schedule/csv.ts (`cell`) | A | nízký | jisté**
Export CSV zapisuje texty tak, jak jsou. Text začínající `=`, `+`, `-` nebo `@` (název typu, místnosti,
materiálu) Excel při otevření vyhodnotí jako vzorec. U vlastního projektu je to jen nepříjemnost; u projektu
od někoho jiného je to známá cesta, jak přes tabulku spustit odkaz nebo příkaz („CSV injection“).
Návrh: textovým buňkám začínajícím těmito znaky předřadit apostrof (čísla nechat).

**40-2 | schedule/quantities.ts:60–98 (`wallQuantities`) | A | nízký | podezření**
Objem stěny odečítá každý průchozí otvor jako kvádr šířka × výška × tloušťka vrstvy. Okno s obloukem, kruhové
nebo se šikmou hlavou (`window/types.ts` – tvary `arch`, `segment`, `slope`, `round`) se tak odečte celým
obdélníkem a výkaz zdiva vyjde menší. Plocha stěny se řídí pravidlem „otvory do X m² se neodečítají“, objem
odečítá všechny otvory – to může být záměr, ale v popisu výkazu to není.
Návrh: odečítat skutečnou plochu tvaru výplně; rozdíl plocha × objem popsat u pole výkazu.

**40-3 | schedule/types.ts (`ScheduleSource`) | B | nízký | jisté**
Zdroje výkazů neobsahují střechy (plocha krytiny), schodiště, zábradlí ani elektro (legenda značek je podle
STAV další krok). Mechanismus na ně připravený je (nový zdroj = jeden soubor), jen je dobré vědět, že výkaz
materiálů dnes střechu a schodiště nezahrne. Bez návrhu – k zařazení do plánu.

## Bez nálezů

`compute.ts`, `types.ts`, `fields.ts`, `defaults.ts`, `cut-list.ts`, `quantities.ts` (kromě 40-2), `csv.ts`
(kromě 40-1), `source-walls.ts`, `source-layers.ts`, `source-types.ts`, `source-slabs.ts`, `source-rooms.ts`,
`source-coverings.ts`, `source-tiles.ts`, `source-beams.ts`, `source-groups.ts`, `source-windows.ts`;
`commands/schedule/schedule.ts`. Chyba čisté plochy desky s otvorem přes dvě desky je nález 18-1.
