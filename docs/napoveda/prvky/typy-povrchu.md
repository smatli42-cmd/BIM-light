---
id: typy-povrchu
nazev: Editor typů – povrchy, úpravy, materiály a popisky
oddil: Prvky stavby
poradi: 37
---
**Úprava povrchu** je obklad, malba nebo podhled v místnosti, **povrch** je barva a spárořez, který si úprava, materiál
nebo přetřená plocha půjčuje, **materiál** je látka vrstvy se šrafou řezu. V Editoru typů mají všechny tři i popisky
stejné okno jako stěny nebo okna.

## Editor typů s velkým náhledem

Otevřeš ho v panelu vpravo: **Knihovna › Typy › Otevřít Editor typů** (dole).

Vlevo je seznam s počtem použití, uprostřed **velký náhled**, vpravo sekce; zavřené ukazují souhrn. Vyzkoušej na
[ukázce penzionu](ukazka:editor-typu-povrchy).

- **Najeď na pole** – náhled přepne na pohled, kde je změna vidět, a zvýrazní díl i kótu. Kótu dílce i spáry přepíšeš
  kliknutím přímo v náhledu; **Enter** zapíše, **Esc** vrátí.
- **Nový ▾** ukáže vzory z knihovny jako obrázky. **⋯** položku smaže – použitou nejdřív nahradíš jinou – nebo vyčistí
  nepoužité.
- *Upravit jen kopii…* nechá ostatní, jak jsou: úpravu dá místnostem vybraným v modelu, povrch jednomu materiálu nebo
  úpravě, materiál jedné skladbě, typ popisky vybraným popiskám.
- **Ctrl+Z** v okně vrací po jednom kroku.

## Úpravy povrchů

- **Druh a materiál:** osm dlaždic od malby po sokl. Úprava **nemá tloušťku** – v pohledu *Řez* je to jen čára na líci,
  tloušťku má skladba stěny nebo podlahy.
- **Povrch:** podle materiálu, nebo z knihovny. Rozměry dílce se tu jen čtou; *Upravit povrch* je změní všude, *Vlastní
  kopie* jen tady.
- **Zarovnání spárořezu:** od rohu, dílec na střed, spára na střed. Na jedné stěně ho změníš
  ve [výkresu obkladu](napoveda:sparorez).
- **Vlastnosti a výpis:** výrobce a výrobek do výpisu povrchových úprav.

## Povrchy

- Kategorie vlevo se rozbalí na místě, hledání bere i odstín („RAL 7016“).
- **Barva a šrafa:** šrafa určuje, jestli se nastavuje **dílec** (šířka, výška, spára, vazba), **kazety** (rastr a šířka
  profilu), nebo jen **rozteč čar**.
- **Kde se používá:** materiály, úpravy a přetřené plochy; klik položku otevře.

## Materiály a Popisky

- **Materiál** má pohledy *V řezu* a *Ve skladbě*. V první sekci je šrafa, barvy, povrch a priorita spojování, ve druhé
  λ, hmotnost, tepelná kapacita a μ. Prázdné pole znamená neurčeno. Víc materiálů najednou načteš v *Nový ▾*.
- **Popisky:** řádky, tvar, písmo a odkazová čára, viz [Popisky prvků](napoveda:popisky-prvku). *Zvětšeně* a *Na výkrese*
  jsou pohledy nad náhledem.

**Typický postup:** jiná spára jen v jedné koupelně → vyber místnost v modelu → *Editor typů ▸ Úpravy povrchů* → *Upravit
jen kopii…* → *Povrch* → *Vlastní kopie* → *Upravit povrch* → klikni na kótu spáry a přepiš ji.
