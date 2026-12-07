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
- **Úzké řezy** (užší než třetina dlaždice, aspoň 50 mm) se ve výkresu ve výchozím stavu nezvýrazňují, jejich
  počet je v info boxu a v rozpisce. Přepínač **Úzké řezy** v záhlaví okna je vyplní světle červeně (jen pro
  kontrolu; barvu přepíše pravidlo grafiky nebo styl), příkaz `roomElevation.update` s `narrowCuts`.
- **Podrobnost** v záhlaví okna: hrubá = zóny, otvory a kóty; střední = + spárořez a počátek;
  jemná = + rozměry řezaných kusů. Styl, měřítko a název mění `roomElevation.update`.
- **Smazaná stěna:** výkres jedné stěny se smazáním stěny nesmaže (jako Revit). Nad kresbou se ukáže lišta
  „Stěna tohoto výkresu už místnost neohraničuje“ s volbami **Přesměrovat na stěnu…** (např. na stěnu nakreslenou
  znovu), **Celá místnost** a **Smazat výkres**. Pro AI: `roomElevation.list` → `faceMissing`,
  `roomElevation.update` s `wallId` + `side` (null = celá místnost).

Vyzkoušej na ukázce [výkres obkladu](ukazka:vykres-obkladu).

## Posun počátku spárořezu

**Počátek spárořezu** je bod, od kterého se kladou dlaždice (roh první celé dlaždice). Obkladač ho volí tak,
aby u okna, v koutě nebo na hraně obkladu nevyšly úzké řezy.

- **Křížek leží vždy přesně na křížení spár** (roh dlaždice v ose spáry) – ať je zarovnání od rohu, na
  střed nebo na osu. Kam ho přitáhneš, tam se potkají spáry.
- **Ve výkresu obkladu:** počátek každé plochy je bílý kroužek s křížkem (vidět v každé podrobnosti); po
  najetí myší napíše stavový řádek dole, co s ním jde dělat. Táhni ho, nebo klikni na **Posunout počátek**
  v liště výkresu a pak jedním klikem na bod stěny – myš se přichytí ke **rohu stěny**, podlaze a stropu,
  **ose a hranám okna či dveří** (i parapetu a nadpraží), **hraně zóny**, **hraně plochy** (dělicí čáry)
  a **středu stěny**; vodorovně a svisle
  zvlášť (např. osa okna × hrana obkladu). Během tažení ukáže čárkovaná vodítka a popisek, ke kterému bodu se
  počátek chytil a jak daleko je od rohu. **Alt** = bez přichytávání, Esc = konec.
- **V půdorysu (dlažba):** vyber místnost a táhni křížek počátku, nebo v info boxu › Spárořez › **Posunout
  počátek** a klikni do půdorysu – chytá se ke stejným bodům jako kreslení (rohy, středy, osy). U stěny
  stejné tlačítko otevře výkres obkladu a zapne volbu bodu.
- **Číselně:** info box › Spárořez › posun X / Y (od rohu nebo středu podle volby Zarovnání).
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
- **Výběr:** klik do pásu vybere zónu – info box místnosti › Povrchy › Zóna: typ, horní hrana, **Rozdělit**
  (v polovině, hranici pak dotáhni) a **Sloučit s horní** (`covering.splitZone`, `covering.removeZone`).
- **Štětec a přetažení:** v liště dole klikni na typ úpravy a klikej do pásů (Esc štětec vypne), nebo typ
  přetáhni na pás. Funguje i na dlažbu a strop ve druhé řadě.
- **Sjednotit:** info box › Povrchy › „N stěny mají vlastní zóny – Sjednotit“ vrátí všechny stěny k zónám
  místnosti (`covering.clearOverrides`).
- **Pro AI:** `covering.faceZones` ukáže zóny stěny a doporučené výšky hranic (celé řady, nadpraží,
  parapety, výšky jiných stěn); úpravy stejnými příkazy jako myš.

Typický postup: nastav obklad celé místnosti tažením hranice na celou řadu, pak s Ctrl obarvi stěnu se sprchou
obkladem až ke stropu a nakonec zkontroluj úzké řezy. Vyzkoušej na ukázce
[povrchy v pohledu na stěnu](ukazka:pohled-steny-edit).

## Svislé dělení a plochy na stěně

Každá stěna může mít **vlastní pruhy** (lišta výkresu › Úpravy: **Stěna**, nebo Ctrl při úpravě) – na jedné
stěně tři pruhy, na druhé dva. Navíc jde stěnu dělit **svisle** a kreslit na ni **plochy**: obdélník s vlastní
úpravou a vlastním spárořezem, který leží přes pruhy (kout sprchy do stropu jen v části délky, čtverec mozaiky
uprostřed obkladu, obklad jen za umyvadlem).

- **Svislé dělení:** v liště výkresu **Svislé dělení** a klik na místo dělení – vznikne plocha od něj
  k bližšímu rohu na celou výšku. Typ je zatím stejný jako pruh pod kurzorem (vybraný typ v liště = štětec
  ho dá rovnou).
- **Plocha:** v liště **Plocha** a táhni obdélník. Obojí se přichytí na roh, střed stěny, osu a hrany okna,
  parapet, nadpraží, hrany pruhů a jiných ploch (čárkovaně s popiskem a rozměrem), **Alt** volně, **Esc** konec.
- **Úpravy:** klik do plochy ji vybere – info box › Povrchy ukáže typ, svislé hrany (mm od začátku stěny,
  „od začátku / od konce“ = ke kterému rohu je hrana vázaná), výšky (horní 0 = do stropu) a **Smazat plochu**
  (nebo **Delete**). Hrany jdou táhnout myší, štětec plochu obarví, každá úprava je jeden krok Zpět.
- **Spárořez plochy** má vlastní počátek (křížek v ploše), posouvá se stejně jako u stěny.
- **Při změně stěny** drží plocha vzdálenost od svého rohu: kout sprchy zůstane v koutě i po prodloužení stěny.
- Plochy se počítají ve výkazech ploch i dlaždic, v rozpisce, ve 3D a na výkresu mají kótované hrany.
- Pro AI: `covering.addRegion` (u0–u1 po líci, v0–v1, typeId), `covering.updateRegion`,
  `covering.removeRegion`, plochy v dotazu `covering.faceZones › regions`, počátek `covering.setOrigin`
  s `region`.

Vyzkoušej na ukázce [dělení stěny](ukazka:deleni-steny): stěna A tři pruhy, stěna B dva pruhy a kout sprchy
s mozaikou do stropu, stěna C čtverec mozaiky uprostřed s počátkem ve středu.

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
  plocha na stěně – každou zarovnáš zvlášť a ostatní se nehnou. Číselný posun v info boxu platí pro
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
   odstraň úzké řezy (nebo v info boxu › Spárořez posun X / Y); pro kontrolu zapni v záhlaví Úzké řezy.
3. Otevři 3D (Shift+F4) a zkontroluj, jak spáry navazují na okna a dveře; tlačítkem Spáry je vypneš pro
   čistý obraz.

Vyzkoušej na ukázce [spárořez ve 3D](ukazka:sparorez-3d) (otevři s `&3d`).
