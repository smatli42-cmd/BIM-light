---
id: typy-tramu
nazev: Typy trámů a zábradlí
oddil: Prvky stavby
poradi: 36
---
**Typ** drží to, co mají kusy společné: u trámu průřez a materiál, u zábradlí madlo, sloupky a výplň. Změna typu se
projeví na všech jeho kusech v modelu.

## Editor typů s velkým náhledem (zatím `?flags=editor-typu-tramy`)

*Editor typů ▸ Trámy / Zábradlí* má vlevo seznam typů s počtem kusů, uprostřed **velký náhled** a vpravo sekce;
zavřené ukazují souhrn. Vyzkoušej na [ukázce trámů a zábradlí](ukazka:editor-typu-tramy).

- **Najeď na pole** – náhled přepne na pohled, kde je změna vidět, a zvýrazní díl i kótu. Kótu v náhledu přepíšeš
  kliknutím; **Enter** zapíše, **Esc** vrátí. Kóta **kurzívou** se jen čte.
- **Nový ▾** ukáže vzory z knihovny jako obrázky. **⋯** typ smaže – použitý nejdřív nahradíš jiným – nebo vyčistí
  nepoužité typy. *Upravit jen kopii…* změní jen kusy, které máš v modelu vybrané.
- **Ctrl+Z** v okně vrací po jednom kroku.

## Trám

- **Průřez:** obdélník pro řezivo, *jekl* (dutý čtyřhran), *I*, *U* a *L* pro ocel; u oceli i tloušťky.
- **Materiál:** třída (C24, S235) je v názvu materiálu, změna třídy vybere jiný materiál. **Hmotnost** na metr se
  počítá z objemové hmotnosti materiálu; když chybí, editor to řekne a doplníš ji v *Materiály…*.
- **Výchozí zakončení a výchozí prvek krovu** platí jen pro **nově kreslené** trámy; nakreslené se nezmění.
  Zakončení vázané na jiný prvek (*oříznout k prvku*, *podle střechy*) se použije, když u konce takový prvek je.
- **Vlastnosti a výpis:** popis a třída IFC, bez vlastní volby podle prvku krovu.

## Zábradlí

- **Madlo**, **Sloupky a kotvení**, **Výplň** a **Konce madla** mají obrázkové dlaždice; každá část svůj materiál.
- *Mezera nejvýš* a *Rozteč nejvýš* jsou horní meze. Skutečnou mezeru vypočte dělení pole a ukazuje ji kóta v náhledu.
- Pohled **Na schodech** ukazuje, kde na stupni stojí sloupek a jak madlo přesahuje rameno.
- Výšku nastavíš u nakresleného [zábradlí](napoveda:zabradli), ne v typu.

**Typický postup:** jiné krokve jen na jedné straně → vyber je v modelu → *Editor typů ▸ Trámy* → *Upravit jen
kopii…* → přepiš výšku průřezu → výpis řeziva ukáže oba typy.
