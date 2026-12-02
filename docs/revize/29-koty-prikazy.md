# 29 – Příkazy kót, kóty v řezu

Rozsah: `packages/core/src/commands/dimension/` (8), `section-dim/` (6), `commands/section-dim/` (2) – 16 souborů.
Cesty jsou od `packages/core/src/`.

Obecně: založení kóty kontroluje odkazy (stěna, otvor v téže stěně, platná hrana obrysu, rovnoběžnost lící)
a líce povolené tabulkou průřezových pravidel. Zadání hodnoty kóty mění model přes stejné funkce jako ruční
úprava (délka stěny, odsazení, posun otvoru, otočení), takže napojené stěny se natáhnou a zámky jiných kót se
kontrolují (základ 25). Zámek se nastavuje jen příkazem zámku.

## Nálezy

**29-1 | commands/dimension/set-value.ts:41–54 (`closest`) | A | nízký | jisté**
Zadání hodnoty kóty zkusí posun na obě strany a vezme pokus, který vyjde blíž. Neověří ale, že vyšel přesně:
když žádný pokus hodnotu nedá (napojení stěnu nepustí, oblouk), příkaz přesto „uspěje“ s nejbližším výsledkem
a kóta ukáže jiné číslo, než uživatel napsal. Příkaz pro kóty v řezu tuhle kontrolu má
(`commands/section-dim/set-value.ts:60` – odchylka nad 1 mm = odmítnutí).
Návrh: i v `closest` odmítnout výsledek s odchylkou nad toleranci zámku (0,5 mm / 0,05°).

**29-2 | commands/section-dim/set-value.ts:15–23 (`moverOf`) | D | nízký | jisté**
Číslem kóty v řezu jde posunout jen trám; u kóty ke stěně nebo desce příkaz skončí hláškou „zatím jen trám“.
V půdorysu totéž funguje pro stěny, otvory i desky. Není to chyba (hláška to říká), jen nedokončená funkce,
která v „Otevřené“ ve STAV není zapsaná. Návrh: doplnit do STAV-rezy (na pokyn uživatele).

## Bez nálezů

`commands/dimension/create.ts`, `edit.ts`, `place.ts`, `equalize.ts`, `whole-wall.ts`, `openings.ts`,
`set-value.ts` (kromě 29-1); `section-dim/types.ts`, `draw.ts` (kóta bez prvku se nenakreslí, nespadne),
`pick.ts` a ostatní; `commands/section-dim/section-dim.ts`.
