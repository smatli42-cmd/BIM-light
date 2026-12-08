---
id: ulozene-pohledy
nazev: Uložené pohledy
oddil: Anotace a pohledy
poradi: 14
skupiny: []
---
**Uložený pohled** = místo (podlaží, výřez, rovina řezu) + měřítko + **styl** + **vlastní úpravy nad stylem**.
Vše, co pohled nemá upravené, sleduje styl: změníš styl a změní se všechny jeho pohledy. Obdoba je *pohledová
mapa* v Archicadu a *šablona pohledu* v Revitu – tady ale jde v jednom pohledu změnit jen jednu věc (jednu
vrstvu, jednu položku, jedno pravidlo) a zbytek dál sleduje styl.

## Seznam pohledů

**Obsah ▸ Pohledy**: pohledy po **složkách** (např. *Půdorysy DSP*, *Pro statika*), u každého měřítko, styl
a značka **● N** (počet úprav oproti stylu) nebo **🔒** (zamčený). Nahoře filtr *Sada* (jen pohledy stylu
zvoleného v přepínači sad) nebo *Všechny sady* a hledání. **Klik** pohled vybere, **dvojklik** ho otevře se
všemi jeho nastaveními; záložka okna pak má tečku ●, když pohled není čistý styl. **+ Uložit pohled** uloží
aktivní okno. Složku nastavíš v *Nastavení pohledu ▸ Složka*.

**Hromadně:** zaškrtni pohledy a v liště *Vybráno N* změň styl, měřítko nebo složku, **Vrátit k stylu**,
**Zamknout / Odemknout**. **Přenést úpravy z „…“** zkopíruje úpravy vybraného pohledu na zaškrtnuté (kapátko).
Každá hromadná změna je jeden krok Zpět.

## Upraveno oproti stylu

Pod seznamem je výčet úprav vybraného pohledu, každá jedním řádkem (*Vrstvy: Nábytek skryto*, *Položky: …*,
*Pravidla pohledu: …*, podrobnost, filtr rekonstrukce):

- **↺** vrátí jednu úpravu k stylu, **Vrátit vše k stylu** všechny.
- **↥** uloží úpravu do stylu, **Uložit do stylu…** všechny – změní se i ostatní pohledy stylu (program řekne
  kolik). Vrstvy a pravidla jdou do kombinace vrstev a přepisů stylu.
- **Uložit jako nový styl…** založí styl z pohledu (i s pravidly pohledu); pohled na něj přejde beze změn.

Úpravy děláš jako dosud: oko vrstvy v panelu Vrstvy, sloupec *Tento pohled* v okně Nastavení zobrazení,
podrobnost, lišta Fáze. U uloženého pohledu se ukládají rovnou do pohledu. Skryté prvky (Skrýt v pohledu)
a přepisy jednoho prvku v pohledu mezi úpravy oproti stylu nepatří.

## Pravidla jen pro tento pohled

*Pravidla pohledu* pod výčtem: zaškrtni pravidlo projektu, nebo vyber vrstvu a barvu a **+ Pravidlo jen zde**
(např. trámy červeně jen v pohledu stropů). Pravidla pohledu mají přednost před pravidly stylu; filtr
rekonstrukce má přednost dál. Info box (*proč*) u prvku napíše *pravidlo pohledu …*.

## Zámek „Přesně podle stylu“

**🔒 Přesně podle stylu** zamkne pohled na styl: místní úpravy vzhledu nejdou (panel Vrstvy a sloupec *Tento
pohled* jsou jen ke čtení s vysvětlením), změny stylu se propisují vždy. Má-li pohled úpravy, program se zeptá:
**vrátit k stylu**, nebo **uložit do stylu**. Skrytí prvků zámek nebrání. Nový pohled je odemčený.

## Typický postup

1. Ulož pohled 1.NP (+ Uložit pohled), přejmenuj ho a dej do složky *Pro statika*.
2. V panelu Vrstvy skryj Nábytek, v *Pravidla pohledu* přidej „Trámy“ červeně – pohled má ● 2.
3. Hodí se to všem pohledům stylu? **Uložit do stylu…**. Jen tady? Nech to v pohledu.
4. Výkresový pohled, který se nemá měnit ručně, zamkni **🔒 Přesně podle stylu**.

Vyzkoušej na ukázce [Uložené pohledy – úpravy a zámek](ukazka:pohledy-upravy). Související:
[Styly a sady](napoveda:styly-sady), [Nastavení zobrazení](napoveda:nastaveni-zobrazeni).

## AI

AI dělá totéž příkazy `view.setRules`, `rule.create`, `view.resetOverrides`, `view.copyOverrides`,
`style.applyViewOverrides`, `view.setLock` (s `onConflict`), `view.setFolder` a `view.setMany`; seznam pohledů
vrátí dotaz `view.list`, výčet úprav jednoho pohledu `view.diff`.
