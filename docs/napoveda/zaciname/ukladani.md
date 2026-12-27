---
id: ukladani
nazev: Ukládání, kopie a import zobrazení
oddil: Začínáme
poradi: 22
---
Projekt se ukládá dvakrát: **do souboru** `.bim` (Soubor › Uložit, Ctrl+S) a průběžně **do prohlížeče**
(po každé změně, bez ptaní). Z prohlížeče se projekt nabídne k obnově po pádu a najdeš ho v Soubor ›
Poslední projekty; starší verze jsou v Soubor › Verze v prohlížeči.

## Když by se práce mohla ztratit

- **Soubor mezitím změnil někdo jiný** (jiný počítač, jiná karta, AI): Uložit ho bez dotazu nepřepíše. Nabídne
  **Uložit jako kopii**, nebo **Přepsat soubor**.
- **Projekt je otevřený ve druhé kartě:** druhá karta pracuje v **samostatné kopii** a nahoře to připomíná pruh.
  Uložit pak založí nový soubor, první karta i původní soubor zůstanou beze změny.
- **V prohlížeči je neuložená práce** (třeba po pádu) a otevíráš její soubor: program se zeptá, zda otevřít práci, nebo
  soubor. Zvolíš-li soubor, práce zůstane v Soubor › Verze v prohlížeči.
- **Soubor je ze starší verze programu:** při prvním Uložit se jeho původní podoba stáhne do Stažených souborů jako
  „Dům – před převodem (formát 186).bim“, teprve pak se soubor přepíše.
- **Soubor je z novější verze programu:** neotevře se a Uložit ho nepřepíše. Otevři ho v novější verzi.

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

## Nastavení zobrazení z jiného projektu

Styly, vrstvy, pravidla, pera a velikosti na papíře jdou přenést jako **balíček zobrazení** (soubor JSON),
zatím příkazem `display.import`. Model prvků se tím nemění. Při shodě názvů:

- **Nahradit** – položky se stejným názvem se přepíšou, jejich id zůstane (pohledy dál fungují). Pera,
  výchozí grafika, grafika kategorií a velikosti na papíře se přepíšou jen tam, kde je balíček má. Balíček
  ze starší verze programu (bez výškových kót, elektra nebo střech) tak tyto části projektu nesmaže – jako
  Přenést standardy projektu v Revitu.
- **Ponechat obě** – dovezená položka dostane nové id a název „Projekt (2)“; při dalším importu téhož
  balíčku „Projekt (3)“ a tak dál, nikdy dva stejné názvy.

## Související

[Kontrola modelu](napoveda:kontrola-modelu) · [Zpět a znovu](napoveda:zpet-znovu)
