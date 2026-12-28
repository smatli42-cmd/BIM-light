---
id: sablony-projektu
nazev: Šablony projektu
oddil: Začínáme
poradi: 24
---
**Šablona projektu** je projekt bez prvků: nese všechno, co určuje vzhled a typy – styly (Studie, Projekt,
Elektro i vlastní), vrstvy a jejich kombinace, pravidla, pera, významy čar, šrafy, typy stěn, desek, oken…,
skladby a materiály, profily, styly čel, vlastní značky 2D a razítka i s kresbou, nahraná loga, předlohy
podhledů, Moje atypy, složky pohledů a výkresů, budovu s podlažími a uložené pohledy. Nový projekt ze šablony začne s tímto nastavením.
Vzor je šablona projektu v Archicadu (`.tpl`) a v Revitu (`.rte`).

Změnu vykreslení ukládáš na třech úrovních: **pohled** (jen tento pohled – [Uložené
pohledy](napoveda:ulozene-pohledy)), **styl v projektu** (všechny pohledy stylu – [Styly a
sady](napoveda:styly-sady)) a **šablona** (všechny budoucí projekty).

## Jak na to

- **Soubor › Uložit jako šablonu…** uloží nastavení otevřeného projektu jako šablonu: název, popis a co
  ponese – budovu a všechna podlaží (jinak jen podlaží ±0,000), uložené pohledy a na výslovnou volbu i prvky
  (typický detail). Zaškrtnutím **Nastavit jako výchozí** ji Soubor › Nový předvybere.
- **Výkresové listy (prázdné, s razítkem)** – volba v témž okně, výchozí vypnutá: šablona ponese i listy s
  názvem, číslem, formátem, rámečkem, razítkem a složkou, ale bez vložených pohledů, výkazů a bez data vydání.
  Hodí se, když má každá zakázka stejnou sadu výkresů.
- **Moje atypy a předlohy podhledů, které jsou jen v tomto prohlížeči** – volba se ukáže, když takové máš, a je
  zapnutá: přidají se do projektu i do šablony. V prohlížeči zůstanou.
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

- Šablony jsou uložené **jen v tomto prohlížeči** (*Nastavení › Obnovit rozhraní* je nesmaže, smazání dat
  prohlížeče ano). Každou důležitou šablonu si proto po uložení **stáhni** (*Soubor › Šablony… › Stáhnout*):
  soubor `.bimtpl` je záloha i přenos na jiný počítač.
- **Údaje klienta a stavby šablona nenese:** z [Informací o projektu](napoveda:informace-o-projektu) zůstanou
  vyplněné jen skupiny Zpracovatel, Projektanti a Vlastník dokumentu. Investor, stavba, název zakázky, adresa
  i georeference zůstanou prázdné; vlastní pole se přenesou všechna, ale mimo tyto tři skupiny bez hodnot. Platí
  to i pro starší šablonu, která je v sobě ještě má.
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
