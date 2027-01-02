---
id: koty-v-rezu
nazev: Kóty v řezu a pohledu
oddil: Anotace a pohledy
poradi: 11
skupiny: []
---
Nástroj **Kóta** (D) v okně řezu nebo pohledu měří mezi úrovněmi, boky prvků, hranicemi vrstev a líci šikmé střechy.
Kóta drží na prvku: po změně výšky, tloušťky vrstvy nebo sklonu se přepočítá.

## Jak okótovat

1. Klikni na první cíl, pak na druhý. Další kliky přidají úseky řetězu.
2. Klik do volna (nebo **Enter**) řetěz usadí. **Esc** a **Backspace** vrátí poslední cíl.

Co jde chytit:

- **úrovně** – podlaží, horní a spodní hrana prvku: svislá kóta,
- **boky prvků** – vodorovná kóta,
- **hranice vrstev** stěny (vodorovně) a desky (svisle),
- **líce a vrstvy šikmé střechy** – kolmo na šikminu, svisle i vodorovně.

Cíl, který se s prvním měřit nedá, se označí a klik ho nevezme.

## Šikmá střecha

Mezi dvěma rovnoběžnými líci nebo vrstvami se měří **kolmo na šikminu**, tedy skutečná tloušťka. **Tab** před usazením
přepne na svisle a vodorovně; stejná volba je v panelu nástroje (*Směr na šikmé střeše*) a platí i pro další kóty.

Kóta od podlahy ke střeše je svislá a měří v místě, kam jsi na střechu kliknul. Po změně sklonu měří v témže místě.

U ploché střechy ve spádu jde chytit i horní povrch. Tloušťka vrstvy se měří svisle v místě prvního kliku, dvě místa
téhož povrchu dají převýšení spádu.

V pohledu jde kótovat horní a spodní líc střechy viděné z boku (štít).

## Hranice vrstev

Vrstvy se nabídnou, až když jsou na obrazovce aspoň 7 px od líce – jinak **přibliž**. Vrstvu, kterou pohled nekreslí,
kótovat nejde. Když směr řezu otočíš, překlopí se s výkresem kóty i to, co jsi do něj nakreslil; texty zůstanou čitelné. Kóta ke skrytému prvku se nekreslí, po odkrytí se vrátí. Když ve skladbě vrstvu přidáš nebo přesuneš, kóta drží svou hranici; když hranice zanikne, kóta zmizí
s hláškou a **Ctrl+Z** ji vrátí. Číslo takové kóty přepsat nejde, tloušťku změň ve skladbě.

Má-li vrstva ve skladbě zapnutou [čáru v řezu](napoveda:typy-skladeb), klik na ni chytí právě nakreslenou čáru. Druhou
hranu fólie, která leží hned vedle, nabídne **Tab**.

Vyzkoušej na [ukázce kót v řezu](ukazka:koty-rez). Související: [Výškové kóty v řezu](napoveda:vyskove-koty),
[Nastavení kót](napoveda:nastaveni-kot).

## Pro AI

`sectionDim.create` (a, b, chain, offset, `orientation`: vertical / horizontal / aligned). Cíle vrátí dotazy
`levelDim.targets` (úrovně), `sectionDim.sides` (boky) a `sectionDim.layers` (vrstvy a šikmé líce, `ref` se dá rovnou
použít; `spot` je místo, kde se na šikmé čáře měří; rovnoběžné čáry jedné kóty berou místo prvního odkazu). Hodnoty vrátí `sectionDim.list`.
