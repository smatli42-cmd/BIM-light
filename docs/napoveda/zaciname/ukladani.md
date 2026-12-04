---
id: ukladani
nazev: Ukládání a kopie projektu
oddil: Začínáme
poradi: 22
---
Projekt se ukládá dvakrát: **do souboru** `.bim` (Soubor › Uložit, Ctrl+S) a průběžně **do prohlížeče**
(po každé změně, bez ptaní). Z prohlížeče se projekt nabídne k obnově po pádu a najdeš ho v Soubor ›
Poslední projekty; starší verze jsou v Soubor › Verze v prohlížeči.

## Kopie souboru

Variantu projektu často založíš kopií souboru na disku („Dům A.bim“ → „Dům B.bim“). Obě kopie mají uvnitř
stejné označení projektu. Když otevřeš soubor, jehož projekt už v prohlížeči patří **souboru s jiným
názvem**, program ho otevře jako **samostatný projekt**: dostane nové označení a v prohlížeči vlastní řadu
verzí. Hláška řekne „… je kopie projektu ze souboru Dům A.bim“. Originál, jeho verze i nabídka obnovy
rozpracované práce zůstanou beze změny. Vzor je Revit, který kopii centrálního souboru také pozná.

Za kopii se **nepočítá**: tentýž soubor otevřený znovu, soubor jen s jinou velikostí písmen a soubor
s příponou stažení „Dům A (1).bim“ (prohlížeče bez přímého zápisu na disk ukládají každé uložení jako
nové stažení).

## Neplatné číslo

Program nikdy neuloží do souboru **neplatné číslo** (výsledek výpočtu typu dělení nulou). Formát souboru
ho neumí a místo souřadnice by zapsal prázdné místo, které by se po otevření rozbilo. Proto:

- příkaz, jehož výsledek by neplatné číslo obsahoval, se **odmítne** s hláškou „Neplatné číslo … v …“ a model
  zůstane, jak byl;
- kdyby se neplatné číslo do modelu přesto dostalo, **uložení se odmítne** s hláškou, kde přesně je.
  Poslední dobrá verze v prohlížeči i soubor zůstanou. Vrať krok (Ctrl+Z) nebo prvek smaž a ulož znovu.

**Stáhnout projekt (záchrana)** v nabídce Nastavení projde vždy, i s neplatným číslem (to je pak v souboru
prázdné). Každé odmítnutí je chyba programu – dej vědět, po kterém kroku se objevilo.

## Související

[Kontrola modelu](napoveda:kontrola-modelu) · [Zpět a znovu](napoveda:zpet-znovu)
