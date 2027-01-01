---
id: export-pdf
nazev: Export výkresů do PDF
oddil: Anotace a pohledy
poradi: 8
nastroje: []
skupiny: []
---
**Export do PDF** uloží výkresy jako čáry, plochy a texty (ne jako obrázek), každý výkres na stránku ve skutečné
velikosti. V PDF jde měřit, hledat text a vypínat vrstvy. Vyzkoušej [ukázku](ukazka:export-pdf).

## Nejdřív výkres

Do PDF jdou jen **výkresy** (listy s razítkem), ne samotný půdorys. Když projekt žádný nemá, okno exportu nabídne
**Založit výkres s tímto půdorysem** (řezem, 3D pohledem – podle toho, co je v okně): vznikne list A3, a když se na něj
kresba nevejde, větší. Výkres je rovnou zaškrtnutý k exportu; jeden krok **Zpět** ho odebere. Ručně: **Obsah › Výkresy ›
Nový výkres**, vlevo **Umístit pohled** a vybrat podlaží. Krok za krokem v [Prvních krocích](napoveda:prvni-kroky).

## Jak na to

1. **Soubor › Exportovat PDF…** nabídne všechny výkresy po složkách. Totéž je v **Obsahu › Export**
   a v **Organizátoru**, sloupec Export (v užším okně ho rozbalíš klikem na nadpis). Na otevřeném výkresu je vlevo tlačítko **Exportovat PDF…** jen pro něj.
2. Zaškrtni výkresy nebo celé složky.
3. **Soubory:** *Jeden soubor* (stránky v pořadí Organizátoru, záložky podle složek), nebo *Každý výkres zvlášť*.
   Název souboru vznikne z čísla a názvu výkresu, třeba `D.1.1.01 Půdorys 1.NP.pdf`.
4. **Barvy:** *Barevně*, nebo *Černobíle* – čáry a texty černě, výplně šedě.
5. **Exportovat**. Soubor se uloží mezi stažené. Export 3D kreseb trvá i několik sekund; mezitím můžeš pracovat
   dál, zavřít okno nebo export zrušit.

Volby si program pamatuje. Při více souborech se prohlížeč napoprvé zeptá, jestli je smí stáhnout.

## Vrstvy

**S vrstvami** dá do PDF seznam podobný hladinám z AutoCADu: Stěny a sloupy, Okna, Nábytek, Kóty, Popisky, Výkazy,
Rámeček a razítko… Vrstvy jsou podle [Vrstev](napoveda:vrstvy) programu.

- Zapínají se v programu Adobe Acrobat (panel **Vrstvy**), PDF-XChange nebo Firefox. Prohlížeč Chrome a Edge vrstvy
  vypínat neumí a ukáže všechno.
- **Šrafy a výplně** a **Popisky** jsou navíc zvlášť: vypnutá vrstva Stěny schová i výplň, šrafu a popisky stěn.
  Vypnuté Šrafy a výplně nechají jen čáry.
- Vrstva, kterou má pohled skrytou, v PDF není vůbec.

## Když tiskneš z PDF

Vyber velikost **Skutečná velikost** (100 %), jinak tiskárna výkres zmenší a měřítko nesedí.

## Pro AI

Výkres z pohledu nebo podlaží s vhodným formátem založí `organizer.placeViews` (bez *sheetId*). Dotaz `sheet.exportPdf` má stejné volby jako okno: *sheetIds* nebo *folderId*, *files*, *colors*, *layers*. Přes most
k AI se soubory uloží do složky *path*.

## Zatím ne

Tisk přímo na tiskárnu. Písmo, které k výkresům není přiložené, se vloží, jen když ho prohlížeč smí přečíst z počítače;
jinak ho nahradí písmo výkresu a okno exportu to napíše.
