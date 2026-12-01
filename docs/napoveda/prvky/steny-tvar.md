---
id: steny-tvar
nazev: Tvary stěny
oddil: Prvky stavby
poradi: 12
---
Stěna má v BIM-light stejně jako v Archicadu několik **geometrií**: **rovná** (stálá tloušťka podle typu),
**zakřivená** (oblouk), **lichoběžníková** (různá tloušťka na začátku a na konci – v půdorysu klín) a
**z obrysu** (libovolný uzavřený tvar z úseček a oblouků, jeden materiál).

## Lichoběžníková stěna

Lichoběžníková stěna je **přímá** stěna, která má na začátku jinou tloušťku než na konci. Skladba zůstává:
mění se jen **proměnná vrstva** (výchozí nosná – nejtlustší jádro, jako vrstva „Variable“ v Revitu), omítky
a izolace drží tloušťku. **Referenční čára** stojí; šikmý je líc na straně tloušťky (u referenční čáry v ose
oba líce souměrně).

Stěna se chová jako každá jiná: napojí se v rozích a v T (i na šikmý líc), otvory mají ostění kolmo na
referenční čáru, řez, pohled, 3D, výkaz stěn (plochy a objemy) i export IFC (IfcWall s tělem lichoběžníku)
počítají se skutečným tvarem.

### Jak na to

1. Nástroj **Stěna**, v info boxu **Geometrická metoda › Lichoběžníková**.
2. V sekci **Lichoběžníková stěna** napiš **tloušťku na začátku** a **na konci** (Enter). Tracker u kurzoru je
   ukazuje vedle délky a úhlu.
3. Klikni začátek a konec stěny (délku lze napsat jako u rovné stěny).

Existující přímou stěnu změníš na lichoběžníkovou v info boxu vybrané stěny, sekce **Geometrie stěny**
(tloušťky na začátku a na konci). Vybraná lichoběžníková stěna má na rozích šikmého líce **kosočtverečné
úchyty**: tažení mění tloušťku na svém konci (číslo = tloušťka, Enter). Tlačítko **Rovná** vrátí tloušťku
podle typu.

### Typické postupy

- **Klín u terasy nebo opěrná zídka:** metoda Lichoběžníková, tloušťky 400 a 250, výška pevně 1 000.
- **Zesílení zdi v místě nosníku:** rozděl stěnu (X) a jedné části nastav lichoběžník.
- Rozdělení stěny zachová tloušťku v místě řezu, sloučení (Smazat uzel) vrátí jeden lichoběžník.

### Časté potíže

- **Zakřivit lichoběžníkovou stěnu nejde** (jako v Archicadu) – nejdřív **Rovná**, pak zakřivit.
- **Tloušťka se odmítne**, když by byla menší než stálé vrstvy skladby (proměnná vrstva musí zůstat kladná).

Vyzkoušej ve scéně [Lichoběžníková stěna](ukazka:stena-lichobeznik).

<!-- generuje: prikazy Stěna -->
