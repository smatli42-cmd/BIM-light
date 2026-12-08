---
id: nastaveni-zobrazeni
nazev: Nastavení zobrazení
oddil: Anotace a pohledy
poradi: 12
skupiny: []
---
**Nastavení zobrazení** je jedno okno, kde se určuje, **co se z prvku kreslí a jakou čarou**. Obdoba v Revitu
je *Visibility / Graphics* a *Object Styles*, v Archicadu *Model View Options* a *Graphic Overrides*.
Okno je první podoba: postupně do něj přibudou další prvky (dveře, okna, schodiště, kóty).

## Tři pojmy

- **Položka kresby** – jedna pojmenovaná část kresby prvku, například *Stěna nad rovinou řezu*, *Osa trámu*
  nebo *Kování v půdorysu*. U každé jde nastavit, jestli se kreslí, a u čar také pero, typ čáry a barva.
- **Význam čáry** – co čára znamená: *nad rovinou řezu*, *zakrytá hrana*, *osa*, *stopa řezu*, *hranice*.
  Význam má jedno pero a jeden typ čáry. Položky se na význam odkazují, takže změna významu změní všechny
  prvky najednou (například všechny čáry nad rovinou řezu ve Studii tenčeji).
- **Styl** – Studie, Projekt, Elektro nebo vlastní. Styl ukládá jen to, co má **jinak než výchozí**.
  Výchozí hodnoty dává podrobnost stylu (hrubá, střední, jemná): osa trámu se kreslí až v jemné.

## Jak na to

1. Otevři **Zobrazení ⋯ ▸ Nastavení zobrazení…** ve spodní liště. Stejné okno otevře **Nastavení ▸ Nastavení
   zobrazení…** a tlačítko v panelu **Vrstvy**.
2. Vlevo vyber skupinu: **Významy čar**, Stěny, Desky, Okna a dveře a další.
3. Uprostřed je tabulka se **styly vedle sebe**. Buňka ukazuje vzorek čáry a číslo pera, nebo *skryto*.
   Tečka znamená *upraveno oproti výchozímu*.
4. Klikni na buňku. Vpravo změníš **Kreslit**, **Pero** a **Typ čáry**. Řádek **proč** říká, odkud hodnota
   pochází (výchozí podle podrobnosti, význam čáry, styl, úprava pohledu).
5. **Obnovit výchozí** smaže úpravu buňky. Šipka ↺ v hlavičce sloupce vrátí celou skupinu, *↺ vše* všechny
   položky stylu.

Každá změna se hned projeví na výkrese a **Ctrl+Z** ji vrátí.

## Styl, nebo jen tento pohled

Přepínač **Sloupce** nahoře určuje, kam se zapisuje:

- **Styly** – úprava platí ve všech pohledech a řezech s tím stylem.
- **Tento pohled** – místní úprava aktivního pohledu. Pohled pak ukazuje *upraveno* a **Uložit jako styl**
  v panelu Vrstvy z úpravy udělá nový styl.

Zaškrtávátka v panelu **Vrstvy** (kování, parapety, popisky oken…) jsou rychlá volba pro tento pohled. Zapisují
do stejného místa jako sloupec *Tento pohled*.

## Významy čar

Skupina **Významy čar** má navíc sloupec **Tabulka projektu**. Ten platí pro všechny styly, které význam
nemají jinak. Pero může být číslo, nebo *pero prvku* (pero řezu, pohledu nebo vrstev z grafiky prvku).
Tloušťku pera v milimetrech určuje tabulka **Pera a barvy** (Zobrazení ⋯).

| Význam | Výchozí |
| --- | --- |
| Nad rovinou řezu | pero 5, dvojčerchovaná |
| Zakrytá hrana | pero pohledu prvku, čárkovaná |
| Osa | pero vrstev prvku, čerchovaná |
| Stopa řezu | pero pohledu prvku, čerchovaná |
| Hranice | pero vrstev prvku, čárkovaná |

## Pořadí, ve kterém se hodnota hledá

Platí poslední, kdo hodnotu nastaví: výchozí podle podrobnosti → styl → pravidlo grafiky → místní úprava
pohledu → přepis prvku → přepis prvku v pohledu. Je to stejné pořadí jako u ostatní grafiky prvku.

## Pro AI

Dotaz `display.items` vrátí položky a významy čar s hodnotou, příznakem *upraveno* a důvodem pro styl nebo
pohled; bez parametrů vrátí celý katalog. `display.compare` vrátí jen rozdíly mezi styly.
Zápis: `display.setItems`, `display.setLineMeanings`, návrat `display.resetItems`. Proč je čára u konkrétního
prvku taková, řekne `element.graphics` (část `items`). Starší `style.setParts` a `view.setParts` fungují dál.

**Typický postup:** ve Studii mají být čáry nad řezem tenké → skupina *Významy čar* → buňka *Nad rovinou
řezu · Studie* → pero 2. Vyzkoušej na [ukázce nastavení zobrazení](ukazka:nastaveni-zobrazeni).

## Související

[Typy čar](napoveda:typy-car) · [Rovina řezu](napoveda:rovina-rezu) · [Nastavení kót](napoveda:nastaveni-kot)
