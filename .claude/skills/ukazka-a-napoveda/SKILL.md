---
name: ukazka-a-napoveda
description: Přidá k hotové funkci BIM-light testovací scénu (recept z příkazů, ?ukazka=<klíč>), doplní ukázkový dům a odstavec nápovědy v docs/napoveda/. Použij na konci funkce, ve stejné změně.
---

# Ukázka a nápověda

**Scéna** (`packages/core/src/samples/`):

1. Recept z příkazů registru – v ní je přesně to, co funkce dělá, aby to uživatel nemusel kreslit. Kam scénu
   zapsat a jak ji pojmenovat, říká komentář u seznamu scén ve složce `samples/`.
2. Novou schopnost doplň i do ukázkového projektu (`house*.ts`), na konec receptu, ať se neposunou id.
3. Hlídače ukázek a zlaté snímky: spusť testy složky `samples/` (`npx vitest related <soubory> --run`). Změněný
   zlatý snímek vysvětli ve zprávě (před / po).

**Nápověda** (`docs/napoveda/`, pravidla v `docs/napoveda/README.md`):

1. Odstavec ke stránce prvku: co to je, jak na to, typický postup. Česky, krátce.
2. Příkazy, klávesy, dotazy a vlastnosti se nepíšou ručně – jen řádek `<!-- generuje: … -->`.
3. Test `apps/web/src/help/pages.test.ts`.

Ve zprávě: `…/BIM-light/?ukazka=<klíč>` (s přepínačem `&flags=<název>`) a co zkusit.
