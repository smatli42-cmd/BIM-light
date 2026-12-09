---
name: zapnout-flag
description: Zapne schválenou funkci BIM-light natrvalo – přepínač ?flags=<název> výchozí zapnutý, později odstranění přepínače. Použij, když uživatel schválí funkci („schvaluji“, „zapni“).
---

# Zapnout přepínač

Drobnost bez lidské brány (schválení už proběhlo).

1. V `apps/web/src/flags.ts` najdi přepínač; postup a pravidla jsou v komentáři souboru a mají přednost.
2. Zapnout natrvalo = smazat větev kódu „vypnuto“, volání `flag('<název>')` a záznam z `FLAGS`.
3. Testy, které běžely se zapnutým přepínačem, přesuň do výchozího běhu (bez `?flags=`); test „vypnuto“ smaž
   a do zprávy commitu dej `Testy: přepínač <název> zapnut natrvalo`. Mění-li se zlatý snímek, `Snímky: <důvod>`.
   Dotčené testy místně, celé CI.
4. Commit „zapnuto: <název>“, `git fetch origin && git rebase origin/main`, `git push origin HEAD:auto/<název>`;
   ověř `verze.txt?v=<číslo>`.
