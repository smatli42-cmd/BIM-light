---
id: styly-sady
nazev: Styly a sady
oddil: Anotace a pohledy
poradi: 13
skupiny: []
---
**Styl** (sada zobrazení) je úplná sada všeho, co určuje vzhled výkresu: kombinace vrstev (i skupin kót),
kombinace grafických přepisů, předloha podrobnosti, položky kresby a významy čar, kóty, písmo, výchozí měřítko,
šrafy a výchozí filtr rekonstrukce (fáze). Obdoba je *šablona pohledu* v Revitu a *pohledová mapa* s kombinacemi
v Archicadu. **Studie, Projekt a Elektro** jsou jen první tři styly – dají se upravit, přejmenovat i smazat;
k nim si založíš vlastní (např. *Pro statika*, *Bourací práce*).

## Kde se styl upravuje

Okno **Nastavení zobrazení** otevřeš v horní liště přes **Sada ▾ › Nastavení stylu…** (nebo
Zobrazení ⋯ ▸ Nastavení zobrazení…). V něm klikni na **název stylu ▾** v hlavičce
sloupce. Nabídka stylu má:

- **Předloha podrobnosti** – hrubá / střední / jemná: z ní se berou výchozí hodnoty položek kresby.
- **Kombinace vrstev** – které vrstvy a skupiny kót styl ukazuje. Tlačítko **✎** otevře panel **Vrstvy**
  v režimu *upravit kombinaci*: ikony stavu a zámek pak mění kombinaci pro všechny pohledy stylu (ne jen tento
  pohled). **Hotovo** tě vrátí do okna.
- **Kombinace přepisů** – grafická pravidla stylu (např. fáze, barva podle profese). Šedou stavbu v Elektru
  a Nábytku dělá stav vrstev **Šedá** v kombinaci vrstev ([Vrstvy](napoveda:vrstvy)).
- **Filtr rekonstrukce** – výchozí fáze pohledů stylu (např. *bourací práce*). Pohled ji smí přepsat
  přes *Zobrazení ⋯ › Fáze (rekonstrukce)* nebo polem **Fáze** v info boxu; volba *Vše* platí i proti stylu.
  Prvky, které fáze nekreslí, zmizí i se svými kótami. Ve fázi *stávající stav* mají nové prvky rovnou stav
  stávající (**Stav nových prvků** › *podle pohledu*). Řez založený z půdorysu převezme jeho fázi.
- **Výchozí měřítko**, **Šrafy ×** (měřítko šraf) a **Kóty do** (skupina pro nové kóty).
  Měřítko jde vybrat z obvyklých (1:1 … 1:500, i 1:25) nebo zadat **Vlastní…** jako 1 : N (celé číslo,
  třeba 15 nebo 75) – totéž platí pro měřítko v ovládání pohledu, řezu i rozvinu.
- **Pořadí v přepínači** (◀ ▶) a **skrýt z přepínače** – styl jen pro výkresy, v přepínači sad nahoře
  nebude (pohledy ho používat smí).

Dole je správa stylu: **Nový styl…** (z předlohy Studie / Projekt / Elektro, prázdný, nebo kopie tohoto
stylu), **Duplikovat** (kopie *Název (kopie)* i s vlastní kopií kombinace vrstev a přepisů, aby úprava kopie
nezměnila původní styl), **Přejmenovat…** a **Smazat…**.

## Smazat s náhradou

Smazat… řekne, kolik pohledů styl používá, a nabídne **náhradní styl**: pohledy, 3D pohledy, řezy a pohledy
místnosti na něj přejdou i se svými místními úpravami. Kombinace pojmenované jako styl, které jiný styl
nepoužívá, se smažou s ním (zaškrtávátko). Poslední styl smazat nejde. Ctrl+Z vše vrátí.

## Typický postup: styl Pro statika

1. Okno Nastavení zobrazení ▸ **Projekt ▾** ▸ **Nový styl…** ▸ název *Pro statika*, *předloha Projekt* ▸ Založit.
2. **Pro statika ▾** ▸ ✎ u kombinace vrstev ▸ v panelu Vrstvy skryj Nábytek a Elektro ▸ Hotovo.
3. Nahoře v přepínači sad klikni na **Pro statika** – pracovní okno se překreslí.
4. Až styl nebude potřeba: **Pro statika ▾** ▸ **Smazat…** ▸ nahradit stylem *Projekt*.

Vyzkoušej na ukázce [Styly jako sady](ukazka:styly-vlastni). Související:
[Nastavení zobrazení](napoveda:nastaveni-zobrazeni).

## AI

AI dělá totéž příkazy `style.create` (s `preset`), `style.duplicate`, `style.rename`, `style.delete`
(s `replaceWith`), `style.setOptions` a `layerCombination.setStates`; úplnou sadu stylu a kolik pohledů ho
používá vrátí dotaz `style.summary`.

Kombinaci grafických přepisů AI složí z pravidel (`rule.create`) příkazem `overrideCombination.create`, i nad kopií
jiné kombinace; změní a smaže ji `overrideCombination.update` a `overrideCombination.delete`, použije ji
`view.setOverrideCombination` (jeden půdorys) nebo `style.setOptions` (celý styl). Přehled dá dotaz
`overrideCombination.list`. Pravidlo umí vybrat kategorii (podhled `ceiling`) i jen jeden druh prvku v ní, třeba
kaslík na trám `beamBox` nebo pracovní desku `worktop`.
