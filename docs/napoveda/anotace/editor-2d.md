---
id: editor-2d
nazev: Editor 2D a symboly (bloky)
oddil: Anotace a pohledy
poradi: 22
nastroje: [blockFromSelection]
skupiny: []
---
**Editor 2D** je okno přes celou pracovní plochu, ve kterém kreslíš **symboly** – 2D bloky s **bodem
vložení** (umyvadlo, šipka severu, značka). Kreslí se stejnými nástroji jako [2D kresba](napoveda:kresba-2d)
v půdorysu a na výkrese, včetně [úprav](napoveda:upravy-2d) (Zaoblit, Odsadit…).
Zkus [scénu Editoru 2D](ukazka:ed2).

## Jak na to

- **Otevřít:** panel vpravo › **Knihovna** › **Symboly 2D** › **Nakreslit nový ▾** › **Symbol**; hotový symbol upravíš
  dvojklikem nebo tužkou na jeho řádku.
- **Kresli tak, jak to bude na výkrese:** v info boxu vybereš **tloušťku v mm** (náhled vedle) a **barvu**
  z palety. Tak čára vypadá v Editoru 2D, v půdorysu i na výkrese. Styl pohledu ji smí přepsat (pravidlo
  „vše šedě“) a grafika řekne proč. **Podle stylu** (na konci seznamu) = tloušťka z kategorie Kresba 2D.
- **Bod vložení** ⊕: klik (přichytí se na konce a středy), nebo na příkazovém řádku `B` Enter a `x;y`
  Enter. Je to i úchop „bod vložení“ – **kóta od bodu vložení** k rohu se dá přepsat (dvojklik na číslo)
  a roh se posune.
- **Příkazový řádek** pod plátnem: napiš zkratku jako v AutoCADu a Enter (nebo mezerník) – `L` čára,
  `PL` řetězová čára, `C` kružnice, `REC` obdélník, `H` šrafa, `T` text, `O` odsadit, `F` zaoblit,
  `CHA` zkosit, `BR` rozdělit, `J` spojit, `X` rozložit, `RO` otočit, `SC` měřítko, `S` protáhnout,
  `AR` pole, `MA` kopírovat vlastnosti, `DI` měřit, `E` smazat, `U` zpět, `Z` celé. Prázdný Enter
  zopakuje poslední příkaz. Volby nástroje (např. **B** bodem) jsou ve výzvě a dají se kliknout.
- **F-klávesy:** F3 úchop objektů (body čar), F7 zobrazení rastru, F8 ortho, F9 krok rastru (kurzor po uzlech
  rastru), F10 polární úhly, F11 vodítka – platí i v půdorysu (tam jsou v nabídce
  **Přichytávání ▾**, v Editoru 2D ve stavové liště). Rastr kurzor
  přitahuje jen s F9.
- **Zvýraznění pod kurzorem:** čára pod kurzorem se zvýrazní, ještě než klikneš – je vidět, co se vybere.
  Tlačítka jsou i ve spodní liště okna spolu se **Skutečnou tloušťkou čar** (vypnutá = vlasové čáry).
- **Zoom** kolečkem od celku 8 m kresby až po detail 1 mm, prostřední tlačítko posouvá, Home = celé.
- **Hotovo** uloží úpravy jedním krokem Zpět, **Zahodit** vrátí symbol do stavu při otevření okna.

## Typický postup

1. Knihovna › Symboly 2D › Nakreslit nový ▾ › Symbol, nakresli obrys umyvadla obdélníkem, mísu kružnicí.
2. `B` Enter, klikni střed zadní hrany – tam bude symbol sedět u stěny.
3. V půdorysu nakreslenou recepci vyber › info box › **Vytvořit blok z výběru** › klikni bod vložení:
   vznikne symbol v Knihovně › Symboly 2D, kresba v půdorysu zůstane (symbol vložíš nástrojem
   [Značka 2D](napoveda:znacky)).

## Hladiny a Vlastnosti

