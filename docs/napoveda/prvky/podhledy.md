---
id: podhledy
nazev: Podhledy
oddil: Prvky stavby
poradi: 34
nastroje: [ceiling, beamBox]
skupiny: [Podhledy]
---
**Podhled** je snížený strop zavěšený pod nosnou deskou: deska (sádrokarton, kazety, lamely) na roštu z profilů. V BIM-light
patří k místnosti. Vyplní její obrys, jde s jejími stěnami a místnost podle něj zná svou světlou výšku.

Nejčastěji potřebuješ jednu z těchhle dvou věcí. Obě si vyzkoušej v [bytě před podhledem](ukazka:podhledy).

## Rovný podhled v místnosti

1. V paletě klikni na **Podhled**.
2. Zadej jednu z výšek: **Světlá výška** (od čisté podlahy), nebo **Pod stropem** (snížení pod nosnou deskou).
   Druhá se dopočítá.
3. Klikni do místnosti. Podhled vyplní její obrys a jde s jejími stěnami. Jedno Zpět ho odebere.

Světlá výška jde zadat až 30 mm pod nejvyšší místo skutečné konstrukce nad podhledem: desky, střechy i vikýře.
Kryje-li strop jen část podhledu, platí vedle něj podlaží nad. Podhled
tak může být i výš než podlaží nad ním. Kde je konstrukce níž, podhled chybí a program napíše, kolik plochy to je, na
které straně a jak nízko tam konstrukce je. Zadaná výška se nemění.

Jinou **skladbu** desky vybereš obrázkem před kliknutím i potom. Klik do místnosti, která už podhled má, ho jen vybere.

## Ostrůvek s LED

Těleso zavěšené pod stropem, nad ním užší krček a na tělese dokola LED pásek, který svítí na strop.

1. V paletě klikni na **Podhled**.
2. V části **Jak má vypadat** klikni na *Ostrůvek s LED*. Pod obrázky je jeho řez s mírami: šířka, hloubka, poloměr rohu,
   výška tělesa, mezera nad ním a zapuštění krčku. Přepiš ty, které mají být jiné.
3. Klikni do místnosti. Obrys jde s kurzorem a chytá se na osu místnosti, na osu stolu a ke stěnám.

Ostrůvek visí přímo pod stropem. Má-li místnost podhled, zavěsí se na něj. Stejných šest čísel pak najdeš v panelu
v části **Míry ostrůvku**, kdykoli na ostrůvek klikneš; klik na kótu v obrázku skočí do jejího pole. Hotový je v ukázce
[ostrůvek s LED](ukazka:podhledy-ostruvek).

## Řada bodovek na přesné míry

Vyzkoušej ji v [prázdném pokoji](ukazka:podhledy-bodovky).

1. V paletě klikni na **Podhled** a do místnosti. Podhled, který už v ní je, se tím vybere.
2. Na kartě **Přidat** v části **Do podhledu** klikni na *Řada bodovek*.
3. Klikni do místnosti ke stěně, podél které má řada vést. Bodovky se rozdělí samy, náhled ukáže kolik jich bude.
4. V panelu je obrázek řady s kótami a pod ním čísla: **Kusů**, **Od stěny**, **Rozteč** a **Počet** řad. Přepiš, co chceš jinak,
   zbytek se dopočítá. Řada je vždy souměrná, oba kraje jsou stejné.

## Svítidla, výustka, dvířka a hlásič

Stejně se vkládá *Bodovka*, *Liniové* a *Závěsné svítidlo*, *Výustka*, *Revizní dvířka* a *Hlásič kouře*: obrázek a klik do
podhledu. Poloha se chytá po 50 mm a na osu úrovně, **Alt** přichycení vypne.

