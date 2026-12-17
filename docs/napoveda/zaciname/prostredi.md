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
| Horní lišta | nahoře | Soubor (Nový, Otevřít, Uložit, Exportovat IFC), sady zobrazení Studie / Projekt, Zpět / Znovu, Nastavení, motiv |
| Lišta příkazů | pod ní | úpravy vybraných prvků: přesunout, kopírovat, otočit, zrcadlit, pole, zarovnat, prodloužit, oříznout…; lupa = Najít a vybrat |
| Paleta nástrojů | vlevo | Výběr, Stěna, Okno, Dveře, Otvor, Deska, Střecha, Trám, Místnost, Řez, kóty a popisy |
| Info box | vedle palety | nastavení aktivního nástroje, nebo vlastnosti vybraných prvků; přepínač **Instance / Typ** |
| Okno pohledu | uprostřed | výkres (půdorys podlaží, řez, pohled, 3D); víc oken vedle sebe; nahoře záložky, pohled a měřítko v jednom řádku |
| Pravý panel | vpravo | Obsah projektu (podlaží, pohledy, řezy, výkazy), Vrstvy, Materiály, Šrafy, **Nápověda** |
| Spodní lišta | dole | jeden řádek: přiblížení, rozvržení oken, trasování podlaží, přichytávání, vrstvy, Kóty do, **Zobrazení ⋯**, nápověda nástroje, souřadnice |

## Spodní lišta a nabídka Zobrazení ⋯

Spodní lišta má jen jeden řádek. Méně používané volby zobrazení okna jsou v nabídce **Zobrazení ⋯**
s popisky: tloušťka čar, průchozí materiál, izolovat popisy, karty prvků, odhalit skryté prvky, pozastavit
skupiny, pera a barvy, zobrazit ve 3D, grafické přepisy, konstrukční zobrazení, fáze, měřítko šraf a rovina
řezu. Když je okno úzké, položky lišty, které se nevejdou, se přesunou do téže nabídky (u tlačítka je
„+počet“). Nápověda k nástroji je v liště zkrácená; celou ukáže bublina po najetí myší.

## Tlačítka, nabídky a okna

Všechna okna mají stejnou kostru: nahoře název a × (zavřít, stejně jako Esc nebo klik mimo okno), uprostřed
obsah, dole patička – vedlejší akce vlevo, **Zrušit** a hlavní tlačítko (modré) vpravo. Červené tlačítko
maže nebo ruší něco, co se nedá vzít zpět bez Zpět; podtržený text vede jinam (do jiného okna nebo nastavení).
Řádky nabídek (Soubor, Nastavení, Nábytek, Zobrazení ⋯, nabídka vrstvy) vypadají stejně: ikona, text, vpravo
klávesová zkratka a › u podnabídky. Tmavý motiv (měsíc v horní liště) platí pro všechna okna.

## Nová horní lišta a záložky (zkušebně)

Za přepínačem `?flags=rozhrani-lista` je nové rozložení horních lišt (revize rozhraní R2 + R4). Horní lišta
má vlevo Soubor, název projektu a **Sada** (Studie / Projekt / Elektro…, hvězdička = okno má úpravy proti
sadě; v nabídce i Vrátit na sadu, Nastavení stylu a Nová sada). Vpravo Zpět / Znovu, Nábytek, lekce a jedno
tlačítko **Nastavení** pro projekt (podlaží, kóty, zobrazení, priority) i program (motiv, papír, velikost
rozhraní). Pod ní **řádek příkazů s popisky**: ikona nad krátkým názvem, příbuzné příkazy pod ▾; bez výběru
jsou úpravy vybraného (Přesunout … Velikost) šedé, ve 3D šedne, co tam nejde; co se nevejde, je pod ⋯.
Pod řádkem příkazů je jeden pruh **záložek** všech otevřených pohledů přes celé okno: ikona u názvu,
× uvnitř, otevřená záložka modrá. Při mnoha záložkách se zúží (název celý v bublině), a co se nevejde,
najdeš v seznamu vpravo (+počet ▾, tam i Zavřít ostatní). Vpravo je i Nový pohled z okna a měřítko okna;
záhlaví nad výkresem odpadá. Zkus [ukázkový dům s novou lištou](ukazka:dum) a v adrese doplň
`&flags=rozhrani-lista`.

## Nástroj a výběr

Aktivní je vždy jeden nástroj. **Esc** zruší rozdělanou akci a podruhé přepne na Výběr. Klávesu nástroje
ukáže bublina nad ikonou (W = stěna, D = kóta…); všechny jsou v přehledu [Všechny klávesy](napoveda:klavesy).

## Ukázky

Ukázkové scény se otevírají odkazem `?ukazka=<klíč>` (například v nápovědě). Každá ukázka
se postaví příkazy, stejně jako by ji nakreslil člověk nebo AI. Zkus [ukázkový dům](ukazka:dum).

## Související

- [Ovládání myší a klávesnicí](napoveda:ovladani)
- [Všechny příkazy](napoveda:prikazy)
