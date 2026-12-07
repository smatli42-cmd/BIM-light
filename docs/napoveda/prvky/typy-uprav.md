---
id: typy-uprav
nazev: Typy úprav povrchů (obklad, dlažba, podhled)
oddil: Prvky stavby
poradi: 32
---

# Typy úprav povrchů

**Typ úpravy povrchu** (IfcCovering) říká, čím je plocha místnosti upravená: malba, omítka, stěrka, obklad,
dlažba, podlahovina, podhled nebo sokl. Má materiál (barva ve 3D) a u obkladu, dlažby, soklu a kazetového
podhledu i **formát** – rozměr dlaždice, spáru a její barvu, zarovnání, vazbu a natočení. Ze sady typů
a z tvaru místnosti se počítá [spárořez](napoveda:sparorez), plochy i výkazy; nic se nekreslí ručně.

## Okno typů úprav

- **Otevřít:** info box místnosti › Povrchy › **Typy úprav…**, nebo pravá lišta › Editor typů › záložka
  **Povrchy**.
- **Vlevo** jsou typy projektu seřazené po druzích s počtem místností, které je používají. **+ Nový typ**
  založí typ zvoleného druhu, **Z knihovny úprav** načte vzor (kopie s odkazem na původ, `coveringType.load`).
- **Uprostřed** je náhled: výsek stěny nebo podlahy v barvě materiálu se spárořezem – stejný výpočet jako
  v půdorysu, ve výkresu obkladu i ve 3D.
- **Vpravo** jsou vlastnosti: název (přejmenování), druh, materiál a formát. Každá změna pole je jeden příkaz
  `coveringType.update` a jeden krok Zpět; všechny místnosti s typem se hned přepočítají.
- **Kopie** založí nový typ se stejnými vlastnostmi. **Smazat**: nepoužitý typ zmizí hned, používaný chce
  **náhradu** (jiný typ, nebo „bez úpravy“) – stejně jako u materiálů.

## Formát

- **Šířka × výška dlaždice** a **spára** v mm; barva spáry kreslí spárořez.
- **Zarovnání:** od rohu (celá dlaždice v levém dolním rohu plochy), na střed (dlaždice uprostřed),
  na osu spáry (spára uprostřed). Počátek se dál posouvá tažením (viz [spárořez](napoveda:sparorez)).
- **Vazba:** na střih (spáry průběžné), na půl (každá druhá řada posunutá o půl dlaždice – cihlová vazba),
  na třetinu (posun o třetinu, u velkých obdélníkových formátů).
- **Natočení:** úhel mřížky ve stupních kolem počátku spárořezu; 45° = dlažba „úhlopříčně“ (do kosočtverce),
  nejlépe se zarovnáním na osu spáry nebo na střed.
- Vazba i natočení se hned projeví všude, kde je spárořez: v půdorysu, ve 3D, ve výkresu obkladu a ve výkazu
  dlaždic (natočená dlažba má víc řezaných kusů). Rozměry řezů se u natočené dlažby měří v osách dlaždice.

## Kazetový podhled

Podhled bez formátu je hladký (sádrokarton). Zaškrtnutím **Kazetový podhled (rastr)** dostane rastr profilů:
šířka a délka jsou **osové vzdálenosti profilů** (600 × 600, 600 × 1200), spára je šířka profilu (24 mm).
Kazety se počítají a kreslí stejně jako dlaždice: rastr je ve 3D na stropě (tlačítko Spáry), ve výkresu
obkladu celé místnosti jako pohled nahoru (zrcadlově, v orientaci půdorysu), počet kazet (celé + řezané) je
v info boxu › Spárořez i ve Výkazu dlaždic. Počátek rastru jde posunout stejně jako u dlažby. V knihovně jsou
vzory 600 × 600 a 600 × 1200; v [ukázkovém domě](ukazka:dum) má kazetový podhled kuchyně.

## Typický postup

1. Info box místnosti › Povrchy › Typy úprav… › + Nový typ › obklad.
2. Nastav formát, spáru, vazbu na půl; v náhledu hned vidíš výsledek.
3. Zavři okno a typ přiřaď zóně stěn nebo podlaze.

Vyzkoušej na ukázce [typy úprav](ukazka:povrchy-typy).
