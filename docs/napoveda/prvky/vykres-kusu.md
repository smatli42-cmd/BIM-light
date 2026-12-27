---
id: vykres-kusu
nazev: Výkres kusu nábytku
oddil: Prvky stavby
poradi: 44
skupiny: [Výkres kusu]
---
**Výkres kusu** je samostatný výkres jednoho kusu nábytku přímo z modelu: skříně, stolu, volného kusu nebo celé sestavy.
Kus zůstává v modelu jen jednou. Pohledy ukazují jen jeho, bez okolí, a rovně podle jeho os, i když v místnosti stojí
šikmo. Vyzkoušej ve scéně [Výkres kusu](ukazka:vykres-kusu).

## Jak na to

1. Vyber kus. V info boxu (nebo v editoru nábytku *Nastavit › Kóty a výkres*) je oddíl **Výkres kusu**.
2. Zaškrtni pohledy: půdorys, čelo, zezadu, zleva, zprava, svislý řez, řez podél čela, vodorovný řez, 3D.
3. **Výkres kusu** pohledy založí a otevře čelo.

## Projekt → Pohledy → Výkresy

Postup je stejný jako u řezů a půdorysů. Pohledy kusu jsou všude pohromadě pod jeho názvem.

1. **Projekt** – založené pohledy najdeš v *Obsah › Projekt › Výkresy kusů*. Tady je nastavíš a okótuješ.
2. **Pohledy** – co má jít na výkres, zařaď mezi Pohledy: **⋯** u pohledu › *Zařadit do Pohledů*, nebo **⋯** u názvu
   kusu › *Zařadit všechny do Pohledů*. V *Organizátoru* totéž uděláš tažením pohledu nebo názvu kusu do sloupce Pohledy.
3. **Výkresy** – v *Organizátoru* přetáhni pohled ze sloupce Pohledy na výkres. Tažením názvu kusu položíš všechny jeho
   pohledy, které v Pohledech jsou, a program je zarovná.

**Na list** je zkratka za kroky 2 a 3: všechny pohledy zařadí mezi Pohledy a položí zarovnané, boky a řezy vpravo od čela
ve stejné výšce, půdorys pod čelem na stejné svislici. Bez otevřeného listu vznikne nový, nejmenší formát A4 až A0. Vše
vrátí jedno Zpět. Pohled, který z Pohledů odebereš (*×* nebo *⋯ › Odebrat z Pohledů*), v projektu i na výkresu zůstane.

## Úpravy

- **Kde řez je a kam se dívá** ukazuje v čele a v půdorysu kusu značka **A**; šipky míří ve směru pohledu. Vyzkoušej ve
  scéně [Řez nábytkem](ukazka:rez-nabytku).
  - **Posunout** – táhni značku za konec nebo písmeno. Přichytí se ke středu kusu a přihrádek, Alt přichycení vypne,
    číslo a Enter je přesná poloha v mm.
  - **Otočit** – klikni na šipku značky, nebo dej *Otočit směr*.
  - **Číslem** – *Poloha řezu* je v panelu vlevo, když máš řez otevřený nebo jeho značku vybranou, a u výkresu kusu.
    Měří se zleva, u řezu podél čela od čela, u vodorovného od spodku. Prázdné = uprostřed mimo příčky a police.
  - Nový výkres skříně převezme polohu i směr řezu z editoru nábytku. Potom jsou na sobě nezávislé.
  - Vodorovný řez se dívá vždy dolů, posunout jde.
- **Výkres části** – v editoru nábytku vyber dílce v kresbě a dej **Výkres vybraných dílců**.
- **Kóty a texty** kreslíš v pohledu jako v každém řezu. Posun ani otočení kusu v místnosti je nezmění; změna rozměru
  dílce se ve výkresu projeví.
- **Stejný kus víckrát** má výkres jeden a u něj počet kusů.
- **Smazání kusu** – výkres převezme další stejný kus. Když žádný není, zanikne i na listech a program to řekne; Zpět ho
  vrátí.
- **Zakryté dílce v tomto pohledu čárkovaně** – v info boxu kusu je vypneš jen u něj a jen v otevřeném pohledu.

## Kóty v pohledu a řezu

- Kóta se chytí hrany dílce, **začátku a konce oblouku**, rohu nakresleného obrysu i jednotlivé **lamely**.
- **Kóty po dílcích** se kreslí samy. Čelo má čela zásuvek, šířky přihrádek, sokl a celek; vnitřek zásuvek je v řezu. Číslo krátkého úseku, které by krylo sousední, je nad ním nebo pod čarou.
- **Smazat automatickou kótu** – klikni na její číslo a vyber *Smazat kótu*. Vrátí ji Zpět nebo *Obnovit smazané kóty*
  ve stejné nabídce.
- **Číslo ruční kóty** posuneš tak, že kótu vybereš klikem na čáru vedle čísla a číslo pak táhneš; klouže po čáře i mimo ni.
  Klik na číslo otevře hodnotu. Pravé tlačítko › *Číslo kóty doprostřed* ho vrátí.

## Výkres kuchyňské linky a jiné sestavy

Sestava z více skříní má **společné řady kót** kolem celku, do kresby nezasahují. Vyzkoušej ve scéně
[Výkres linky](ukazka:vykres-linky).

- **Dole** jsou dílce, šířky skříní a celková míra. **Nahoře** horní skříňky, když mají jiné šířky než spodní.
- **2×18** jsou boky dvou sousedních skříní u sebe.
- **Po stranách** jsou výšky: skříně, pracovní deska a mezera nad ní, blíž ke kresbě police a zásuvky. Stejná míra je jen
  jednou.
- Vnitřek zásuvek a šířky dvířek najdeš ve výkresu jedné skříně: vyber ji a dej *Výkres kusu*.

## Pro AI

<!-- generuje: prikazy Výkres kusu -->

Pohled na listu otočí `sheet.rotateDrawing`, rám listu vypne `sheet.setFrame`, čárkované zakryté dílce jednoho kusu
`view.setHiddenParts`, řetězové kóty `cabinet.setViewChains`. Automatické kóty pohledu vypíše
`cabinet.autoDims` se `sectionId`, jednu smaže `cabinet.hideAutoDims`. Seznam výkresů a jejich pohledů vrátí `pieceDrawing.list`
(*inViewIds* = co je v Pohledech). Do Pohledů je zařadí `organizer.addView` se zdrojem `pieceDrawing` (celý kus),
`section` nebo `view3d` (jeden pohled), odebere `organizer.removeView`.

## Související

[Nábytek](napoveda:nabytek) · [Sestavy](napoveda:sestavy) · [Výkresy a Organizátor](napoveda:vykresy)
