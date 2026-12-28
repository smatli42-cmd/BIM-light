---
id: prostredi
nazev: Prostředí aplikace
oddil: Začínáme
poradi: 1
nastroje: [select]
---
Okno programu má pevné rozložení: nahoře lišty, vlevo nástroje a jejich nastavení, uprostřed výkres,
vpravo obsah projektu a další panely, dole zobrazení.

| Část | Kde | K čemu |
|---|---|---|
| Horní lišta | nahoře | Soubor (Nový, Otevřít, Uložit, Exportovat IFC), název projektu, Sada (Studie / Projekt…), Zpět / Znovu, Nábytek, Nastavení |
| Řádek příkazů | pod ní | ikona s popiskem: přesunout, kopírovat, otočit, zrcadlit, pole, zarovnat, prodloužit, oříznout…; lupa = Najít a vybrat |
| Záložky | pod řádkem příkazů | jeden pruh všech otevřených pohledů přes celé okno; vpravo seznam, Nový pohled z okna a měřítko |
| Paleta nástrojů | vlevo | Výběr, Stěna, Okno, Dveře, Otvor, Deska, Střecha, Trám, Místnost, Řez, kóty a popisy |
| Info box | vedle palety | nastavení aktivního nástroje, nebo vlastnosti vybraných prvků; přepínač **Instance / Typ** |
| Okno pohledu | uprostřed | výkres (půdorys podlaží, řez, pohled, 3D); víc oken vedle sebe, bez záhlaví |
| Pravý panel | vpravo | Obsah projektu (podlaží, pohledy, řezy, výkazy), Vrstvy, Materiály, Šrafy, **Nápověda** |
| Spodní lišta | dole | jeden řádek: přiblížení, rozvržení oken, trasování podlaží, **Přichytávání ▾**, vrstvy, **Zobrazení ⋯**, nápověda nástroje, souřadnice |

## Info box bez výběru

Když nic nevybereš a máš nástroj Výběr, info box ukáže **nastavení pohledu** ve skupinách: Pohled (sada,
měřítko, výška řezu, fáze, Uložit jako pohled), Vrstvy a kóty (i Nastavení kót), Co jde vybrat, Popsat
najednou a Kontrola. Skupinu rozbalíš klikem na hlavičku; souhrn pod názvem řekne, co v ní je. Na výkrese
tam najdeš list (formát, orientace), okraje, razítko a kresby na výkrese – okno výkresu už nemá vlastní pruh
vlastností. Razítko › Upravit otevře editor razítka a info box ukáže jeho velikost a pole. Mřížka je
v nabídce **Přichytávání ▾** dole. Karta prvku po najetí myší se odsune, aby nezakryla vybraný prvek. Zkus
[ukázku](ukazka:rozhrani-infobox).

## Pravý panel se šesti sekcemi

Zkušební podoba pravého panelu (adresa s `?flags=rozhrani-sekce`) má jen šest sekcí s názvem pod ikonou:
**Obsah**, **Vrstvy**, **Knihovna**, **Údaje** (o projektu), **AI** a **Nápověda** (nahoře i průvodní lekce).

**Knihovna** drží pohromadě všechno, z čeho se staví. Dlaždice Typy, Materiály, Povrchy, Šrafy, Symboly 2D
a Nábytek přepínají seznam, pole nahoře hledá ve všech najednou. Klik na typ ho otevře v Editoru typů, klik na
materiál rozbalí jeho vlastnosti, povrch přetáhneš na plochu ve 3D, symbol a kus nábytku dá klik na kurzor
a další klik do výkresu ho vloží. Tlačítka dole zakládají nové položky a otevírají velká okna.

Na malém okně panel **vyjíždí přes výkres** a zavře se sám, když klikneš do výkresu nebo otevřeš pohled. Druhá
možnost je nechat ho stát **vedle výkresu**: tlačítko v hlavičce panelu nebo **Nastavení ▾ › Panel vpravo**. Na
velkém okně je vedle výkresu vždy. Druhý klik na sekci panel zavře. Zkus [ukázkový dům](ukazka:dum).

## Spodní lišta a nabídka Zobrazení ⋯

Spodní lišta má jen jeden řádek. Méně používané volby zobrazení okna jsou v nabídce **Zobrazení ⋯**
s popisky: tloušťka čar, průchozí materiál, izolovat popisy, karty prvků, odhalit skryté prvky, pozastavit
skupiny, pera a barvy, zobrazit ve 3D, grafické přepisy, konstrukční zobrazení, fáze, měřítko šraf a rovina
řezu. Průchozí materiál a konstrukční zobrazení se ukládají do pohledu nebo řezu v aktivním okně. Když je okno úzké, položky lišty, které se nevejdou, se přesunou do téže nabídky (u tlačítka je
„+počet“). Nápověda k nástroji je v liště zkrácená; celou ukáže bublina po najetí myší.

