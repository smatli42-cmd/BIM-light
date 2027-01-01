---
id: vrstvy
nazev: Vrstvy (hladiny) a kategorie
oddil: Anotace a pohledy
poradi: 12
skupiny: []
---
**Vrstvy** (v Archicadu *hladiny*) určují, co je v pohledu vidět a co jde vybrat. Jsou to **kategorie
a podkategorie** jako ve *Visibility/Graphics* v Revitu: *Stěny a sloupy › Stěny, Sloupy, Lehké obvodové
pláště*, *Nábytek › Skříně na míru, Předměty*, *Anotace › Značky řezů, Kóty, Výškové kóty, Popisky, Texty,
Čáry a šrafy*. Prvek do vrstvy nikdy nepřiřazuješ ručně – patří do ní podle toho, co je (stěna, kóta,
značka řezu…).

## Panel Vrstvy

Před názvem každé vrstvy stojí **tři ikony stavu** (Normální, Šedá, Skrytá) a **zámek**, vždy ve stejných sloupcích.
Podobně to má Vectorworks. Vyzkoušej na [ukázce panelu](ukazka:panel-hladin).

- **Klik na ikonu** stav rovnou nastaví. Tečka pod ikonou rodiče = tento stav mají některé podkategorie; **druhý klik
  na aktivní ikonu** je sjednotí. Podkategorie skrytého nebo šedého rodiče mají ztlumené ikony a bublina řekne, kvůli
  komu (jejich vlastní stav si pamatují).
- **Zámek** – vrstvu nejde vybrat ani upravit; zamčený rodič zamkne i děti. Šrafy zámek nemají.
- **Víc vrstev najednou:** stiskni ikonu a **táhni přes sloupec** nahoru nebo dolů (jde to i u zámků). Je to jeden
  krok Zpět, Esc tažení zruší. **Shift + klik** nastaví řádky od posledního kliknutého.
- **Všechny vrstvy** nad seznamem mění stav nebo zámek všem, i skupinám anotací. Vpravo jsou **Rozbalit vše**
  a **Sbalit vše**.
- **Rozbalení:** klik na název nebo na šipku vpravo. Odsazuje se jen název.
- **Modrá tečka** = upraveno jen v tomto pohledu (oproti sadě); **klik na ni** vrátí jen tuhle vrstvu podle sady,
  **× Zrušit úpravy** pod seznamem vrátí všechny.
- **Alt + klik na Normální** = jen tato vrstva, znovu vrátí ostatní. **Pravý klik** na ikonu skryje / zobrazí.
- **Číslo vpravo** = kolik prvků podkategorie je v tomto podlaží.
- **Hledání** prohledá celý strom i skupiny anotací (najde i „řez“, „kót“, „hladina“, „popiska“).
- **Klávesy** platí po kliknutí na název (nebo přes Tab): ↑ ↓ řádky, → ← rozbalit a sbalit, **1 2 3** stav, mezerník
  skrýt / zobrazit, **Z** zámek, Shift + ↑ ↓ výběr více řádků, písmeno skočí na vrstvu, Ctrl + F hledání. Když
  myš přejede na výkres, klávesy zase patří jemu.
- Ve **3D** okně je strom stejný (se Šrafami, třemi stavy a kombinacemi), jen bez Anotací a skupin
  anotací – ty se ve 3D nekreslí. Šedá ve 3D zatím platí jen pro úpravy povrchů, šrafy a spárořez.

## Skrýt kategorii vybraného prvku

Nemusíš hledat vrstvu ve stromu. Vyber prvek a v info boxu › *Zobrazení v okně* klikni na **Skrýt kategorii ▾**:

1. Vyber, kde to má platit: **V tomto pohledu**, nebo **V celé sadě** (všechny její půdorysy, řezy i 3D, i nové).
2. Vyber co: *Jen vybraný prvek*, *Všechny typu …*, *Kategorii Krov*, nebo nadřazenou kategorii (*Stěny a sloupy*).

