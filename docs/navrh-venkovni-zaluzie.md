# Venkovní žaluzie u oken

Stav: **schváleno uživatelem 31. 12. 2026** (PR3012-1), programuje se po dávkách za `?flags=zaluzie`. Vychází z detailu uživatele a z listů výrobců. Obrázek je
schematický, míry v příkladech jsou vymyšlené.

![Kastlík za obkladem, podomítkový kastlík, půdorys a fasáda](navrh-venkovni-zaluzie.svg)

## Co říká praxe

- **Svazek** (výška vytažené žaluzie i s horním profilem) roste s výškou žaluzie a liší se podle lamely [1]:

  | Výška žaluzie | 1 500 | 1 700 | 2 000 | 2 700 | 3 000 |
  | --- | --- | --- | --- | --- | --- |
  | Z-90 | 205 | 215 | 235 | 275 | 290 |
  | C-80 | 215 | 230 | 250 | 295 | 315 |
  | Z-70 | 225 | 240 | 260 | 310 | 330 |

- **Kastlík** má uvnitř hloubku obvykle 130 mm, desky 15 mm a za sebou izolaci 30–60 mm [2]. Sedí před překladem a překlad neoslabuje.
  Izolace za ním kryje rám okna shora asi o 30 mm.
- **Provedení:** za obkladem, podomítkový (navíc čelní deska), přiznaný s krycím plechem. Vodicí lišta 20 × 21 mm je přiznaná, nebo
  zapuštěná v pouzdru 23 × 25 mm [1, 2].
- **Roleta** má čtvercovou schránku: 165 mm do výšky 2 620, 205 mm do 4 250 [3]. **Screen** (látková roleta) má box kolem 110 mm [4].
- **Archicad** má stínění jako záložku okna, se značkou v půdorysu na zaškrtnutí [5].

## Co bude nové

**Stínění je vlastnost okna**, u typu i u jednotlivého kusu. Nic se nekreslí ručně a okno, otvor ani překlad se nemění.

**Všem oknům na fasádě (čtyři kliknutí):** vyber jedno okno → *Vlastnosti › Stínění › Žaluzie* → *Použít na › okna této fasády (6)*. Okna se
předem zvýrazní. Fasáda = okna obvodových stěn stejného směru ve všech podlažích budovy. Na výběr je i *tento kus* a *celý typ*.

| Nastavíš ve Vlastnostech | Výchozí | Spočítá se samo |
| --- | --- | --- |
| Druh a lamela: Z-90, C-80, Z-70, roleta, screen | Z-90 | výška svazku podle výšky okna |
| Provedení: za obkladem, podomítkový, přiznaný | podle skladby stěny | co se vyřízne z izolace a mezery |
| Výška kastlíku | automaticky | svazek + 20 rezerva + 15 deska, nahoru na 10 |
| Vnitřní hloubka kastlíku | 130 | izolace za kastlíkem = zbytek do nosné stěny |
| Odsazení kastlíku od obkladu nebo omítky | 0 | poloha lamel a lišt v ose kastlíku |
| Čelní a horní deska | čelní jen pod omítkou, 15 | délka kastlíku = žaluzie + 2 × 15 |
| Izolace za kastlíkem | materiál stěny | šířka žaluzie podle nejužšího místa ostění |
| Obklad níž než kastlík | 0 | spodní hrana kastlíku = hrana zateplení nahoře |
| Vodicí lišty: přiznané, zapuštěné, lanko | přiznané | počet, délka a plocha do výpisu |
| Stažení 0–100 %, naklopení lamel | 0 %, 45° | kresba v řezu, na fasádě a ve 3D |
| Barva lamel, lišt a krycího plechu (RAL) | RAL 9006 | |
| Ovládání: motor, klika | motor | |

**Kresba:** v řezu kastlík, svazek a lišta. V půdorysu obrys kastlíku dvojčerchovaně (je nad rovinou řezu) se zkratkou VŽ a lišty
v řezu. V hrubé podrobnosti nic. Čáry jdou přes styl pohledu a dají se vypnout.
**Výpis oken** dostane sloupec Stínění. Nový **výpis stínění** má značku, druh, lamelu, šířku × výšku, plochu, kastlík, lišty, barvu,
ovládání a počet. **IFC:** `IfcShadingDevice`, žaluzie jako JALOUSIE.

## Příklady, co má vyjít

Okno 1 500 × 1 500, nosná stěna 300, izolace 160, mezera 40, obklad 20 i v ostění po stranách, zateplení přes rám 30, Z-90. Rám
je v líci nosné stěny.

1. **Za obkladem:** světlá výška 1 470. Svazek **215**, kastlík **250**. Vede od 30 pod nadpražím do 220 nad ním. Hloubka
   200 = 130 kastlík + **70 izolace**. Překlad výšky 250 zůstane celý.
   Rám osazený hlouběji na tom nic nemění, předsazený se vejde nejvýš 70 před nosnou stěnu.
