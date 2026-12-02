# 23 – Příkazy trámů, vikýř

Rozsah: `packages/core/src/commands/beam/` (14), `dormer/` (17), `commands/dormer/` (5) – 36 souborů
(z toho 4 testy). Cesty jsou od `packages/core/src/`.

Obecně: příkazy trámů kontrolují osu (nenulová délka), průřez a zakončení; posun nebo úprava bodů osy trám
vytvořený generátorem zamkne a uvolní jeho umístění, kopie odkaz na generátor odebere. Vikýř je generátor
jako krov (základ 16): díly (čelo, bočnice, střecha, otvor ve střeše, přerušení nadezdívky) nesou odkaz
a klíč, ruční úprava díl zamkne, smazaný díl se zapíše do `removed`, smazání hlavní střechy vikýř zruší.
Meze nastavení se kontrolují (`checkSettings`), nemožná geometrie příkaz odmítne.

## Nálezy

**23-1 | dormer/generate.ts:104–141 (`generateDormer`) + dormer/follow.ts:24, 96–121 | C | střední | podezření**
Stejný vzorec jako 21-1: přepočet vikýře zapíše všechny nezamčené díly znovu jako nové objekty, i když vyjdou
stejně. Spouští se při každé změně typů stěn, střech, skladeb, podlaží, krovů a u vikýře v líci fasády při
změně jakékoli stěny podlaží. Tím se zahodí mezipaměť napojení stěn vikýře a skupiny s díly vikýře se zbytečně
přenášejí. Návrh: při shodě ponechat starý objekt.

**23-2 | dormer/follow.ts:67–84 (`manualEdits`) | A | nízký | podezření**
Za „ruční úpravu“ dílu se bere každá změna objektu dílu příkazem, tedy i změna, kterou uživatel na vikýři
nedělal: hromadná náhrada typu stěny (`wallType.delete` s náhradou), automatická oprava referenční čáry
(`normalizeRefLines`), posun všeho výběrem. Díl se pak zamkne a přestane sledovat vikýř, bez hlášky.
Návrh: zamykat jen při příkazech, které míří přímo na díl (seznam příkazů, nebo příznak v kontextu příkazu),
a zámek dílu ukázat v info boxu vikýře.

**23-3 | commands/dormer/shared.ts:54–86 (`placeWindows`) | D | nízký | jisté**
Když se okno do čela vikýře nevejde, chyba se tiše spolkne a vikýř vznikne bez okna (nebo s menším počtem
oken, než bylo zadáno). Volající ani uživatel se to nedozví. Návrh: vrátit počet neumístěných oken
a ukázat ho v hlášce.

## Bez nálezů

`commands/beam/create.ts`, `edit.ts`, `types.ts` (použitý typ smazat nejde – viz ale 22-2), `profile.ts`,
`place.ts`, `members.ts`, `member-edit.ts`, `join.ts`, `align.ts`, `extend.ts`, `trimmer.ts`, `in-section.ts`,
`shared.ts`, `all.ts`; `dormer/types.ts`, `params.ts`, `dormer-type.ts`, `wall-type.ts`, `host.ts`,
`geometry.ts`, `parts.ts`, `joins.ts`, `knee-gap.ts`, `project.ts`; `commands/dormer/create.ts`, `edit.ts`,
`type.ts`, `all.ts`. Odkazy typu vikýře na smazaný typ stěny nebo střechy jsou nálezy 11-1 a 19-4.
