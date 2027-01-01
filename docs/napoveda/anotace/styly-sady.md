---
id: styly-sady
nazev: Sady zobrazení
oddil: Anotace a pohledy
poradi: 13
skupiny: []
---
**Sada** zobrazení drží pohromadě všechno, co určuje vzhled výkresu: kombinace vrstev (i skupin kót),
kombinace grafických přepisů, předloha podrobnosti, položky kresby a významy čar, kóty, písmo, výchozí měřítko,
šrafy a výchozí filtr rekonstrukce (fáze). Obdoba je *šablona pohledu* v Revitu a *pohledová mapa* s kombinacemi
v Archicadu. **Studie, Projekt a Elektro** jsou jen první tři sady – dají se upravit, přejmenovat i smazat;
k nim si založíš vlastní (např. *Pro statika*, *Bourací práce*).

## Kde se sada upravuje

Okno **Nastavení zobrazení** otevřeš v horní liště přes **Sada ▾ › Nastavení sady…** (nebo
Zobrazení ⋯ ▸ Nastavení zobrazení…). V něm klikni na **název sady ▾** v hlavičce
sloupce. Nabídka sady má:

- **Předloha podrobnosti** – hrubá / střední / jemná: z ní se berou výchozí hodnoty položek kresby.
- **Kombinace vrstev** – které vrstvy a skupiny kót sada ukazuje. Tlačítko **✎** otevře panel **Vrstvy**
  v režimu *upravit kombinaci*: ikony stavu a zámek pak mění kombinaci pro všechny pohledy sady (ne jen tento
  pohled). **Hotovo** tě vrátí do okna.
- **Kombinace přepisů** – grafická pravidla sady (např. fáze, barva podle profese). Šedou stavbu v Elektru
  a Nábytku dělá stav vrstev **Šedá** v kombinaci vrstev ([Vrstvy](napoveda:vrstvy)).
- **Filtr rekonstrukce** – výchozí fáze pohledů sady (např. *bourací práce*). Pohled ji smí přepsat
  přes *Zobrazení ⋯ › Fáze (rekonstrukce)* nebo polem **Fáze** v info boxu; volba *Vše* platí i proti sadě.
  Prvky, které fáze nekreslí, zmizí i se svými kótami. Ve fázi *stávající stav* mají nové prvky rovnou stav
  stávající (**Stav nových prvků** › *podle pohledu*). Řez založený z půdorysu převezme jeho fázi.
- **Výchozí měřítko**, **Šrafy ×** (měřítko šraf) a **Kóty do** (skupina pro nové kóty).
  Měřítko jde vybrat z obvyklých (1:1 … 1:500, i 1:25) nebo zadat **Vlastní…** jako 1 : N (celé číslo,
  třeba 15 nebo 75) – totéž platí pro měřítko v ovládání pohledu, řezu i rozvinu.
- **Pořadí v přepínači** (◀ ▶) a **skrýt z přepínače** – sada jen pro výkresy, v přepínači sad nahoře
  nebude (pohledy ji používat smí).

Dole je správa sady: **Nová sada…** (z předlohy Studie / Projekt / Elektro, prázdná, nebo kopie této
sady), **Duplikovat** (kopie *Název (kopie)* i s vlastní kopií kombinace vrstev a přepisů, aby úprava kopie
nezměnila původní sadu), **Přejmenovat…** a **Smazat…**.

## Stejná výplň všeho, co je řezané

Ve **Studii** mají v řezu stejnou šedou všechny řezané konstrukce: stěny, desky, střecha, trámy, základy, schodiště
i podhledy. Stěnám ji dává sada, ostatním pravidlo **Řezané konstrukce šedě**, které platí jen pro *řezanou část*
prvku. Podlaha pod rovinou řezu proto v půdorysu zůstane bílá (Revit má totéž jako *Cut* a *Projection / Surface*).
Vyzkoušej na ukázce [Výplň řezaných konstrukcí](ukazka:vypln-rez). Dřív uložené projekty svůj vzhled nemění. Šedou do nich
přidáš takto:

1. **Soubor › Převzít nastavení…**, zdroj *BIM-light – základní*. Nech zaškrtnuté jen **Řezané konstrukce šedě** v části
   *Kombinace přepisů a fáze* a převezmi ji. Zatím se nic nezmění.
2. **Sada ▾ › Nastavení sady…**, klikni na **Studie ▾** a v poli **Kombinace přepisů** vyber *Řezané konstrukce šedě*.

Kombinace nahradí tu, kterou sada měla. Má-li sada vlastní pravidla, řekni AI, ať k nim šedou přidá.

## Smazat s náhradou

Smazat… řekne, kolik pohledů sada používá, a nabídne **náhradní sadu**: pohledy, 3D pohledy, řezy a pohledy
místnosti na ni přejdou i se svými místními úpravami. Kombinace pojmenované jako sada, které jiná sada
nepoužívá, se smažou s ní (zaškrtávátko). Poslední sada smazat nejde. Ctrl+Z vše vrátí.

## Typický postup: sada Pro statika

1. Okno Nastavení zobrazení ▸ **Projekt ▾** ▸ **Nová sada…** ▸ název *Pro statika*, *předloha Projekt* ▸ Založit.
2. **Pro statika ▾** ▸ ✎ u kombinace vrstev ▸ v panelu Vrstvy skryj Nábytek a Elektro ▸ Hotovo.
3. Nahoře v **Sada ▾** vyber **Pro statika** – okno, na které se díváš, se překreslí.
4. Až sada nebude potřeba: **Pro statika ▾** ▸ **Smazat…** ▸ nahradit sadou *Projekt*.

Vyzkoušej na ukázce [Vlastní sady](ukazka:styly-vlastni). Související:
[Nastavení zobrazení](napoveda:nastaveni-zobrazeni).

## AI

Šedou řezaných konstrukcí dělá `rule.create` s podmínkou `part` = `cut`. AI dělá totéž příkazy `style.create` (s `preset`), `style.duplicate`, `style.rename`, `style.delete`
(s `replaceWith`), `style.setOptions` a `layerCombination.setStates`; úplný obsah sady a kolik pohledů ji
používá vrátí dotaz `style.summary`.

Kombinaci grafických přepisů AI složí z pravidel (`rule.create`) příkazem `overrideCombination.create`, i nad kopií
jiné kombinace; změní a smaže ji `overrideCombination.update` a `overrideCombination.delete`, použije ji
`view.setOverrideCombination` (jeden půdorys) nebo `style.setOptions` (celá sada). Přehled dá dotaz
`overrideCombination.list`. Pravidlo umí vybrat kategorii (podhled `ceiling`) i jen jeden druh prvku v ní, třeba
kaslík na trám `beamBox` nebo pracovní desku `worktop`.
Podmínka `part` s hodnotou `cut` omezí pravidlo na řezanou část prvku, `view` na vše ostatní.
