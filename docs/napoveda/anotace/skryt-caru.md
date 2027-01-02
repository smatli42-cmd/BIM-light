---
id: skryt-caru
nazev: Skrýt čáru
oddil: Anotace a pohledy
poradi: 15
nastroje: [hideLine]
skupiny: []
---
**Skrýt čáru** smaže rušivou čáru z **jednoho výkresu**: spáru mezi stěnami dvou podlaží na fasádě, hranu desky
v líci stěny, kus líce u příčky. V Revitu to dělá nástroj *Linework* se stylem *Invisible lines*. Model se nezmění:
výkazy, plochy, IFC, 3D ani ostatní výkresy zůstanou stejné. Čára chybí na obrazovce, na listu i v PDF.

## Jak na to

1. Otevři půdorys, řez nebo pohled a v liště nahoře klikni na **Skrýt čáru** (vedle *Měřit*).
   Na užším okně je schovaná pod třemi tečkami **⋯** na konci lišty.
2. Najeď na čáru – ta, která zmizí, se zvýrazní modře. **Klikni.** Nástroj běží dál, můžeš skrýt další.
3. **Esc** nástroj ukončí, **Zpět** vrátí poslední skrytou čáru.

Čára, kterou mají dva prvky společnou (spára), zmizí celá na jeden klik.

## Jen kus čáry

V info boxu vyber, co se má skrýt:

- **celá čára** – od rohu k rohu stěny, na kterou klikneš (výchozí). Svislý roh domu přes dvě podlaží kreslí dvě stěny
  nad sebou, skryje se proto po podlažích: klikni v každém zvlášť,
- **kus mezi průsečíky** – jen část mezi nejbližšími čarami, které ji kříží; stačí držet **Shift**,
- **kus mezi dvěma body** – klikni na začátek a na konec úseku. Body se chytají konců a průsečíků čáry, Alt to vypne.

## Které čáry jsou skryté

Výkres, který skryté čáry má, ukazuje vpravo dole štítek **Skryté čáry: N**. Klik na něj otevře seznam s tlačítky **Vrátit**
a **Vrátit všechny**. **Zobrazit** ukáže skryté čáry čárkovaně purpurovou barvou – jen na obrazovce, na list ani do PDF nejdou.
Stejně jsou vidět při nástroji Skrýt čáru a při *Odhalit*; s nástrojem se skrytá čára vrátí i kliknutím.

## Co se stane po změně domu

- **Posuneš stěnu nebo čáru řezu, nebo otočíš směr řezu:** skrytí jde s ní. Jiná stěna, která na tom místě
  leží z druhé strany, vidět zůstane.
- **Stěnu prodloužíš:** přibylý kus čáry je vidět, skrytý zůstane jen původní úsek.
- **Čára se přesune jinam** (jiná tloušťka, natočení): ukáže se zase a štítek napíše *po změně se zase kreslí*. Program
  nikdy neskryje jinou čáru místo té, na kterou jsi klikl(a).
- **Prvek smažeš:** zmizí i jeho záznam a program to napíše.

Skrýt jdou hrany prvků stavby. Kóty, popisky a 2D čáry smaž nebo skryj ve [Vrstvách](napoveda:vrstvy); šrafy a výplně se
skrytím čáry nemění. Situace, 3D a rozvinutý pohled místnosti nástroj nemají.

Vyzkoušej [Skrýt čáru na domě o dvou podlažích](ukazka:skryt-caru). Související: [Uložené pohledy](napoveda:ulozene-pohledy),
[Okna v řezu](napoveda:okna-v-rezu).

## AI

Skrýt: `view.hideLine` (výkres, bod na čáře, rozsah), vrátit: `view.unhideLines`. Co by klik skryl, řekne dotaz
`view.lineAt`, seznam skrytých čar se stavem `view.hiddenLines`.
