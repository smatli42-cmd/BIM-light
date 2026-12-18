# STAV – PDF výkres pro AI (a později podklad)

Návrh: `navrh-pdf-podklad.md` (průzkum praxe, pojetí, etapy PM1–PM6), **schválen 2026-12-18** („PDF schvaluji“;
PDF čte AI přes MCP, import do programu až později a volitelně).
Rozhodnutí `rozhodnuti-platforma-ui-vystupy.md` kap. 20 upraveno na pokyn uživatele 2026-12-18.

## Rozhodl Code (potvrzeno uživatelem 2026-12-18)

Seznam 1–14 je v návrhu, část 10 (pdf.js jen v mostu, rozbor v jádře `sheet/`, měřítko volí AI s ověřením
kótami, odkaz `$sheet` místo opisování obrysů, `pdf_compare` a `element.outline2d`, hlavní cesta bez
přepínače…).

## Etapy

PM1 čtení listu v mostu · PM2 měřítko a kóty · PM3 obrysy, fakta, odkaz `$sheet` · PM4 porovnání,
postup AI, eval · PM5 třetí pokus pult recepce (jen lokálně) · PM6 import jako podklad (volitelné, později).
PM1 rozpracováno (2026-12-18).

## Otázky

- **Zodpovězeno 2026-12-18 (část 12 návrhu):** AI staví rovnou; tabulku „co jsem přečetl“ ukáže spolu
  s výsledkem a `pdf_compare`, čeká jen při nejasnosti.
