---
id: kresleni-koty-2d
nazev: Kreslení a kóty 2D (tečny, šrafa klikem, kóty oblouků)
oddil: Anotace a pohledy
poradi: 22
nastroje: [draftArcTangent, draftCircleTTR, draftLineTT, draftPolygon, draftEllipse, draftSpline, draftHatchPick, draftMove, draftCopy, draftMirror, draftDimAligned, draftDimRadius, draftDimDiameter, draftDimAngle, draftDimArc, draftDimValue]
skupiny: []
---
**Kreslení a kóty 2D** doplňují [2D kresbu](napoveda:kresba-2d) a [úpravy](napoveda:upravy-2d) o tvary
a kóty známé z CAD programů. Fungují stejně v **půdorysu**, v **okně řezu**, na **výkrese**, v **editoru
razítka** a v **okně Editoru 2D**. Nástroje jsou v paletě vlevo; kde jsou
sloučené (půdorys, řez), klikni na **trojúhelníček** v rohu Čáry, Oblouku, Obdélníku, Šrafy nebo Kóty a vyber z nabídky. Zkratky v závorkách (jako
v AutoCADu) platí v okně Editoru 2D, kde se píšou do příkazového řádku pod plátnem. Zkus [scénu kreslení a kót](ukazka:ed34) – každé stanoviště má popis, co na něm udělat.

## Kreslení

- **Tečný oblouk (ARCT)** – klik u konce čáry nebo oblouku, táhni koncový bod; oblouk navazuje bez zlomu.
- **Kružnice tečna, tečna, poloměr (TTR)** – klik na dvě čáry nebo kružnice, pak poloměr. Kliky volí, ve
  kterém rohu kružnice bude.
- **Tečna ke dvěma kružnicím (TAN)** – klik na obě kružnice; vnější nebo křížová tečna podle míst kliknutí.
- **Mnohoúhelník (POL)** – počet stran (pamatuje si ho), střed, táhni poloměr. Výchozí je **vepsaný**
  (vrcholy na kružnici), **O** = opsaný (strany se jí dotýkají).
- **Elipsa (EL)** – střed, konec osy, táhni druhou poloosu; **O** = eliptický oblouk. Uloží se jako
  řetězová čára z oblouků, takže jde odsadit, oříznout i zaoblit.
- **Volná křivka (SPL)** – klikej body, Enter dokončí, **U** uzavře. Křivka prochází body a skládá se
  z oblouků.

## Šrafa klikem do oblasti (BH)

Klikni dovnitř plochy ohraničené čarami, oblouky nebo kružnicemi – šrafa najde nejmenší uzavřenou oblast
kolem kliku. Uzavřené tvary uvnitř zůstanou bez šrafy (**ostrůvky**), **I** je vypne. Mezera mezi konci
čar do 0,1 mm se bere jako spoj. Když oblast uzavřená není, nástroj to řekne a nic nevytvoří.

## Přesunout, Kopírovat, Zrcadlit

- **Přesunout (M)** – vyber, Enter, základní bod, cílový bod (nebo délka a Enter).
- **Kopírovat (CO)** – jako Přesunout, ale kopie se dají klikat dál, Esc skončí.
- **Zrcadlit (MI)** – vyber, Enter, dva body osy. Originál zůstane; **S** ho smaže.

## Kóty 2D

- **Kóta (DAL)** – od prvního kliku jde kóta za myší. Jinak jako AutoCAD DIM: klik na **úchyt** (konec, střed) je bod, klik jinam **na čáru** je celá
  čára.
  - Čára a pak klik do volna = délka čáry (oblouk = délka oblouku, kružnice = průměr).
  - **Dvě rovnoběžné čáry** = jejich kolmá vzdálenost; kótovací čára vede místem kurzoru. Bod a čára = kolmá
    vzdálenost bodu od čáry. Dvě různoběžné čáry = úhel.
  - Dva body: tahem nad nebo pod body vznikne **vodorovná**, vlevo nebo vpravo **svislá** kóta (Archicad);
    **Z** přepne na zarovnanou (šikmou) po spojnici bodů.
  - Kóta zůstane navázaná – posuneš-li čáru, hodnota se změní.
- **Poloměr (DRA)** a **průměr (DDI)** – klik na oblouk nebo kružnici, táhni polohu textu (R 40, Ø 250).
- **Úhel (DAN)** – klik na dvě čáry, táhni do výseče, kterou chceš měřit.
- **Délka oblouku (DAR)** – klik na oblouk, táhni polohu (⌒ 314,2).

- **Dvojklik na číslo nebo čáru kóty** (ve Výběru) otevře u textu pole s číslem: napiš nové a Enter (nebo klikni jinam) – změní se **rozměr**
  (posune se kótovaná čára; u kóty bez vazby bod pod jejím koncem). Esc zruší. Text kóty dvojklik nikdy
  nepřepíše.
- **Přepsat text…** (tlačítko ⋯ vedle textu vybrané kóty, panel vlastností, nebo pravé tlačítko na kótě) – jen `<>` se skutečnou hodnotou („cca <>“, „<> světlá“) nebo
  text bez číslic („EQ“). Jiné číslo program odmítne, aby kóta nikdy neukazovala jiný rozměr, než jaký je.
  Přepsaný text je na obrazovce podtržený (v tisku ne) a Kontrola ho vypíše s tlačítkem **Vrátit skutečnou
  hodnotu**.
- **Hodnota kóty (DV)** – totéž jako nástroj (v půdorysu *Kóta › Přepsat hodnotu kóty*): klik na číslo nebo čáru kóty, napiš novou hodnotu a Enter: změní se kótovaný tvar (poloměr,
  úhel druhé čáry, délka oblouku, poloha bodu).

Kóty jsou **navázané** na kótovaný tvar: když ho upravíš, kóta měří znovu. Zkopíruješ-li tvar i s kótou, kopie kóty měří kopii.
Po smazání tvaru kóta zůstane na místě s poslední hodnotou. V symbolu (bloku) jde kótovat i od **bodu
vložení**.

## Typický postup

1. Dvě rovnoběžné stěny v řezu nakresli čarou, **TTR** s poloměrem 50 udělá zaoblený roh.
2. Půdorys terasy čarami, **BH** klik dovnitř – šrafa obejde květináče (kružnice).
3. Oblouková zídka na výkrese: **DRA** na oblouk, pak **DV**, klik na kótu a 2500 – oblouk se upraví.

## Příkazy

<!-- generuje: prikazy Kresba 2D -->