- **Výšku** si zařízení bere z úrovně, ve které leží. Změníš-li ji, jde s ní. Když podhled smažeš, zůstane pod stropem.
- **Poloha od stěn** má v panelu čtyři čísla, *Na osu úrovně* ho vystředí, *Celá řada* vybere kusy v řadě.
- **Otvor** v desce vznikne sám, je v řezu i ve 3D. Hlásič a závěsné svítidlo ho nemají. Plocha podhledu se nemění.
- **Elektro:** svítidlo a hlásič jsou na výkrese elektro tatáž věc. Co jsi vložil dřív v elektru, převezmeš tlačítkem *Převzít
  svítidla z elektra*, druhý kus nevznikne. Výustka a dvířka v elektru nejsou.
- **Výkres na list** je má v půdorysu, v legendě i po kusech ve výpisu.
- *Kontrola* ohlásí zařízení, které leží v kaslíku místo v podhledu.

## Kazety, lamely a akustická deska

Vyzkoušej je v [kanceláři s kazetami](ukazka:podhledy-kazety).

1. V paletě klikni na **Podhled** a do místnosti. V části **Skladba** vyber *Kazety*.
2. Hned pod skladbou je **Rastr kazet**. *Od středu* dá na obou stranách stejný kraj, nikdy užší než půl kazety. *Od rohu*
   začne celou kazetou vlevo nahoře a zbytek nechá na druhé straně. Pod obrázky je počet kazet, kolik jich je celých a kolik
   řezaných a jak široké jsou kraje.
3. Podhled s více výškami má rastr na stránce každé úrovně zvlášť.

- **Svítidlo** a další zařízení sedne na střed kazety, dlouhé na celé kazety, **Alt** ho nechá volně. Hotové kusy
  posune tlačítko *Na střed kazety*. Řada bodovek drží svoje přesné míry, na kazety ji dá totéž tlačítko.
- **Výpis** na listu i pro rozpočet má celé a řezané kazety po kusech. Výřez pro svítidlo se za řez nepočítá.
- **Dřevěné lamely** jsou v řezu, ve 3D a v IFC po jedné s mezerou, nad nimi je černá textilie.
- **Akustický děrovaný** má v pohledu a ve 3D kroužky. Jsou to značky, skutečné díry jsou menší a hustší.

## Podkroví

Vyzkoušej ho v [podkroví se třemi pokoji](ukazka:podhledy-podkrovi).

1. V paletě klikni na **Podhled** a do místnosti pod šikmou střechou.
2. V části **Kudy podhled vede** vyber obrázek. *Pod krokvemi* jde po šikminách až do hřebene, *S kleštinami* má uprostřed
   vodorovnou část a *S předstěnou* k tomu před nízké stěny postaví předstěnu.
3. V části **Míry** napiš výšku vodorovné části a odsazení předstěny. Sklon a kolínko (svislá část u nízké stěny) se berou ze
   střechy a stěn; když střechu změníš, podhled jde s ní.
4. **Zlomy** určují, jak je udělaný roh: *pružný roh*, *oblý*, nebo *stínová spára*. Ve výpisu mají délku v metrech.

- Předstěna je skutečná stěna. Dají se na ni zavěsit předměty a kreslit do ní otvory.
- Smazání podhledu smaže i předstěny, které postavil. Předstěna, kterou upravíš ručně nebo má okno či kótu, zůstane a program
  řekne proč. Předměty z předstěny přejdou na stěnu za ní.
- Rovný podhled se pod šikminu často celý nevejde. Program pak napíše, jak nízko je střecha.
- Plocha místnosti se započítává od výšky 1 300 mm **pod podhledem**, ne pod krokvemi. V řezu je hranice čárkovaně.
- Střešní okno má v šikmině otvor samo.
- Druhý klik na stisknutý obrázek podhled zase narovná.

## Popsat podhled slovy

Vyzkoušej to v [obýváku se stolem a linkou](ukazka:podhledy-slovy).

1. V paletě klikni na **Podhled**, vyber obrázek **Popsat slovy** a klikni do místnosti. U hotového podhledu je tentýž
   obrázek na kartě **Přidat**.
2. Napiš, co má podhled umět. Třeba: *Po obvodu pás 50 cm s LED světlem na strop, nad linkou níž, nad stolem ostrůvek, u oken
   kaslík na záclony.*
