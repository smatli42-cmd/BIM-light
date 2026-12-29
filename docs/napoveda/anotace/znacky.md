---
id: znacky
nazev: Značky 2D
oddil: Anotace a pohledy
poradi: 23
nastroje: []
skupiny: [Anotace]
---
**Značka 2D** je vložený kus [symbolu z Editoru 2D](napoveda:editor-2d): šipka severu, strom, postava,
auto, ramínko. Definici nakreslíš jednou, vložíš ji kolikrát chceš a úprava definice změní všechny kusy.
Značka není stavební prvek – nevykazuje se a do IFC nejde. Je vidět rovnou;
zkus [scénu značek](ukazka:znacky).

## Dva druhy

- **Modelová** (strom, auto, postava) má skutečnou velikost: strom ø 4 m je v 1 : 100 na papíře 40 mm,
  v 1 : 200 20 mm. Tloušťka čar zůstává stejná.
- **Výkresová** (Sever, výšková značka) má stálou velikost na papíře: Sever 20 mm je 20 mm v každém měřítku.

Druh (jednotky) a **kategorii** (Doplňky, Štafáž, Vegetace, Vozidla, Orientace…) určíš u symbolu.

## Kde značka je

Značka patří tam, kam ji vložíš: do **půdorysu podlaží** (je ve všech půdorysech toho podlaží, ne v řezu ani
ve 3D), do **řezu nebo fasády**, nebo na **výkresový list**. Postava ve fasádě Jih je jen ve fasádě Jih.

## Jak na to

- **Vložit:** paleta **Kreslit 2D › Značka 2D** (Tab = další symbol), klik = bod vložení, druhý klik = natočení.
  Obojí se přichytává jako při kreslení (Alt vypne), natočení i po 15°.
- **Upravit:** vyber značku (zvýrazní se barvou výběru) – v info boxu natočení, **Zrcadlit vodorovně** (podle svislé osy značky) a **Zrcadlit svisle** (podle vodorovné osy; obě jdou spolu, osy se berou před natočením), poměr, maska, zámek a **Nahradit** jiným
  symbolem. Posun a otočení jako u ostatních prvků.
- **Maskovací plocha:** bílá plocha pod značkou zakryje kresbu za ní (šrafu zdiva), i pod textem značky; kóty a popisky se kreslí
  až po značkách, takže zůstanou vidět.
- **Rozložit:** udělá z jedné značky obyčejnou 2D kresbu; ostatní kusy zůstanou navázané na definici.
- **Kopie do jiného podlaží, řezu nebo listu:** zatím jen přes AI (příkaz `symbol.copyTo`).
- **Styl pohledu:** štafáž, vegetace a vozidla jdou do skupiny anotací **Štafáž** – styl Studie ji ukazuje,
  styl Projekt skrývá. Funkce grafiky řekne proč.
- **Okno Knihovna › Značky 2D**: **Shift+Z** zvolí Značku, druhé Shift+Z (nebo
  panel vpravo › Knihovna › Symboly 2D › **Značky 2D…**, „Všechny značky…“ v info boxu) otevře okno. Vlevo hledání, Naposledy
  použité a oddíly **Výkresové** (velikost na papíře) a **Modelové** (skutečná velikost) s kategoriemi a počty;
  vpravo dlaždice s náhledem (malé / velké). **Klik** na dlaždici zavře okno a značka visí na kurzoru;
  **přetažením** ji pustíš rovnou do výkresu. Tlačítko **⋯** na dlaždici (i pravé tlačítko): upravit kresbu
  v Editoru 2D, duplikovat, přesunout do kategorie, smazat (jen nepoužitou). **+ Nová kategorie** dole
  v oddílu, ⋯ u kategorie ji přejmenuje nebo smaže (jen prázdnou).
- **Importovat DXF…** (tlačítko dole v okně Knihovna › Značky 2D): vyber soubor DXF
  od výrobce. Vlevo zaškrtni bloky – **každý blok = jedna značka** (nebo „Celý výkres“), uprostřed vidíš náhled
  a rozměr, vpravo nastav **jednotky**, **druh** (modelová / výkresová), **kategorii**, **bod vložení** a velikost.
  Tabulka **Čáry a barvy** má řádek pro každou hladinu a barvu: tloušťka, barva, typ čáry, načíst ano / ne;
  „Vše černě“ a „Tloušťka pro vše“ platí naráz. Program napíše, co se nenačetlo (kóty, vypnuté hladiny, 3D).
  DWG číst neumí – v CADu ulož jako DXF. Zkus [scénu importu](ukazka:znacky-dxf), tlačítko
  „Zkušební soubor DXF“. Pro AI: `dxf.import`.

## Příkazy

<!-- generuje: prikazy Anotace -->
