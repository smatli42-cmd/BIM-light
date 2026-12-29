---
id: typy-schodist
nazev: Typy schodišť a vikýřů
oddil: Prvky stavby
poradi: 43
---
**Typ** drží to, co mají kusy společné: u schodiště konstrukci a díly, u vikýře typy stěn a střechy. Změna typu se
projeví na všech jeho kusech v modelu. Vyzkoušej si to na
[ukázce schodišť a vikýřů](ukazka:editor-typu-schodiste).

## Editor typů s velkým náhledem

Otevřeš ho v panelu vpravo: **Knihovna › Typy › Otevřít Editor typů** (dole).

*Editor typů ▸ Schodiště / Vikýře* má vlevo seznam typů s počtem kusů, uprostřed **velký náhled** a vpravo sekce;
zavřené ukazují souhrn.

- **Najeď na pole** – náhled přepne na pohled, kde je změna vidět, a zvýrazní díl i kótu. Kótu v náhledu přepíšeš
  kliknutím; **Enter** zapíše, **Esc** vrátí. Kóta **kurzívou** se jen čte.
- **Klik na díl v náhledu** otevře jeho řádek vpravo.
- **Nový ▾** ukáže vzory jako obrázky. **⋯** typ smaže – použitý nejdřív nahradíš jiným – nebo vyčistí nepoužité
  typy. *Upravit jen kopii…* změní jen kusy, které máš v modelu vybrané.
- **Ctrl+Z** v okně vrací po jednom kroku.

## Schodiště

- **Konstrukce a díly:** nosnou konstrukci vybereš dlaždicí (deska, schodnice pod stupni, boční schodnice, stupně ze
  stěny). Pod ní je seznam **dílů** jako vrstvy stěny: materiál a tloušťka v řádku, podrobnosti pod vybraným dílem.
  Díl jde přidat, smazat a posunout; schodnici i zkopírovat.
- **Typ bez skladby** (starší nebo jednoduchý) ukazuje díly své konstrukce. *Rozložit na díly* z nich udělá skladbu,
  ve které má každý díl všechna pole.
- **Uložení dole a nahoře:** vodorovně na desku, svisle do líce, nebo ozubem; hloubka pod podlahou *podle skladby*,
  nebo vlastní.
- **Stupně:** sada pravidel, nejvyšší stupeň a nejmenší nášlap. Skutečný počet stupňů počítá každé schodiště.
- **Kresba v půdorysu:** co se kreslí pod a nad řezem, výška řezu, čára řezu a výstupní čára.

## Vikýř

- **Stěny:** karta ukazuje typ čela a bočnic. Klik na **obrázek** otevře typ stěny, tlačítko **‹ Zpět na VK1**
  nahoře tě vrátí. Klik na **název** nabídne jiný typ.
- **Střecha vikýře:** stejná jako hlavní střecha, nebo vlastní typ.
- Šířku, výšku čela, sklon a polohu má každý [vikýř](napoveda:vikyr) svoje; v náhledu jsou vzorové.
- Sedlový a valbový vikýř zatím program neumí.

**Typický postup:** jedno schodiště s jiným obkladem → vyber ho v modelu → *Editor typů ▸ Schodiště* → *Upravit jen
kopii…* → v řádku Stupnice vyber materiál → ostatní schodiště zůstanou, jak byla.
