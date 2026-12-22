# BIM-light – Maketa: editor typů oken a dveří

**Stav: návrh ke schválení (2026-12-22).** Maketa:
[artifact](https://claude.ai/artifact/WSBSJTdbCH83w6RkUByUn6) – plátno s 26 obrázky: přehled dnes × A × B × C,
okna programu pro každou variantu (A 8, B 4, C 4), info panel (3), čtyři listy obrázkových voleb (světlý a
tmavý motiv), list přenosu na stěnu a trám a list pravidel. Jen průzkum a makety, žádný kód programu.
**Doporučení: varianta A – Náhled uprostřed.**

Zadání uživatele (2026-12-22): „Další je editor typů, kde by to chtělo udělat asi u všech prvků, hlavně ale
okna a dveře. Chci to přehledně a názorně, bude vidět, co se mění. Hezky to má zpracovaný Archicad.“ Z toho
pevně platí:

- velký náhled typu ve skutečném poměru stran: pohled, půdorys, svislý řez ostěním, 3D,
- při najetí na pole nebo při psaní je v náhledu vidět, čeho se pole týká (stejný jazyk jako
  [panel trámů](maketa-panel-tramu.md): modře prvek, šedě okolí, oranžově právě měněná míra),
- volby jako obrázky kreslené kódem, konstrukčně správně podle české praxe,
- seznam typů s náhledem, sekce podle toho, co se mění nejčastěji, vzácné věci sbalené se souhrnem,
- u typu použitého v projektu je vidět, kolik kusů se změní, a kopie typu je na jedno kliknutí,
- nic z dnešních funkcí nezmizí (oddíl 1), hlavní cesta je vždy levým tlačítkem.

Nastavení značek a popisek oken a dveří řeší jiný úkol; v návrhu je na ně jen odkaz.

## 1. Dnešní editor: co umí a kde to je v návrhu

Dnes: okno Editor typů (1 311 × 614 px na obrazovce 1366 × 768) se třemi sloupci – seznam typů bez obrázků,
malý náhled (pohled a půdorysná značka) a formulář s popiskem nad polem, 13 rozbalovacích skupin, při
rozbalení všeho 3 900 px. Druhé okno „Grafický editor“ se přepíná tlačítkem dole. Info panel má záložky
Instance (1 002 px) a Typ (1 831 px, celý formulář typu podruhé).

Sekce návrhu (okno 8, dveře 7, střešní okno 7): **1** Rozměry a tvar (u střešního okna Rozměr a kód) ·
**2** Členění a otevírání · **3** Rám a křídlo (u dveří Zárubeň, křídlo a práh) · **4** Osazení a ostění ·
**5** Parapety a zábradlí · **6** Překlad · **7** Kování · **8** Vlastnosti a výpis · střešní okno místo 4–6:
**M** Montáž ve střeše · **O** Ostění a obložení.

| Dnes (skupina: pole) | V návrhu | Pohled |
| --- | --- | --- |
| Hlavička: druh IFC a „instance v modelu: N“ | pruh pod názvem „N kusů v projektu – změna typu se projeví na všech“; počet i v seznamu typů; druh IFC v souhrnu sekce 8 | – |
| Duplikovat | tlačítko v hlavě typu; navíc „Upravit jen kopii…“ v pruhu | – |
| Vybrat instance | „Vybrat kusy“ v pruhu | – |
| Smazat typ | nabídka ⋯ v hlavě typu (u použitého typu šedě s důvodem) | – |
| Nový ze šablony (výběr v seznamu) | tlačítko „Nový ▾“ nad seznamem: dlaždice šablon s obrázkem (okna, dveře, střešní okna) | – |
| Typ a rozměry: Název typu, Značka | hlava typu nad náhledem (pořád vidět) | – |
| Šířka otvoru, Výška otvoru | sekce 1; kóty v náhledu jdou přepsat | pohled |
| Připojovací spára | sekce 1 | půdorys |
| Výchozí parapet | sekce 1 | řez |
| Členění a otevírání: popis | souhrn sekce 2 (text „2 díly se sloupkem: otvíravé L + otvíravě-sklopné P“) | pohled |
| Šířky křídel / sloupců (prázdné = zbytek) | sekce 2, Dělení; kóty křídel v náhledu | pohled |
| Spoj křídel sloupek / štulp, Šířka sloupku / příčky | sekce 2, Dělení | pohled |
| „Upravit graficky…“ a celý grafický editor | sekce 2 ve stejném okně: nástroje Výběr, Sloupek, Štulp, Příčka nad náhledem | pohled |
| – Vybrané pole: Otevírání | sekce 2: dvanáct dlaždic s obrázkem | pohled |
| – Závěsy (zevnitř), Výplň | sekce 2 pod dlaždicemi | pohled |
| – Rozdělit sloupkem / štulpem / příčkou | nástroje nad náhledem (klik do pole) | pohled |
| – Zrušit dělení, Zrušit členění, Převzít členění z jiného typu | tlačítka na konci sekce 2 | – |
| – tažení sloupku, velikosti polí | tažení v náhledu, kóty polí jdou přepsat | pohled |
| – Zvenku / Zevnitř, Pohled / 3D | přepínač nad náhledem, záložky náhledu | – |
| – Ctrl+Z / Ctrl+Y, Hotovo | platí v celém okně; Hotovo odpadá (jedno okno) | – |
| Tvar horní hrany: Druh | sekce 1: pět dlaždic (rovná, půlkruh, segment, šikmá, kruh) | pohled |
| Vzepětí, Vyšší strana | sekce 1, jen u tvaru, který je používá | pohled |
| Rám a křídlo: Šířka rámu, Šířka křídla | sekce 3 | pohled |
| Hloubka rámu | sekce 3 | půdorys |
| Barva rámu, Materiál rámu | sekce 3 | 3D |
| Křídlo a práh (dveře): Tloušťka křídla | sekce 3 | půdorys |
| Výška prahu | sekce 3 | řez |
| Osazení v tloušťce stěny: Osazení od | sekce 4: čtyři dlaždice (vnější líc, líc jádra, střed, vnitřní líc) | půdorys |
| Odsazení | sekce 4 | půdorys |
| Zateplení a rám: Přesah zateplení přes rám, Bezrámové | sekce 4 | půdorys |
| Ostění vně / uvnitř: Druh | sekce 4: tři dlaždice (rovné, zalomené, šikmé) pro každou stranu | půdorys |
| Ozub / rozšíření na stranu, Hloubka od líce | sekce 4, jen u zalomeného a šikmého | půdorys |
| vlevo, vpravo, nahoře | sekce 4, tři zaškrtávátka v řádku | půdorys |
| Parapet vnitřní: Zapnuto, Přesah přes líc, Tloušťka, Přesah do stran | sekce 5 | řez, půdorys |
| Parapet vnější: Zapnuto, Přesah přes líc, Přesah do stran | sekce 5 | řez, půdorys |
| Zábradlí – výška | sekce 5 | řez |
| Překlad: Překlad nad otvorem, Výška, Materiál | sekce 6 | řez |
| Uložení na stranu | sekce 6 | pohled |
| Kování: Klika / madlo (7), Rozeta / štít (3), Zámek (4) | sekce 7: dlaždice se značkou | pohled |
| Výška kliky (0 = střed), Počet závěsů | sekce 7 | pohled |
| Samozavírač, Mikroventilace, Dětská pojistka, Výrobek kování | sekce 7 | – |
| Střešní okno – montáž: Montáž standardní / zapuštěná | sekce M: dvě dlaždice s řezem | řez |
| Rám pod horním lícem latí (ryska) | sekce M | řez |
| Lemování (3), šířka lemování | sekce M: dlaždice + pole | řez, pohled |
| Sklon od / do | sekce M, jeden řádek se dvěma poli | řez |
| Ovládání madlo nahoře / klika dole | sekce M: dvě dlaždice | řez |
| Rozměrový kód | sekce 1 (Rozměr a kód): výběr kódu vyplní šířku a výšku | pohled |
| Výlez na střechu | sekce M | – |
| Vnitřní obložení: Materiál, Tloušťka | sekce O | řez |
| (v datech, dnes bez pole) ostění střešního okna nahoře / dole | sekce O: dlaždice vodorovně, svisle, kolmo ke střeše – **nově v rozhraní** | řez |
| Vlastnosti (Pset): Reference, Výrobek, Překlad, Zasklení, Uw, Požární odolnost, Bezpečnostní třída, Akustická třída, Poznámka | sekce 8, beze změny polí | – |
| Dvanáct druhů typů v hlavě okna | beze změny; při velikosti Velké devět a „Další ▾“ | – |
| Info panel – Instance: Typ | sekce „Tento kus“: výběr s miniaturou | – |
| „Otvor š × v (z typu) · L/P“ | hlava panelu a souhrn sekce | – |
| Parapet | „Tento kus“ | řez |
| Zateplení přes rám (jen tento kus) | „Tento kus“, prázdné pole ukazuje hodnotu z typu | půdorys |
| Levé ↔ pravé, Otvírání na druhou stranu | „Tento kus“: tři dlaždice (levé, pravé, obrátit); mezerník | pohled |
| Stav | „Tento kus“ | – |
| Označení, Přečíslovat okna, Popiska na výchozí místo | sekce „Označení“; vzhled značek řeší jiný úkol (odkaz Popisky…) | – |
| Upravit typ v editoru… | sekce „Typ“: Upravit typ… | – |
| Jen otvor (odebrat okno), Smazat | patička panelu | – |
| Info panel – záložka Typ (celý formulář) | **odpadá**: sekce „Typ“ má souhrn ke čtení, Upravit typ… a Kopie typu pro tento kus (k potvrzení, oddíl 8) | – |
| Nové okno: Typ (typy v projektu, šablony, střešní okna), Zrcadlit – mezerník, Upravit typ…, stav | panel „Nové okno“: výběr s miniaturou, parapet, stav, nápověda k mezerníku, sekce „Typ“ | – |
| Střešní okno – kus: Typ, Spodní hrana nad podlažím, Horní hrana / sklon, Při změně střechy drží…, Do pole mezi krokve, Smazat | „Tento kus“ a patička, beze změny polí | řez |

## 2. Průzkum: jak to mají jinde

Hledáno ve veřejné nápovědě; princip, ne kopie grafiky. AC = `help.graphisoft.com/AC/28/INT/_AC28_Help/`,
RVT = `help.autodesk.com/cloudhelp/`.

**Archicad (hlavní vzor).** Dialog okna a dveří má panely Preview and Positioning, Custom Settings, Floor
Plan and Section, Dimension Marker, Classification and Properties
([AC …ToolSettings-15](https://help.graphisoft.com/AC/28/INT/_AC28_Help/150_UserInterfaceToolSettings/150_UserInterfaceToolSettings-15.htm)).
Náhled se přepíná čtyřmi ikonami: půdorys, pohled, 3D, obrázek
([-11](https://help.graphisoft.com/AC/28/INT/_AC28_Help/150_UserInterfaceToolSettings/150_UserInterfaceToolSettings-11.htm)).
Custom Settings „has a graphical interface“: stránky ve stromu (Nominal Sizes, Shape, Opening Type, Wall
Opening, Reveal, Sill, Board, Threshold, Handle… asi 30), tři hlavní záložky Settings and Opening · Wall
Opening · Fixtures and Fittings; u rozměrů „numbered graphics help you identify the dimensions“
([DoorWindowCustomSettings-1](https://help.graphisoft.com/AC/28/INT/_AC28_Help/151_DoorWindowCustomSettings/151_DoorWindowCustomSettings-1.htm),
[-2](https://help.graphisoft.com/AC/28/INT/_AC28_Help/151_DoorWindowCustomSettings/151_DoorWindowCustomSettings-2.htm)).
Otevírání se volí nabídkou pro každou část, křídlo se vybírá nabídkou, ne klikem do obrázku
([-10](https://help.graphisoft.com/AC/28/INT/_AC28_Help/151_DoorWindowCustomSettings/151_DoorWindowCustomSettings-10.htm),
[-13](https://help.graphisoft.com/AC/28/INT/_AC28_Help/151_DoorWindowCustomSettings/151_DoorWindowCustomSettings-13.htm)).
Parapety, práh a obložky: zaškrtávátko a nabídka, ikona vede na podrobnou stránku
([-22](https://help.graphisoft.com/AC/28/INT/_AC28_Help/151_DoorWindowCustomSettings/151_DoorWindowCustomSettings-22.htm)).
Střešní okno (Skylight): kotvicí bod se volí klikem na bod v náhledu
([ToolSettings-20](https://help.graphisoft.com/AC/28/INT/_AC28_Help/150_UserInterfaceToolSettings/150_UserInterfaceToolSettings-20.htm)).
Odtud: stránky s okótovaným obrázkem (varianta B), přepínání pohledů náhledu a obrázkové volby.

**Revit.** Edit Type: „Changes to type properties apply to all instances of that type within the project“
([RVT 2022](https://help.autodesk.com/cloudhelp/2022/ENU/Revit-GetStarted/files/GUID-DDE96E38-6C64-4CE9-A15D-F6A47419DF18.htm));
Duplicate založí nový typ a přiřadí ho vybranému prvku
([RVT 2018](https://help.autodesk.com/cloudhelp/2018/ENU/Revit-GetStarted/files/GUID-2E3AA034-9A51-4A5C-B2A6-6ED83487BEBB.htm));
náhled v Type Properties se překreslí při změně
([RVT 2016](https://help.autodesk.com/cloudhelp/2016/ENU/Revit-GetStarted/files/GUID-119039A6-7720-43ED-975F-2B00009CE010.htm)).
Odtud: jasné oddělení typu a kusu, pruh „změní se N kusů“ a „Upravit jen kopii“.

**Jiné programy.** Allplan SmartPart: „Click a SmartPart element in the preview to select this element“ –
paleta ukáže jeho parametry ([Allplan](https://help.allplan.com/Allplan/2021-1/1033/Allplan/80509.htm)).
Vectorworks: dva náhledy (3D a půdorys), které se překreslují průběžně
([Vectorworks](https://app-help.vectorworks.net/2025/eng/VW2025_Guide/Windows/Window_settings.htm)).
GDL: pole s obrázkem pro každou hodnotu parametru
([GDL](https://gdl.graphisoft.com/reference-guide/the-user-interface-script/)). Odtud: opačný směr (klik na
díl v náhledu) a varianta C.

**Konfigurátory výrobců.** Fenster-Konfigurator: „die Maße direkt an der Skizze anklicken und ändern“
([Clean Invoice](https://www.clean-invoice.com/fenster-konfigurator)); Schüco: členění dlaždicemi s obrázkem
hned po rozměru ([Schüco](https://www.schueco.com/de-en/home-owners/configurator)); Slovaktual: kroky Model →
Konstrukce → Barva → Sklo → Kliky ([Slovaktual](https://konfigurator.slovaktual.cz/)); VELUX: mřížka velikostí
s kódem (MK06 = 780 × 1178) ([VELUX](https://www.velux.co.uk/products/sizes)). Odtud: přepis kóty v obrázku,
dlaždice šablon, rozměrový kód střešního okna.

**Stavební praxe (k obrázkům).**

- Zateplení se přetahuje přes rám, doporučeno nejméně 40 mm (program má výchozí 30); předsazená montáž =
  rám v rovině izolace ([estav – osazení oken](https://www.estav.cz/cz/13491.papir-snese-vsechno-jake-jsou-moznosti-pri-osazeni-oken-do-steny-a-jak-se-zakresli-do-vykresove-dokumentace-stavby),
  [estav – předsazená montáž](https://www.estav.cz/cz/12478.okno-montovane-mimo-zed-predsazena-montaz-oken-eliminuje-tepelne-mosty)).
- Připojovací spára 5–15 mm, tři vrstvy
  ([estav](https://www.estav.cz/cz/11745.menite-okna-pozor-si-dejte-na-pripojovaci-sparu-ma-zasadni-vliv-na-kvalitu-oken-a-dveri)).
- Vnější parapet ve spádu nejméně 3° s nosem 30–40 mm před fasádou, zasunutý pod rám; vnitřní deska pod rám
  ([estav – parapety](https://www.estav.cz/cz/13082.parapety-oken-jak-je-udelat-a-jakym-chybam-se-vyvarovat),
  [České stavby](https://www.ceskestavby.cz/clanky/okna-bez-parapetu-si-nelze-predstavit-20089.html)).
- Překlad KP 7: výška 238 mm, uložení 125 / 200 / 250 mm podle délky
  ([technický list](https://www.izomat.cz/out/media/TL_PTH_KP_7-ppn14.pdf)).
- Značka otevírání: hrot od osy otáčení, tedy ke klice; dovnitř tence čárkovaně (estav – osazení oken, výše).
  Levé / pravé dveře podle strany závěsů; sloupek pevný, štulp pohyblivý, poutec vodorovný
  ([terminologický slovník ČSN EN 12519](https://www.nlfnorm.cz/terminologicky-slovnik/133372)).
- Dveře: otvor pro obložkovou zárubeň 800 / 1970 je 900 × 2020, křídlo 40 mm, práh bezbariérově nejvýše
  20 mm, klika nejvýše 1 100 mm
  ([estav – stavební příprava](https://www.estav.cz/cz/14089.stavebni-priprava-dveri-kompletni-navod),
  [vyhláška 398/2009](https://www.dauc.cz/predpisy/4357/398-2009-sb)).
- Střešní okno: ryska na rámu, zapuštěná montáž o 40 mm níž; ostění dole svisle a nahoře vodorovně; sklon
  15–90° ([estav – montáž](https://www.estav.cz/cz/3582.montazni-postup-osazeni-stresniho-okna),
  [Fakro](https://www.fakro.sk/att/LOCAL/CZECH/FAKRO_Vseobecne-informace.pdf)).

**Nedoloženo.** Zda pole Archicadu leží přímo na obrázku detailu (nápověda říká jen „graphical interface“ a
„numbered graphics“); zvýraznění míry v náhledu při najetí na pole (v žádném programu – je to vlastní prvek
BIM-light převzatý z panelu trámů); konfigurátory Fakro, Internorm, Vekra, Sapeli (nešly otevřít); ČSN
74 3305 (výšky zábradlí), text ČSN 01 3420 ke značkám posuvného a kyvného křídla; rozměry ozubu u zalomeného
ostění; počet závěsů; výška dveřní kliky 1 050 mm.

## 3. Obrazový jazyk

Stejný jako u panelu trámů, aby program vypadal jednotně.

- **Modře** díly typu (rám, křídla, sklo, klika, parapety), **šedě** okolí (zdivo, zateplení, překlad,
  podlaha, krytina, krokve), **oranžově** jen právě měněná míra nebo díl.
- Čtyři pohledy téhož typu ve skutečném poměru: **pohled** (ve zdi, s překladem čárkovaně a značkami
  otevírání), **půdorys** (ostění, osazení v tloušťce stěny, zateplení přes rám, otevření), **svislý řez**
  (překlad, parapety, práh, zábradlí; u střešního okna řez po spádu s latěmi, krokví a ostěním), **3D**.
- Široký otvor a vysoký řez se přeruší vlnovkou, aby detail ostění zůstal velký; kóta nese skutečnou míru.
- Běžně jsou vidět jen hlavní kóty (šířka, výška, parapet, šířky křídel). Ostatní míry se ukážou až při
  najetí na své pole – obrázek není přeplněný.
- Dlaždice voleb jsou výřezy stejných kreseb (osazení a ostění = výřez půdorysu, parapety a překlad = výřez
  řezu, otevírání = malý pohled), takže dlaždice a náhled si odpovídají.

## 4. Tři návrhy

Společné: seznam typů s miniaturou, značkou, rozměrem a počtem kusů; hledání; filtr Vše / Okna / Střešní /
Dveře; „Nový ▾“ s dlaždicemi šablon; hlava typu (značka, název, Duplikovat, ⋯) a pod ní pruh s počtem kusů.

| | A – Náhled uprostřed | B – Stránky s obrázkem | C – Čtyři pohledy a hustý seznam |
| --- | --- | --- | --- |
| Rozložení | seznam · velký náhled · sekce se souhrnem | seznam · stránky · okótovaný detail · pole stránky | seznam · čtyři pohledy 2 × 2 · všechna pole pod sebou s hledáním |
| Co se mění, je vidět | najetí na pole přepne náhled na správný pohled a zvýrazní míru | všechny míry stránky jsou v obrázku pořád, modře | míra se zvýrazní ve všech pohledech, kde je vidět |
| Členění | ve stejném okně: nástroje nad náhledem | ve stejném okně, stránka Členění | druhé okno jako dnes |
| Náhled na 1366 × 768 | asi 612 × 478 px | asi 480 × 478 px (Velké: 400 px) | čtyři po asi 330 × 260 px |
| Výhody | stejné chování jako schválený panel trámů; náhled je vidět i při rolování polí; jedno okno; kostra jde použít pro ostatní prvky | nejblíž Archicadu; míry stránky bez najíždění; méně rolování | nic se nepřepíná; nejmenší změna proti dnešku |
| Slabiny | vidět je jen jeden pohled; otevřená sekce se na výšce 768 px roluje | čtyři sloupce jsou na 1366 px těsné, při velikosti Velké se názvy stránek zkracují a pruh s počtem kusů se nevejde celý | detaily ostění jsou malé; seznam polí má 2 500 px; dvě okna zůstávají |

### Doporučení: A – Náhled uprostřed

Plní zadání „bude vidět, co se mění“ nejpříměji a chová se stejně jako schválený panel trámů, takže se
uživatel učí jednu věc. Jako jediná dává velký náhled i na 1366 × 768 a při velikosti Velké. Z B přebírá
přepis kóty přímo v obrázku a dlaždice voleb, z C nic – čtyři malé pohledy detail ostění neunesou.

**Jedno okno místo dvou.** Typ a jeho členění se upravují ve stejném okně: sekce Členění a otevírání zapne
nad náhledem nástroje Výběr, Sloupek, Štulp, Příčka, klik na pole ho vybere a vpravo jsou jeho volby.
Důvod: dnešní dvě okna mají část polí dvakrát (rám, parapety, ostění) a uživatel mezi nimi přepíná.

## 5. Pravidla chování (k potvrzení)

1. **Najetí a psaní.** Najetí na řádek pole nebo kurzor v poli přepne náhled na pohled, kde je míra vidět
   (tabulka v oddílu 1), a zvýrazní ji oranžově; pod náhledem je jedna věta, co pole znamená. Po odjetí se
   náhled vrátí na záložku, kterou si uživatel vybral. Při psaní se obrázek překresluje hned.
2. **Opačný směr.** Najetí na kótu nebo díl v náhledu zvýrazní řádek pole. Klik na kótu ji přepíše na místě
   (Enter potvrdí, Esc vrátí); klik na díl (parapet, překlad, klika, ostění) otevře jeho sekci.
3. **Sekce.** Otevřená je vždy jedna; zavřená ukazuje souhrn hodnot („líc jádra · zateplení přes rám 30 ·
   ostění rovné / rovné“). Pořadí podle toho, co se mění nejčastěji; Vlastnosti a výpis poslední.
4. **Obrázkové volby.** Klik na dlaždici volbu nastaví. Pole, která volba nepoužívá, se neukazují (vzepětí
   jen u oblouku a šikmé hrany, míry ozubu jen u zalomeného a šikmého ostění).
5. **Členění.** Nástroje nad náhledem jen při otevřené sekci Členění. Klik do pole nástrojem Sloupek, Štulp
   nebo Příčka pole rozdělí; sloupek jde táhnout; prázdná šířka křídla znamená zbytek.
6. **Typ použitý vícekrát.** Pruh pod názvem je vidět pořád: „6 kusů v projektu – změna typu se projeví na
   všech.“ „Vybrat kusy“ označí kusy v modelu. „Upravit jen kopii…“ založí kopii s další volnou značkou a
   nabídne, zda ji rovnou přiřadit kusům vybraným v modelu. Nepoužitý typ má v seznamu „nepoužitý“.
7. **Nový typ.** „Nový ▾“ ukáže šablony jako obrázky; klik založí typ a otevře ho.
8. **Změny.** Každá změna je hned příkaz se Zpět (Ctrl+Z); okno nemá tlačítko Uložit.
9. **Info panel.** Nahoře náhled jako u trámů. Sekce „Tento kus“ má jen pole kusu (typ, parapet, levé /
   pravé, zateplení přes rám tohoto kusu, stav). Sekce „Typ“ je souhrn ke čtení s tlačítky Upravit typ… a
   Kopie typu pro tento kus. Pole typu jsou jen v Editoru typů.
10. **Vše levým tlačítkem**; pravé tlačítko nic nového neotvírá.

## 6. Kostra pro ostatní prvky

List „Táž kostra“ ukazuje stěnu (skladba) a trám (průřez) ve stejném okně; není to podrobný návrh.

- **Seznam typů:** miniatura kreslená stejnou funkcí jako náhled, značka, název, hlavní míra, počet kusů.
- **Hlava typu:** značka, název, Duplikovat, ⋯; pod ní pruh s počtem kusů a „Upravit jen kopii…“.
- **Náhled:** pohledy podle prvku (stěna: řez, půdorys, 3D; trám: průřez, v krovu, 3D).
- **Sekce se souhrnem,** nejvýš osm; u stěny Skladba, Referenční čára a jádro, Kresba, Tepelná technika,
  Vlastnosti; u trámu Průřez, Materiál a třída, Výchozí zakončení, Výchozí prvek krovu, Vlastnosti.
- **Pole → obrázek:** každý prvek má jednu tabulku „pole × klíč míry × pohled“; zvýraznění a přepínání
  pohledu dělá společný mechanismus.

## 7. Obrázky na plátně

| Řada | Obrázky |
| --- | --- |
| Přehled | dnešní editor (tři snímky) a tři návrhy s výhodami a slabinami |
| A (8) | okno – živé najíždění · najetí na Zateplení přes rám · členění, tmavý · dveře 1920 × 1080, najetí na práh · střešní okno, Velké, tmavý · nový ze šablony · typ použitý 6× a kopie, 1920 tmavý · přepis kóty v náhledu |
| B (4) | okno, Osazení a ostění · členění, tmavý · dveře 1920 · střešní okno, Velké, tmavý |
| C (4) | okno · dveře s najetím, tmavý · střešní okno 1920 · okno členění, Velké, tmavý |
| Info panel (3) | dnes × návrh (okno, dveře, střešní okno, nové okno) · v programu · vkládání, Velké, tmavý |
| Volby (4) | otevírání, tvar, dělení, šablony, osazení, ostění, zateplení · parapety, překlad, práh, kování, střešní okno, velké detaily; obojí světlý a tmavý |
| Přenos a pravidla (2) | stěna a trám ve stejné kostře · pravidla a míry |

V oknech programu (řady A, B, C a info panel) najetí na pole, záložky pohledů a rozbalení sekcí fungují
naživo. Ukázková data jsou vymyšlená.

## 8. Míry a barvy pro programátora

| Věc | Hodnota |
| --- | --- |
| Okno editoru | 94 % šířky; výška okna programu − 78 px (dnes asi 80 % výšky) |
| Seznam typů | 264 px (1920: 300, Velké: 224); řádek 44 px, miniatura 38 px |
| Sekce vpravo | 400 px (1920: 440, Velké: 366); řádek sekce 44 px, pole 31 px, popisek 150 px |
| Náhled | zbytek šířky; 1366 × 768 asi 612 × 478 px, 1920 × 1080 asi 1 040 × 790 px |
| Dlaždice volby | osazení 78 × 68 px, ostění 104 × 76 px, otevírání a tvar 46 × 52 px; popisek 1,1 rem |
| Info panel | náhled 279 × 168 px, záložky pohledů pod obrázkem |
| Čáry | okolí 0,9 px; díly typu 1,4 px; měněná kóta 1,7 px tučně; značka otevírání 0,9 px čárkovaně 3 / 2,2 |
| Barvy | díl `--accent` (výplň 5–20 % do `--paper`); okolí `--pic-line` #8b94a4 / #687386, výplň `--pic-wall` #e4e7ec / #2b313b; měněná míra `--hot` #c2410c / #fb923c, výplň `--hot-soft` #ffedd5 / #4a2a10 (světlý / tmavý) |
| Šrafy | zdivo šikmo 45°, zateplení šikmo opačně a řidší, železobeton tečky; jen z funkce grafiky |

Obrázky kreslí kód (SVG) z dat typu; žádné rastrové obrázky. Barvy jen z proměnných motivu.

## 9. Co je potřeba potvrdit

1. **Varianta A** (jinak B nebo C).
2. **Jedno okno:** členění se upravuje v editoru typů, samostatný grafický editor odpadá.
3. **Info panel bez záložky Typ:** pole typu jen v Editoru typů, v panelu souhrn a dvě tlačítka.
4. **Výška okna editoru** asi 90 % místo dnešních 80 %.
5. **Ostění střešního okna** (nahoře / dole: vodorovně, svisle, kolmo) nově jako pole – v datech už je.
6. **Výchozí přesah zateplení přes rám** nechat 30 mm, nebo zvednout na 40 mm podle doporučení z praxe.

## 10. Zdroj makety

Zdroj (skripty Node, které skládají obrazovky a kresby) je mimo repozitář ve složce poznámek sessions
`editor-typu-maketa/`: `geo.mjs`, `elev.mjs`, `plan.mjs`, `sec.mjs`, `axo.mjs`, `tiles.mjs` (kresby),
`ui.mjs`, `ui2.mjs`, `shell.mjs`, `sheets.mjs`, `boards.mjs` (obrazovky), `build.mjs` (sestavení),
`shot.cjs` (snímky a kontrola přetečení). Kontrola: 26 snímků ve světlém i tmavém motivu bez přetečení a
překryvů; živé najetí ověřeno v prohlížeči na místních náhledech.
