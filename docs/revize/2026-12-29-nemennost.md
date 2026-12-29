# Revize: Zpět, neměnnost stavby a mazání (2026-12-29)

Tři otázky: vrátí se model po Zpět do písmene, vyjde posunutá / otočená / zrcadlená / zkopírovaná stavba stejně
a nezůstane po smazání nic viset. Zkoušeno na 315 ukázkách. Opravy hledej podle věty v `git log`.

## 1. Zpět, Znovu, dávka AI

Náhodné příkazy, zkoušky nanečisto a dávky AI: přes 1 800 kroků Zpět a Znovu, 2 000 odmítnutých příkazů a 390 zahozených
dávek, porovnání celého modelu do písmene. **Bez nálezu.** Krátká verze v CI: `testing/stress/history-chain.test.ts`.

## 2. Neměnnost

Porovnávají se součty všech výkazů, počty kusů a odkazy mezi prvky. V CI `testing/stress/invariance.test.ts`.

### Opraveno

| Co | Dřív → teď |
|---|---|
| Otočené schodiště s podestou vyřízlo do stropu dva otvory místo jednoho | „otvorů“ 2 → 3 u čtyř ukázek; plocha 414,626 → 414,583 m². Teď se otočením nemění |
| Boky základových pasů po otočení narostly | 54,64 → 55,24; 61,29 → 61,90; 80,72 → 81,32 m². Teď se nemění |
| Kopie domu se střechou (vedle i na jiné podlaží): stěny přesně na okraji střechy se od ní odpojily a štít se srovnal | ukázka Krov: připojené 2 stěny ze 4 (61,1 → 44,5 m² zdiva) → 4 ze 4 |
| Kopie a vložení stěn zapomněly styl rohu (pokos, na tupo, nespojovat) | ukázka Napojení stěn: délka 64,600 → 65,415 m; teď stejná |
| Ručně posazený spárořez se po zrcadlení a otočení místnosti posunul | křížení spár teď zůstane na témže místě |

### Vysvětlené rozdíly

- Zrcadlení mění křídlo L / P, pořadí a značky kusů. Výkaz základů zaokrouhluje každý řádek na setiny.
- Směr spár podlahy patří typu povrchu a drží osy půdorysu. Po otočení má podlaha stejnou plochu, ale jiný počet řezaných
  dlaždic (Dům 617 → 631 po 90°). Otáčet spáry s místností by chtělo nové pole v souboru.
- Kopie na jiné podlaží: stěny „do dalšího podlaží“ se řídí výškou cílového podlaží, stěna dojede na zeď pod sebou, vikýř se
  zkopíruje jako samostatné prvky (RD-42). Otvor od schodiště se nekopíruje, když schodiště stojí o podlaží níž.
- Zrcadlený oblouk desky může mít o úsek jiné dělení vazby (65 + 1 místo 66); stěna i plocha jsou stejné.

### Předáno (oblast jiné session)

- **Podhledy (střední):** kopie s místností na jiné podlaží nechá pás, snížení a ostrov 10 km od domu (81,84 → 78,12 m²);
  „Napojení na stěny“ po otočení o obecný úhel naroste (24,40 → 34,60 m).
- **Nábytek (nízká):** noha zrcadleného stolu má v kusovníku pokos 170° místo 10° a řádek se rozpadne na dva.
- **3D (nízká):** otvor v desce se spádem se ve 3D nevyřízne (21,333 × 20,973 m³).

## 3. Mazání

Přes 51 000 smazání (prvky všech druhů, typy bez náhrady i s náhradou, celá podlaží). Id smazaného záznamu se hledá v celém
modelu, i uvnitř klíčů; u části běhů se znovu spočítaly všechny výkresy a 3D. **Žádná chyba ani pád.** V CI
`testing/stress/orphans.test.ts`. Odkazy, které zůstávají schválně:

- kresba na listu ukáže „chybí pohled“; výkres obkladu ohlásí, že stěna chybí; čára dělení od smazaného okna zmizí,
- popiska smazaného kusu nábytku drží poslední text (schváleno v I1c),
- vikýř si pamatuje odebrané díly; filtr výkazu na smazaný kus je jen varování.

## 4. Zbytek z revize výstupů

| Co | Dřív → teď |
|---|---|
| Titulek kresby delší než papír se uřízl | zmenší se, aby se vešel (jako hodnoty razítka); krátké titulky beze změny |
| Vzduch nad nízkou předstěnou v těle místnosti v IFC chyběl | Koupelna s osou 17,10 → 17,64 m³ = výměra |

## Návrhy pro uživatele

- **Krytina pod vikýřem:** výkaz střech počítá plochu celé roviny, krytina pod střechou vikýře ale chybí (Široký vikýř
  118,99 × 107,46 m², běžný vikýř 1–2 %). Návrh: ve výkazu vedle plochy roviny i sloupec „plocha krytiny“.
- **Popiska smazaného nábytku:** štítky zařizovacích předmětů a základů se mažou s prvkem, popiska skříně zůstane. Návrh:
  mazat ji také (jako Archicad), rozhodnutí I1c by se tím změnilo.
- **Výpis místností při přestavbě:** bez filtru stavu sečte starý i nový stav (zkušební stavba 2: 71,02 místo 47,81 m²). Filtr
  „stávající“ + „nový“ dá správný součet, nic na to ale neupozorní. Prázdný filtr = všechny stavy platí u všech výkazů,
  proto beze změny. Návrh: upozornění u součtu, když výkaz míchá bourané a nové.
- **Legenda bouraných a nových konstrukcí** v programu není, na výkres se kreslí ručně (nová funkce, zkušební stavby 2-12).
