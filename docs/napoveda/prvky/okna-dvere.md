---
id: okna-dvere
nazev: Okna a dveře
oddil: Prvky stavby
poradi: 40
nastroje: [window, door]
skupiny: [Okno]
---
Okno a dveře jsou **výplň otvoru ve stěně**: otvor stěnu vyřízne, okno do něj sedne podle typu (rám, křídla,
ostění, parapety). Půdorysná značka, řez, pohled, 3D i výpis oken se počítají z modelu.

## Okno v obloukové stěně

- **Ostění v oblouku** (info box otvoru): *radiálně* (kolmo k oblouku, výchozí) nebo *rovnoběžně s osou
  otvoru*. Okno samo je rovné – leží na tětivě mezi ostěními.
- **Tvar parapetu** (info box okna, jen v obloukové stěně) – vnitřní a vnější zvlášť:
  - *podle stěny* (výchozí): přední i zadní hrana sledují oblouk, přesah před líc je stejný po celé délce,
    boky míří do středu oblouku;
  - *rovný*: přímý parapet podél rámu; přesah se měří od líce tam, kde líc vybíhá nejdál, takže nikde
    nezajede do stěny.
- Příkaz `opening.setSillShape` (stejně pro AI), tvar vrací dotaz `window.list` i `opening.list`.

**Typický postup:** vyber okno v obloukové stěně → v info boxu přepni *Vnější parapet* na *rovný* → půdorys,
3D i pohled se překreslí. Vyzkoušej na [ukázce okna v oblouku](ukazka:okna-oblouk).

## Příkazy

<!-- generuje: prikazy Okno -->
