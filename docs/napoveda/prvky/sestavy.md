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
nahoru, v řadě zleva). Zatím za přepínačem `?flags=sestavy`; ukázka `?ukazka=sestavy`.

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
- **Výpis nábytku** – sestava je nadpis, pod ní její kusy a společné díly.
- **Výkres atypu sestavy** – půdorys kolem celé sestavy, pohled A na celou sestavu, řez přes každý kus
  a legenda; ve složce Atypy.
- AI: `assembly.create`, `assembly.setName`, `assembly.addMember`, `assembly.removeMember`,
  `assembly.addSharedPart`, `assembly.dissolve`, `assembly.createDrawingViews`; dotaz `assembly.list`.

## Související

[Nábytek na míru (skříň)](napoveda:nabytek) · [Stůl na míru](napoveda:stoly)
