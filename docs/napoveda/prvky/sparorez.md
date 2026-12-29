---
id: sparorez
nazev: Spárořez obkladů a dlažeb (půdorys, výkres obkladu, 3D)
oddil: Prvky stavby
poradi: 31
---

# Spárořez obkladů a dlažeb

**Spárořez** je rozvržení dlaždic a spár na ploše – podlaha, stěna, ostění. Počítá se z typu úpravy povrchu
(formát dlaždice, šířka a barva spáry, zarovnání) a z tvaru místnosti; nic se nekreslí ručně. Posuneš příčku
nebo okno a spáry se přepočítají v půdorysu, rozvinutém pohledu i ve 3D.

## Výkres obkladu (rozvinutý pohled)

**Výkres obkladu** (rozvinutý pohled místnosti) ukazuje každou stěnu místnosti zevnitř, jak ji vidí obkladač:
zóny (sokl, obklad, malba), spárořez, okna a dveře, kóty výšek zón, otvorů a délek stěn a pod tím rozpisku
úprav. Stěny jsou označené A, B, C… – A je stěna, na kterou se díváš
k severu (nahoru v půdorysu), další jsou vpravo po směru hodin. U celé místnosti je ve druhé řadě i dlažba
(má-li formát dlaždic) a vždy strop (pohled nahoru zrcadlově = v orientaci půdorysu), i když je jen
vymalovaný – rozpiska pak dává m² barvy. **Nika** se kreslí dnem na svém místě ve stěně; její boky, nadpraží
a parapet ve výkresu vidět nejsou, ale jejich plocha je v rozpisce (i ve výkazu a ve 3D). Vyzkoušej na ukázce
[nika a strop](ukazka:nika-strop). Nic se neukládá
jako kresba: posuneš okno a výkres se přepočítá.

- **Založit:** info box místnosti › Povrchy › **Výkres obkladu** (celá místnost), u vybraného líce stěny
  **Pohled na stěnu**; příkaz `roomElevation.create`. Výchozí měřítko 1:25.
- **Otevřít:** Obsah › Projekt › Výkresy obkladu; výkres se otevře v okně jako řez (záložka okna).
- **Počátek spárořezu:** táhni bílý kroužek s křížkem – řezy se přepočítají už během tažení, po puštění je to
  jeden příkaz `covering.setOrigin` (stejný jako tažení v půdorysu) a jeden krok Zpět. Podrobně níže
  › Posun počátku spárořezu.
- **Úzké řezy** (užší než třetina dlaždice, aspoň 50 mm, u malých dlaždic nejvýš polovina) se ve výkresu ve výchozím stavu nezvýrazňují, jejich
  počet je v info boxu a v rozpisce. Přepínač **Úzké řezy** v záhlaví okna je vyplní světle červeně (jen pro
  kontrolu; barvu přepíše pravidlo grafiky nebo styl), příkaz `roomElevation.update` s `narrowCuts`.
- **Podrobnost** v záhlaví okna: hrubá = zóny, otvory a kóty; střední = + spárořez a počátek;
  jemná = + rozměry řezaných kusů. Styl, měřítko a název mění `roomElevation.update`.
- **Smazaná stěna:** výkres jedné stěny se smazáním stěny nesmaže (jako Revit). Nad kresbou se ukáže lišta
  „Stěna tohoto výkresu už místnost neohraničuje“ s volbami **Přesměrovat na stěnu…** (např. na stěnu nakreslenou
  znovu), **Celá místnost** a **Smazat výkres**. Pro AI: `roomElevation.list` → `faceMissing`,
  `roomElevation.update` s `wallId` + `side` (null = celá místnost).

Vyzkoušej na ukázce [výkres obkladu](ukazka:vykres-obkladu).

### Orientační půdorys a rozmístění výřezů

Vlevo od pohledů je **orientační půdorys** místnosti: jen stěny šedou výplní, u každého líce písmeno stejné
jako nadpis pohledu (u příčky obě strany i čelo) a uprostřed razítko místnosti. Podle něj snadno najdeš, kterou
stěnu pohled ukazuje. Barvu výplně mění styl nebo pravidlo grafiky (kategorie 2D kresba).