3. Klikni na **Navrhnout**. AI si přečte rozměry místnosti, okna, stoly a linku a podhled postaví ze stejných úrovní a hran,
   jaké kreslíš ty. V panelu se ukáže tabulka s výškami a rozměry.
4. **Nechat** návrh přijme, **Vrátit** ho odebere a text ti nechá k úpravě. Celý návrh je jeden krok Zpět.

- Program k tomu potřebuje tvůj klíč z [okna AI](napoveda:okno-ai). Bez klíče stránka nabídne **Zkopírovat zadání**: vlož ho
  AI, kterou máš připojenou přes *Soubor › Připojit AI* ([most k AI](napoveda:most-k-ai)).
- Když AI něčemu nerozumí, zeptá se pod tabulkou a podhled nezmění. Dopiš to do textu a klikni na *Navrhnout* znovu.
- Vlny a jiné prostorové tvary podhled zatím neumí.
- Pro AI: `ceiling.context` čte okolí, `ceiling.compose` zapíše celý podhled najednou, návod má téma `podhledy`.

## Další ukázky

Hotový stav s řezem je v ukázce [rovné podhledy](ukazka:podhledy-rovne), víc výšek v ukázce [úrovně](ukazka:podhledy-urovne).
Kaslíky se světlem a záclonami má ukázka [LED a záclonový kaslík](ukazka:podhledy-hrany), výkres stropu
[pohled na strop](ukazka:podhledy-strop).

## Kaslík na trám

Kaslík obloží trám, který visí pod podhledem: čelo, dno a čelo z jedné souvislé desky. Vyzkoušej
ho v ukázce [kaslík na trám](ukazka:kaslik).

1. V paletě klikni na **Podhled**, dalším klikem otevři nabídku a vyber **Kaslík na trám**. Pak klikni na trám. Hotovo, jedno
   Zpět ho odebere.
2. Dřevěný trám s ocelovými profily po stranách: **Shift**+klik na každý z nich a **Enter**. Kaslík je obejde společně.
   Totéž udělá *Obložit kaslíkem* v panelu vybraných trámů.
3. Kde trám v modelu není, klikni na začátek a konec osy. Šířku a hloubku zadáš v panelu.

- **Rozměr** se počítá z trámu, mezery (10 mm) a obložení a jde s ním. Šířku i dno můžeš přepsat; *Vrátit podle trámu* je zase
  spočítá.
- **Ocel jen na části trámu:** kaslík je širší jen tam, kde ocel je, a dno zůstane stejně vysoko. Nic se nenastavuje, stačí
  vybrat trám i ocel. Panel ukáže šířky po délce. Chceš-li jednu šířku, zadej ji číslem. Rozdíl pod 20 mm a zúžení kratší
  než 300 mm kaslík nedělá. Vyzkoušej v ukázce [kaslík s různou šířkou](ukazka:kaslik-sirka).
- **Šířka zvlášť u trámu a u oceli:** takový kaslík má v oddílu *Rozměr* pole pro každou část, třeba *Šířka u trámu*
  a *Šířka u oceli*. Přepiš jedno nebo obě; oba konce se samotným trámem mají společnou hodnotu. Zadaná šířka zůstane, i když
  ocel posuneš nebo zkrátíš. *Vrátit podle trámu* je u každé části. Je-li šířka menší, než trám potřebuje, panel i Kontrola to
  napíšou. Vyzkoušej v ukázce [kaslík dvou šířek](ukazka:kaslik-dve-sirky).
- **Skladba** je z podhledu vedle: sádrokarton a parozábrana. Nad trámem deska není.
- **V lomu rovného stropu a šikminy** má kaslík jen jedno čelo. Rovný strop se k němu protáhne a šikmina začne až od dna.
  Střecha se upraví jen zdola, krytina a fasáda zůstanou celé.
- **K čelu dojde** (*Čela a konce*) volíš u boku v šikmině, která od kaslíku stoupá: *rovný strop* se ke kaslíku protáhne, nebo
  *šikmina* pokračuje až k čelu a kaslík z ní vystoupí jen jako schod. Obojí je v ukázce
  [kaslík v šikmině](ukazka:kaslik-sikmina).
