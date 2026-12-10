---
id: nabytek
nazev: Nábytek na míru (skříň)
oddil: Prvky stavby
poradi: 44
nastroje: [cabinet]
skupiny: [Nábytek]
---
**Skříň** je prvek nábytku na míru (atyp). Skládá se z **dílců** – obdélníkových desek s **rolí** (bok, dno,
strop, záda, sokl, police fixní / nastavitelná, dvířka, dolištování), materiálem, tloušťkou, polohou a natočením.
Dílec stojí **svisle podélně** (rovnoběžně s čelem, např. záda, dvířka), **svisle příčně** (bok) nebo leží
**vodorovně** (dno, strop, police). Zatím zkušebně za přepínačem `?flags=nabytek`.

Vyzkoušej ve scéně [Nábytek na míru](ukazka:nabytek): skříň 820 × 1500 × 280 se soklem a dvoukřídlými dvířky
u štítové stěny a velká skříň pod šikminou podkroví.

## Jak kreslit

1. Nástroj **Skříň** v paletě vlevo; v info boxu nastav šířku, výšku, hloubku, sokl, počet polic a dvířek
   (0, 1 nebo 2) a označení atypu (např. *A14*).
2. Klikni do půdorysu. U stěny (do 80 cm od líce) se skříň sama natočí zády ke stěně a bod kliku je střed její
   šířky; jinde stojí rovně.
3. Pomůcka **korpus** z rozměrů vytvoří dílce: boky na podlahu, dno nad soklem, strop, záda mezi boky, sokl,
   rovnoměrně rozložené police a dvířka (dvoukřídlá se spárou 3 mm).

## Úpravy

- Info box vybrané skříně: označení, název, natočení, výška nad podlažím; změna rozměrů korpusu skříň
  **přestaví znovu** (ruční úpravy dílců se zatím nezachovají).
- **Role:** materiál, dekor, hrana a tloušťka pro všechny dílce role najednou (výchozí LTD bílá 18 mm,
  dvířka LTD dub).
- **Dílce:** klikni na dílec v seznamu a uprav jeho rozměry, polohu, natočení, roli, materiál (vlastní nebo
  „podle role“) a u dvířek stranu závěsů.
- **Úchopy dílce:** dílec zvolený v seznamu se v půdorysu zvýrazní a dostane úchopy – tažením středu hrany
  změníš jeho délku nebo šířku (protější hrana stojí), tažením středu ho posuneš. Tloušťku a výšku měň v poli.
- **Přidat dílec** vloží polici přes vnitřní šířku v půlce výšky (pak ji uprav); **Smazat dílec** ji odebere.
  Tak vznikne i nepravidelná konstrukce – příčka, police navíc, dolištování.
- Přesun, kopie, otočení a zrcadlení jako u ostatních prvků; zrcadlení prohodí závěsy dvířek. U vybrané
  skříně se ukážou dočasné kóty k nejbližším stěnám.

## Skříň pod šikminou

Skříň v podkroví se sama ořízne spodním lícem střechy: dílce, které by trčely nad šikminu, mají ve 3D
seříznutý vršek. V datech zůstávají obdélníkové (přířez), v seznamu dílců je seříznutý dílec označený `*`
– skutečný tvar odměř ve 3D nebo počkej na výkres skříně (N2). Vyzkoušej skříň A12 ve scéně
[Nábytek na míru](ukazka:nabytek).

## Seznam dílců

V info boxu skříně je **Seznam dílců**: pozice, název, materiál, rozměry přířezu (délka × šířka × tloušťka)
a počet kusů; stejné dílce jsou sečtené (např. dva boky). Totéž vrací dotaz `cabinet.parts` pro AI.

## Zobrazení

- **Hrubá podrobnost:** jen obrys skříně.
- **Střední:** obrys korpusu a dvířka se **značkou otevírání**.
- **Jemná:** všechny dílce, dílce schované pod jinými (dno, police pod stropem) čárkovaně.
- **Značka otevírání** vypadá jako u oken: otevřené křídlo je čárkovaná přímka v plné šířce dvířek a čárkovaný
  oblouk zpět k zavřenému křídlu; dvoukřídlá dvířka mají dvě značky od krajů ke středu. Vypne se ve stylu
  položkou *Nábytek › Otevírání dvířek*.
- Ve 3D je každý dílec samostatné těleso ve své barvě materiálu.

## Příkazy

<!-- generuje: prikazy Nábytek -->

## Související

[Materiály](napoveda:materialy) · [Okna a dveře](napoveda:okna-dvere)
