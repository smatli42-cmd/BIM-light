---
id: upravy-2d
nazev: Úpravy 2D kresby (Zaoblit, Odsadit, Rozdělit…)
oddil: Anotace a pohledy
poradi: 21
nastroje: [draftOffset, draftFillet, draftChamfer, draftBreak, draftJoin, draftExplode, draftScale, draftRotate, draftStretch, draftPolar, draftGrid, draftMatch, draftMeasure]
skupiny: []
---
**Úpravy 2D kresby** jsou nástroje na čáry, oblouky, kružnice a řetězové čáry
([2D kresba](napoveda:kresba-2d)) tak, jak je znáš z AutoCADu: vyber, napiš číslo, Enter, Esc vrací krok.
Fungují stejně v **půdorysu**, v **okně řezu**, na **výkrese** a v **editoru razítka**. Zatím jsou za
přepínačem `?flags=ed1`. Zkus [scénu úprav](ukazka:ed1) – každé stanoviště má popis, co na něm udělat.

## Nástroje

- **Odsadit** – napiš vzdálenost, Enter, klikni na čáru a pak na stranu. **B** = odsazení bodem (klik určí
  vzdálenost). Řetězová čára se odsadí celá, rohy zůstanou ostré.
- **Zaoblit** – poloměr napiš (výchozí 10), klikni na dvě čáry: oblouk je tečný a čáry se zkrátí nebo
  prodlouží. Dvě rovnoběžky spojí půlkruhem. **K** = všechny rohy řetězové čáry najednou, **O** = bez
  ořezu. Poloměr 0 = ostrý roh.
- **Zkosit** – dvě vzdálenosti (Tab mezi nimi), **U** = vzdálenost a úhel; K a O jako u Zaoblit.
- **Rozdělit** – klik na čáru určí první bod, druhý klik druhý; kus mezi nimi zmizí. Enter = rozdělit
  v jednom bodě. Kružnice se změní v oblouk.
- **Spojit** – klikej čáry a oblouky, které na sebe navazují (do 0,1 mm), Enter = jedna řetězová čára;
  čáry v jedné přímce se sloučí v jednu.
- **Rozložit** – řetězovou čáru na čáry a oblouky, šrafu na obrysy.
- **Otočit / Měřítko** – na vybranou kresbu: střed, pak úhel či faktor číslem; **R** = reference (dva body
  známé délky a nová délka, jako Reference v AutoCADu). Měřítko mění i výšku textu.
- **Protáhnout** – rámeček přes konce, které se mají pohnout (úplně uvnitř jde celá čára), pak vektor
  dvěma body nebo délkou.
- **Polární pole** – střed, počet a úhel (Tab), **O** = kopie neotáčet; **Mřížka** – řady a sloupce,
  rozteče dvěma body.
- **Kopírovat vlastnosti** – klik na vzor, pak na čáry, které převezmou pero, typ čáry a barvu.
- **Měřit** – klikej body, ve spodním řádku je délka, úhel a součet; klik na obrys změří plochu.

Esc vrátí poslední krok nástroje, Ctrl+Z vrátí celou úpravu (jeden krok). Zamčená kresba se nemění.
Stavebních prvků (stěny, okna) se úpravy netýkají – kresba není prvek stavby.

## Typický postup

1. Nakresli Čárou dvě čáry do rohu, **Zaoblit**, napiš 300, Enter, klikni na obě.
2. Obrys terasy řetězovou čarou, **Odsadit** 150 dovnitř – vznikne obrubník.
3. Výkres s osou: **Rozdělit** osu tam, kde přes ni jde popis.

## Příkazy

<!-- generuje: prikazy Kresba 2D -->