- **Vlevo a Vpravo** v panelu je při otevřeném řezu stejně jako v něm, jinak ve směru osy trámu. Strana, na jejímž poli máš
  myš, se na výkrese zvýrazní.
- **Příčky** kaslík nepřeruší, jeden vede přes víc místností.
- **Místnost** má stejnou plochu a pod kaslíkem nižší světlou výšku. Ve výpisu podhledů má kaslík vlastní řádek s délkou a
  plochou.
- **Skrýt kaslík** jde v jednom půdorysu přes *Skrýt v pohledu* (oddíl Zobrazení v panelu), všechny najednou vrstvou
  *Podhledy* v panelu Vrstvy.
- **Kontrola** upozorní na krokev nebo kleštinu, která zasahuje do kaslíku nebo pod rovný strop u něj, a napíše o kolik.

**Místo kaslíku složeného z desek:** smaž desky, ze kterých je složený, a otvor ve střeše, který kvůli němu vznikl. Rovný strop
nech končit tam, kde sám protne šikminu, a klikni kaslíkem na trám.

## Předlohy, karty Přidat a Nastavit, Dvě okna

**Předloha** je hotový podhled na jeden klik: *Rovný*, *Ostrůvek s LED*, *Pás s LED*, *Zvýšený střed*, *Nad linkou* a *Ostrůvek*. Vyber obrázek
v části **Jak má vypadat** a klikni do místnosti. Otevře se **pohled na strop** a pod ním řez podhledem.

Panel má dvě karty:

- **Přidat**: úrovně, tvary hran a ukončení u stěny. Klikni na obrázek tvaru a pak ve výkresu na čáru mezi výškami, nebo ke
  stěně. Další klik na obrázek nebo **Esc** to zruší. U otevřené úrovně platí tvar hned pro celou hranu dokola.
- **Nastavit**: výšky, míry, skladba a výměry toho, co máš vybrané.

Na stránce hrany je velký řez s kótami, mění se s mírami. **Uložit jako předlohu** na kartě *Nastavit* přidá podhled mezi
obrázky u nového podhledu. Předloha se uloží do prohlížeče i do projektu, takže ji
nese soubor i šablona. Předlohu *jen v prohlížeči* doplní do projektu tlačítko **Přidat předlohy z prohlížeče do
projektu**. Vybranou smaže *Smazat předlohu* všude, kde je. Pro AI: `ceilingPreset.save`, `ceilingPreset.list`,
`ceilingPreset.delete` a `ceiling.create` s `presetId`.

Tlačítko **Dvě okna** nad výkresem ukáže nahoře výkres a dole horní část řezu, druhý klik se vrátí k jednomu oknu. Když
podhledem žádný řez nevede, založí se. Dělítko mezi okny jde táhnout.

## Pohled na strop

S prvním podhledem na podlaží vznikne pohled **Podhledy** a název podlaží (v *Obsahu* mezi pohledy). Strop ukazuje ve stejné
orientaci jako půdorys. Tmavší plocha je níž, v rámečku je výška a při víc skladbách i jejich značka. Kreslí se čela, krčky
kaslíků, LED pásky, záclony, spáry kazet a lamel a kroužky děrované desky; nábytek v něm není.
Stěna, která k podhledu nesahá (třeba nízká předstěna za WC), má jen tenký obrys. Do úzké úrovně se rámeček nevejde a vynechá se.

V něm jeden klik do plochy otevře úroveň a klik na čáru hranu.

## Výkres na list

1. Otevři **pohled na strop** (*Obsah*, pohled *Podhledy*).
2. Vpravo nahoře klikni na **Výkres na list**. Otevře se hotový list A3 s razítkem: půdorys podhledů 1 : 50 s kótami, řez,
   detaily použitých kaslíků 1 : 10, legenda a výpis.
3. Vytiskni ho nebo ulož do PDF jako každý jiný list.

