# Nápověda BIM-light – jak psát stránky

Zdroj nápovědy v aplikaci (panel **Nápověda** v pravé liště, adresa `…/BIM-light/?napoveda=<id>`).
Návrh a rozhodnutí: `docs/navrh-napovedy.md`. Tento soubor se do aplikace nepřibaluje.

## Pravidla

- Jeden soubor = jedna stránka, do ~40 KB. Česky, krátce; odborný pojem jednou větou.
- Hlavička (povinné `id`, `nazev`, `oddil`):

```
---
id: steny
nazev: Stěny
oddil: Prvky stavby
poradi: 10
nastroje: [wall, rect, arc, pickline]
skupiny: [Stěna, Typ stěny]
---
```

  `nastroje` = nástroje palety / lišty (F1 z nich povede sem), `skupiny` = skupiny příkazů registru,
  které stránka popisuje.
- Osnova stránky prvku: Co to je · Jak kreslit · Metody · Úpravy · Vlastnosti · Klávesy · Typické postupy ·
  Zobrazení · Časté potíže · Související (návrh 3.2).
- **Generované části se nepíšou**, jen se vloží řádkem:
  - `<!-- generuje: prikazy Stěna, Typ stěny -->` – příkazy skupin z registru (bez skupin = všechny),
  - `<!-- generuje: klavesy Kreslení stěny -->` – klávesy kontextů z tabulky kláves (bez = všechny),
  - `<!-- generuje: dotazy -->` – dotazy pro AI, `<!-- generuje: obsah -->` – obsah nápovědy.
- Odkazy: `[Stěny](napoveda:steny)`, oddíl `[Metody](napoveda:steny#metody)`, ukázka `[dům](ukazka:dum)`.
  Na příkaz odkazuj jménem v `kódu` (`wall.create`), popis neopisuj.
- Obrázky zatím ne (etapa N3: kreslené z modelu ze scén, ne screenshoty).
- Testy (`apps/sandbox/src/help/pages.test.ts`) hlídají hlavičku, jedinečná `id`, platné odkazy na stránky,
  ukázky a příkazy a známé generované části.
