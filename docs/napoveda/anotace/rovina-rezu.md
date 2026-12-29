---
id: rovina-rezu
nazev: Rovina řezu půdorysu a okna nad ní
oddil: Anotace a pohledy
poradi: 3
---
**Rovina řezu** je vodorovná rovina, ve které se půdorys „uřízne“ – výchozí 1 000 mm nad podlažím. Co
rovinou prochází, se kreslí řezem (tlustě, se šrafou); co je pod ní, pohledem; co je nad ní, dvojčerchovaně.
Nastavíš ji v *Zobrazení ⋯ › Rovina řezu* (příkaz `view.setCutPlane`); mění jen vzhled pohledu, ne model.

## Okna a otvory nad rovinou řezu

Okno, které leží celé nad rovinou řezu (např. parapet 1 500 v koupelně), se přesto kreslí **řezem**: rovina
řezu se v místě okna **zvedne do středu výšky otvoru**. Stěna je u okna přerušená, ostění, rám, sklo
a parapety se kreslí jako u běžného okna. Tak to dělá Revit (okno v řezané stěně je řezané) a odpovídá to
ČSN 01 3420 (rovina řezu se vede okny).

Výjimka podle ČSN: otvor s **parapetem od 2 000 mm** nad podlažím (nadsvětlík, vysoko položené pásové okno)
zůstává **nad rovinou** – kreslí se dvojčerchovaným obrysem a stěnu nepřeruší. Stejné pravidlo platí pro niky
a prázdné otvory. Otvor celý pod rovinou řezu se kreslí čárkovaně (skrytá hrana).

## Zobrazení v půdorysu u otvoru

Vyber okno, dveře nebo otvor → info box › **Zobrazení v půdorysu** (příkaz `opening.setPlanDisplay`):

- *automaticky* – pravidlo výše;
- *vždy řezem* – otvor se řeže vždy (i nadsvětlík), ve středu své výšky;
- *nad rovinou (dvojčerchovaně)* – otvor je vždy dvojčerchovaný, např. pásové okno, které na výkrese nechceš řezem.

Výšku, ve které se otvor v půdorysu řeže, ukáže dotaz `opening.list` (`planCutHeight`).

## Typický postup

1. Okna osaď s parapety podle skutečnosti (koupelna 1 500, sklep 1 800…), rovinu řezu nech 1 000.
2. Nadsvětlíky a vysoká okna se samy nakreslí dvojčerchovaně; když chceš jinak, přepni u nich *Zobrazení v půdorysu*.
3. Vyzkoušej na ukázce [Rovina řezu v místě otvoru](ukazka:rovina-rezu).
