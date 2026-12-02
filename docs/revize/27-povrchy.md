# 27 – Povrchy místností (malba, obklad, dlažba)

Rozsah: `packages/core/src/covering/` (26 souborů) a `commands/covering/` (5 souborů), z toho 6 testů a 4 migrace
(část 03). Cesty jsou od `packages/core/src/`.

Jak jsem část četl: data a příkazy přiřazení řádek po řádku; výpočet ploch lící, ostění a spárořezu
(`faces.ts`, `wall-surfaces.ts`, `jambs.ts`, `tiling.ts`, `tiles.ts`, `polygon.ts`, `frame.ts`) na stavbu,
mezipaměti a pevné hodnoty grafiky.

Obecně: přiřazení je logické, přesně podle základu 14 – místnost + stěna + strana + výšková zóna
(`wallOverrides` klíčované `stěna:strana`), plochy a spárořez se počítají z modelu. Zóny se kontrolují
(`zonesError`), typ úpravy musí existovat.

## Nálezy

**27-1 | commands/covering/type.ts:139–149 (`coveringType.delete`) | A | nízký | jisté**
Smazání typu úpravy ho bez dotazu odebere ze všech místností, kde je přiřazený (stěny, podlaha, strop,
zóny). Ostatní typy (stěna, deska, střecha, okno, schodiště) se při použití smazat nedají nebo chtějí náhradu.
Uživatel o přiřazení přijde potichu (vrátí jen Zpět). Návrh: stejné pravidlo jako jinde – odmítnout s počtem
místností, nebo chtít náhradu.

**27-2 | covering/surfaces.ts:19, covering/tiles.ts:24 | C | nízký | jisté**
Mezipaměti ploch povrchů a spárořezu jsou klíčované celým objektem `Model` (stejný vzorec jako 11-2):
zahodí je každý příkaz i náhled, i když se místnost ani její stěny nezměnily. Spárořez velké koupelny se tak
počítá znovu při každém pohybu myši kdekoli v projektu. Návrh: klíčovat místností a jejími stěnami.

**27-3 | covering/color.ts:40 | B | nízký | jisté**
Náhradní barva povrchu bez materiálu je zapsaná pevně (`'#d8d8d8'`). Návrh: brát z funkce grafiky
(výchozí grafika kategorie povrchů).

**27-4 | covering/types.ts (`wallOverrides`) + rules/delete.ts | A | nízký | jisté**
Výjimky povrchů pro stěnu zůstávají v místnosti i po smazání té stěny (klíč `stěna:strana` na neexistující
stěnu). Nic se nerozbije, ale záznamy v souboru přibývají a po rozdělení stěny (`wall.split`) má výjimku jen
první část. Návrh: při smazání stěny klíče uklidit; při rozdělení výjimku zkopírovat na novou část.

## Bez nálezů

`types.ts`, `library.ts`, `surface-types.ts`, `zones.ts`, `finish.ts`, `faces.ts`, `wall-surfaces.ts`,
`jambs.ts`, `polygon.ts`, `frame.ts`, `clip-line.ts`, `tiling.ts`, `tiles.ts`, `surfaces.ts`, `pick.ts`,
`draw-joints.ts`; `commands/covering/assign.ts`, `origin.ts`, `style.ts`, `type.ts` (kromě 27-1), `all.ts`.
