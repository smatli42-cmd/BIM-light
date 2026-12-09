---
paths:
  - "apps/web/**"
---

# Webová aplikace (`apps/web`)

- Logika (napojení, ořezy, výpočty) patří do jádra; UI jen volá příkazy z registru a ukazuje dotazy.
- Ovládání se generuje z popisů (základ 15): tlačítka, menu, propisky a klávesy z registru příkazů; klávesy jen
  v jedné tabulce (`src/keys/`, test kolizí).
- Každá část rozhraní má hranici chyb; uložená data prohlížeče jen přes `platform/stored.ts` (základ 35).
- Rozložení a vzhled podle `docs/koncepce-rozhrani.md` (princip Ardit Designeru, vlastní ikony a názvy).
  Screenshot z Arditu si vyžádat jen u nového rozvržení rozhraní.
- E2E v `e2e/`, běží v CI na Linuxu (jiné, širší písmo) – rozvržení musí snést širší text.
- Nová funkce za přepínačem `?flags=<název>` (mechanika v `src/flags.ts`).
