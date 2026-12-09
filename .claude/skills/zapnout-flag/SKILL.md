---
name: zapnout-flag
description: Zapne schválenou funkci BIM-light natrvalo – přepínač ?flags=<název> výchozí zapnutý, později odstranění přepínače. Použij, když uživatel schválí funkci („schvaluji“, „zapni“).
---

# Zapnout přepínač

Drobnost bez lidské brány (schválení už proběhlo).

1. V `apps/web/src/flags.ts` najdi přepínač; postup a pravidla jsou v komentáři souboru a mají přednost.
2. Výchozí hodnotu nastav na zapnuto (nebo přepínač odstraň i s větvením kódu, když to komentář říká).
3. Testy, které běžely se zapnutým přepínačem, přesuň do výchozího běhu; dotčené testy místně, celé CI.
4. Commit „zapnuto: <název>“, push, ověř `verze.txt?v=<číslo>`.
5. Přepínač je dluh: nejpozději do data platnosti ho odstraň i s větvením (další drobnost).
