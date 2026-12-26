---
id: zakryvani-nabytku
nazev: Zakrývání nábytku v půdorysu
oddil: Prvky stavby
poradi: 45
---
Kde se kusy nábytku v půdorysu překrývají, **vyšší zakryje nižší**. Sedák židle zasunuté pod stůl zmizí, opěradlo
mimo desku zůstane. Vyzkoušej ve scéně [Zakrývání nábytku](ukazka:zakryvani-pudorys).

## Jak to program pozná

- Počítá se ze **skutečné výšky a tvaru dílů**, ne z obálky kusu: kulatá deska zakrývá kruhem, výřezem
  v pracovní desce je vidět dřez, natočená židle končí přesně na hraně desky.
- Platí pro skříně, stoly, sestavy, pracovní desky, předměty, spotřebiče i čalounění.
- Stejně vysoké kusy a kusy, které se jen dotýkají, se nezakrývají.
- **Skleněná deska** nezakrývá, je pod ní vidět.
- Značky otevírání dvířek a vysunutí zásuvek, popisky, kóty a značky elektro se nezakrývají nikdy.
- Zakrytý kus jde dál vybrat, přichytit se k němu i ho okótovat.

## Horní skříňky, police a digestoř

Kus, který je celý **nad rovinou řezu**, má ve stylu vlastní volbu:

| Volba | Co se nakreslí | Výchozí ve stylu |
| --- | --- | --- |
| Zakryjí spodní | horní skříňky plně, linka pod nimi se skryje | Studie |
| Čárkovaně nad spodními | linka celá, horní skříňky čárkovaně přes ni | Projekt, Elektro, Nábytek |
| Nekreslit | jen spodní skříňky | – |

Vysoká skříň, kterou rovina řezu protíná, zakrývá vždy. Výšku roviny nastavíš v info boxu pohledu
([Rovina řezu](napoveda:rovina-rezu)).

## Nastavení ve stylu

Nastavení zobrazení › položky kresby › **Nábytek**:

- **Nábytek zakrytý jiným kusem** – vypnuto = nekreslí se, zapnuto = jemně čárkovaně.
- **Nábytek nad rovinou řezu** – volba z tabulky výš, pero a typ čáry.
- **Průhledný nábytek (sklo)** – jestli skleněná deska zakrývá jako plná.

## Výjimka u jednoho kusu

Vyber kus nebo víc kusů a v info boxu › **Pořadí v půdorysu** klikni:

- **Podle výšky** – výchozí;
- **Vždy navrchu** – kus se nakreslí celý a zakryje ostatní, i když je nižší;
- **Vždy vespod** – kus nic nezakrývá a ostatní zakryjí jeho.

U samotného předmětu (židle) je volba na stránce *Typ a šablona*. Pod tlačítky stojí, čím je kus zakrytý a jak je
to vysoko. Pořadí platí ve všech půdorysech a přenáší se s kopií i do knihovny Moje atypy.

AI: `furniture.setPlanOrder`, dotaz `furniture.planCover` („proč není židle celá vidět?“).

## Související

[Nábytek](napoveda:nabytek) · [Předměty](napoveda:predmety) · [Rovina řezu](napoveda:rovina-rezu)
