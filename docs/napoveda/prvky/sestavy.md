---
id: sestavy
nazev: Sestavy nábytku
oddil: Prvky stavby
poradi: 45
nastroje: []
skupiny: []
---
**Sestava** spojí několik atypů nábytku do jednoho celku – kuchyňská linka ze skříněk, pracovní místo ze
stolu, kontejneru a paravanů. Sestava má označení (např. **A05**), její kusy **A05.1, A05.2…** (zdola
nahoru, v řadě zleva). Ukázka `?ukazka=sestavy`.

- **Vytvořit sestavu** – vyber skříně nebo stoly (žádný nesmí být v jiné sestavě) › info box › Vytvořit
  sestavu. Všechny kusy musí být na jednom podlaží.
- **Výběr** – klik na kterýkoli kus vybere celou sestavu i se společnými díly; **Tab** přepne na jeden kus.
  Posun, otočení, kopie a smazání pak platí pro celou sestavu (předměty na deskách jdou s ní). Kopie celé
  sestavy je nová sestava.
- **Info box sestavy** – označení, název, seznam kusů (klik vybere kus), **+ Horní krycí deska** (společný
  díl přes nejvyšší kusy, 18 mm s přesahem vpředu), **Výkres atypu sestavy**, **Rozpustit sestavu** (kusy
  zůstanou samostatně, společné díly se smažou).
- **Vyjmout ze sestavy** – vyber kus Tabem › Vyjmout ze sestavy: dostane vlastní označení, krycí deska se
  zkrátí. Smazaný kus ze sestavy vypadne; sestava bez kusů zanikne i se společnými díly.
- **Společné díly** (přepínač `?flags=spolecne-dily`, ukázka `?ukazka=spolecne-dily`) – dílec přes víc kusů
  sestavy: **krycí deska**, **sokl** (vlastní sokly kusů zmizí, na volném konci vratka), **krycí bok**,
  **krycí záda**, **lišta** pod horními skříňkami, **čalouněný sedák** a **opěrák** (podklad + pěna + potah,
  výpis pro čalouníka) nebo vlastní dílec. Info box sestavy › **+ Společný díl ▾**. Délka a poloha se
  počítají z kusů: rozšíříš skříňku a deska se prodlouží. Vybraný díl (Tab) má řadu, **Od kusu / Do kusu**,
  odsazení začátku a konce a rozměry (tloušťka, přesah, výška, pěna, zaoblení); díl delší než 2800 mm
  dostane varování. Označení dílu je **A05.S1**.
- **Přidat a odebrat kus** (týž přepínač) – v seznamu kusů info boxu **×** vyjme kus ze sestavy, u
  společného dílu ho smaže. **+ Přidat kus** a klik na volné atypy je přidá (Esc ukončí). Vybraný atyp mimo
  sestavu má **Přidat do sestavy ▾** (nejbližší sestava první). Dvojklik na kus sestavy otevře jeho editor.
- **Výpis nábytku** – sestava je nadpis, pod ní její kusy a společné díly.
- **Výkres atypu sestavy** – půdorys kolem celé sestavy, pohled A na celou sestavu, řez přes každý kus
  a legenda; ve složce Atypy.
- AI: `assembly.create`, `assembly.setName`, `assembly.addMember`, `assembly.removeMember`,
  `assembly.addSharedPart`, `assembly.updateSharedPart`, `assembly.removeSharedPart`, `assembly.dissolve`, `assembly.createDrawingViews`; dotaz `assembly.list`.

## Související

[Nábytek na míru (skříň)](napoveda:nabytek) · [Stůl na míru](napoveda:stoly)
