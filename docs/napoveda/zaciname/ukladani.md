---
id: ukladani
nazev: Ukládání, kopie a import zobrazení
oddil: Začínáme
poradi: 22
---
Projekt se ukládá dvakrát: **do souboru** `.bim` (ikona **Uložit** vedle názvu projektu, Ctrl+S) a průběžně
**do prohlížeče** (po každé změně, bez ptaní). Tečka na ikoně = neuložené změny. Na místo a název se program zeptá
jen poprvé. Z prohlížeče se projekt nabídne k obnově po pádu a najdeš ho v Soubor › Poslední projekty.

## Zálohy na disku

Každé Uložit, které soubor mění, nejdřív uloží jeho předchozí verzi do **složky záloh**: „Dům.0001.bim“,
„Dům.0002.bim“… Vzor je Revit. Drží se posledních 10, nejstarší se maže sama.

1. Po prvním uložení klikni pod ikonou na **Vybrat složku…**. Vybírá se jednou pro všechny projekty, každý v ní dostane
   vlastní podsložku („Dům – zálohy“). Celé Dokumenty, Plochu ani Stažené soubory prohlížeč nepovolí, založ v nich
   vlastní složku.
2. Po novém spuštění se prohlížeč při prvním Uložit zeptá na povolení. Zvol **Povolit při každé návštěvě** a příště už
   se neptá.
3. Počet záloh a složku změníš v **Nastavení › Zálohy…** (0 = vypnuto). Menší počet platí od dalšího uložení.

Když složka chybí nebo do ní nejde psát, projekt se uloží i tak a starší verze zůstanou v prohlížeči. Program to
jednou oznámí. Firefox a Safari do složek psát neumí, tam jsou zálohy jen v prohlížeči.

**Návrat ke starší verzi:** Soubor › **Zálohy…** ukáže zálohy z disku i verze z prohlížeče, nejnovější nahoře.
Průběžné verze jsou sbalené pod řádkem **Průběžné verze z prohlížeče**.
**Obnovit** otevře starší stav téhož projektu. Soubor se změní až dalším Uložit a jeho dosavadní obsah se tím také
zazálohuje, takže se můžeš vrátit zpátky. Zálohu neotvírej přes Otevřít…, otevřela by se jako samostatná kopie.

## Jeden projekt na dvou počítačích

Projekt ve sdílené složce (OneDrive) může otevřít víc lidí, ale **pracovat v něm má vždy jen jeden**. Současnou práci
program neslučuje.

1. Kdo končí, dá **Uložit** a počká, až OneDrive ukáže u souboru **zelenou fajfku** (soubor je odeslaný).
2. Druhý počká na zelenou fajfku u sebe a soubor **znovu otevře** přes Soubor › Otevřít….

Když soubor mezitím změní někdo jiný, nahoře se ukáže lišta **„Soubor … změnil někdo jiný“**:

- **Načíst** otevře novou verzi, pohled a přiblížení zůstanou. Samo se nenačte nic.
- S neuloženou prací si vyber: **Uložit moji práci jako kopii…**, nebo **Načíst novou verzi**. Tvoje práce pak zůstane
  v Soubor › Zálohy.
- **Zavřít** lištu schová do další změny. Uložit se i tak zeptá, než cizí změnu přepíše.

Lišta potřebuje Chrome nebo Edge a povolení k souboru. Po novém spuštění ho program má jen tehdy, když jsi dřív
zvolil **Povolit při každé návštěvě**; jinak soubor radši znovu otevři.

## Když by se práce mohla ztratit

- **Vyšla nová verze programu:** lišta nahoře se ukáže, až když se stará otevřená stránka nedostane k části programu
  (třeba exportu PDF). Klikni na **Načíst znovu**; otevře se tentýž projekt i s neuloženou prací, jen kroky Zpět zmizí.
- **Soubor mezitím změnil někdo jiný** (jiný počítač, jiná karta, AI): Uložit ho bez dotazu nepřepíše. Nabídne
  **Uložit jako kopii**, nebo **Přepsat soubor**.
- **Projekt je otevřený ve druhé kartě:** druhá karta pracuje v **samostatné kopii** a nahoře to připomíná pruh.
  Uložit pak založí nový soubor, první karta i původní soubor zůstanou beze změny.
- **V prohlížeči je neuložená práce** (třeba po pádu) a otevíráš její soubor: program se zeptá, zda otevřít práci, nebo
  soubor. Zvolíš-li soubor, práce zůstane v Soubor › Zálohy.
- **Soubor je ze starší verze programu:** při prvním Uložit se jeho původní podoba uloží do složky záloh (bez ní do
  Stažených souborů) jako „Dům – před převodem (formát 186).bim“, teprve pak se soubor přepíše. Tahle záloha se nemaže.
- **Soubor je z novější verze programu:** neotevře se a Uložit ho nepřepíše. Otevři ho v novější verzi.

## Když program spadne

Program si průběžně pamatuje posledních 50 kroků: jaký příkaz běžel, jak dlouho a kolik měl paměti. Po pádu se při
dalším spuštění nahoře ukáže lišta **„Program minule skončil nečekaně“** s posledním krokem (zatím jen v adrese s `?flags=zaznam-padu`).

- **Uložit záznam** stáhne malý soubor. Pošli ho tomu, kdo program opravuje. Názvy, texty ani rozměry z projektu
  v něm nejsou a program ho sám nikam neposílá.
- **Zavřít** lištu schová. Po běžném zavření, obnovení stránky nebo uspání počítače se neukáže. Když počítač vypneš hned
  po práci, aniž bys program zavřel, ukázat se může.

Práci po pádu vrátí nabídka obnovy. Zkus to na ukázce [Záznam po pádu](ukazka:zaznam-padu).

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

Sady, vrstvy, pravidla, pera a velikosti na papíře jdou přenést jako **balíček zobrazení** (soubor JSON):
dole v okně Nastavení zobrazení **Uložit balíček…** a **Načíst balíček zobrazení…**. Model prvků se tím nemění. Při shodě názvů:

- **Nahradit** – položky se stejným názvem se přepíšou, jejich id zůstane (pohledy dál fungují). Pera,
  výchozí grafika, grafika kategorií a velikosti na papíře se přepíšou jen tam, kde je balíček má. Balíček
  ze starší verze programu (bez výškových kót, elektra nebo střech) tak tyto části projektu nesmaže – jako
  Přenést standardy projektu v Revitu.
- **Ponechat obojí** – dovezená položka dostane nové id a název „Projekt (2)“; při dalším importu téhož
  balíčku „Projekt (3)“ a tak dál, nikdy dva stejné názvy.

## Související

[Kontrola modelu](napoveda:kontrola-modelu) · [Zpět a znovu](napoveda:zpet-znovu)