Kategorie skryje i prvky, které přidáš později; volba podle typu jen ty, které v projektu už jsou.

**Vrátit:** tamtéž je řádek **Skryté kategorie (N)**. Rozbal ho, u každé je napsané, jestli ji skrývá pohled, nebo sada,
a **Odkrýt** ji vrátí. Stejný seznam je v nabídce **Sada ▾** a ve 3D v liště pod *Skryté*. Je to tentýž stav jako ikona
Skrytá v panelu Vrstvy. Vyzkoušej na [ukázce](ukazka:skryt-kategorii).

## Normální, šedá, skrytá

Každý řádek stromu má **tři stavy**: **Normální**, **Šedá** a **Skrytá** – jako *Halftone* ve
*Visibility/Graphics* Revitu. Šedá vrstva se kreslí **polotónem**: barva čar a výplně se prolne s bílou,
**tloušťka pera zůstane**. Hodí se jako podklad – stavba pod elektrem nebo nábytkem, nebo na kontrolu, co do které
vrstvy patří. Šedý rodič zešedne i podkategorie; stav patří kombinaci vrstev, nebo jen pohledu (modrá tečka), ne
prvku. Sady **Elektro** a **Nábytek** mají stavbu šedou právě takhle (ve své výchozí kombinaci, v Nábytku
i *Značky řezů*); vzhled šedé si sada nese s sebou. Vyber prvek a v info boxu › *Zobrazení* uvidíš, která vrstva
ho zešedla. Vyzkoušej na [ukázce šedé](ukazka:hladiny-sede).

## Šrafy

Ve stromu je samostatný kořen **Šrafy › Šrafy řezu**, **Povrchové šrafy** a **Spárořez** – jako sloupce
*Cut Patterns* a *Surface Patterns* ve *Visibility/Graphics* Revitu. Spárořez = spáry dlažby a obkladu
místností v půdorysu, v řezu a pohledu (obklad stěny natočené k divákovi), ve výkresu obkladu a ve 3D
(plocha a barva úpravy zůstanou – ty řídí kořen *Úpravy povrchů*). Žádný prvek do nich nepatří; jejich stav platí pro šrafy
**všech viditelných prvků**: **Skrytá** šrafa řezu nechá stěně obrys a výplň řezu, skryté povrchové šrafy
zmizí z terasy, obkladu i krytiny; **Šedá** prolne čáry šraf s bílou (pero zůstane). Zámek u šraf není –
šrafy se nevybírají. Totéž jde vypnout v **Nastavení zobrazení › skupina Šrafy** pro celou sadu (sloupec
sady) nebo jen pro pohled (*Tento pohled*); povrchové šrafy jdou vypnout i po kategoriích (stěny, desky,
střechy). Vyber stěnu a v info boxu › *Zobrazení › Šrafa* uvidíš, co šrafu skrylo. Šrafy platí i **ve 3D**
(textura cihel a tašek, spáry obkladu); tlačítka *Spáry* a *Povrchové šrafy* v liště 3D okna jen přepnou
stav téže vrstvy. **Co vrstva ukazuje, to platí:** *Spárořez* Normální = spáry se kreslí v každé sadě.
Sada *Studie* má Spárořez ve své výchozí kombinaci Skrytý – spáry zapneš jedním klikem na ikonu u
*Šrafy › Spárořez* (jen v tomto okně), nebo v kombinaci vrstev sady pro všechna okna se sadou. Panel Vrstvy řídí okno, které je právě otevřené: v pohledu (fasádě), řezu nebo
výkresu obkladu mění jeho vrstvy, ne půdorys. Vyzkoušej na [ukázce šraf](ukazka:srafy).

## Úpravy povrchů

