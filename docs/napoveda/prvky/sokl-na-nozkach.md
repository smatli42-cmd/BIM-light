---
id: sokl-na-nozkach
nazev: Sokl na nožkách – kuchyňská linka
oddil: Prvky stavby
poradi: 44
---
Kuchyňská skříňka nestojí boky na podlaze, ale na **rektifikačních nožkách** (výškově stavitelné nohy). Sokl
je jen **lišta na klipech**, zapuštěná 50 mm za líc dvířek. Vyzkoušej ve scéně
[Sokl na nožkách](ukazka:nozky).

## Jak na to

Dvojklik na skříň otevře editor; ve skupině **Sokl a nohy** zvol *Nožky s krycí lištou*. Skříň má zadanou celkovou výšku,
boky a dno začínají nad soklem. Nožky se vytvoří samy:

- **Počet** podle šířky – do 600 mm 4, do 1000 mm 5 (pátá vpředu uprostřed), nad 1000 mm 6; vysoká skříň 4, nad
  600 mm šířky 6. Krokovač nastaví vlastní počet, *Počet podle šířky* vrátí pravidlo.
- **Pole pod obrázky** – osa od líce korpusu, od zad a od boku, zadní nožky (bez nich skříň visí na stěně), řada
  nožek (rozsah nastavení, například 90–120), průměr a tloušťka lišty.
- **Myší** – klikni v pohledu na nožku nebo lištu (za lištou druhým klikem) a táhni: nožky se posunou souměrně
  všechny, lišta změní zapuštění. Přichytí se k pravidlu, Alt přichycení vypne, číslo + Enter zadá posun, Esc
  zruší. Vybraná nožka ukáže dočasné kóty; klik na číslo ho přepíše.

Upozornění **Nožka před soklem** (nožka by vyčnívala před lištu) a **výška mimo řadu nožek** mají tlačítko
*Opravit*.

## Celá linka

V editoru sestavy (skupina *Sokl a nohy*) nastaví **Sokl všech kusů** druh a výšku soklu celé lince jedním
krokem. Dlaždice **Společný sokl** (v info boxu **+ Společný díl › Sokl**) nahradí lišty skříněk jednou lištou přes celou řadu:

- u myčky (skříňka bez soklu s vestavným spotřebičem) se lišta přeruší,
- v rohu s kolmou linkou jiné sestavy se obě lišty sejdou **na pokos**,
- různé výšky soklu v řadě hlásí panel a *Opravit* je sjednotí.

## Linka do L a do U, volný konec, ostrůvek

Sestava pozná své **řady** sama z polohy a natočení skříněk – nic se nenastavuje. Sokl jde po obvodu řad.
Vyzkoušej ve scéně [Sokl po řadách](ukazka:nozky-2).

- **Kout linky** (L, U) – lišty se sejdou na pokos 45°. Kolmé rameno stačí přidat do téže sestavy.
- **Volný konec** (není tam stěna ani další kus) – sokl na nožkách a předsazený sokl se **zalomí kolem boku** se
  stejným odsazením jako vpředu; zapuštěný sokl končí v líci boku. Postavíš-li ke konci stěnu, zalomení zmizí.
- **Ostrůvek** – dvě řady zády k sobě nebo řada, za kterou se v místnosti dá projít, mají sokl **ze všech čtyř
  stran**. Bez stěn kolem to program nepozná; v editoru sestavy zvol *Konce soklu › Dokola*.
- **Nožky** u strany, kolem které lišta jde, samy uhnou: kraj nožky je 20 mm za lícem lišty.

V editoru sestavy klikni na sokl: úchopy leží na začátku první a na konci poslední řady, u linky do L se konec
táhne po kolmém rameni. *Konce soklu*: Samy / Ručně (u konce vlevo
a vpravo Rovný, nebo Vratka) / Dokola. V info boxu v projektu je totéž jako pole *Vratky*.

Ručně upravená lišta je **zamčená** a sama se nepřepočte. Když přestane sedět (nový kout, myčka), panel to
hlásí a *Opravit* zámek zruší.

## Sokl přes celou délku, nebo mezi krajní boky

U zapuštěného a předsazeného soklu stojí boky skříněk na podlaze. Společný sokl v nich proto má místo a žádný bok
není v soklu zepředu vidět. V editoru sestavy klikni na sokl a vyber jednu ze dvou možností:

- **Přes celou délku** (výchozí) – sokl je jeden kus od kraje ke kraji. Všechny boky mají vpředu dole výřez a
  končí za soklem.
- **Mezi krajní boky** – krajní boky jdou až na zem a sokl je doražený mezi ně. Výřez mají jen vnitřní boky, takže
  sokl zůstává v jednom kuse.

Výřez je i v seznamu dílců („výřez pro sokl 16 × 100“), v řezu a ve 3D. Když sokl zatáčí kolem boku, celý bok se
zkrátí a stojí nad ním. Po smazání společného soklu se boky vrátí. Volba se ukáže, jen když některý krajní bok jde na
podlahu – na nožkách není potřeba.

## Kresba a výkaz

Půdorys ukáže lištu čárkovaně (střední podrobnost) a nožky kroužkem (jemná). Řez má nožku, klip a kótu rozsahu
nastavení. Výkaz *Dílce nábytku* vypíše lištu, nožky a klipy, souhrn sestavy délku lišty v běžných metrech.
Délka lišty s pokosem je její delší strana; poznámka říká, na které straně pokos je a zda jde o vnitřní nebo
vnější roh.
