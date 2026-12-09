---
name: davka-ke-schvaleni
description: Sestaví pro uživatele BIM-light dávku „ke schválení“ – funkce za přepínači a náhledy, které čekají na jeho kontrolu, s odkazy a obrázky. Použij jako koordinátor jednou až dvakrát denně nebo na pokyn „co mám zkontrolovat“.
---

# Dávka ke schválení

1. Projdi zprávy pracovních sessions od minulé dávky a přepínače v `apps/web/src/flags.ts` (vypnuté funkce).
2. Ke každé položce jeden blok: název, co umí (1–2 věty česky), odkaz `…/BIM-light/?flags=<název>&ukazka=<klíč>`
   (nebo náhled větve), obrázek před / po, co zkusit, otázka jen když je nutná.
3. Nejvýš 2 položky čekají na schválení najednou; když je jich víc, napiš, které sessions mají počkat.
4. Odpovědi: „schvaluji“ → skill `/zapnout-flag` (drobnost); připomínka → zpět session, která funkci dělala.
5. Aktualizuj `docs/STAV.md` (jedna obrazovka „Teď a dál“).