Druhý klik na tlačítko otevře tentýž list. Jedno Zpět ho celý odebere. Když se na A3 nevejde, program vezme větší papír,
teprve potom měřítko 1 : 100, a napíše to.

- **Změna podhledu** se na listu projeví hned: kóty, detaily, legenda i výpis. Kresba, kterou na listu posuneš, zůstane, kde je.
- **Kóta** jde vybrat, posunout i smazat v pohledu na strop. Smazaná se nevrátí. Přepsané číslo změní podhled.
- **Detail** má každý druh kaslíku, který je v podhledu použitý. V půdorysu ho značí kroužek s D1, D2.

Vyzkoušej to v ukázce [výkres na list](ukazka:podhledy-vykres).

## Výpis pro rozpočet

1. Vyber podhled a na kartě **Nastavit** klikni dole u výměr na **Otevřít výpis**.
2. Tabulka má plochy úrovní, čela a kaslíky v m² i v metrech, LED pásek, napojení na stěny a zařízení po kusech.
3. **Exportovat CSV** ji uloží do souboru, který otevře Excel.

- **Otvory** do 2 m² se od plochy neodečítají, větší ano. Mez změníš vpravo v poli *Neodečítat otvory do*.
- **Seskupit podle** *Místnost* rozdělí výpis po místnostech.
- **IFC** (*Soubor › Exportovat IFC*) má podhled v místnosti. Úrovně, čela a kaslíky jsou jeho části, svítidla, výustky, dvířka
  a hlásiče samostatné prvky.

Vyzkoušej to v ukázce [zařízení v podhledu](ukazka:podhledy-zarizeni).

## Vlastní obrys

Když podhled nemá být v celé místnosti, přepni **Kam** na **Vlastní obrys**: obdélník, natočený obdélník, obrys po bodech
nebo kružnice. Kreslí se tahem i dvěma kliky a chytá se jako jiné plochy. U obdélníku stačí kliknout první roh, napsat
šířku, **Tab**, hloubku a **Enter**. U obrysu po bodech
přepíná **M** úsečku a oblouk, **Backspace** vrátí bod, **Enter** obrys uzavře. Rohy hotového obrysu jde táhnout, obdélník
zůstane obdélníkem. Přesnou šířku, hloubku a odstupy od stěn má úroveň *Základní* na kartě *Nastavit*.

## Úrovně

Podhled má základní výšku a do ní vložené **úrovně** v jiné výšce. Svislá čela mezi nimi vzniknou sama, po posunu jdou
s úrovní a po smazání zmizí. Vyber podhled a na kartě **Přidat** v části **Úrovně** klikni na obrázek:

- **Pás po obvodu** vznikne hned, 500 mm široký a o 150 mm níž. V podhledu je nejvýš jeden.
- **Sníženina**, **Ostrůvek** a **Zvýšený střed**: kliknutím v půdorysu je položíš ve výchozí velikosti, tažením dáš
  vlastní rozměr. Rozměr jde i napsat: šířka, **Tab**, hloubka. Esc umístění zruší.
- **Vlastní obrys** se kreslí po bodech, **M** přepíná úsečku a oblouk, **Enter** obrys uzavře.

Klik do plochy vybraného podhledu úroveň otevře. Otevřená úroveň je podbarvená a jde:

- **táhnout myší**: chytá se ke stěně, na osu místnosti a na osu stolu, **Alt** přichycení vypne, **Shift** drží směr,
  číslo zadá vzdálenost,
- **posouvat šipkami** (Shift = 100 mm, Ctrl = 1 000 mm) a **zvětšit tahem za roh**,
- **nastavit čísly**: výška, šířka, hloubka a odstup od každé stěny. *Na osu místnosti* ji vystředí, *Podle stolu* ji dá
  přesně nad stůl. *Poloměr rohu* rohy zaoblí. Skladbu může mít jinou než zbytek podhledu.

**Delete** smaže jen otevřenou úroveň, **Esc** se vrátí na celý podhled. Když se úrovně překrývají, platí ta přidaná
později. Úroveň, která leží na stěně, jde při posunu stěny s ní.