Každý pohled, podlaha, strop, legenda i půdorys je **výřez**, který jde přesunout myší (jako pohled na listu
v Revitu nebo Archicadu): najeď na nadpis nebo kóty pohledu – ukáže se čárkovaný rámeček – a táhni; legendu
a půdorys chytíš kdekoli. Klik do stěny dál vybírá zóny a díly. Posun je jeden krok Zpět a uloží se s projektem.
**Rozmístit znovu automaticky** v záhlaví okna vrátí výchozí rozmístění.

Vyzkoušej na ukázce [orientační půdorys a výřezy](ukazka:obklad-vyrezy).

### Výběr pohledů a víc výkresů jedné místnosti

Chceš-li na výkrese jen některé pohledy, **odeber** ostatní: klikni na nadpis pohledu (nebo do legendy či
půdorysu) – výřez se orámuje a otevře se nabídka **Odebrat z výkresu**; stejně funguje klávesa Delete.
Z modelu se nic nemaže, výkres si jen pamatuje skryté pohledy (jako smazání pohledu ze značky v Revitu).
Další pohledy se posunou na uvolněné místo, písmena zůstanou (B chybí, C je dál C), v orientačním půdorysu
písmeno skrytého pohledu zmizí a **legenda počítá jen viditelné pohledy**. Poslední pohled odebrat nejde –
celý výkres smaže Obsah › Delete.

V záhlaví okna **Skryté pohledy (N)** otevře nabídku: vrátí pohled jednotlivě, nebo **Vrátit všechny**. Každá
změna je jeden krok Zpět. Pro AI: `roomElevation.update` s `hidden` (celý seznam klíčů výřezů, `[]` = vše) a
`roomElevation.list` › `hidden`.

Potřebuješ víc samostatných výkresů téže místnosti (např. zvlášť stěny se sprchou a zvlášť zbytek)? Info box
místnosti › Povrchy › **+ Nový výkres obkladu** založí vždy nový úplný výkres; dostane rozlišený název
(„… (2)“) a v Obsahu jsou vidět oba. **Výkres obkladu** dál otevře první výkres místnosti.

Vyzkoušej na ukázce [výběr pohledů](ukazka:vyber-pohledu).

## Posun počátku spárořezu

**Počátek spárořezu** je bod, od kterého se kladou dlaždice (roh první celé dlaždice). Obkladač ho volí tak,
aby u okna, v koutě nebo na hraně obkladu nevyšly úzké řezy.

- **Křížek leží vždy přesně na křížení spár** (roh dlaždice v ose spáry) – ať je zarovnání od rohu, na
  střed nebo na osu. Kam ho přitáhneš, tam se potkají spáry.
- **Ve výkresu obkladu:** počátek každé plochy je bílý kroužek s křížkem (vidět v každé podrobnosti); po
  najetí myší napíše stavový řádek dole, co s ním jde dělat. Táhni ho, nebo klikni na **Posunout počátek**
  v pravém panelu výkresu (nebo vlevo na nástroj Počátek spárořezu, klávesa O) a pak jedním klikem na bod stěny – myš se přichytí ke **rohu stěny**, podlaze a stropu,
  **ose a hranám okna či dveří** (i parapetu a nadpraží), **hraně zóny**, **hraně plochy** (dělicí čáry)
  a **středu stěny**; vodorovně a svisle
  zvlášť (např. osa okna × hrana obkladu). Během tažení ukáže čárkovaná vodítka a popisek, ke kterému bodu se
  počátek chytil a jak daleko je od rohu. **Alt** = bez přichytávání, Esc = konec.
- **V půdorysu (dlažba):** vyber místnost a táhni křížek počátku, nebo v info boxu › Spárořez › **Posunout
  počátek** a klikni do půdorysu – chytá se ke stejným bodům jako kreslení (rohy, středy, osy). U stěny
  je stejné tlačítko v okně výkresu obkladu, v panelu výběru vpravo › **Spárořez stěny**.
- **Číselně:** posun X / Y (od rohu nebo středu podle volby Zarovnání) – u podlahy v info boxu › Spárořez, u stěny,
  zóny a plochy v panelu výběru výkresu obkladu › **Spárořez stěny**.
