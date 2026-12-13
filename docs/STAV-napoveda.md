# Nápověda – stav práce

Návrh a rozhodnutí uživatele (2026-11-30, všech pět doporučení): `docs/navrh-napovedy.md`, část 9.
Jak psát stránky: `docs/napoveda/README.md`.

## Hotovo

### N1 – kostra a generované přehledy (2026-11-30), zkusit `…/BIM-light/?napoveda`

- **Panel Nápověda** v pravé liště (ikona knihy, sekce F'): rozcestník, Zpět, hledání ve stránkách,
  „Otevřít v okně“ = nové okno prohlížeče jen s nápovědou (`?napoveda=<id>&okno`, druhý monitor).
- **Stránky v markdownu** `docs/napoveda/**/*.md` přibalené do aplikace při buildu (offline): hlavička
  (`id`, `nazev`, `oddil`, `poradi`, `nastroje`, `skupiny`), nadpisy, odstavce, seznamy, tabulky, citace,
  odkazy `napoveda:<id>#kotva` a `ukazka:<klíč>`; vlastní malý převodník (`apps/sandbox/src/help/markdown.ts`),
  žádné vkládání HTML.
- **Generované části** vložené řádkem `<!-- generuje: … -->`: příkazy po skupinách z registru
  (`commandOverview` v jádře, `packages/core/src/help/`), dotazy pro AI, klávesy z tabulky, obsah nápovědy.
- **Jedna tabulka kláves** `apps/sandbox/src/keys/key-table.ts`: z ní se odvozují zkratky nástrojů
  (`TOOL_KEYS`, `SHIFT_TOOL_KEYS`) i klávesa v bublině ikony; test hlídá kolize v kontextu, shodu se
  zkratkami v registru a že nástroj s klávesou je v paletě.
- Stránky: Rozcestník, Prostředí aplikace, Ovládání myší a klávesnicí, Všechny klávesy, Všechny příkazy.
- `?napoveda=<id>` otevře panel na stránce hned po startu (jde poslat odkazem), i s ukázkou
  (`?ukazka=dum&napoveda=klavesy`).
- Testy: `help/pages.test.ts` (hlavička, jedinečná id, platné odkazy na stránky, ukázky a příkazy v `kódu`,
  známé generované části), `help/markdown.test.ts`, `keys/key-table.test.ts`, jádro
  `help/commands-overview.test.ts`, e2e `napoveda.spec.ts`.

## Rozhodl Code (k potvrzení)

1. Ikona Nápovědy v pravé liště je **otevřená kniha** (nová ikona); „?“ v horní liště zůstává Průvodním
   lekcím, aby se nepletly.
2. „Otevřít v okně“ = **nové okno prohlížeče** jen s nápovědou (bez projektu); odkazy na ukázky z něj
   otevřou aplikaci s ukázkou v tom okně.
3. Klávesy v tabulce se zapisují stejně jako `shortcut` v registru (`Ctrl+Shift+G`, `Space`, `Delete`),
   zobrazují se česky (Mezerník, Del, Esc, Šipky).
4. Kontexty kláves: Celá aplikace, Výkres, Výběr, Kreslení stěny, Trám, Okno a dveře, Zadávání čísel, Editor razítka.
   Klávesy uvnitř nástrojů (Mezerník, M, Tab, Enter) se v nástrojích zpracovávají dál samy; tabulka je
   popisuje a test hlídá kolize. Zkratky nástrojů se z tabulky přímo berou.
5. Nápověda nemá příkaz ani dotaz pro AI: nemění model a AI ji dostane až v N6 (`help.search` / `help.get`).

## Otevřené

- **Pravidlo do `CLAUDE.md`** (rozhodnutí 4a) – navržený text v `docs/navrh-napovedy.md` 4.4; čeká na pokyn
  uživatele přímo v session, která `CLAUDE.md` upravuje.
- Kontroly návrhu 4.3 body 1–3 (každý nástroj palety, skupina příkazů a třída prvku má stránku) zapnout
  s N2, až stránky prvků budou; teď by test hned selhal.

## Další krok

- **N2** průběžně: stránky prvků podle osnovy 3.2 (Stěny, Desky, Střechy, Krov, Okna a dveře, Kóty, Řezy,
  3D, Projekt a soubory), s hlavičkou `nastroje` / `skupiny`, a zapnout kontroly 4.3.
- **N3** obrázky z modelu, **N4** F1 a rozšířená bublina, **N5** „Ukaž mi to“ / „Zkus si to“
  u Stěn, Oken a dveří a Kót.