## Hrany a kaslíky

**Čelo** je svislá plocha mezi dvěma výškami. Vznikne samo, ty měníš jen jeho tvar. **Kaslík** je kapsa, ve které je
schovaný LED pásek nebo kolejnice záclon.

1. Vyber podhled a klikni na čáru mezi dvěma výškami. U stěny klikni těsně k ní, do kaslíku kamkoli.
2. V panelu klikni na obrázek tvaru. Mezi výškami: *Rovné čelo*, *LED kaslík*, *Plovoucí hrana*, *LED v hraně*, *Šikmé*
   a *Oblé čelo*, *Dva schody*, *Vlastní profil*. U stěny: *Ke stěně*, *Stínová spára*, *Záclonový kaslík*,
   *Záclony a LED*, *LED u stěny*, *Štuková lišta*.
3. Uprav míry. Patří tvaru, takže se změní u všech hran, které ho mají. *Jiné míry jen tady* udělá kopii jen pro tuhle.
4. **Platí pro** určí, jestli se mění celá hranice, nebo jen úsek, na který jsi klikl. U stěny jen ona, nebo všechny.

Rohy se napojí samy na pokos. Koš nebo **Delete** vrátí hranu na rovné čelo, **Esc** zavře její nastavení. *Vlastní
profil* začíná vzorovou římsou, *Nakreslit v Editoru 2D* ji otevře k úpravě.

**Celá úroveň najednou:** u otevřené úrovně zvol tvar v části *Hrana dokola*. Míry jsou hned pod obrázky, na čáru ve výkresu
kvůli nim klikat nemusíš. *Pásek › Na polici* zavře kaslík nahoře a pásek na polici leží, tak je udělaný *Ostrůvek s LED*.

## Nastavit

- **Úrovně**: řádek otevře výšku, rozměry a skladbu úrovně. Koš u úrovně *Základní* smaže celý podhled.
- **Hrany** a **U stěny**: tvar a délka každého čela a ukončení u stěny. Řádek otevře jeho nastavení.
- **Rošt**: druh, závěs, rozteče a stupeň tmelení. Patří typu podhledu, změní se u všech podhledů téhož typu.
- **Drží se obrysu**: *Ano* znamená, že podhled jde s místností. *Ne* ho nechá na místě s vlastním obrysem.
- Pod tím je světlá výška, podíl plochy pod 2 500 mm, objem místnosti, výměra podhledu, čel a kaslíků a délka LED pásku.
- Podhled, který drží obrys místnosti, se vodorovně neposouvá. Program to napíše; nejdřív přepni *Drží se obrysu* na *Ne*.

Program upozorní, když je podhled moc nízko, níž než nadpraží okna, když se pod strop nevejde rošt
nebo když je nad LED páskem mezera menší než 100 mm a světlo by bylo jen úzký pruh.

## Světlá výška místnosti

Místnost pod nosnou deskou má výšku od podlahy ke spodnímu líci desky. S podhledem se počítá k podhledu: řídí se tím razítko
místnosti, objem, malba a obklad stěn i skříň s výškou „ke stropu“. Výška ke konstrukci zůstává v info boxu místnosti.
Pevně zadaná výška místnosti se deskou nemění. Když má místnost pod podhledy víc výšek, razítko píše rozsah („sv. v. 2 400–2 800“). V úzké místnosti je výška na
vlastním řádku pod plochou. Údaj v razítku se vypíná v *Nastavení zobrazení › Místnosti*.

## Kde je podhled vidět

V půdorysu má podhled čárkovaně hrany mezi výškami a okraj, který nejde podél stěny, krček kaslíku a oranžově LED pásek. V řezu jsou desky, čela, kaslíky, rošt se závěsy
a výška každé úrovně v rámečku, ve 3D desky a čela. Vybrat ho jde nástrojem Podhled, v řezu, ve 3D nebo z info boxu místnosti.

## Příkazy

<!-- generuje: prikazy Podhledy -->