- Pro AI: dotaz `covering.originPoints` vrátí body k přichycení s popisky, příkaz `covering.setOrigin` bere
  posun (`offset`) nebo přímo bod (`at` = kam přijde křížení spár, v dotazu `cross`) – stejný výsledek
  jako klik myší.

Vyzkoušej na ukázce [počátek spárořezu](ukazka:pocatek-sparorezu): v koupelně je počátek stěny s oknem
v ose okna.

## Rozpiska úprav pod výkresem

**Rozpiska** (legenda materiálů) je tabulka pod výkresem: u každé úpravy v pohledu **číslo** a **čtvereček
vzorku** přesně jako na stěně – barva úpravy a zmenšený spárořez s vazbou a natočením typu (aby bylo poznat,
kde je která malba nebo dlažba) – a dál název, formát, spára, plocha v tomto pohledu a kusy dlaždic (celé,
řezané, úzké řezy; stejně jako výkaz dlaždic). Řádky jsou od sebe odsazené, text je na středu vzorku.

- V hrubé podrobnosti mají vzorky jen barvu (jako stěny), spárořez od střední podrobnosti.
- **Velikost čtverečku a mezera řádků** jsou mm na papíře (stejné v každém měřítku): příkaz
  `display.setPaperSizes` s `legendSwatch` (výchozí 8 mm) a `legendRowGap` (výchozí 2 mm).
- Pro AI: `roomElevation.list` → `legend` (značka, typ, formát, spára, m², kusy).

Vyzkoušej na ukázce [rozpiska obkladu](ukazka:rozpiska-obkladu).

## Ovládání okna výkresu obkladu

Všechno, co patří ke spárořezům a malbám, se ovládá **v okně výkresu** (jako panel nástrojů a vlastností
v Revitu / Archicadu); levý info box místnosti dál ukazuje všechny vlastnosti místnosti.

- **Nástroje vlevo v okně:** **Výběr**, **Dělit svisle**, **Dělit vodorovně**, **Dělit šikmo**, **Plocha** (obdélník), **Počátek** spárořezu, **Štětec**
  (typ úpravy). Vždy běží právě jeden; nahoře uprostřed **štítek** ukáže, který (u Výběru štítek není).
- **Výběr je výchozí.** Po jedné akci (čára, obdélník, nový počátek) se nástroj sám vrátí na Výběr; tlačítko
  se **zámkem** (klávesa **L**) nástroj podrží pro více akcí. **Esc** vždy vrátí Výběr. Štětec běží, dokud ho
  nevypneš.
- **Dělicí čára:** ve Výběru klik na čáru ji vybere – ve výkresu kóty k okrajům plochy, vpravo v panelu
  **poloha** číslem a **vazba** (od začátku / od konce líce, od podlahy / od stropu; změna vazby nechá čáru
  na místě), **Delete** ji smaže (sousední díly se sloučí, větší vyhraje). Tah čáru posune, **šipky** také:
  o 10 mm, se **Shift** o 100 mm, s **Ctrl** o 1000 mm.
- **Dočasné kóty:** vybraná čára ukáže vzdálenosti ke krajům plochy, jeden vybraný díl svou šířku, výšku
  a odstupy. **Klik na číslo** ho otevře k přepsání a **Enter** posune dělicí čáru na té straně. Číslo, které
  ohraničuje jen kraj plochy nebo zóna, je pouhý údaj.
- **Číslo během tahu:** táhni počátek spárořezu, dělicí čáru, hranici zóny nebo výřez, napiš třeba `250`
  a **Enter** – posune se přesně o 250 mm ve směru tahu. **Backspace** maže číslici, **Esc** tah zruší, myš
  můžeš mezitím pustit. **Shift** drží počátek, šikmou čáru a výřez vodorovně nebo svisle.
- **Panel výběru vpravo** ukáže, co je vybrané: dělicí čáru, díl (typ, m², Rozdělit, Sloučit), zónu, stěnu
  (vlastní zóny, počátek spárořezu) a štětec; bez výběru zóny místnosti.
- Klávesy nástrojů jsou v tabulce kláves (kontext Výkres obkladu).

