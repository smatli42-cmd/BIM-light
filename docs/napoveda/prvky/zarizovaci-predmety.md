---
id: zarizovaci-predmety
nazev: Zařizovací předměty ke stěně
oddil: Prvky stavby
poradi: 45
nastroje: [fixture]
---
**Zařizovací předmět** je umyvadlo, WC, vana, dřez nebo radiátor. Vkládá se vlastní ikonou v levé paletě: sám se natočí
zády ke stěně a jeho osu umístíš jednou napsanou mírou. **Osa** je svislá rovina středem předmětu, od ní se na stavbě
měří vývody.

Zatím je za přepínačem: otevři program s adresou `?flags=zarizovaci-predmety`. Vyzkoušej ve scéně
[Koupelna 3 × 2 m](ukazka:koupelna-osa).

## Jak vložit

1. Klikni na ikonu **Zařizovací předměty** a na druh (umyvadlo, WC, vana, radiátor, dřez).
2. Najeď myší ke stěně. Předmět se natočí zády k jejímu líci na straně, kde je myš, i u šikmé a obloukové stěny.
3. Napiš míru na osu a stiskni **Enter**. Klik vloží předmět tam, kde je, s osou v celých 10 mm.

WC osou 450 od rohu = klik na ikonu, klik na WC, najet ke stěně, `450`, Enter.

- Měří se od nejbližšího rohu, konce zdi nebo osy sousedního předmětu; u vany a skříně od jejího kraje. **Tab** přepne
  stranu.
- Při psaní čísla předmět zůstane na své stěně, i když myš uhne. **Esc** rozepsané číslo zahodí, další Esc se vrátí na
  druhy.
- **Mezerník** předmět otočí o 90°, **Alt** ho vloží volně bez stěny. Dál než 1 000 mm od stěny stojí volně také.
- Po vložení se vrátí nabídka druhů. Se **Shiftem** zůstane stejný předmět v ruce.
- Čárkovaný obdélník před předmětem je volné místo, které má zůstat. Kreslí se jen při vkládání.
- Umyvadlo na desku a dřez se vkládají na pracovní desku nebo stůl a vyříznou si v ní otvor, viz
  [Volný nábytek](napoveda:predmety#predmet-na-plose).
- Dosavadní cesta přes Nábytek › Předměty zůstává.

## Vybraný předmět

Předmět vložený ke stěně je na ni **uchycený**: jde s ní při posunu, otočení i změně tloušťky. Smazaná stěna ho nesmaže
ani neposune, zůstane stát volně.

- **Osa od…** v panelu nebo klik na číslo dočasné kóty posune předmět po stěně, soused stojí.
- **Druh** přepne závěsné a stojící WC; stěna a osa zůstanou.
- **Stěna** ukáže uložení; **Uvolnit** předmět od stěny odpojí, zůstane na místě.
- Zelený řádek říká, kolik místa je vpředu a že nezasahují dveře. Když něco nevyhovuje, je tam upozornění.

## Starší volné předměty

Otevřením projektu se nepohnou. Vyber předmět a klikni na **Uchytit ke stěně**: přisune se k líci za svými zády, srovná
se s ním a dál jde se stěnou. Je-li stěna dál než 300 mm, panel řekne proč to nejde; předmět nejdřív přisuň.

## Kontrola

**Zkontrolovat podlaží** (nástroj Výběr bez výběru, skupina Kontrola) upozorní na předmět ve stěně, ve dveřích nebo v jejich
otevření, v jiném předmětu, na osu WC a umyvadla blíž než 450 mm od boční stěny a na málo místa vpředu (WC 500, umyvadlo
a vana 650 mm). Jen upozorní, vložení nikdy nebrání. Meze změníš pod **Meze zařizovacích předmětů**; platí pro tento
prohlížeč.

## S AI

- Vložení s mírou na osu je příkaz `item.place` s údajem `along`, například „WC osou 450 od rohu, umyvadlo 600 od něj“.
- Dotaz `item.wallSpots` vypíše volné úseky stěn a osy předmětů.
- Starší kus uchytí `item.attachToWall`, druh změní `item.changeKind`.
