---
id: upravy-2d
nazev: Úpravy 2D kresby (Zaoblit, Odsadit, Rozdělit…)
oddil: Anotace a pohledy
poradi: 21
nastroje: [draftTrim, draftExtend, draftOffset, draftFillet, draftChamfer, draftBreak, draftJoin, draftExplode, draftScale, draftRotate, draftStretch, draftPolar, draftGrid, draftMatch, draftMeasure]
skupiny: []
---
**Úpravy 2D kresby** jsou nástroje na čáry, oblouky, kružnice a řetězové čáry
([2D kresba](napoveda:kresba-2d)) tak, jak je znáš z CAD programů. Fungují stejně v **půdorysu**, v **okně
řezu**, na **výkrese** a v **editoru razítka**. Zkus
[scénu úprav](ukazka:ed1) – každé stanoviště má popis, co na něm udělat.

V půdorysu a v řezu jsou v horní liště: *Prodloužit ▾* (Prodloužit, Oříznout), *Upravit 2D ▾* (Odsadit, Zaoblit,
Zkosit, Rozložit, **Rozdělit** = *Přerušit čáru*, **Spojit** = *Spojit čáry*), *Velikost ▾* (**Měřítko** = *Změnit velikost*,
Protáhnout), *Otočit*, *Pole* a *Vlastnosti*. Zkratky v závorkách platí v Editoru 2D.

## Jak se ovládají

1. **Vyber** – klik na čáru ji přidá a zvýrazní (znovu klik ubere); víc čar oknem: tah do prázdna (nebo
   dva kliky), **zleva doprava** celé čáry, **zprava doleva** i protnuté. Enter, mezerník nebo pravé
   tlačítko výběr ukončí.
2. **Táhni** – tvar se mění podle kurzoru (poloměr, vzdálenost, úhel, poměr); hodnota je v okénku
   u kurzoru.
3. **Dokonči** – klikem, nebo napiš číslo a Enter. Číslo jde napsat i hned na začátku (zkratka).

Esc vrátí krok, Ctrl+Z vrátí celou úpravu (jeden krok). Zamčená kresba se nemění. Stavebních prvků
(stěny, okna) se úpravy netýkají – kresba není prvek stavby.

## Nástroje

- **Oříznout** (TR) – klik na kus čáry, který má zmizet; odřízne se po nejbližší průsečíky (u řetězové čáry
  a obdélníku nejdál po vrchol). Při najetí se zvýrazní jen ten kus. Čára, kterou nic neprotíná (dotýká se
  jiných jen konci), se smaže celá. Hranice jsou všechny čáry, nebo jen ty vybrané předem. **Prodloužit** (EX) – klik u konce čáry ji protáhne k nejbližší
  hranici. Se Shiftem dělá každý z nich ten druhý (jako v AutoCADu).
- **Odsadit** – klik na čáru, pak táhni na stranu (vzdálenost podle kurzoru); klik nebo číslo + Enter.
  Řetězová čára se odsadí celá, rohy zůstanou ostré.
- **Zaoblit** – klik na dvě čáry, táhni od rohu (poloměr = vzdálenost kurzoru od rohu). Dvě rovnoběžky
  spojí půlkruhem hned. **K** = všechny rohy řetězové čáry, **O** = bez ořezu.
- **Zkosit** – jako Zaoblit, táhne se vzdálenost zkosení; Tab = druhá vzdálenost, **U** = úhlem.
- **Rozdělit** – klik na čáru je první bod, druhý klik druhý; kus mezi nimi zmizí. Enter = rozdělit
  v jednom bodě. Kružnice se změní v oblouk.
- **Spojit** – vyber navazující čáry a oblouky (do 0,1 mm), Enter = jedna řetězová čára.
- **Rozložit** – řetězovou čáru na čáry a oblouky, šrafu na obrysy.
- **Otočit** – výběr, střed, táhni úhel. **R** = reference (úhel známé čáry na nový).
- **Měřítko** – výběr, základní bod, referenční bod, táhni (poměr = vzdálenost kurzoru / referenční);
  nebo poměr číslem. **R** = reference (dva body známé délky a nová délka). Mění i výšku textu.
- **Protáhnout** – rámeček přes konce, které se mají pohnout, pak vektor dvěma body nebo délkou.
- **Polární pole** – výběr, počet (Tab úhel) a klik na střed; **O** = kopie neotáčet. **Mřížka** – řady
  a sloupce, rozteče dvěma body. Počet, řady a sloupce si nástroj pamatuje.
- **Kopírovat vlastnosti** – klik na vzor, pak na čáry, které převezmou pero, typ čáry a barvu.
- **Měřit** – klikej body, ve spodním řádku je délka, úhel a součet; klik na obrys změří plochu.

Ikony kreslí výsledek úpravy podle zvyklostí CAD programů (zaoblit = roh s obloukem, odsadit = rovnoběžné
oblouky, kopírovat vlastnosti = štětec, měřit = kóta).

## Typický postup

1. Nakresli Čárou dvě čáry do rohu, **Zaoblit**, klikni na obě, táhni a klikni (nebo napiš 300, Enter).
2. Obrys terasy řetězovou čarou, **Odsadit** 150 dovnitř – vznikne obrubník.
3. Výkres s osou: **Rozdělit** osu tam, kde přes ni jde popis.

## Příkazy

<!-- generuje: prikazy Kresba 2D -->