Vyzkoušej na ukázce [ovládání výkresu obkladu](ukazka:ovladani-vykresu-obkladu).

## Úpravy povrchů přímo ve výkresu

Ve výkresu obkladu jde povrchy stěn rovnou měnit – obklad nebo malba se na jednotlivých stěnách často liší
(sprcha do stropu, za umyvadlem do 1,5 m, jinde malba). **Zóna** je vodorovný pás jedné úpravy (sokl, obklad,
malba) od podlahy do své horní hrany.

- **Rozsah:** úpravy výchozí mění **celou místnost** (všechny stěny bez vlastních zón). Jen jednu stěnu
  změníš s **Ctrl** nebo přepínačem **Stěna** v liště dole; stěna pak dostane vlastní zóny (v okně hvězdička
  u označení). Stěna, která vlastní zóny už má, se upravuje vždy ve svých.
- **Výška obkladu:** táhni vodorovnou hranici zóny. Přichytí se k horní hraně celé řady dlaždic, k parapetu,
  nadpraží a k výškám jiných stěn (popisek u kurzoru); Alt = volně po 1 mm, přichycení vypne i „Přichytit“
  v liště. Po puštění je to jeden příkaz `covering.setZone` a jeden krok Zpět.
- **Výběr:** klik do pásu vybere zónu – panel výběru vpravo v okně › Zóna: typ, horní hrana, **Vodorovně**
  (rozdělí v polovině, hranici pak dotáhni) a **Sloučit s horní** (`covering.splitZone`, `covering.removeZone`).
- **Štětec a přetažení:** v panelu výběru vpravo (Štětec) klikni na typ úpravy a klikej do pásů (Esc štětec vypne), nebo typ
  přetáhni na pás. Funguje i na dlažbu a strop ve druhé řadě.
- **Sjednotit:** info box › Povrchy › „N stěny mají vlastní zóny – Sjednotit“ vrátí všechny stěny k zónám
  místnosti (`covering.clearOverrides`).
- **Pro AI:** `covering.faceZones` ukáže zóny stěny a doporučené výšky hranic (celé řady, nadpraží,
  parapety, výšky jiných stěn); úpravy stejnými příkazy jako myš.

Typický postup: nastav obklad celé místnosti tažením hranice na celou řadu, pak s Ctrl obarvi stěnu se sprchou
obkladem až ke stropu a nakonec zkontroluj úzké řezy. Vyzkoušej na ukázce
[povrchy v pohledu na stěnu](ukazka:pohled-steny-edit).

## Dělení ploch

Každá stěna může mít **vlastní pruhy** (lišta výkresu › Úpravy: **Stěna**, nebo Ctrl při úpravě) – na jedné
stěně tři pruhy, na druhé dva. Navíc jde plochu stěny **dělit na díly** jako v Revitu (Split Face) nebo
Archicadu: čáry svisle a vodorovně, mřížka n × m, sousední díly sloučit do libovolného tvaru (L, U). Každý díl
má vlastní úpravu a vlastní spárořez (kout sprchy do stropu, čtverec mozaiky v obkladu, listela, obklad jen
za umyvadlem).

- **Přiblížení** – kolečko myši, prostřední tlačítko posouvá, **Home** nebo **Z** ukáže celý výkres.
- **Dělit** – tři nástroje vlevo v okně, každý s vlastní ikonou: **Dělit svisle** (klávesa **X**), **Dělit
  vodorovně** (**Shift+X**) a **Dělit šikmo** (**Alt+X**). Klik do dílu nebo pásu zóny – čára přes díl pod
  kurzorem. **Mezerník** přepne na další směr (zvýrazní se ikona), **Shift** = čára přes celou plochu. Náhled ukáže vzdálenosti
  od okrajů dílu; čára se přichytí na roh, střed, osu a hrany okna, parapet, nadpraží, hrany zón a dílů
  (**Alt** volně). Po kliku se vrátí Výběr (zámek **L** nástroj podrží), **Esc** = Výběr.
  Místo kliku jde napsat **vzdálenost od levého / spodního okraje dílu** a **Enter**.
