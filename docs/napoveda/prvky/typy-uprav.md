---
id: typy-uprav
nazev: Typy úprav povrchů (obklad, dlažba, podhled)
oddil: Prvky stavby
poradi: 32
---

# Typy úprav povrchů

**Typ úpravy povrchu** (IfcCovering) říká, čím je plocha místnosti upravená: malba, štuková / dekorativní
omítka, stěrka, obklad, dlažba, podlahovina, podhled nebo sokl. Má materiál (barva ve 3D) a u obkladu, dlažby, soklu a kazetového
podhledu i **formát** – rozměr dlaždice, spáru a její barvu, zarovnání, vazbu a natočení. Ze sady typů
a z tvaru místnosti se počítá [spárořez](napoveda:sparorez), plochy i výkazy; nic se nekreslí ručně.

## Skladba, nebo úprava povrchu?

- **Skladba** (typ stěny, typ desky) jsou vrstvy **s tloušťkou**: zdivo, izolace, jádrová omítka, sádrokarton,
  potěr a **nášlapná vrstva** podlahy (dlažba 10 mm, vinyl 5 mm). Mění tloušťku stěny a výšku podlahy.
  Podlaha je samostatná deska se skladbou podlahy.
- **Úprava povrchu** **tloušťku nemá** a rozměry nemění: určuje vzhled a kladení – barvu malby, formát
  a spáru obkladu, vazbu dlažby. Přiřazuje se místnosti (stěny po zónách, podlaha, strop) a počítá v m².
- Proto **omítka** patří do skladby (jádrová, 10–15 mm) a úprava „omítka“ je jen tenká **štuková nebo
  dekorativní** vrstva. **Dlažba** má tloušťku ve skladbě podlahy; úprava „dlažba“ řekne jen formát, spáru,
  vazbu a barvu. Tak to má i česká dokumentace: skladby konstrukcí zvlášť, výpis povrchových úprav po
  místnostech zvlášť (Revit: omítka jako vrstva „Finish“, malba nástrojem Paint).
- **Upozornění:** když je něco zadané dvakrát, ukáže info box místnosti › Povrchy žlutou hlášku – úprava
  „omítka“ na stěně, která už má omítku ve skladbě na té straně; dlažba nebo podlahovina nad skladbou bez
  nášlapné vrstvy (nebo bez desky podlahy); materiál úpravy jiný než nášlapná vrstva. Není to chyba, model
  se nemění. AI to zjistí dotazem `covering.finishCheck`.
- Materiály úprav (malby, obklady, dlažby, vinyl, kazety) jsou v kategorii **Povrchové úpravy**, jádrová
  omítka v kategorii Omítky (viz [Materiály](napoveda:materialy)).

## Okno typů úprav

- **Otevřít:** info box místnosti › Povrchy › **Typy úprav…**, nebo pravá lišta › Editor typů › záložka
  **Povrchy**.
- **Vlevo** jsou typy projektu seřazené po druzích s počtem místností, které je používají. **+ Nový typ**
  založí typ zvoleného druhu, **Z knihovny úprav** načte vzor (kopie s odkazem na původ, `coveringType.load`).
- **Uprostřed** je náhled: výsek stěny nebo podlahy v barvě materiálu se spárořezem – stejný výpočet jako
  v půdorysu, ve výkresu obkladu i ve 3D.
- **Vpravo** jsou vlastnosti: název (přejmenování), druh, materiál, **kód odstínu** (NCS nebo RAL, např.
  „NCS S 0502-Y“, „RAL 9010“), **výrobce** a **výrobek** a formát. Kód odstínu, výrobce a výrobek jsou jen
  informace do výpisu povrchových úprav – barvu ve 3D a ve výkresech dál dává materiál. Každá změna pole je jeden příkaz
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

## Výpis povrchových úprav

Pravá lišta › Obsah › Projekt › Výkazy › **Výpis povrchových úprav**: jeden řádek = jedna místnost – číslo,
název, skladba podlahy, nášlapná vrstva, úprava podlahy, sokl (s výškou), stěny po zónách (a typy, které mají
jen některé stěny), výška obkladu, strop, odstín, výrobek a upozornění. Je to obyčejný výkaz ze zdroje
Místnosti: sloupce jde přidat i do jiného výkazu, tabulka jde exportovat do CSV.

## Typický postup

1. Info box místnosti › Povrchy › Typy úprav… › + Nový typ › obklad.
2. Nastav formát, spáru, vazbu na půl; v náhledu hned vidíš výsledek.
3. Zavři okno a typ přiřaď zóně stěn nebo podlaze.
4. U dlažby zkontroluj, že skladba podlahy má nášlapnou vrstvu ze stejného materiálu (Editor typů › Desky).

Vyzkoušej na ukázce [typy úprav](ukazka:povrchy-typy) a [skladba × úprava](ukazka:skladba-uprava).
