# 25 – Zábradlí

Rozsah: `packages/core/src/railing/` (25 souborů) a `commands/railing/` (6 souborů), z toho 4 testy.
Cesty jsou od `packages/core/src/`.

Jak jsem část četl: data, příkazy, trasu (`path.ts`), navázaný přepočet (`follow.ts`) řádek po řádku;
díly, tělesa a kresbu (`parts.ts`, `solids.ts`, `geometry.ts`, `station.ts`, `stair-posts.ts`, `stair-side.ts`,
`draw*.ts`, `section.ts`) na stavbu, výjimky a pevné hodnoty grafiky.

Obecně: zábradlí je trasa z úseků (strana schodiště, hrana desky, volné body) + typ; madlo, sloupky a výplň se
počítají. Úsek, jehož hostitel (schodiště, deska) zmizel, se z trasy odebere a zábradlí bez úseků zanikne.
Neplatná trasa vrací text chyby, ne výjimku. Normové výšky jsou data v sadě pravidel.

## Nálezy

**25-1 | railing/types.ts:21 (úsek `slab-edge` s `from` / `to`) + railing/path.ts:19–26, 57–63 | A | střední | jisté**
Úsek po hraně desky je uložený jako pořadová čísla bodů obrysu desky. Když se obrys desky změní tak, že se
body přečíslují – přidání nebo ubrání bodu (`slab.setOutline`), přepočet desky vázané na místnost nebo stěny
po posunu stěny, otočení směru obrysu při normalizaci – ukazují stejná čísla na jiné hrany a zábradlí se
bez hlášky přestěhuje jinam nebo změní délku. Navázaný přepočet zábradlí hlídá jen to, zda deska existuje.
Stejný vzorec jako 19-3 (odkazy pořadovým číslem). Návrh: hranu ukládat body (začátek a konec ve světě) a při
přepočtu ji na obrysu znovu najít; nebo při změně počtu bodů desky úsek přemapovat podle polohy.

**25-2 | commands/railing/edit.ts:18–37 (`railing.update` se `storeyId`) | A | nízký | podezření**
Změna podlaží zábradlí přepíše jen `storeyId`; úseky dál odkazují na schodiště a desky původního podlaží
a volné body mají výšku podle nového podlaží. Zábradlí tak může být „na“ jednom podlaží a ležet na prvcích
jiného (výběr, pohledy a výkazy ho pak řadí jinam, než kde je vidět). Návrh: `storeyId` odvozovat od hostitele
prvního úseku, ruční změnu dovolit jen u volné trasy.

## Bez nálezů

`types.ts`, `path.ts` (kromě 25-1), `geometry.ts`, `station.ts`, `offset.ts`, `ends.ts`, `depth.ts`,
`profiles.ts`, `parts.ts`, `stair-side.ts`, `stair-posts.ts`, `solids.ts`, `checks.ts`, `follow.ts`,
`pick.ts`, `library.ts`, `project.ts`, `draw.ts`, `draw-view.ts`, `section.ts`; `commands/railing/shared.ts`,
`create.ts`, `edit.ts`, `type.ts` (použitý typ smazat nejde), `profile.ts`, `all.ts`.
