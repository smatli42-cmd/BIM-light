# Schodiště a AI – podklad E: Archicad ve dvou videích a doplňky návrhu

Podklad a **doplňky k rozhodnutí** k `docs/navrh-schodiste-ai-2.md` (2026-12-06, Claude Code, Fable 5.2). Nic se
neprogramuje. Zdroj: dvě česká výuková videa o nástroji Schodiště v Archicadu – přepisy a 22 snímků dodal uživatel.
Snímky se do repa neukládají (cizí video, veřejné repo). Odkazy **V1 / V2 mm:ss** = čas v prvním / druhém videu.
Kde je doplněk v rozporu s textem návrhu, platí až po odsouhlasení uživatelem.

## 1. Jak Archicad schodiště zadává

| Oblast | Co je vidět | Čas |
|---|---|---|
| Okno nastavení | strom 15 karet (konstrukce: rameno, mezipodesta; obložení; půdorys: schéma, značka řezu, výstupní čára, číslování, popis směru, popis; totéž pro půdorys stropu); jen první karta má přes 30 polí; autor: „stovky parametrů“ | V1 3:10 |
| Základní zadání | domovské podlaží + napojení nahoře s odsazením, šířka ramene, počet stupňů z nabídky přípustných, výška, délka stupně pevná (zámek) nebo přizpůsobivá, začít / končit podstupnicí nebo stupněm, 2V + D stále vidět | V1 5:45 |
| Referenční čára | vlevo / střed / vpravo + odsazení (klávesa C); určuje jen šířku, **stupně se měří na výstupní čáře** | V2 1:01–3:46 |
| Zalomení | pro celé schodiště: podesta / dva druhy kosých stupňů; „minimální odsazení podstupnice“ (65 mm) posune hranu ramene od rohu; okno „Volby typu zalomení“ po kliku do rohu čáry: dvě vzdálenosti stupně od podesty, „součet = 1 stupeň“, platí pro vybrané zalomení | V1 7:40, 11:19–13:32 |
| Pravidla | rozsahy: výška 150–200, délka 250–350, 2V + D 600–650, sklon 25–35°, šířka kosého stupně min. 130, odsazení výstupní čáry min. 300, délka podesty; délka stupně v oblouku „podél oblouku“ × „podél sečny“ | V1 8:22–10:15, V2 7:27 |
| Kreslení | kliky po referenční čáře; plovoucí paletka: rameno / podesta / kosé stupně; tabulka u kurzoru: vzdálenost, výška, délka a výška stupně, **„počet stupňů 9 / 18“**, 2V + D; zbytek schodiště šedě jako náhled | V1 10:38 |
| Tažení hotového | přizpůsobivá délka: stupně se natáhnou (302 místo 275); pevná: roste odsazení u podesty; volba „přesouvat stupně mezi rameny“ | V1 13:39–14:51 |
| Obrys konstrukce | skrytý výběr (klik na protější hranu nebo tabulátor) → zelený obrys jde táhnout, přidat bod, zaoblit; stupnice ho sledují; „Obnovit obrys“ | V1 15:06–17:41 |
| Úprava obložení | režim Upravit: stupnice a podstupnice po jedné; geometrii nelze změnit hromadně | V1 19:26–20:51 |
| Rozdělení ramene | dělicí rovina skáče po hranách stupňů; spodní část může mít jiný spodek (plný na podlahu) | V1 21:44 |
| Napojení podpory | pro spodek, rozdělení, podestu a vršek: svislé / vodorovné, rozměry dx, dy; dole blok skrz podlahu na desku (dx 450, dy 250), nahoře splynutí s deskou stejného materiálu; okolní vrstvy ručně operací s tělesy | V1 22:24–25:01, V2 21:15 |
| Půdorys | na kterých podlažích; pod značkou řezu viditelná část plně, nad ní „skrytá“ čerchovaně; značka řezu = čára se zlomem, výška napevno / podle roviny řezu / „na stupni č.“; jeden popis „18 × 172 × 275“ podél výstupní čáry | V1 25:08–28:36 |
| Ruční úprava symbolu | režim „Symbolicky“: posun a naklopení značky řezu, posun a otočení popisu (trefit středovou značku), posun výstupní čáry | V1 28:43–31:54 |
| Výstupní čára | poloha jde nastavit jen u kosých stupňů; změna z 333 na 600 mm změní všechny kosé stupně; ruční posun čáry v půdorysu geometrii nemění a čára pak neodpovídá výpočtu; na podestě jde vypnout jen ve dvou krocích | V2 3:53–12:51 |
| Popis po ramenech | **nejde** – ani popiskou, ani automatickým textem (vrací „8; 9“ místo 9 a 9); rada: každé rameno jako samostatné schodiště | V2 13:39–19:17 |
| Výstupní stupeň | „ukončit stupněm“ přidá v půdorysu hranu navíc, která se nedá vypnout; obcházka: ukončit podstupnicí a stupeň domodelovat napojením podpory | V2 19:25–22:52 |
| Omezení | čára se nesmí křížit a část schodiště nesmí ležet pod jinou – točité přes 360° se skládá z více schodišť | V1 33:55 |
| Otvor ve stropě | ručně: nová deska kreslená do vybrané desky | V1 1:17 |

