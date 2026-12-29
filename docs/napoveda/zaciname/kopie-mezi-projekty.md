---
id: kopie-mezi-projekty
nazev: Kopie mezi projekty
oddil: Začínáme
poradi: 23
---
**Kopie mezi projekty** přenese vybrané prvky z jednoho projektu do druhého **i se vším, co potřebují**:
typy, skladby, materiály, šrafy a hladiny. Typický příklad: schodiště vyladěné ve zkušebním projektu
přeneseš do skutečného domu. Vzor je kopírování mezi projekty v Revitu a moduly v Archicadu.

## Jak na to

- **Dvě karty prohlížeče:** v prvním projektu vyber prvky a stiskni **Ctrl+C**, přepni na kartu s druhým
  projektem, otevři podlaží a stiskni **Ctrl+V**. Kliknutím urči místo – výběr se drží za střed jako při
  běžném vložení. Celé vložení je **jeden krok Zpět**.
- **Přes soubor:** *Soubor ▸ Uložit výběr do souboru…* uloží výběr do souboru `.bimmod`; v druhém projektu
  *Soubor ▸ Vložit ze souboru…* a klikni na místo. Hodí se i pro předání kolegovi nebo mezi počítači.
- **Přes AI:** most k AI umí totéž se soubory `.bim` – viz [Most k AI](napoveda:most-k-ai).

## Co se stane s typy a materiály

- Typ, materiál nebo skladba, které cílový projekt **už má se stejným obsahem**, se použijí z cíle – nic
  se nezdvojí.
- Když má cíl **stejné jméno s jiným obsahem** (např. jinak nastavenou „Zdivo 300“), vznikne kopie
  **„Zdivo 300 (2)“** a vložené prvky vypadají přesně jako ve zdroji (jako v Archicadu). Co se stalo, ohlásí
  hláška po vložení.
- Výšky se přepočítají na podlaží, kam vkládáš (jako při vložení na jiné podlaží –
  [Podlaží](napoveda:podlazi)); vršek navázaný na desku, kterou nekopíruješ, dostane pevnou výšku.
- **Dům přes víc podlaží** vložíš najednou: nejnižší podlaží výběru přijde na otevřené podlaží a vyšší nad něj.
  Cílový projekt musí mít nad ním dost podlaží, jinak program řekne, které chybí, a nevloží nic.

## Co nejde

- **Okno, dveře, zábradlí nebo otvor bez hostitele:** okno se kopíruje jen se svou stěnou, zábradlí se
  schodištěm. Program řekne, co máš přibrat, a nevloží nic.
- **Kóty a popisky** bez prvků, ke kterým patří, se vynechají. Řez se mezi projekty nekopíruje.
- Mezi různými prohlížeči (Chrome → Edge) schránka nefunguje – použij soubor.

## Typický postup

1. Otevři ukázku [kopie mezi projekty](ukazka:kopie-mezi-projekty) a v druhé kartě nový projekt.
2. V ukázce vyber schodiště se zábradlím (a třeba místnost se stěnami a okny), Ctrl+C.
3. V novém projektu Ctrl+V a klik. Typy schodiště a zábradlí, skladba i materiály přijdou s ním.
