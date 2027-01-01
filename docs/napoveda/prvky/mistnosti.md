---
id: mistnosti
nazev: Místnosti
oddil: Prvky stavby
poradi: 30
nastroje: [room]
skupiny: [Místnost]
---
**Místnost** je prostor mezi stěnami (v Revitu Room, v Archicadu Zóna). Ukládá se jen bod uvnitř, číslo,
název a výška – obrys, plocha podle ČSN 73 4301, obvod a objem se vždy počítají z vnitřních líců stěn
a přepočítají se při každé změně stěn. **Razítko** (popiska) místnosti ukazuje číslo, název a plochu; které
údaje ukazuje, je nastavení stylu. Otvor ve stropě nad schodištěm se do plochy horní místnosti nepočítá –
schodiště má plochu jen ve spodním podlaží. V podkroví končí malba a obklad na šikmině a podhled jde po ní.

## Jak na to

1. Nástroj **Místnost** (klávesa `N`).
2. Klikni dovnitř prostoru ohraničeného stěnami – místnost dostane další volné číslo (1.01, 1.02…).
3. V info boxu přepiš název, výšku, kategorii a povrchy.

## Úpravy

- Místnost vybere jen klik na její **razítko** (popisku); klik do plochy vybere prvek pod ním (nábytek, podlahu).
  **Tažení razítka** ho posune (obrys stojí).
- **Razítko zpět do místnosti** v info boxu vrátí razítko do bodu uvnitř.

- **Přečíslovat…** (vybraná místnost, okno Nastavení podlaží nebo **⋯** u podlaží v Obsahu): místnosti podlaží
  dostanou čísla v řadě po řádcích zleva shora, bourané nakonec. První číslo přepíšeš, třeba na `1.10` nebo `101`;
  okno předem ukáže, co vyjde. Číslo obsazené na jiném podlaží se přeskočí. Nové číslo ukážou výpisy, popisky
  i výkres místnosti a jeden krok Zpět všechno vrátí.
- **Vlastní funkce místností:** pod polem Kategorie klikni na **Upravit funkce**. Funkci přidáš, přejmenuješ, změníš
  jí barvu a druh plochy nebo ji smažeš; když ji nějaká místnost má, program předem řekne, kolika se to týká.
- **Víc výšek:** kde strop kryje jen část místnosti nebo jsou nad ní dva stropy různě vysoko, má každá část svou výšku a
  objem je jejich součet. Info box ukáže *Světlou výšku* jako rozsah (2 400–2 800) a pod ní *Převažující výšku* s podílem
  plochy; rozsah píše i razítko a výkaz. Výška, kterou místnosti zadáš sám, platí pro celou místnost a strop ji nemění.
- **Podkroví:** u místnosti pod šikminou je v info boxu hranice světlé výšky, od které se plocha počítá. Platí pro
  celý projekt. Pod vikýřem se výška bere ke střeše vikýře.
- **Stěna nad podlahou** (bok vikýře, stěna zavěšená pod stropem) místnost nezmenší ani nerozdělí; její líce jsou
  ve výkazu povrchů a její hmota ubírá z objemu. Mezera do 300 mm pod stěnou (kabina WC) místnost dál dělí.
- **Stav (fáze)** při přestavbě: místnost, která zůstává, je *stávající*; která přestavbou zanikne, je *bourání*
  (v novém stavu se nekreslí); která vznikne, je *nový*.
  Plocha se počítá podle stavu místnosti: *stávající* a *bourání* ze stěn před přestavbou, *nový* ze stěn po ní.
  Mění-li se přestavbou velikost místnosti, označ starou jako *bourání* a založ novou.
  Nový výpis místností bourané nepočítá, viz [bourané ve výkazech](napoveda:vypis-oken-dveri).
- **Vlastní barva** místnosti je v info boxu vidět jako *Vlastní vzhled* s tlačítkem **Vrátit podle stylu**.

## Odkazová čára popisky

Když je místnost malá (WC, komora), dej razítko **vedle** a od něj vede **odkazová čára** do místnosti.

- **Zapnutí:** posuň razítko mimo obrys místnosti – čára se zapne sama. Ručně ji zapneš nebo vypneš
  v info boxu místnosti přepínačem **Odkazová čára**.
- Čára míří vždy na **střed celého razítka** (podle toho, kolik řádků razítko má) a začíná na jeho okraji,
  nikdy přes text; lomená čára přijde na bok razítka ve výšce jeho středu. Končí v bodě
  uvnitř místnosti. Na konci je **tečka** (ISO 128-22: odkaz končící uvnitř předmětu), jde přepnout na
  **šipku** nebo **bez zakončení**.
- **Lomená čára:** vyber místnost – na čáře se ukážou úchyty. Čtvereček na konci a na každém lomu jde
  táhnout; **kolečko v půlce úseku** tažením přidá nový lom. Během tažení můžeš napsat vzdálenost a Enter.
- **Odebrání lomu:** pravý klik na lom → *Odebrat lom*, při tažení lomu klávesa `Del`, nebo lom srovnej do
  přímky se sousedy – zmizí sám. **Rovná čára (bez lomů)** v info boxu odebere všechny.
- Konec čáry posunutý jinam zůstane, kde je; **Konec do bodu místnosti** ho vrátí.
- Čára jde s místností při přesunu, kopii i zrcadlení. Ve stylu ji hromadně skryješ položkou **Odkaz popisky
  místnosti** (panel Vrstvy → Místnosti).

Vyzkoušej: [scéna Místnosti – popiska vedle malé místnosti](ukazka:mistnost-odkaz).

## Typický postup – malé WC

1. Vlož místnost do WC.
2. Táhni razítko ven z WC (např. do chodby) – čára se zapne.
3. Kolečkem v půlce čáry přidej lom, aby čára obešla jiný text.

## Příkazy

<!-- generuje: prikazy Místnost -->