## 2. Kde uživatel Archicadu bojuje (slovy autora)

- Schodiště neskončilo tam, kde autor čekal – příčinou bylo výchozí odsazení 65 mm na jiné kartě (V1 11:19).
- O úpravě obrysu konstrukce „dost dlouho nevěděl“; podestu protahoval úpravou obložení a v řezu pak chyběla
  konstrukce (V1 15:23, 20:59).
- Posun popisu: „když o tom nevíte, popisku vypnete a dopíšete ručně“ (V1 31:06).
- Stěna pod ramenem: dvě operace s tělesy a pak ruční zkracování stupnic a podstupnic po jedné (V1 17:41–20:51).
- „Dost často s nastavením schodišť bojujeme“ (V1 33:15).

## 3. Co přebíráme a čemu se vyhýbáme

**Přebíráme:** tabulku u kurzoru s počtem „9 / 18“ a šedý náhled zbytku; pevnou × přizpůsobivou délku stupně při
tažení; přesun stupňů mezi rameny; pravidla jako rozsahy se stále viditelným 2h + b; „obnovit výchozí“ u každé
ruční úpravy; polohu čáry vlevo / střed / vpravo u rychlého vytvoření stopy z čáry.

**Vyhýbáme se:** stromu karet; oknu zalomení (hrana ramene je konec zóny, táhne se myší); skrytým režimům
(obrys přes tabulátor, „Schematicky / Symbolicky“); ručním operacím s tělesy; nastavení symbolu u každého
schodiště; výchozím hodnotám, které tiše posunou geometrii.

## 4. Doplňky návrhu

