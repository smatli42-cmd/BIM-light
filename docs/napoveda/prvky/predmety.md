---
id: predmety
nazev: Volný nábytek (předměty)
oddil: Prvky stavby
poradi: 45
nastroje: [item]
skupiny: [Nábytek]
---
**Předmět** je kus volného nábytku – židle, stůl, pohovka nebo postel. Na rozdíl od skříně na míru se
neskládá z dílců: tvar dává **šablona** podle několika parametrů (šířka, výška sedu, počet židlí…). Funkce je
zatím zkušební, zapíná ji adresa `?flags=predmety`.

Vyzkoušej ve scéně [Volný nábytek](ukazka:predmety): pohovka, dva jídelní stoly, postel a židle s područkami.

## Jak vložit

1. Nástroj **Předmět** v paletě vlevo; v info boxu vyber šablonu (Židle, Stůl, Pohovka rovná, Postel)
   a natočení čela (0 = čelo dolů).
2. Klikni do půdorysu: bod kliku je **střed zadní hrany** – předmět stojí zády k bodu, čelem do místnosti.
3. První kus šablony založí **typ** (Ž1, S1, P1, L1); další kusy ho použijí.

## Typ a kus

- **Typ** dává výchozí rozměry nových kusů a **materiály** podle role (deska, podnož, rám, čalounění…).
- **Rozměry jsou u kusu:** v info boxu vybraného předmětu změníš jen tento kus, typ ani ostatní kusy se nemění
  (delší stůl se 6 židlemi vedle běžného). Nový typ vznikne jen výslovně (duplikovat typ).
- Nesmyslné hodnoty program odmítne s vysvětlením (výška sedu nad výškou židle, 8 židlí ke krátkému stolu).
- Natočení, zrcadlení (područka a přehyb přikrývky na druhé straně), posun, kopie a mazání jako u ostatních prvků.

## Jak se kreslí

- **Půdorys** ve třech podrobnostech: hrubá = obrys, střední = zjednodušená značka (sedák a opěradlo, deska se
  židlemi, rám s matrací a polštáři), jemná = podrobná (nohy pod deskou čárkovaně, dělení sedáků, přehyb
  přikrývky). Vždy ve skutečné velikosti; rovina řezu nábytek neřeže.
- **Pohled a řez:** značka zepředu nebo z boku podle natočení k rovině pohledu (zezadu zrcadlově); předmět
  proťatý řezem se kreslí také pohledem.
- **3D:** tělesa šablony v barvě materiálu role.
- Pera a čáry: Nastavení zobrazení › skupina Nábytek (Předmět – obrys, vnitřní čáry, zakryté části).

## Pro AI

Dotaz `item.templates` vypíše šablony s parametry, rozsahy a výchozími hodnotami; `item.list` typy a kusy.
Příkazy `item.place`, `item.update`, `item.delete`, `itemType.create`, `itemType.update`, `itemType.duplicate`,
`itemType.delete`.