- **Plocha:** nástroj **Plocha** a táhni obdélník – díl s typem zóny, ve které leží (čtverec uprostřed
  stěny); jiný typ mu dáš v panelu nebo štětcem. Přesný
  rozměr: během tahu napiš šířku, **Tab**, výšku a **Enter**.
- **Výběr:** klik do dílu ho vybere, **Shift+klik** přidá další. Panel výběru vpravo v okně ukáže typ, m² a tlačítka
  **Rozdělit: Svisle · Vodorovně · Šikmo · n × m**, **Sloučit** (jen díly se společnou hranou – roh nestačí) a
  **Zrušit dělení dílu** (nebo **Delete**). Totéž nabídne **pravé tlačítko** na dílu.
- U vybrané zóny (klik do pásu) je **Vodorovně** (dřívější Rozdělit zónu v celé místnosti) a nově **Díly:
  Svisle / 2 × 2** jen na této stěně.
- **Dělicí čára** jde táhnout myší (kurzor ↔ / ↕), přichytí se stejně; štětec díl obarví. Každá úprava je
  jeden krok Zpět.
- **Spárořez dílu** má vlastní počátek (křížek v dílu); sloučený díl tvaru L má jeden spárořez přes celé L.
- **Při změně stěny** drží čáry vzdálenost od svého rohu (od začátku / konce líce, od podlahy / stropu):
  kout sprchy zůstane v koutě i po prodloužení stěny, posun okna díly nerozbije.
- **Štítek** nahoře ve výkresu ukáže, který Dělit běží, a pod ním krátkou nápovědu ke směru.
- **Šikmá čára** (zkosení podkroví, schodiště): ikona **Dělit šikmo** (nebo v panelu dílu Rozdělit › **Šikmo**).
  Klik = první bod, druhý klik = čára, kterou program protáhne k hranám dílu (Shift = přes celou plochu).
  Po prvním bodu stačí napsat délku, **Tab** přepne na úhel, **Enter** potvrdí, **Backspace** maže číslo,
  **Esc** čáru zruší; úhel se drží po 15°. Jde jen na rovné stěně – na oblouku je Dělit šikmo neaktivní a bublina řekne proč.
  Klik na šikmou čáru ji vybere – vpravo její dva body číslem, **Delete** ji smaže, tah ji posune celou.
- **Čára vázaná na okno:** u vybrané svislé čáry zvol vpravo vazbu **od levého / pravého ostění** nebo
  **od osy otvoru** (u vodorovné od parapetu / nadpraží) – čára zůstane na místě a od té chvíle jde s oknem
  (širší okno, posun okna).
- **Do spáry:** při dělení se bod přichytí i ke spáře dlaždice (popisek „spára“), ať čára nevede přes dlaždici.
- Díly se počítají ve výkazech ploch i dlaždic, v rozpisce, ve 3D a na výkresu mají kótované hrany.
- **Podlaha a strop** (pás sprchy, pás podhledu u okna): stejné dělení, plocha `floor` / `ceiling`. Svislá
  čára se měří od levého / pravého okraje obálky podlahy, vodorovná od spodního / horního; strop se počítá
  při pohledu zespodu jako ve výkresu obkladu (spodní okraj = severní stěna). Díl se ořízne obrysem místnosti
  (tvar L), má vlastní typ a spárořez; v půdorysu je hranice dílu tenkou čarou.
- **Podlaha myší:** v půdorysu vyber místnost (razítko) a v info boxu
  › Povrchy › **Dělit podlahu** zvol **Svisle**, **Vodorovně** nebo **Šikmo** – ovládání je stejné jako ve
  výkresu: klik do dílu = čára přes díl, **Shift** přes celou podlahu, **mezerník** přepne směr, přichytí se na
  spáry dlažby, rohy místnosti (i vnitřní roh L), hrany dílů a stěny. Klik do dílu podlahy ve vybrané
  místnosti ho vybere (info box ukáže Díl plochy – typ, m², Rozdělit, Sloučit, Zrušit dělení), **Shift+klik**
  přidá další, klik na dělicí čáru ji vybere, **Delete** smaže čáru nebo zruší dělení (místnost zůstane).
  Ve **výkresu obkladu** jde stejně vybrat, obarvit štětcem a dělit díl podlahy i **stropu** (strop jen tady –
  v půdorysu není vidět, jako výkres podhledů). Vyzkoušej na ukázce [dělení podlahy](ukazka:deleni-podlahy).