| # | Doplněk | Část návrhu | Etapa |
|---|---|---|---|
| E1 | **Nástroj Stopa – náhled:** při tažení ramene šedě zbývající stupně (i přes stěnu) a u kurzoru „stupně 9 / 18 · b · h · 2h + b · délka“. | 2.3 | K1 |
| E2 | **Žádné skryté odsazení:** hrana ramene je přesně konec zóny; konec se chytá na celé stupně, líce stěn a hranu otvoru. Kontrola upozorní, když se hrany nástupního a výstupního ramene potkají v jednom bodě zrcadla (autor: „nemají se potkávat“), s opravou „posunout hranu o b“. Důvod (madlo, podhled) ověřit v ČSN 73 4130. | 2.1, 2.3 | K1 |
| E3 | **Tažení konce zóny:** b „přizpůsobit“ → stupně se natáhnou; b pevné → roste podesta. Úchop „přesunout stupeň do sousedního ramene“ = změna špendlíku počtu v zóně. | 2.4 | K1 |
| E4 | **Těleso jiné než stupně:** `body` a deska podesty mají přesah za okraj zóny zvlášť na každé straně (stěna pod ramenem, podesta do stěny). Kostra se nemění. Chybu Archicadu „upravené obložení, v řezu chybí konstrukce“ model nepřipouští – díly se vždy odvozují z kostry. | 2.7 | K2 |
| E5 | **Různá konstrukce v rameni** řeší rozsah dílu (`where.steps`); do knihovny skladeb příklad „první tři stupně plné na podlahu“. | 2.6, 2.7 | K2 |
| E6 | **Zakončení dole a nahoře** jako výslovné parametry `body` (a `stringer`): dole `foot` = žádné / svislý blok (délka dx, dolů „na nosnou desku“ z `stair.context` nebo číslem); nahoře `head` = do líce desky / vodorovný ozub (dx, dy1, dy2). **Vrstvy podlahy kolem bloku a výstupního stupně odečte jádro samo** (průřezové pravidlo, základ 7). Stejný materiál se v řezu spojí bez čáry – ověřit, zda `join-priority` pokrývá schodiště × desku. | 2.7 | K2, K5 |
| E7 | **Výstupní stupeň – přesný význam `division.top`:** `below` = poslední výška končí na hraně stropu, nejvyšší nášlap je podlaha (n výšek, n − 1 stupnic); `flush` = výstupní stupeň v úrovni podlahy je těleso schodiště (délka b, lze změnit), nášlap v čisté úrovni nebo pod nášlapnou vrstvou podlahy. **Kresba:** v půdorysu se výstupní stupeň nekreslí jako hrana navíc a šipka končí na hraně, kde se vystoupí na podlahu; v řezu je vidět; popis podle normy „+ h × b“. | 2.4, 5.1 | K1, K5 |
| E8 | **Výstupní čára:** (a) b v oblouku se měří **po tětivě** – pevné pravidlo jádra, ne volba (česká šablona Archicadu, shoda s průzkumem A); (b) poloha čáry je výpočtová veličina (`division.walkline`), AI ji mění jen jako ohlášenou opravu; (c) kresba čáry je vždy výpočtová čára – ruční posun ani tvarování se nezavádí; (d) na podestě se nekreslí, volba stylu „i přes podestu“; (e) v ohybu kosých stupňů je čára oblouk. | 2.4, 5.1 | K1 |
| E9 | **Počet výšek po ramenech:** výška patří ramenu, kterým se překonává; rameno s n výškami má n − 1 stupnic a n-tý nášlap je podesta nebo podlaha. Součet ramen = celkem (18 = 9 + 9). Test na případ, kde Archicad vrací „8; 9“. | 2.4 | K1 |
| E10 | **Popis:** výchozí po ramenech (norma); volba stylu „jeden za celé schodiště podél výstupní čáry“ (zvyk české šablony); v podlaží nad se popis nekreslí. | 5.1 | K1 |
| E11 | **Ruční posun značky zlomu a popisu** (zpřesňuje „nastavení značky patří stylu“): poloha zlomu výchozí podle roviny řezu pohledu, volitelně „na stupni č.“; u jednoho schodiště a podlaží jde zlom posunout a natočit (příčka v patře nad) a popis posunout a otočit. Ukládá se jako úprava anotace se zámkem (základ 16, 28) s „obnovit výchozí“. Příkaz registru; do sady AI až podle potřeby. | 5.2 | K5 |
| E12 | **Podlaží nad:** volba stylu „celé schodiště / jen od zlomu výš“. | 5.1 | K5 |
| E13 | **Stěna a schodiště:** vazba stěny „vršek pod schodiště“ (spodní líc tělesa) a „spodek na schodiště“ (horní líc hrubého tělesa, bez obkladu) – stejný princip jako stěna pod střechou (`wall-roof`). Bez operací s tělesy a bez ručního zkracování obkladu. | 2.5, 2.9 | K3 |
| E14 | **Křížení v půdorysu:** stopa jako řada zón ho nezakazuje (každý stupeň má svou výšku). Doplnit: podchodnou výšku schodiště nad sebou samým, kresbu překryvu (vyšší část nad rovinou řezu čerchovaně nebo skrytě) a výběr myší. Zkouška: vřetenové s otočením 450°. | 2.8 | K4 |
| E15 | **Změna výšky podlaží:** stopa se nemění, kontrola vydá nález s opravami; projekt má seznam „schodiště s nálezy“ (dotaz). | 2.1 | K1 |
| E16 | **Otvor ve stropě** zůstává automatický (`opening`, `follow`) – v Archicadu ruční práce. | 2.9 | – |

