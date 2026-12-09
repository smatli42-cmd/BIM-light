---
id: sablony-projektu
nazev: Šablony projektu
oddil: Začínáme
poradi: 24
---
**Šablona projektu** je projekt bez prvků: nese všechno, co určuje vzhled a typy – styly (Studie, Projekt,
Elektro i vlastní), vrstvy a jejich kombinace, pravidla, pera, významy čar, šrafy, typy stěn, desek, oken…,
skladby a materiály, budovu s podlažími a uložené pohledy. Nový projekt ze šablony začne s tímto nastavením.
Vzor je šablona projektu v Archicadu (`.tpl`) a v Revitu (`.rte`).

Změnu vykreslení ukládáš na třech úrovních: **pohled** (jen tento pohled – [Uložené
pohledy](napoveda:ulozene-pohledy)), **styl v projektu** (všechny pohledy stylu – [Styly a
sady](napoveda:styly-sady)) a **šablona** (všechny budoucí projekty).

## Jak na to

- **Soubor › Uložit jako šablonu…** uloží nastavení otevřeného projektu jako šablonu: název, popis a co
  ponese – budovu a všechna podlaží (jinak jen podlaží ±0,000), uložené pohledy a na výslovnou volbu i prvky
  (firemní razítko, typický detail). Georeference se nepřenáší, patří stavbě. Zaškrtnutím **Nastavit jako
  výchozí** ji Soubor › Nový předvybere.
- **Soubor › Nový…** nabídne šablony: výchozí nahoře, vestavěné *BIM-light – základní* a *Ukázková –
  rodinný dům* a tvoje. Pod seznamem je náhled (styly, podlaží, pohledy, počet typů). Zadej název
  projektu a **Vytvořit** (nebo dvojklik na šablonu).
- **Soubor › Šablony…** – nastavit výchozí, přejmenovat, smazat, **stáhnout** jako soubor `.bimtpl`
  a **nahrát ze souboru** (přenos na jiný počítač nebo kolegům).

## Úprava šablony

Šablonu upravíš tak, že z ní založíš nový projekt, změníš nastavení a dáš **Uložit jako šablonu…** – dialog
sám nabídne *přepsat* šablonu, ze které projekt vznikl; uloží se jako **další verze** (verze 1 → 2). Projekt si
pamatuje, ze které šablony a verze vznikl. Jen vybrané položky (jeden styl, pár typů) do šablony zapíše
*Soubor › Uložit do šablony…*; nastavení ze šablony do rozpracovaného projektu přenese *Soubor › Převzít
nastavení…* – obojí viz [Převzít nastavení](napoveda:prevzit-nastaveni).

## Co je dobré vědět

- Šablony se ukládají **v tomto prohlížeči** (stejně jako verze projektů); *Nastavení › Obnovit rozhraní*
  je nesmaže. Do jiného prohlížeče je přenes souborem.
- Šablona ze starší verze programu se při použití **převede** (stejně jako starší projekt). Poškozený nebo
  novější soubor program odmítne s vysvětlením a nic nezmění.
- Nový projekt ze šablony má budovu a podlaží s novým označením; typy, styly a pohledy si označení nechají
  (pozdější převzetí nastavení ze šablony je podle něj pozná).
- AI umí šablony přes most: `template_list`, `template_saveAs`, `project_newFromTemplate` – viz
  [Most k AI](napoveda:most-k-ai).

## Typický postup – firemní standard

1. Otevři ukázku [šablona projektu](ukazka:sablona): vlastní styl „Kancelář 1:50“, dvě podlaží, pohledy ve
   složce.
2. *Soubor › Uložit jako šablonu…*, název „Kancelář 2027“, zaškrtni Nastavit jako výchozí, Uložit.
3. *Soubor › Nový…* – šablona je nahoře; Vytvořit. Nový projekt má styl, podlaží i pohledy, ale žádnou stěnu.
4. Později uprav styl v projektu a *Uložit jako šablonu…* › přepsat „Kancelář 2027“ = verze 2.