- Pro AI: `covering.divide` (dir, d + from nebo bod at, cíl part / cell / zone, extent surface),
  `covering.divideGrid`, `covering.mergeParts`, `covering.setPart`, `covering.unmergePart`,
  `covering.moveDivider`, `covering.removeDivider`; co kde je, ukáže dotaz `covering.division` (díly, buňky,
  sousedé, m²). Obdélník dál `covering.addRegion`; počátek `covering.setOrigin` s `region` = id dílu.

Vyzkoušej na ukázce [dělení ploch](ukazka:deleni-ploch): stěna A rozdělená 2 × 2, tři pole sloučená do L
s obkladem a čtvrté mozaika, stěna B listela v koutě; starší ukázka [dělení stěny](ukazka:deleni-steny).

## Ostění a spáry přes roh

- **Ostění** okna, dveří a niky má stejný obklad jako zóna stěny a jeho spárořez **navazuje na stěnu**:
  řady boků pokračují ze stěny, sloupce nadpraží a parapetu pokračují ze řady nad / pod otvorem a u hrany
  ostění je vždy celá hrana dlaždice (řez jde k rámu). Ostění se kladou na střih a rovně (bez natočení).
  Posuneš počátek stěny a ostění se posune s ní.
- **Navázat spáry přes roh** (info box místnosti › Povrchy › Spárořez, příkaz `covering.setTileWrap`): spáry
  pokračují ze stěny na stěnu, jako by se stěny rozvinuly do pásu. Pás začíná na nejdelší stěně a postupuje
  oběma směry po obvodu; nenavazující roh vyjde naproti ní. Posun počátku kterékoli stěny posune celý pás.
  Bez volby má každá stěna vlastní zarovnání (symetrické řezy u rohů).
- **Každá oddělená část má svůj křížek** (bez spár přes roh): sokl, obklad nad ním, kus soklu za dveřmi,
  plocha na stěně – každou zarovnáš zvlášť a ostatní se nehnou. Číselný posun v panelu výkresu obkladu platí pro
  vybranou zónu nebo plochu. Pro AI: `covering.originPoints` vrátí každou část s `part` a `bounds`,
  `covering.setOrigin` s `part` (nebo `at` do části); bez `part` posune celou stěnu. Vyzkoušej na ukázce
  [křížek spárořezu](ukazka:krizek-sparorezu).

## Spáry ve 3D

Ve 3D okně jsou spáry čarami přímo na povrchu obkladu a dlažby (kousek před plochou, aby neblikaly).
Barva a viditelnost jdou přes grafiku pohledu – barva spáry je u typu úpravy, pravidlo nebo skrytá vrstva
povrchů ji přepíše stejně jako v půdorysu.

- **Zapnout / vypnout:** lišta 3D okna › tlačítko **Spáry** (dlaždice na vazbu), příkaz `view3d.setTileJoints`.
  Volba patří 3D pohledu; bez ní se řídí stylem pohledu jako půdorys (Projekt ano, Studie ne).
- **Režimy:** spáry jsou v režimu Materiály, Bílý model a Skryté hrany. V Čárovém by prosvítaly stěnami
  a Skica má vlastní kreslené hrany, proto tam nejsou.
- **Ořez a Řez** ve 3D ořízne spáry stejně jako povrchy.

## Typický postup

1. Místnosti přiřaď obklad a dlažbu (info box místnosti › Povrchy).
2. Otevři Výkres obkladu a posunem počátku (tažení nebo Posunout počátek › klik na osu okna či roh)
   odstraň úzké řezy (nebo číselně posunem X / Y); pro kontrolu zapni v záhlaví Úzké řezy.
3. Otevři 3D (Shift+F4) a zkontroluj, jak spáry navazují na okna a dveře; tlačítkem Spáry je vypneš pro
   čistý obraz.

Vyzkoušej na ukázce [spárořez ve 3D](ukazka:sparorez-3d) (otevři s `&3d`).