## 5. Pravidla: vyhláška č. 146/2024 Sb. (ověřeno 2026-12-06)

Autor videa cituje přílohu vyhlášky o požadavcích na výstavbu (délka stupně 275 / 300 mm, výstupní čára 400 mm).
Ověřeno v textu na zakonyprolidi.cz (neoficiální kopie; před zápisem do sady pravidel ověřit ve Sbírce zákonů):

- **Znění 1. 7. 2024 – 30. 6. 2026, příloha č. 4 „Schodiště a šikmá rampa“:** nejmenší šířka stupně hlavního
  a únikového schodiště 300 mm, v rodinném domě a stavbě pro rodinnou rekreaci lze 275 mm (bod 2). Zakřivené
  rameno šířky do 1,1 m: tato šířka stupně musí být dodržena 400 mm od **vnějšího** okraje; nad 1,1 m: 300 mm od
  **vnitřního** okraje nejméně 230 mm (evakuace více než 10 osob), jinak 180 mm (bod 3). Madlo na jedné straně
  do průchodné šířky 1,65 m, na obou nad 1,65 m a u točitých ramen nad 1,1 m (bod 7). Výška stupně, 2h + b,
  sklon, počet výšek, šířka ramene, podesty a podchodná výška **číslem uvedeny nejsou**; pojem výstupní čára ani
  způsob měření v oblouku text nemá.
- **Novela č. 97/2026 Sb., účinná od 1. 7. 2026,** zrušila § 31 odst. 2 a přílohu č. 4 nahradila jiným obsahem.
  Účinné znění rozměry schodišť nemá; zůstává jen: všechny stupně ramene hlavního schodiště mají stejnou výšku,
  v přímých ramenech i šířku (§ 31 odst. 3), a protiskluznost (příloha č. 5). Dokumentace zpracovaná před
  1. 7. 2026 se posuzuje podle staršího znění (čl. II novely).
- Podle zakonyprolidi.cz má být vyhláška k 1. 1. 2027 zrušena zákonem č. 215/2026 Sb.; ten nebyl přečten celý
  a v přečtené části o schodištích nic není. **Neověřeno.**

**Důsledek:** sady pravidel jsou data s platností od – do a s druhem stavby. Základ zůstává ČSN 73 4130
(průzkum A); „vyhláška 146/2024, znění do 30. 6. 2026“ je samostatná sada pro rozpracované projekty. Kterou sadu
projekt používá, je nastavení projektu, ne schodiště. Ostatní čísla z videa (sklon 25–35°, bezbariérově 28°,
41° u rodinného domu do výšky 3 m, kosý stupeň 130) jsou podle autora z ČSN 73 4130; 130 souhlasí s průzkumem A.

## 6. Otázky pro uživatele (k části 7 návrhu)

1. **Popis schodiště:** výchozí po ramenech podle normy, nebo jeden za celé schodiště jako v české šabloně
   Archicadu? (Druhá možnost zůstane jako volba stylu.)
2. **Výstupní stupeň:** který stav je u vás obvyklý u železobetonového a který u dřevěného schodiště (E7)?
3. **Hrany ramen u mezipodesty:** obvyklý odskok hran v rohu zrcadla – žádný, jeden stupeň, jiný?

K otázce 4 návrhu (čáry nad rovinou řezu): česká šablona Archicadu kreslí část nad řezem čerchovaně a zlom jednou
čarou se zalomením – shoduje se s ČSN 01 3420 z průzkumu A.

## 7. Co se ověřit nepodařilo

- Oficiální text vyhlášky ve Sbírce zákonů (PDF nešla přečíst) a zákon č. 215/2026 Sb. celý.
- Důvod pravidla „hrany ramen se v rohu nepotkávají“ a název stupně („jalový“ autor ve druhém videu opravuje
  na spodní stupeň) – ověřit v ČSN 73 4130 při přípravě K1.
- Chování Archicadu je popsané z videí (verze programu neuvedena), ne z vlastního vyzkoušení.