2. **Šířka:** 1 500 − 2 × (30 + 20) = **1 400** žaluzie, kastlík **1 430**. Bez obkladu v ostění 1 440 a 1 470.
3. **Podomítkový:** zateplení 200 a omítka 5: 15 deska + 130 + **55 izolace** = 200. Výška je stejná, žaluzie 1 430, kastlík 1 460.
4. **Portál výšky 2 400:** svazek 275, kastlík **310**. S lamelou C-80 je kastlík 330, se Z-70 350.
5. **Okno zvýšené na 1 600:** svazek 225 a kastlík 260 se přepočítají samy.
6. **Fasáda:** 6 pravoúhlých oken ve dvou podlažích a jedno kulaté: žaluzii dostane 6, kulaté program vynechá a řekne to. Zpět je jeden krok.
7. **Pohled:** vytažená žaluzie není vidět, jen lišty. Stažená z 50 % zakryje horních 735 mm.
8. **Zděná stěna bez zateplení a obkladu:** kastlík nemá kam zajít, nabídne se přiznaný v ostění pod nadpražím. Rám 150 za lícem,
   omítka 15. Výška žaluzie 1 500 − 15 = 1 485 (omítka je jen nahoře), šířka 1 500 − 2 × 15 = 1 470. Svazek 205, kastlík 230 (bez
   horní desky), světlá výška okna klesne z 1 485 na **1 255**. Program to napíše předem.
9. **Výkaz:** izolace stěny u okna z příkladu 1 ubude o 1,43 × 0,25 × 0,09 = **0,032 m³**, plocha obkladu se nezmění.
10. **AI:** totéž jedním příkazem `window.setShading` (okna, typ nebo fasáda) se stejným výsledkem.

## Na co program upozorní

- Za kastlíkem zbývá izolace pod 30 mm (zateplení 160 pod omítkou: jen 15), nebo se kastlík nevejde vůbec (140: chybí 5).
- Ručně zadaná výška nestačí: kastlík 220 u příkladu 1, svazek vyčnívá o 10.
- Rám okna zasahuje do prostoru lamel, kastlík naráží na jiný otvor, balkon nebo střechu.
- Rozměr mimo výrobu [1]: šířka 600–6 000, výška do 4 000, klika do 8 m², motor do 24 m² (Z-70 do 18 m²).

## Rozhodl Code (změnitelné)

- Program nikdy neřeže nosnou stěnu ani překlad. Kde se kastlík nevejde, napíše to a nabídne přiznaný.
- Tabulka svazků je v knihovně jako data bez jména výrobce. Mezi řádky se bere nejbližší vyšší výška, ta zahrnuje i svazek.
- Výchozí stav je vytažená žaluzie, ať jsou na fasádě vidět okna.
- Zatím bez stínění: kulatá, oblouková a šikmá okna, střešní okna, okna v obloukové stěně a společný kastlík přes roh.
- Ovladač na stěnu se sám nevloží, značka stínění v elektru už je.

## Dopad

- **Formát souborů se zvýší o 1**, starší soubory se otevřou beze ztráty a bez žaluzií. Vydání 3 nový soubor neotevře, proto do pracovní
  verze až s vydáním 4.
- **Rozsah:** odhadem 1 200 řádků ve čtyřech dávkách: 1. výpočet, data a řez (za obkladem i pod omítkou), 2. půdorys, fasáda a 3D,
  3. Vlastnosti, použití na fasádu, AI, ukázka a nápověda, 4. výpis, IFC, upozornění, přiznaný kastlík, roleta a screen.
- **Riziko:** výřez kastlíku sahá do výpočtu ostění, na kterém stojí půdorys, řez, 3D i výkazy. Ověří se hned v první dávce; okna bez
  stínění se nesmí změnit ani o čáru.

## Zdroje a co se nepodařilo ověřit

[1] [Univers, katalog žaluzií, str. 4–8](https://www.stredokluky.cz/wp-content/uploads/2025/03/Katalog-venkovni-zaluzie-UNIVERS.pdf) ·
[2] [Isotra, purenitový box, str. 4–14](https://www.isotra.cz/s-doc/2/2799/638828138573800000/sesit_Purenitovy_box_CZ_14_5_2025.pdf) ·
[3] [Isotra, venkovní rolety, str. 8 (lamela M317, motor, hřídel 40)](https://www.isotra.cz/s-doc/2/201/638479058295000000/sesit_Venkovni_rolety_CZ.pdf) ·
[4] [Isotra, screen](https://www.isotra.cz/file/141720/prospekt_Screen_CZ.pdf) ·
[5] [Archicad, Sunshade Settings](https://help.graphisoft.com/AC/28/INT/_AC28_Help/151_DoorWindowCustomSettings/151_DoorWindowCustomSettings-27.htm)

- Katalog neříká, odkud výšku žaluzie měří. Bereme ji i s kastlíkem, takže svazek vyjde spíš o pár milimetrů vyšší.
- Rezerva 20 mm na držák a mez 30 mm izolace jsou odhad podle nabídky výrobců, ne norma. Tepelný most program nepočítá.
- Závazná značka žaluzie v půdorysu podle ČSN a chování Revitu se z veřejných zdrojů nepotvrdily. Zkratka VŽ je návrh.
- Jak větrat mezeru za obkladem nad kastlíkem, řeší detail projektanta; program mezeru u kastlíku jen ukončí.
