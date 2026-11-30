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

## Co je vidět – směr otevírání, kování, parapety, popis

Co se u oken a dveří kreslí, určuje **styl** pohledu (sada zobrazení), ne program natvrdo:

| Položka | Kde | Studie | Projekt |
|---|---|---|---|
| Křídlo a oblouk otvírání dveří | půdorys | ano | ano |
| Kování (klika, madlo) | půdorys | ne | ano |
| Směr otevírání (ČSN 01 3420) | pohled, fasáda, řez | jen hlavní směr | ano |
| Kování | pohled, fasáda, řez | ne | ano |
| Parapety | půdorys, pohled | ne | ano |
| Popis okna (značka, rozměr, P) | půdorys | ne | ano |

Značka otevírání v pohledu: trojúhelník vrcholem k závěsům, sklopné vrcholem dolů, posuvné šipka; **plně**,
když se křídlo otvírá k tobě, **čárkovaně**, když od tebe (okno dovnitř viděné zvenku).

- **Ručně:** panel **Vrstvy** → dole „Okna a dveře“ – zaškrtni, co chceš vidět. Změna platí jen v pohledu
  (styl je „upraveno“); **Uložit jako styl** z ní udělá nový styl.
- **Slovně přes AI:** popiš, co má být vidět (např. „styl pro stavební povolení: okna s otevíráním, bez
  kování“). AI najde položky dotazem `style.parts`, založí styl `style.create` a nastaví je `style.setParts`.
  Vznikne běžný styl, který dál upravíš ručně.

Vyzkoušej na [ukázce otevírání oken](ukazka:okna-otevirani).

## Kóty

Okna a dveře se kótují podle ČSN 01 3420 – nad čarou šířka, pod ní výška (parapet), v řezu a pohledu výškovými kótami
parapetu a nadpraží – viz [Kóty oken a dveří](napoveda:koty-oken).

## Příkazy

<!-- generuje: prikazy Okno -->

Styly (co je vidět): `style.create`, `style.setParts`, `view.setParts`.