Kořen **Úpravy povrchů** řídí malby, barvy, obklady a dlažby místností jako **plochu s barvou** – jako
*Paint* v Revitu nebo *Cover fills* v Archicadu – ve všech pohledech: v půdorysu, řezu, výkresu obkladu
i ve 3D. **Skrytá** = kreslí se jen holá konstrukce (bez barev, zón a spárořezu), **Šedá** = barvy ploch
i spáry zešednou. Samotné spáry bez barvy vypneš v *Šrafy › Spárořez*. Barvu úprav kreslí výkres obkladu,
3D a **řez a pohled** – líce stěn natočené k tobě mají barvu malby a obkladu, spárořez a šrafy leží nad ní
a okna a dveře ji přeruší. V **půdorysu** může mít místnost plnou výplň barvou podlahy (jako *Cover fill*
v Archicadu): zapneš ji v *Nastavení zobrazení › Úpravy povrchů › Barva podlahy v půdorysu* pro sadu nebo
jen pro pohled; výchozí sady ji nekreslí.

## Kombinace vrstev

**Kombinace vrstev** = uložený stav všech vrstev (normální / šedá / skrytá, zámek) pod vlastním názvem – jako
v Archicadu. Je **nezávislá na sadě** a může jich být kolik chceš. Nahoře nad stromem je
rozbalovací seznam, vždy na očích: výběr přepne vrstvy aktivního půdorysu (nebo 3D okna) a pohled si kombinaci zapamatuje (**pohled = sada
\+ kombinace**); sada v horní liště zůstane. *Podle sady …* = kombinace, kterou má sada (Elektro a Nábytek
v ní mají šedou stavbu); přepnutí sady vrátí pohled na ni.

Tlačítko vedle seznamu otevře nabídku:

- **Uložit jako…** – uloží stav vrstev pohledu (i s modrými tečkami) jako novou kombinaci; název napíšeš
  do pole, Enter potvrdí, Esc zruší.
- **Přejmenovat** – nový název vybrané kombinace (názvy se nesmí opakovat).
- **Přepsat** – zapíše úpravy pohledu (modré tečky) do vybrané kombinace; platí ve všech pohledech s ní.
- **Smazat** – výchozí kombinaci sady smazat nejde; půdorysy s mazanou kombinací se vrátí na výchozí kombinaci sady.

V téže nabídce jsou v půdorysu i **Nastavení zobrazení…** a **Nastavení kót…**; volby „co je vidět“
(okna a dveře, kóty oken…) jsou v Nastavení zobrazení. Kombinace i sady se ukládají do šablony a přebírají se s ní (*Převzít nastavení*).

Vyzkoušej na ukázce [kuchyně se stavebními řezy a řezy nábytku](ukazka:hladiny).

## Ovládání přes AI

Kategorii zadaného prvku AI skryje příkazem `view.hideCategoryOf` nebo v sadě `style.hideCategoryOf`, vrátí
`view.unhideCategories` a `style.unhideCategories`; co je skryté, čte dotaz `view.hidden` (categories).

AI přečte strom dotazem `layers.tree` (stav v pohledu, odkud je – pohled / sada, počty) a skrývá uzly
příkazem `view.setLayerStates` (`mode`: `normal` / `halftone` = šedá / `hidden`; `null` místo stavu vrátí vrstvu
podle sady); kombinace čte dotaz
`layerCombination.list`, zakládá, přejmenuje, přepíše a maže `layerCombination.create / rename / save / delete`,
pohledu ji přiřadí `view.setLayerCombination`, stavy kombinace mění `layerCombination.setStates`. Šrafy
v sadě nebo pohledu vypne `display.setItems` (položky hatch.cut, hatch.surface a hatch.finish); vrstvy v řezu nebo pohledu mění
`section.setLayerState`, ve výkresu obkladu `roomElevation.setLayerState`. Označení řezu mění
`section.setMark`, podrobnost stěn v sadě `style.setOptions` › `categoryDetail`.

Související: [Sady zobrazení](napoveda:styly-sady), [Uložené pohledy](napoveda:ulozene-pohledy),
[Výkres interiéru](napoveda:vykres-interieru).
