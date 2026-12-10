---
id: presah-strechy
nazev: Přesah střechy a podbití
oddil: Prvky stavby
poradi: 33
skupiny: [Typ střechy]
---
**Přesah** je část střechy za lícem zdi (okap i štít). Ve skutečnosti do něj nepokračuje celá skladba:
tepelná izolace, parozábrana a sádrokarton končí u stěny a dál jdou jen **pojistná hydroizolace,
kontralatě, latě a krytina**, zespodu je **podbití**. BIM-light to počítá v jedné střeše (žádné dvě střechy
na sobě jako v Archicadu): přesah je zóna téže střechy se zúženou skladbou.

- **Hranice přesahu** je svislá rovina nad referenční čárou střechy (vnější líc zdi, u střechy podle obrysu
  budovy líc nosného zdiva). V typu střechy ji jde posunout ven (+) nebo dovnitř (−).
- **Vrstvy v přesahu:** u každé vrstvy skladby volba *V přesahu* – *auto*, *pokračuje*, *končí u stěny*.
  Auto = podle polohy: nad nosnou vrstvou (krokvemi) pokračuje, nosná vrstva a vše pod ní končí.
- **Krokve** v přesahu ukáže krov (generátor krovu kreslí krokve až k okapu a krajní krokev v přesahu štítu).
- **Podbití okapu a štítu** je nastavení typu střechy: materiál, tloušťka a u okapu poloha *rovnoběžně
  s krokvemi* (pod krokvemi) nebo *vodorovně* (od líce zdi k čelu okapu). Podbití štítu je vždy rovnoběžně.

Platí v řezu, pohledu, 3D, v popisu skladby (v přesahu jen vrstvy, které tam jsou) a v IFC (podbití jako
`IfcCovering`). Typ střechy podbití sám nemá – kreslí se jen vrstvy skladby; podbití zapneš u typu (výchozí
prkna 20 mm rovnoběžně s krokvemi).

## Jak na to

1. Editor typů › Střechy › vyber typ (např. R1).
2. U vrstvy zvol *V přesahu* (nebo nech *auto*).
3. Dole v sekci přesahu: *Hranice přesahu od líce zdi*, *Podbití okapu* (zapnout, materiál, tloušťka,
   poloha), *Podbití štítu*.
4. Změna platí pro všechny střechy typu (skladba je sdílená – i pro typy se stejnou skladbou).

Zkus si to ve scéně [přesah střechy](ukazka:presah-strechy).

## Časté potíže

- *Izolace v přesahu nekončí* – zkontroluj funkci vrstev: nosná vrstva (krokve) musí mít funkci *Nosná*,
  jinak auto nepozná, co je nad a co pod krokvemi.
- Střecha vikýře (napojená na hlavní střechu) má zatím v přesahu celou skladbu.

<!-- generuje: prikazy Typ střechy -->
