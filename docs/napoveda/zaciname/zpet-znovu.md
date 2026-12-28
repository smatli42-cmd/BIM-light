---
id: zpet-znovu
nazev: Zpět a Znovu
oddil: Začínáme
poradi: 3
---
**Zpět** (Ctrl+Z, šipka vlevo nahoře v liště) vrátí poslední změnu modelu, **Znovu** (Ctrl+Y nebo
Ctrl+Shift+Z) ji zopakuje. Každý příkaz je jeden krok – i když změní víc prvků najednou (tloušťka pěti
vybraných stěn = jeden krok). Program si pamatuje posledních 200 kroků. Nový příkaz po Zpět smaže kroky,
které šly zopakovat. Zpět se týká jen modelu: výběr, přiblížení ani zvolený nástroj nevrací.

Zpět a Znovu fungují všude stejně – v půdorysu, v řezu, ve 3D okně i v dialozích. Na třech místech mají
**hranici**, aby nevrátily něco, co nevidíš:

## V režimu Upravit skupinu

Zpět vrací jen kroky, které jsi udělal **od vstupu do úprav**. Hned po vstupu je tlačítko Zpět šedé
a Ctrl+Z nic neudělá – starší kroky projektu jsou za hranicí.

- **Hotovo** sloučí všechny úpravy do jednoho kroku „Upravit skupinu“; jedno Zpět pak vrátí celou úpravu.
- **Zrušit** vrátí model přesně do stavu při vstupu. Zrušené úpravy už nejdou zopakovat (Znovu je prázdné).
- Po skončení režimu jde Zpět zase dál do starších kroků.

## V Editoru typů a v okně Priority spojování

Dialog zakrývá výkres, proto Zpět vrací jen změny udělané **v dialogu od jeho otevření**. Hned po otevření
Ctrl+Z nic neudělá (dřív smazalo třeba naposledy nakreslenou stěnu pod dialogem). Po zavření dialogu jde
Zpět dál – nejdřív vrátí změny z dialogu, pak starší kroky.

## Zkouší se (přepínač `rozhrani-drobnosti`)

- Stejnou hranici mají i okna **Pera**, **Nastavení kót**, **Nastavení zobrazení** a **Nastavení podlaží**.
- Přepnutí **sady** nahoře a otevření podlaží nejsou krok Zpět: Ctrl+Z vrátí tvou poslední úpravu, sada zůstane.

## Při kreslení a rozdělaném příkazu

- **Řetěz stěn:** Ctrl+Z dělá totéž co **Backspace** – vrátí poslední stěnu řetězu a řetěz pokračuje z konce
  předchozí stěny. Znovu takto vrácenou stěnu nevrací (řetěz by o ní nevěděl) – nakresli ji znovu klikem.
  Když v řetězu žádná stěna není (jen první bod), Zpět vrátí poslední krok projektu a řetěz ukončí.
- **Ostatní nástroje** (obrys desky, střecha, schodiště, kóta, přesun, kopie, spojení trámů…): Zpět nebo
  Znovu vrátí krok a **rozdělanou operaci zruší** – nástroj zůstane zvolený a začneš prvním klikem znovu.
  Je to proto, že rozdělaná operace si pamatuje prvky, které po kroku zpět už nemusí existovat.

## Při psaní do pole v panelu

Dokud do pole píšeš, Ctrl+Z vrací jen napsaný text. Po **Enteru** je míra zapsaná v modelu a Ctrl+Z vrátí ji.

## Během cvičné lekce

Cvičná lekce běží ve vlastním cvičném projektu s vlastní historií. Zpět v lekci vrací jen kroky lekce;
na kroky tvého projektu nedosáhne. Po skončení lekce se vrátí tvůj projekt i s jeho kroky Zpět a Znovu.

## Typický postup

1. Spletl ses při kreslení řetězu stěn: **Backspace** (nebo Ctrl+Z) vrátí poslední stěnu, klikni ji znovu.
2. Zkoušíš úpravu ve skupině a nelíbí se ti: **Zrušit** v pruhu Upravit skupinu – nic se nezmění.
3. Změnil jsi tloušťku více stěn a chceš zpět: jedno **Ctrl+Z**.

Vyzkoušej v ukázce [Zpět / Znovu](ukazka:zpet-znovu).

## Související

- [Ovládání myší a klávesnicí](napoveda:ovladani) · [Všechny klávesy](napoveda:klavesy)
