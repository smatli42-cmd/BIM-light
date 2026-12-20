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
Značka není stavební prvek – nevykazuje se a do IFC nejde. Zatím za přepínačem `?flags=znacky`;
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

- **Vložit:** paleta **Dokumentovat › Popis › Značka 2D** (Tab = další symbol), klik = bod vložení, druhý klik = natočení.
- **Upravit:** vyber značku (zvýrazní se barvou výběru) – v info boxu natočení, **Zrcadlit vodorovně** (podle svislé osy značky) a **Zrcadlit svisle** (podle vodorovné osy; obě jdou spolu, osy se berou před natočením), poměr, maska, zámek a **Nahradit** jiným
  symbolem. Posun a otočení jako u ostatních prvků.
- **Maskovací plocha:** bílá plocha pod značkou zakryje kresbu za ní (šrafu zdiva); kóty a popisky se kreslí
  až po značkách, takže zůstanou vidět.
- **Rozložit:** udělá z jedné značky obyčejnou 2D kresbu; ostatní kusy zůstanou navázané na definici.
- **Kopírovat do…:** stejná značka do jiného podlaží, řezu nebo listu.
- **Styl pohledu:** štafáž, vegetace a vozidla jdou do skupiny anotací **Štafáž** – styl Studie ji ukazuje,
  styl Projekt skrývá. Funkce grafiky řekne proč.

## Příkazy

<!-- generuje: prikazy Anotace -->
