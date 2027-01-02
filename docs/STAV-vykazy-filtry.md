# Stav – filtry výkazů a popisek

Přání uživatele z 19. 12. 2026 („až po hotovém nábytku“). Hotovo a **schváleno 2. 1. 2027** i s Duplikovat
(„Schvaluji obojí“, přes koordinátora). Formát 214. Ukázka `filtry-vykazu`.

## Co šlo předtím

| | Šlo | Nešlo |
|---|---|---|
| Výkaz | podlaží, stav, varianty; u nábytku jedna místnost; přes AI i skříně a místnosti předmětů | vlastnost (tloušťka, odolnost, materiál), místnost u ostatních zdrojů, víc podmínek |
| Popiska | řádek „Jen když…“ a *Popsat jen některý nábytek…* (pole – porovnání – hodnota) | porovnat ano / ne („Nosná je ano“ neplatilo nikdy), nabídka hodnot u „Jen když…“ |

Dnešní pole výkazu nestačila: nesou jen seznamy id. Podmínka popisek v jádru už byla (`label/condition.ts`) a je teď
společná. Pravidla grafiky mají vlastní podmínky podle druhu prvku a stavu, ne podle polí výkazu; zůstala, jak jsou.

## Jak to mají jinde

| | Revit | Archicad | Bereme |
|---|---|---|---|
| Kde | Schedule Properties › Filter | Scheme Settings › Criteria | nastavení vedle tabulky, výsledek je hned vidět |
| Spojení | všechny zároveň | A / NEBO se závorkami | všechny zároveň |
| Podle čeho | pole výkazu; nezobrazené musí být přidané a skryté | kterákoli vlastnost | kterékoli pole zdroje, i mimo sloupce |

Zdroje: Revit API `ScheduleFilter` (všechny filtry musí platit, filtrovací pole smí být skryté), nápověda Graphisoft
„Scheme Settings Dialog Box (Interactive Schedule)“. Přesný počet filtrů a seznam porovnání v Revitu jsem v nápovědě nedohledal.

## Akceptační list

1. Podmínka = údaj, porovnání (je, není, obsahuje, větší, menší, prázdné, není prázdné), hodnota z projektu; víc platí zároveň.
2. Jen nábytek jedné místnosti; jen dveře s odolností; jen stěny nad 200 mm; jen jedno podlaží.
3. Součty, počty a mezisoučty jen z toho, co prošlo – okno, výkres, PDF, CSV; u názvu „filtrováno“.
4. Prázdný výsledek výkaz napíše; smazaná místnost ani přejmenovaná hodnota nic nerozbije.
5. Dosavadní výkazy a jejich filtry se nezmění.
6. Totéž příkazem (`schedule.create`, `schedule.update`), hodnoty dotazem `schedule.values`, krok ve scénáři.

Testy: `schedule/conditions`, `ai/scenario-filtry-vykazu`, `ui/schedule/podminky`, `e2e/filtry-vykazu`.

### Duplikovat výkaz (přání uživatele 2. 1. 2027)

1. *Duplikovat* v nabídce řádku v Obsahu (⋯ i pravé tlačítko): „<název> (2)“ se otevře a název jde hned přepsat.
2. Kopie má všechno z originálu, je nezávislá a na výkres se sama nevloží.
3. Jde to u všech výkazů.
4. Oba výkazy na různých výkresech, každý se svým výsledkem a součty.
5. Jeden krok Zpět; příkaz `schedule.duplicate`, krok ve scénáři.

K tomu *Upravit filtr* u výkazu vybraného na výkresu a v panelu výkazu. Testy: `schedule/duplicate`,
`ui/schedule/duplikovat`, `ai/scenario-filtry-vykazu`, `e2e/filtry-vykazu`.

## Rozhodl Code (k potvrzení)

1. Podmínky platí všechny zároveň, NEBO není. Nejvýš šest, jako u popisek.
2. Podlaží, Stav a Místnost u nábytku zůstaly, kde byly, a platí navíc. „Filtrováno“ se píše jen k podmínkám, jinak by se
   změnily nadpisy dřív založených výkazů na výkresech.
3. Na výkresu je za názvem jen „filtrováno“, ne celá podmínka; kdo ji nechce, přepíše titulek. CSV má podmínky pod tabulkou.
4. Přejmenovaná hodnota se v podmínce sama nepřepíše (jako v Revitu), výkaz napíše, které podmínce nic nevyhovuje.
   Filtr Místnost u nábytku drží místnost samu, přejmenování mu nevadí.
5. Číslo se porovnává zaokrouhlené tak, jak je v tabulce, a v její jednotce (délka stěny v m, tloušťka v mm).
6. Nadpis sestavy nábytku zůstane, dokud z ní něco projde. Výpis podhledů si své součty přepočítá podle toho, co prošlo.
7. Legenda situace a legenda podhledů podmínky nemají, řídí se pohledem.
8. Do šablony a převzetí nastavení jdou podmínky na vlastnosti a podlaží, na místnost
   (i její číslo a název u obkladů a dlažeb) a skříň ne, patří jednomu projektu. Výpis místností si podmínku na Číslo
   a Název nechá, jsou to jeho vlastní údaje.
9. Podmínka podle „Pořadí“ se nenabízí, je to jen pomůcka řazení.
10. Ukázkový dům beze změny, filtr ukazuje vlastní scéna.
11. *Duplikovat* mají všechny výkazy i legendy: každý zdroj jde už dnes založit víckrát přes **+**. Tlačítka, která otevírají
    jeden výkaz projektu (legenda dílců, předměty, ochrany), otevřou dál ten první.
12. Lámání tabulky na listu patří výkresu, ne výkazu, kopie ho proto nenese. Šířky sloupců se neukládají, počítají se
    z obsahu.

## Popisky

Doplněno: ano / ne v podmínce a nabídka hodnot z projektu u „Jen když…“.

**Návrh (neděláno):** hromadné popsání s podmínkou i pro okna, dveře a stěny. Popisky oken a dveří dnes zapíná sada
pohledu pro všechny najednou, takže by to chtělo skrytí popisky po kusech; je to samostatná funkce.