Okno je uspořádané jako AutoCAD (ukázka `?ukazka=ed2b`, Knihovna › Symboly 2D › Sloup):

- **Vlevo paleta** se skupinami Kreslit, Šrafy, Blok, Upravit, Text, Kóta; skupinu sbalíš klikem na název.
- **Hladiny** vpravo nahoře = skupiny anotací (stejné jako ve stromu vrstev). Každá může mít **tloušťku,
  barvu a typ čáry**; prázdné = podle stylu. **●** nastaví aktuální hladinu – nová kresba se nakreslí na ni.
  Oko skryje hladinu jen v okně, zámek ji zamkne (kresbu nejde vybrat). Dvojklik na název přejmenuje,
  **+ Nová** přidá hladinu.
- **Vlastnosti**: Barva, Hladina, Typ čáry, Tloušťka čáry. Výchozí je **Dle hladiny** – čára převezme, co má
  hladina, a změna hladiny ji překreslí všude (Editor 2D, půdorys, řez, výkres). Vlastní hodnota má přednost.
  Bez výběru se nastavuje nová kresba.
- **Typ čáry** a **tloušťka** se vybírají ze seznamu s **náhledem v každé položce**: základní typy podle
  ISO 128 (plná 01, čárkovaná 02, čerchovaná 04, dvojčerchovaná 05, tečkovaná 07) a pod nimi odsazené
  varianty (krátká, drobná, dlouhá, řídká…).
- Dole stavová lišta: F3 úchop, F7 rastr, F8 ortho, F9 krok, F10 polární, F11 vodítka, Tloušťky čar.

## Profily (průřezy lišt, vlysů a tyčí)

Profil je průřez z knihovny projektu – vlys rámových dvířek, lišta, šatní tyč, později hrany desek. Najdeš ho
v panelu vpravo › **Knihovna › Symboly 2D** (řádky s druhem *profil*; klik rozbalí míry a akce). Ukázka `?ukazka=ed5`.

- **Nakreslit nový ▾** – **Profil** prázdný (nakreslíš ho), nebo ze šablony: Vlys 70 × 20 s drážkou, ovál tyče, kruh,
  trubka, jekly, plochá ocel. Ovál, trubka a jekl jsou **parametrické** – mění se čísly v knihovně;
  **Kreslit v Editoru 2D** je převede na kreslené.
- **Dvojklik** na profil otevře okno Editoru 2D přes celou plochu se všemi nástroji, hladinami, kótami
  a F-klávesami – i velký profil (recepční pult 2 400 × 900) je celý a čitelný.
- Obrys kresli čarami, oblouky, křivkou nebo kružnicí; **kružnice uvnitř = otvor**. Čáry se spojí samy
  (konce do 0,1 mm). Pomocné čáry, texty, kóty a šrafy se do obrysu nepočítají.
- **Kóty v profilu jsou řídicí**: délka, poloměr, průměr, úhel i kóta k bodu vložení. Přepiš číslo (dvojklik
  na kótu nebo `DV`) a tvar se změní – délková kóta **protáhne** stranu za středem kóty (drážka jde s hranou),
  bod vložení stojí; poloměr zaoblení zůstane tečný.
- Panel **Profil** vpravo ukazuje kontrolu: **✓ Uzavřený obrys 60 × 20 mm**, nebo hlášku s místem
  („Obrys není uzavřený – mezera 0,5 mm u [0; 0]“) a červený kroužek na plátně.
- **Hotovo** profil použije (tyče a dílce dostanou nový tvar). S chybou okno zůstane otevřené;
  **Zavřít bez použití** uloží kresbu a profil nechá v předchozím tvaru.
- U šatní tyče (editor skříně › tyč) vyber **Profil** z knihovny; **Upravit profil…** ho otevře v Editoru 2D.
  Používaný profil smazat nejde.

<!-- generuje: prikazy Profily -->

## Příkazy

<!-- generuje: prikazy Editor 2D -->