## Přichytávání

Klik na **Přichytávání** ve spodní liště (nebo **F3**) přichytávání zapne / vypne. Šipka **▾** (nebo pravý
klik) otevře nabídku: **Rastr F7**, **Ortho F8**, **Krok rastru F9**, **Polární úhly F10**, **Vodítka F11**,
druhy úchopu objektů, mřížku, krok kurzoru a krok úhlu otáčení. Nabídka zůstane otevřená, zavře ji klik mimo
nebo Esc. Když je zapnuté Ortho, krok kurzoru nebo krok rastru, tlačítko to místo svého názvu ukáže
(např. „Ortho · 50 mm“, „Po rastru“ = F9) – tak poznáš, proč kurzor skáče. Totéž tlačítko má editor skříně.

## Tlačítka, nabídky a okna

Všechna okna mají stejnou kostru: nahoře název a × (zavřít, stejně jako Esc nebo klik mimo okno), uprostřed
obsah, dole patička – vedlejší akce vlevo, **Zrušit** a hlavní tlačítko (modré) vpravo. Červené tlačítko
maže nebo ruší něco, co se nedá vzít zpět bez Zpět; podtržený text vede jinam (do jiného okna nebo nastavení).
Řádky nabídek (Soubor, Nastavení, Nábytek, Zobrazení ⋯, nabídka vrstvy) vypadají stejně: ikona, text, vpravo
klávesová zkratka a › u podnabídky. Tmavý motiv (měsíc v horní liště) platí pro všechna okna.

## Horní lišta, řádek příkazů a záložky

Horní lišta
má vlevo Soubor, název projektu a **Sada** (Studie / Projekt / Elektro…, hvězdička = okno má úpravy proti
sadě; v nabídce i Vrátit na sadu, Nastavení stylu a Nová sada). Vpravo Zpět / Znovu, Nábytek, lekce a jedno
tlačítko **Nastavení** pro projekt (podlaží, kóty, zobrazení, priority) i program (motiv, papír, velikost
rozhraní). Pod ní **řádek příkazů s popisky**: ikona nad krátkým názvem, příbuzné příkazy pod ▾; bez výběru
jsou úpravy vybraného (Přesunout … Velikost) šedé, ve 3D šedne, co tam nejde; co se nevejde, je pod ⋯.
Pod řádkem příkazů je jeden pruh **záložek** všech otevřených pohledů přes celé okno: ikona u názvu,
× uvnitř, otevřená záložka modrá. Při mnoha záložkách se zkracují nejdřív nejdelší názvy (celý v bublině), krátké zůstanou celé; co se nevejde,
najdeš v seznamu vpravo (+počet ▾, tam i Zavřít ostatní). Vpravo je i Nový pohled z okna a měřítko okna;
záhlaví nad výkresem odpadá. Zkus [ukázkový dům](ukazka:dum).

## Paleta nástrojů ve skupinách

Paleta vlevo má jeden sloupec a skupiny **Modelovat** (Stěna … Místnost,
Nábytek), **Dokumentovat** (Řez, Kóta, Popis) a **Kreslit 2D** (Čára, Oblouk a kružnice, Obdélník, Šrafa).
Když se do výšky okna nevejde, zespodu se příbuzné nástroje sloučí pod jednu ikonu s trojúhelníčkem
a v nízkém okně celá skupina pod jedno tlačítko; klik zapne první nástroj a ukáže nabídku ostatních.
**Nábytek** (Nový kus nábytku, Předmět, Knihovna nábytku…) je v paletě místo horní lišty. Stejnou paletu
mají výkres (Výběr, Na výkres, Kreslit 2D), razítko a Editor 2D; lišty uvnitř papíru zmizí. Zkus
[paletu ve skupinách](ukazka:paleta-c).

## Nástroj a výběr

Aktivní je vždy jeden nástroj. **Esc** zruší rozdělanou akci a podruhé přepne na Výběr. Klávesu nástroje
ukáže bublina nad ikonou (W = stěna, D = kóta…); všechny jsou v přehledu [Všechny klávesy](napoveda:klavesy).

## Ukázky

Ukázkové scény se otevírají odkazem `?ukazka=<klíč>` (například v nápovědě). Každá ukázka
se postaví příkazy, stejně jako by ji nakreslil člověk nebo AI. Zkus [ukázkový dům](ukazka:dum).

## Související

- [Ovládání myší a klávesnicí](napoveda:ovladani)
- [Všechny příkazy](napoveda:prikazy)
