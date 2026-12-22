# BIM-light – Editor popisek prvků: průzkum a návrh

**Stav: návrh ke schválení (2026-12-22).** Jen dokument, žádný kód. Po schválení následuje maketa okna (kap. 5),
pak etapy (kap. 8). Stav kódu: `main` a5eb8352 a větev `nahledy/oznaceni-druhu` (stejné skříně = stejné označení).

## 0. Shrnutí

**Přání uživatele (2026-12-22):** „Libil by se mi editor popisek jednotlivych prvku (nabytek, okna, dvere atd),
protoze pravdepodobne se popiska nabytku bude menit tak by nebylo spatne mit editor popisek, na druhou stranu pokud
ti napisu at popisku predelas tak to take nebude problem.“

**Jak je to dnes.** Každá popiska je napsaná zvlášť v programu: okno má kroužek O01, dveře čáru se šířkou a výškou,
stěna kroužek S1, nábytek text s odkazovou čarou. Co obsahují a jak vypadají, se dá změnit jen zčásti a pokaždé
jinde. Popiska nábytku navíc umí jen jeden řádek a při posunu skříně zůstane stát na starém místě.

**Co navrhuji.** Vznikne **typ popisky**, stejně jako je dnes typ stěny nebo typ okna. Typ říká:

- **co v popisce stojí** – řádky složené z údajů prvku a pevného textu, třeba `A01` a pod tím `600 × 560`,
- **jak vypadá** – bez rámečku, rámeček, kroužek, elipsa nebo polička s čarou, písmo, pero, barva, odkazová čára.

Když typ změníš, změní se **všechny jeho popisky na všech výkresech**. Na jeden druh prvku může být typů víc
a vybírá se mezi nimi v informačním panelu.

**Jak se to bude ovládat.** Okno Editor typů dostane záložku **Popisky**: vlevo seznam typů, uprostřed velký náhled na
skutečném prvku z projektu, vpravo řádky a vzhled. Řádek se skládá ze štítků, do kterých se kliká. Nic se nekreslí
a žádný zápis se neučíš. Druhá cesta je věta pro AI: „u nábytku ukaž označení a pod ním šířku × hloubku“ je jeden
příkaz se stejným výsledkem a jedním krokem Zpět.

**Co se nezmění samo.** Dnešní vzhled popisek nábytku, oken, dveří a stěn bude uložený jako výchozí typy. Po zavedení
editoru vypadají výkresy stejně, hlídají to dnešní vzorové snímky. Popis skladby zůstane, jak je schválený.

**Údaje jsou tytéž jako ve výkazech.** Co jde dát do sloupce výpisu nábytku, jde dát do popisky, a naopak. Číslo
v popisce a ve výpisu se proto nemůže rozejít.

**Postup:** pět etap, dohromady s maketou asi 6,5–7 dní: jádro a nábytek, okno editoru, okna a dveře, stěny a přenos mezi
projekty, popiska jdoucí s prvkem a řezy. Další druhy (krov, střešní okna, elektro, místnosti) až na pokyn.

**Jedna otázka (kap. 10):** má mít nábytek na všech výkresech stejnou popisku, nebo smí být ve výkresu nábytku
podrobnější než v půdorysu stavby? Doporučuji, aby směla být jiná.

## 1. Soupis dneška

### 1.1 Popisky a značky prvků

| Popiska | Co ukazuje | Co jde nastavit a kde | Napevno v kódu | Posun a změna prvku | Řez, pohled |
|---|---|---|---|---|---|
| **Nábytek** – popiska 2D kresby s vazbou `link { elementId, fields }` (`furniture/label.ts`, `drafting/draw-text.ts`) | označení, název, rozměry, materiál, místnost; spojené pomlčkou do jednoho řádku | u každé popisky zvlášť: údaje, výška, písmo, tučně, kurzíva, barva, pero, zakončení; výchozí výška a písmo ve stylu | jeden řádek, oddělovač „ – “, pořadí údajů, text nad poličkou, velikost tečky a šipky, odsazení 5 mm | text živý; **hrot se skříní nejde** (ověřeno: skříň o 1 m vedle, hrot stojí); smazaný kus nechá poslední text | bez vazby: text se jen předvyplní z dílce a dál je pevný |
| **Okno** – kroužek O01 (`window/plan-tags.ts`) | označení instance | styl: zapnout / vypnout (`window.tag`); posun kroužku tažením | kroužek 3,2 × výška písma, 3 mm před lícem, čára až ke středu rámu | jde s oknem | není |
| **Dveře** – čára šířka / výška (tamtéž) | průchod mezi zárubní, výška otvoru | styl: zapnout / vypnout (`door.label`) | obsah, pořadí, poloha v ose otvoru, formát čísel | jde s dveřmi, posunout nejde | není |
| **Dveře** – kroužek D01 | označení instance | styl (`door.tag`, výchozí vypnuto), posun | jako okno | jde s dveřmi | není |
| **Střešní okno** (`roof-window/plan.ts`) | označení, kód rozměru, SH | styl (`roofWindow.label`) | tři řádky, předpona „SH“, poloha pod oknem | jde s oknem, posunout nejde | není |
| **Stěna** – kroužek S1 (`tag/`) | značka typu | vložit u stěny nebo všem; strana, poloha podél stěny | obsah, kroužek 2,5 × výška písma, prázdná = „?“ | jde se stěnou, zmizí s ní | není |
| **Krov** – číslo pozice a popis (`beam/tags.ts`) | pozice; „krokev 100/160“ | styl (`beam.tag`, `beam.label`) | obsah, kroužek 2,6 ×, poloha nad prvkem | jde s prvkem | ano, v příčné vazbě |
| **Místnost** – razítko (`room/stamp.ts`, `draw.ts`) | až 19 údajů v pořadí | styl: které údaje a pořadí; velikosti písma na papíře | předpony („sv. v.“, „O =“), jednotky, jeden údaj na řádek, tučné číslo, bez rámečku | plocha živá, poloha a lomená čára uložené u místnosti | není |
| **Elektro** (`electro/draw.ts`) | označení, výška při odlišnosti | styl: zapnout obojí; výška písma | formát „+1150“, poloha u značky | jde s přístrojem | není |
| **Zkratka spotřebiče** (`item/draw-view.ts`) | zkratka z typu | text u typu | poloha uprostřed, písmo | jde s předmětem | není |
| **Vpusti, spád střechy** (`flat-roof/draw.ts`) | název vpusti, sklon | – | vše | živé | není |
| **Schodiště** (`stair/plan-labels.ts`, `section-labels.ts`) | „9 × 166,7 × 296“, čísla stupňů | styl: u ramene / jednou / nic; čísla; posun a otočení | formát podle ČSN | živé | ano, podél sklonu |
| **Popis skladby** (`composition-tag/`) | číslo konstrukce a vrstvy | u každého popisu: číslo, název, tloušťky, číslování, pořadí, strana, zarovnání | tvar podle výkresu uživatele | živé, jde s prvkem | jen řez |
| **Dílec skříně** (`cabinet/board-label.ts`) | „nast. police – dub“ | – | tabulka textů podle role dílce | po vložení pevný text | jen řez a pohled |

Mimo tento návrh jsou kóty a výškové kóty (vlastní nastavení), značky řezů, značky 2D (`navrh-znacky-2d.md`),
volný text a razítko výkresu.

### 1.2 Co ze soupisu plyne

1. **Dva způsoby existence popisky.** Vložená (nábytek, stěna) je samostatná anotace. Generovaná (okno, dveře, krov,
   místnost) je součást kresby prvku a zapíná ji styl. Obojí je v praxi správně a zůstane. Společný má být obsah a vzhled.
2. **Čtyři různé seznamy údajů:** výkazy (`schedule/source-*.ts`), nábytek (`LABEL_FIELDS`), místnost
   (`ROOM_STAMP_FIELDS`) a pevné texty v kresbách.
3. **Kroužek je v kódu třikrát** s různým poměrem (3,2 / 2,5 / 2,6).
4. **Ve výkazu oken chybí označení O01.** Pole *Značka* je značka typu (O1), kroužek na výkrese ukazuje označení
   instance (O01). Popiska a výpis tak dnes ukazují různé věci; pole *Označení* se do výkazu doplní (etapa P3).
   Chybí i *Průchod* dveří.
5. **Pole v textu už program zná** z razítka výkresu: `{Číslo výkresu}` (`sheet/field-text.ts`). Zápis pro AI bude stejný.

## 2. Praxe

### 2.1 Revit [ověřeno v nápovědě]

- Popiska je **rodina popisky** (Tag Family), každý druh prvku má svou. Obsah se skládá v okně **Edit Label**
  z parametrů; u každého je počet mezer, **předpona, přípona, ukázková hodnota a zalomení řádku** ([Label
  Parameters](https://help.autodesk.com/cloudhelp/2025/ENU/Revit-Customize/files/GUID-4CCEF31F-FC5F-46DE-9600-339CA4163640.htm)).
- Přepsání hodnoty v popisce na výkrese **mění parametr prvku**, ne popisku ([About Tag
  Labels](https://help.autodesk.com/cloudhelp/2023/ENU/Revit-DocumentPresent/files/GUID-C524A9F5-B014-4917-AC1A-96EF56E224D5.htm)).
- **Tag All Not Tagged** popíše všechny prvky pohledu nebo jen vybrané, volí se druh, odkazová čára, její délka a směr
  ([nápověda](https://help.autodesk.com/cloudhelp/2020/ENU/Revit-DocumentPresent/files/GUID-13EA386B-E613-4126-B634-67BEC622177E.htm)).
- Kus nese jen čáru, směr, natočení a zda je konec **připevněný k prvku, nebo volný** ([Tag Instance
  Properties](https://help.autodesk.com/cloudhelp/2027/ENU/Revit-DocumentPresent/files/GUID-AB361E4D-B3DE-4CC2-A658-88DACCA978EC.htm)).
- **Potíže:** úprava znamená otevřít editor rodin a načíst rodinu zpět. Zalomení řádku za prázdným parametrem
  nefunguje, uživatelé si o opravu píší ([Revit
  Ideas](https://forums.autodesk.com/t5/revit-ideas/label-linebreak-liability/idi-p/14121850)). Obejití jsou samostatné
  texty nad sebou, ty pak ale nechávají díry.

### 2.2 Archicad [ověřeno v nápovědě]

- **Symbolová popiska** má předem dané údaje (ID, rozměry, plocha, seznam vrstev, povrchy…), zaškrtávají se v *Nastavení
  obsahu*. Jednotky jdou z předvoleb projektu, rámeček a jeho tvar se volí zvlášť
  ([popisky](https://help.graphisoft.com/AC/30/CZE/Topics/070_Documentation/070_Documentation-73.html),
  [vlastní nastavení](https://help.graphisoft.com/AC/30/CZE/Topics/070_Documentation/070_Documentation-74.html)).
- **Text s Autotextem** čte údaje jen tehdy, když je popiska připojená k prvku
  ([komunita](https://community.graphisoft.com/t5/Documentation/Referring-custom-properties/m-p/268120)). Vlastní podoba
  chce programovat v GDL.
- Připojená popiska **jde s prvkem, mění se s ním a se smazaným prvkem zmizí**
  ([přehled](https://help.graphisoft.com/AC/30/CZE/Topics/070_Documentation/070_Documentation-70.html)). Hromadně:
  *Popsat označené prvky* ([návod](https://help.graphisoft.com/AC/30/CZE/Topics/070_Documentation/070_Documentation-75.html)).
- Popiska nemá společný typ: vzhled si nese každý kus. Hromadná změna = vybrat všechny [zkušenost, v nápovědě neověřeno].

### 2.3 České výkresy

- **Dveře a okna:** označení v kroužku, odkazuje do tabulky výplní otvorů; u otočných dveří se přidává L / P. Šířka stojí
  nad čarou, výška pod ní, parapet v závorce za výškou ([ESTAV
  – dveře](https://www.estav.cz/cz/13612.jak-se-to-stavi-tak-se-to-kresli-dvere-maji-ruzne-konstrukce-a-podle-toho-se-zobrazuji-ve-vykresove-dokumentaci),
  [ESTAV
  – okna](https://www.estav.cz/cz/13491.papir-snese-vsechno-jake-jsou-moznosti-pri-osazeni-oken-do-steny-a-jak-se-zakresli-do-vykresove-dokumentace-stavby)).
- **Písmo:** kolmé, bezpatkové, nejméně 2,5 mm ([podklad VUT podle ČSN EN ISO
  3098](https://www.fce.vutbr.cz/pst/hlavsa.p/AH01_vykresyCaryPismoSrafy.pdf)). Tečka na konci čáry vedoucí do plochy a
  šipka na hranu jsou v programu už podle dřívějšího průzkumu.
- **Interiér:** výpis prvků má sloupce označení – schéma – popis – počet a kusy se značí krátkým kódem, tady i01, i02…
  ([veřejná zakázka MU](https://zakazky.muni.cz/document_124295/fe1877ef25b5e193459202bf38ef4b72-technicka-specifikace-pdf)).
  Podle vzorů v `navrh-vykres-interieru.md` má truhlářský atyp v půdorysu označení A01 a v pohledu slovní popisky dílců.
- **Neověřeno:** plné znění ČSN 01 3420 a truhlářské normy ČSN 01 3610 není volně dostupné; jednotný předpis
  tvaru popisky nábytku jsem nenašel. Proto má být nastavitelná.

### 2.4 Ardit Designer

Na [designer.ardit.cz](https://designer.ardit.cz/) ani v seznamu článků na [ardit.cz](https://www.ardit.cz/) o popiskách
nic není. Stránka je technologický demonstrátor bez nápovědy. Ze snímků uživatele v našich dokumentech víme jen:
popisky mají vlastní vrstvy podle stupně dokumentace (studie, DSP, PPS), velikost značky se zadává v mm na papíře
a legenda se skládá z týchž údajů. S tím návrh počítá. Snímek nastavení popisky z Arditu by se hodil k maketě.

### 2.5 Co z toho bereme

| Zásada | Odkud |
|---|---|
| typ popisky, kus nese jen polohu | Revit |
| údaj = pole s předponou, příponou, jednotkou; prázdný údaj zmizí **i se svým řádkem** | Revit, opravená vada |
| popiska připevněná k prvku, konec jde uvolnit | Revit, Archicad |
| popsat vše najednou, jen co popisku nemá | Revit, Archicad |
| jednotky podle projektu, v typu jdou přepsat | Archicad |
| úprava přímo v programu, náhled na skutečném prvku, bez editoru rodin a programování | navíc proti oběma |
| označení nad čarou, rozměr pod ní | česká zvyklost u dveří, použitá i pro nábytek |

## 3. Návrh: typ popisky

### 3.1 Tři pojmy

- **Typ popisky** – obsah a vzhled. Data projektu, dá se přenášet.
- **Místo popisky** – kde a jak popiska u prvku sedí. Je pevně v programu, protože jde o geometrii: *volně s odkazovou
  čarou* (nábytek), *před lícem v ose* (okno, dveře), *v ose otvoru přes stěnu* (dveře), *u líce stěny* (stěna),
  *podél prvku* (krov). Do každého místa jde dát libovolný typ téhož druhu prvku.
- **Popiska** – jeden kus: prvek, poloha a případně vlastní typ.

### 3.2 Obsah typu

| Vlastnost | Hodnoty | Poznámka |
|---|---|---|
| Název | text | „Nábytek – označení a rozměr“ |
| Druh prvku | nábytek, okno, dveře, stěna, později další | určuje, jaká pole se nabízejí; po vytvoření nejde změnit |
| **Řádky** | 1 až 6, v pořadí | řádek = štítky polí a pevného textu |
| – pole | klíč pole výkazu | „Označení“, „Šířka“, „Materiál“ |
| – předpona, přípona | text | patří poli: zmizí s ním, když je prázdné |
| – jednotka, místa | podle projektu / mm / cm / m; 0–3 | jen u čísel; oddělení tisíců podle kót nebo bez mezery |
| – velikost písmen | jak je / VELKÁ / malá | „ZÁDA DUB“ |
| – vzhled řádku | výška podle popisky nebo vlastní, tučně | číslo místnosti je větší a tučné |
| – podmínka | nepovinná | řádek jen když platí, třeba parapet > 0 |
| Prázdný údaj | vynechat (výchozí) / pomlčka | vynechaný údaj vezme i řádek, který by zůstal prázdný |
| **Tvar** | nic, polička, rámeček, kroužek, elipsa | polička = vodorovná čára, na kterou navazuje odkazová čára |
| – čára za řádkem | žádná, nebo za 1., 2.… | u poličky text nad a pod, u kroužku a rámečku dělicí čára |
| – velikost | podle textu / pevná (násobek výšky písma) | kroužek O01 má pevnou 3,2 ×, aby byly všechny stejné |
| – výplň | bez / barva papíru / vlastní | barva papíru zakryje kresbu pod textem |
| **Písmo** | rodina, výška na papíře, tučně, kurzíva, barva | nevyplněné = podle stylu pohledu |
| Zarovnání řádků | od čáry / vlevo / na střed / vpravo | od čáry = podle strany, na které text stojí |
| **Čára** | pero (číslo), barva, typ čáry | nevyplněné = z funkce grafiky (základy 11, 32) |
| Odkazová čára | ano / ne; rovná / lomená; konec tečka, šipka, nic | u místa, které čáru nemá, se neukazuje |
| Natočení | vodorovně / podle prvku, čitelně | dveře: podle prvku |

Prázdná celá popiska ukáže „?“ na obrazovce i v tisku, jako dnes stěna bez značky. Chybějící označení má být vidět.

### 3.3 Pole jsou pole výkazu

- Seznam polí druhu prvku = pole jeho zdroje výkazu (`SCHEDULE_SOURCE_DEFS`). Nové pole se přidá jednou a je na obou
  místech. Pole, která dávají smysl jen v tabulce (Počet, Pořadí), se v popisce nenabízejí.
- Zdroj výkazu dnes vrací řádky bez id prvku. Doplní se funkce „hodnoty jednoho prvku“, ze které se složí řádek výkazu
  i popiska. Je to hlavní zásah do dnešního kódu.
- Do výkazů přibydou pole, která dnes znají jen kresby: *Označení* okna a dveří, *Průchod* dveří.
- **Společné filtrování.** Podmínka „pole – porovnání – hodnota“ (je, není, je jedno z, větší, menší, obsahuje, je
  prázdné) bude jedna funkce jádra. Použije ji podmínka řádku a hromadné popsání, později filtr výkazu. V dokumentech jsem
  podrobnosti plánovaného filtrování nenašel, vycházím ze zadání koordinátora.

### 3.4 Který typ se použije

1. **Vlastní typ kusu**, když ho někdo popisce výslovně dal.
2. **Typ podle stylu pohledu** (Studie, Projekt, Nábytek…), když ho styl má nastavený.
3. **Výchozí typ projektu** pro daný druh a místo.

Nová popiska se vkládá „podle stylu“. Kdo styly nenastavuje, má všude výchozí typ a o pravidle neví. Tohle je věc
k rozhodnutí v kap. 10. Karta „proč“ (základ 11) řekne, odkud typ je.

### 3.5 Chování kusu

- Kus má jen polohu, lomení čáry, volbu typu a zámek. Jiný vzhled jedné popisky = **Duplikovat typ**. Bez toho by změna
  typu nepřepsala všechno a chování by bylo nečitelné.
- **Hrot je připevněný k prvku** (etapa P5): při posunu a otočení skříně jde s ní a text drží odstup. Tažením hrotu mimo
  prvek se konec uvolní, *Připevnit k prvku* ho vrátí.
- **Smazaný prvek:** zůstává schválené chování z I1c – popiska nábytku nechá poslední text. Kontrola modelu ji ukáže.
  Popisky stěn, oken a dveří mizí s prvkem jako dnes.
- **Přepis textu na výkrese:** dvojklik na označení v popisce přepíše označení prvku (Revit), ne text. U vypočtených
  údajů (rozměr, místnost) se nenabízí. Pevný text = *Zrušit vazbu*, jako dnes.
- Viditelnost řídí skupina anotací a strom vrstev jako dnes. Popisky nábytku se přesunou z větve Texty do větve
  **Anotace › Popisky › Nábytek**, aby šly vypnout bez poznámek; v pohledech, kde jsou Texty skryté, se jejich stav převezme.
- Stejné skříně mají stejné označení, proto i stejnou popisku. Hromadné popsání nabídne volbu *jen jednou za stejné
  označení v místnosti* (výchozí vypnuto).

### 3.6 Výchozí typy (dnešní vzhled)

| Typ | Druh, místo | Řádky | Tvar |
|---|---|---|---|
| Nábytek – označení **(výchozí)** | nábytek, volně | `{Označení}` | polička za 1. řádkem, tečka |
| Nábytek – označení a rozměr | nábytek, volně | `{Označení}` · `{Šířka} × {Hloubka}` | polička za 1. řádkem, tečka |
| Nábytek – v kroužku | nábytek, volně | `{Označení}` | kroužek, tečka |
| Okno – kroužek **(výchozí)** | okno, před lícem | `{Označení}` | kroužek 3,2 × |
| Dveře – kroužek **(výchozí)** | dveře, před lícem | `{Označení}` | kroužek 3,2 × |
| Dveře – šířka / výška **(výchozí)** | dveře, v ose | `{Průchod}` · `{Výška otvoru}` | čára za 1. řádkem |
| Stěna – značka typu **(výchozí)** | stěna, u líce | `{Značka}` | kroužek 2,5 × |

Druhý a třetí typ nábytku jsou navíc, na ukázku. Vestavěný typ jde upravit; *Vrátit výchozí* obnoví tovární podobu.

### 3.7 Kde jsou typy uložené a jak se přenášejí

- V **nastavení zobrazení** projektu (`display.labelTypes`) vedle šraf a stylů. Tím jdou se stylem v balíčku JSON
  (základ 31), v šabloně projektu a v *Převzít nastavení* (nová část „Typy popisek“, při stejném názvu přepsat).
- **Schránka:** popiska vložená do jiného projektu si vezme svůj typ stejně jako stěna svůj; při shodě názvu a rozdílném
  obsahu vznikne „(2)“.
- **Knihovna** = vestavěné typy s odkazem na zdroj (základ 21). Zvláštní místo v pravém panelu Knihovna nevzniká,
  popiska se nevkládá tažením.

### 3.8 Typy textu (TX) a společný základ

TX je v dokumentech zatím jen jménem (`STAV-vykresy.md`, riziko 8). Písmo v typu popisky proto dostane **stejný tvar
dat, jaký TX použije**: rodina, výška, tučně, kurzíva, barva. Až TX vznikne, typ popisky bude smět místo vlastních hodnot
odkázat na typ textu. Volný text a razítko výkresu se tímto návrhem nemění. Skládání textu z polí bude jedna funkce,
kterou může později použít i razítko.

## 4. Co převést kdy

| Popiska | Kdy | Proč |
|---|---|---|
| **Nábytek** (skříně, předměty, spotřebiče, zařizovací předměty) | hned, P1 | přání uživatele, nejslabší dnešní popiska |
| **Okna a dveře** | hned, P3 | stejný kroužek, chybí volba obsahu |
| **Značka typu stěny** | hned, P4 | malá, odstraní třetí kopii kroužku |
| Dílce skříně v pohledu | později, P6 | tabulka textů podle role; patří k `navrh-vykres-interieru.md` 4.4, řádky a pole to umějí |
| Střešní okna, krov | později, P6 | fungují, stačí převést obsah |
| Razítko místnosti | později, P6 | už dnes má volbu údajů; převod přidá rámeček a předpony, je na něm ale závislých nejvíc výkresů |
| Elektro (označení, výška) | později, P6 | poloha závisí na značce |
| Deska, střecha, obecně „popiska čehokoli s výkazem“ | později, P6 | nová schopnost, dnes neexistuje |
| **Popis skladby** | nechat | schválený tvar podle výkresu uživatele, seznam vrstev není řádek polí |
| Schodiště | nechat | formát daný normou, voleb má dost |
| Zkratka spotřebiče | nechat | je to část značky, ne popiska |
| Kóty, výškové kóty, značky řezů, vpusti a spád | nechat | vlastní mechanismy |

## 5. Okno editoru (podklad pro maketu)

### 5.1 Seznam řádků, nebo kreslení v Editoru 2D?

**Doporučuji seznam řádků a předvolby tvaru.** Popiska je text s čarou nebo jednoduchým obrysem. Kreslit ji v Editoru 2D by
znamenalo řešit, jak se obrys natáhne podle délky textu, a AI by musela kreslit, místo aby napsala dva řádky. Přesně to
lidem vadí na editoru rodin v Revitu. Zvláštní obrys (šestiúhelník, praporek) může přijít později jako tvar „Vlastní“ =
blok z Editoru 2D, do kterého se řádky vloží. Navázalo by to na etapu ED7, kde bloky dostanou textová pole.

### 5.2 Kde se otevře

- **Editor typů › záložka Popisky** (`TypeEditorDialog`, za Povrchy, před Materiály). Okno, hlavička, záložky a patička
  zůstávají, mění se jen tělo o třech sloupcích.
- Z **informačního panelu** popisky a prvku tlačítkem *Upravit typ…*; otevře se rovnou na použitém typu.
- Z **Nastavení zobrazení** u položek *Popiska okna*, *Popiska dveří*, *Označení dveří*: vedle zaškrtnutí je výběr typu
  a odkaz *Upravit typ…*.

### 5.3 Rozvržení (okno 1366 × 768, 1 rem = 12 px)

Okno zabere 96 % šířky a 90 % výšky, asi 1311 × 691 px. Sloupce: seznam 22 rem, náhled zbytek, vlastnosti 42 rem. (Ostatní
záložky mají 28 a 46 rem; tady je třeba víc místa pro náhled.)

**Vlevo – seznam typů.** Nahoře pole *Hledat typ…*. Pod ním skupiny **Nábytek, Okna, Dveře, Stěny**; nadpis skupiny
v `--muted`. Řádek typu, výška 4,4 rem: malý obrázek popisky 5 × 3 rem, název, pod ním „výchozí · 14 popisek“ nebo
„nepoužitý“. Vybraný řádek `--accent-soft` s rámem `--accent`. Dole tlačítko **Nový typ ▾** (levý klik: Nábytek, Okno,
Dveře, Stěna) a „Další ▾“ (Duplikovat, Nastavit jako výchozí, Vrátit výchozí podobu, Smazat).

**Uprostřed – náhled.** Bílý papír (`--preview-bg`), popiska aspoň čtyřikrát zvětšená, za ní šedě skutečný prvek v
půdorysu. Nahoře řádek: vlevo výběr **Ukázat na: A01 Šatní skříň ▾** (prvky projektu, na konci *Vzorový prvek*), vpravo
přepínač **Detail / Na výkrese 1 : 50**. Druhá poloha ukáže popisku ve skutečné velikosti vůči okolí. Klik na řádek textu
v náhledu vybere tentýž řádek vpravo, klik na čáru otevře sekci Odkazová čára. Pod náhledem věta v `--muted`: „Změna
se projeví u 14 popisek v 6 pohledech.“

**Vpravo – vlastnosti.** Nahoře název typu (pole) a pod ním druh prvku. Pak čtyři sekce podle příručky, kap. 5:

1. **Obsah** (otevřená). Každý řádek popisky je jeden rámeček přes celou šířku: vlevo úchop pro změnu pořadí, uprostřed
   štítky, vpravo ×.
   - Štítek pole má podklad `--accent-soft` a český název: `Šířka`. Pevný text je mezi štítky psaný přímo: ` × `.
   - **+ Pole ▾** na konci řádku otevře nabídku polí druhu po skupinách (Označení, Rozměry, Materiál, Umístění, Stav)
     s hledáním; vpravo v řádku nabídky je hodnota ukázkového prvku („Šířka – 600 mm“).
   - **Klik na štítek** otevře malou kartu: Předpona, Přípona, Jednotka, Desetinná místa, Písmena (Aa / AA / aa), Odebrat.
   - Pod řádky **+ Řádek** a přepínač **Prázdný údaj: Vynechat / Pomlčka**.
   - Vybraný řádek ukáže pod sebou ještě: Výška písma (podle popisky), Tučně, *Jen když…* (podmínka).
2. **Tvar.** Pět obrázkových tlačítek v řadě: Nic, Polička, Rámeček, Kroužek, Elipsa. Pod nimi *Čára za řádkem* (Žádná / 1 /
   2…), *Velikost* (Podle textu / Pevná + číslo), *Výplň* (Bez / Papír / Barva).
3. **Písmo a čára.** Písmo, Výška (mm), Tučně, Kurzíva, Zarovnání, Barva textu, Pero, Barva čáry. Hodnota převzatá ze stylu je
   v `--muted` s textem „podle stylu“; vlastní hodnota má křížek zpět.
4. **Odkazová čára.** Segmenty *Bez / Rovná / Lomená*, zakončení *Tečka / Šipka / Nic*, u místa bez čáry sekce chybí.

Sbalená sekce ukazuje souhrn hodnotami: „A01 / 600 × 560“, „polička za 1. řádkem“, „2,5 mm, pero 1“, „lomená, tečka“.

**Patička:** vpravo *Hotovo*. Každá změna platí hned a jde vrátit Zpět, tlačítko Použít není.

### 5.4 Stavy, které má maketa ukázat

| č. | Stav | Motiv |
|---|---|---|
| 1 | výchozí typ nábytku, Obsah otevřený, náhled na A01 | světlý |
| 2 | dva řádky „A01“ a „600 × 560“, otevřená karta štítku Šířka (jednotka mm, přípona prázdná) | světlý |
| 3 | nabídka + Pole ▾ s hledáním a hodnotami | světlý |
| 4 | kroužek okna, sekce Tvar otevřená | tmavý |
| 5 | dveře: šířka nad čarou, výška pod ní, náhled v ose otvoru | světlý |
| 6 | prázdný údaj: skříň bez materiálu, řádek v náhledu chybí, vpravo u řádku „u tohoto prvku prázdné“ | tmavý |
| 7 | chyba: řádek bez pole a textu, pod ním `--warn` „Prázdný řádek se nekreslí.“ | světlý |
| 8 | smazání používaného typu: okno `sm` „Typ používá 14 popisek. Převést je na: [typ ▾]“ | světlý |
| 9 | informační panel vybrané popisky (5.5) | světlý |
| 10 | okno při velikosti Velké, 1366 × 768 | tmavý |

### 5.5 Informační panel

- **Popiska nábytku:** hlava „Popiska · A01 Šatní skříň“. Sekce *Typ*: výběr s obrázkem (první volba „Podle stylu –
  Nábytek – označení“), *Upravit typ…*. Sekce *Poloha*: Odkazová čára ano / ne, *Výchozí místo*, *Připevnit k prvku*,
  zámek. Dole *Zrušit vazbu*. Zaškrtávátka údajů a nastavení písma u navázané popisky zmizí, jsou v typu.
- **Skříň, okno, dveře, stěna:** v sekci s označením řádek *Popiska* s názvem typu a *Upravit typ…*.
- **Bez výběru** zůstává skupina *Popsat najednou*; každý řádek dostane ▾ s výběrem typu a místnosti.
- **Nástroj Popiska** se nemění: klik do prvku vloží jeho popisku, klik jinam obyčejný text s čarou. Před vložením jde
  v panelu vybrat typ.

## 6. Příkazy a dotazy (základy 6, 15)

| Příkaz | Co dělá |
|---|---|
| `labelType.create { target, name, rows, … }` | nový typ; nezadané vlastnosti z výchozího typu druhu |
| `labelType.update { typeId? \| target?, … }` | změní zadané vlastnosti; s `target` místo id změní výchozí typ druhu |
| `labelType.duplicate`, `labelType.delete { replaceWith? }`, `labelType.reset` | kopie; smazání s náhradou; tovární podoba |
| `labelType.setDefault { typeId, place?, styleId? }` | výchozí pro projekt, nebo jen pro styl pohledu |
| `label.add { elementIds, typeId? }` | popiska vybraným prvkům (nahradí `furnitureLabel.add`) |
| `label.addAll { storeyId, target, roomId?, where?, onePerMark?, typeId? }` | všem, kdo ji nemají (nahradí `furnitureLabel.addAll`) |
| `label.setType { labelIds \| elementIds, typeId \| null }` | změna typu; null = podle stylu |
| `label.attach { labelIds, attached }` | připevnit / uvolnit konec (P5) |

| Dotaz | Co vrací |
|---|---|
| `labelType.list { target? }` | typy, řádky jako text, kde jsou výchozí, počet použití |
| `labelType.fields { target }` | pole druhu: klíč, název, jednotka, příklad z projektu |
| `labelType.preview { typeId \| definition, elementId? }` | hotové řádky textu a obálka v mm, bez zápisu do modelu |
| `label.list { storeyId?, target? }` | popisky, jejich text, typ a odkud typ je |

**Zápis řádků.** AI i uživatel smí poslat text s poli v závorkách, stejně jako v razítku: `"{Šířka} × {Hloubka}"`. Přijme se český
název i klíč, uloží se klíč. Podrobný zápis dovolí předponu, jednotku a podmínku. Neznámé pole příkaz odmítne a nabídne podobná.

**Příklad.** „U nábytku ukaž označení a pod ním šířku × hloubku“:

```json
{ "name": "labelType.update",
  "params": { "target": "furniture", "rows": ["{Označení}", "{Šířka} × {Hloubka}"], "lineAfter": 1 } }
```

Výsledek: všechny popisky nábytku s výchozím typem ukážou A01 a pod čarou 600 × 560. Odpověď řekne, kolik popisek se
změnilo a kolik jich má vlastní typ, takže zůstalo. Jeden krok Zpět.

Další věty, které mají projít scénářem: „označení oken dej do rámečku“, „u dveří přidej D01 nad šířku“, „ve výkresu nábytku
přidej materiál, v půdorysu ho nech být“, „popiš jen skříně v kuchyni“.

## 7. Data

```ts
interface LabelType {                      // display.labelTypes
  id; name; source?: LibraryRef; target: LabelTarget; // 'furniture' | 'window' | 'door' | 'wall' | …
  rows: LabelRow[]; lineAfter: number | null; empty: 'skip' | 'dash';
  shape: { kind: 'none' | 'shelf' | 'rect' | 'circle' | 'ellipse'; size: number | null; fill: null | 'paper' | string };
  text: TextStyleData;                     // rodina, výška, tučně, kurzíva, barva; null = podle stylu; stejný tvar pro TX
  align: 'leader' | 'left' | 'center' | 'right'; rotation: 'horizontal' | 'element';
  line: { pen: number | null; color: string | null; lineType: LineType | null };
  leader: { kind: 'none' | 'straight' | 'elbow'; end: 'dot' | 'arrow' | 'none' };
}
interface LabelRow { parts: LabelPart[]; height?: number; bold?: boolean; when?: FieldCondition }
type LabelPart = { text: string }
  | { field: string; prefix?: string; suffix?: string; unit?: 'mm' | 'cm' | 'm'; decimals?: number; case?: 'upper' | 'lower' };
```

- **Popiska nábytku zůstává položkou 2D kresby** (`label` s vazbou): výběr, úchopy, kopie a DXF fungují dál. Vazba se
  změní z `{ elementId, fields }` na `{ elementId, typeId?, anchor? }`. Navázaná popiska přestane číst vlastní výšku, písmo a pero.
- **Značka stěny** dostane `typeId?`. **Okna a dveře** kus typu nemají, bere se ze stylu nebo projektu; `tagOffset` zůstává.
  Vlastní typ jednoho okna není potřeba.
- **Styl** dostane `labelTypes?: { 'furniture': id, 'window.tag': id, 'door.tag': id, 'door.label': id, 'wall': id }`.
- **Verze:** `SCHEMA_VERSION` +1 a `DISPLAY_SCHEMA_VERSION` +1 v P1; podle potřeby znovu +1 v P3, P4 a P5. Číslo se určí až při
  slučování (dnes 140, sloučením označení po druzích 141).
- **Převod:** vývojová fáze převod nežádá. Navrhuji přesto jeden malý (do 40 řádků), protože zadání říká „nic se nemá samo
  změnit“: popiska s údaji [označení] dostane výchozí typ, jiná kombinace údajů založí typ se stejným obsahem. Ruční písmo
  a barva jednotlivé popisky se nepřevedou. Koordinátor ho může škrtnout.

## 8. Etapy

Každá etapa má scénu `?ukazka=`, stránku nápovědy a krok ve scénáři AI. P1 mění formát, proto jde do `nahledy/`; ostatní za
přepínačem `?flags=popisky`, pokud samy nemění formát.

| Etapa | Obsah | Dní |
|---|---|---|
| **P1 Jádro a nábytek** | typ popisky, hodnoty jednoho prvku ze zdroje výkazu, skládání řádků, společná kresba, výchozí typy, příkazy a dotazy | 1,5 |
| **Maketa** | okno podle kap. 5 (před P2, souběžně s P1) | 0,5 |
| **P2 Okno editoru** | záložka Popisky, náhled, informační panel, výběr typu při vložení | 1,5 |
| **P3 Okna a dveře** | kresba z typu, výběr typu ve stylu, pole Označení a Průchod ve výkazu | 1 |
| **P4 Stěny a přenos** | značka stěny z typu, Převzít nastavení, balíček zobrazení, schránka, větev Popisky › Nábytek ve stromu vrstev | 1 |
| **P5 Popiska jde s prvkem** | připevněný hrot, řez a pohled, popsat s podmínkou, přepis označení dvojklikem | 1–1,5 |
| P6 Další druhy (na pokyn) | střešní okna, krov, elektro, dílce skříně, razítko místnosti, obecná popiska; dělit po druzích | 0,5–1 na druh |
| P7 (na pokyn) | tvar „Vlastní“ z Editoru 2D po ED7, napojení na typy textu | 1 |

P5 jde předřadit hned za P1, kdyby stojící popisky při práci vadily.

### 8.1 Akceptační příklady

**P1**
1. Scény `i1c` a `oznaceni-druhu` se po zavedení kreslí stejně, zlaté snímky se nezmění.
2. `labelType.update { target: 'furniture', rows: ['{Označení}', '{Šířka} × {Hloubka}'], lineAfter: 1 }`: skříň 600 × 560 má nad čarou
   A01 a pod ní 600 × 560. Tři stejné skříně mají stejnou popisku. Jeden krok Zpět vrátí všechno.
3. Skříň se rozšíří na 800: popiska i výpis nábytku ukážou 800.
4. Řádek `{Materiál}` s předponou „mat.: “ u kusu bez materiálu zmizí i s předponou a nenechá mezeru.
5. Neznámé pole `{Šířkaa}` se odmítne s nabídkou „Šířka“; model se nezmění.
6. Druhý typ přiřazený jedné popisce: změna výchozího typu ji nechá být.

**P2**
1. Editor typů › Popisky: + Řádek, + Pole Šířka, text „ × “, + Pole Hloubka dá stejná data jako příkaz z P1/2.
2. Úprava typu v okně je hned vidět na výkrese za oknem a v náhledu.
3. Smazání typu se 14 popiskami se zeptá na náhradu; po potvrzení jich má 14 nový typ.
4. V 1366 × 768 a ve velikosti Velké je vidět náhled i řádky bez vodorovného posuvníku.

**P3**
1. Scéna `okna-popisky` beze změny snímku.
2. Typ dveří se změní na `{Označení}` / `{Průchod} / {Výška otvoru}`: v ose dveří stojí D01 a pod ním 800 / 1 970.
3. Styl Studie má jiný typ okna než Projekt: přepnutí stylu změní kroužek na rámeček, data okna se nezmění.
4. Výkaz oken nabídne pole Označení a ukáže O01 jako kroužek na výkrese.

**P4**
1. Kroužek S1 beze změny snímku; typ stěny `{Značka}` / `{Tloušťka}` ukáže S1 / 300.
2. Balíček stylu Projekt vložený do jiného projektu přinese i typy popisek, na které odkazuje.
3. Skříň s popiskou vložená schránkou do jiného projektu vypadá stejně.
4. Vypnutí vrstvy Popisky › Nábytek schová popisky nábytku a nechá volné texty.

**P5**
1. Skříň posunutá o 1 m a otočená o 90°: hrot je na stejném místě skříně, text drží odstup a je vodorovně.
2. Popiska nábytku v řezu ukazuje totéž co v půdorysu a změní se s ním.
3. „Popiš jen skříně vyšší než 2 m“ popíše jen je; druhé spuštění nepřidá nic.

### 8.2 Dotčené soubory

- **P1:** nová složka `packages/core/src/label/` (typy, výchozí, skládání řádků, rozvržení, kresba, podmínka); `schedule/fields.ts`,
  `source-furniture.ts`; `furniture/label.ts`, `drafting/draw-text.ts`, `text.ts`, `types.ts`; `commands/label/`,
  `commands/furniture/labels.ts` (zrušit), `commands/draft/shared.ts`; `queries/label-types.ts`; `style/types.ts`, `package-schema.ts`;
  `standards/parts.ts`, `clipboard/def-rules.ts` (zařazení nové části hlídá test).
- **P2:** `apps/web/src/ui/type-editor/` (`type-kinds.ts`, nové `LabelTypes.tsx`, `LabelRows.tsx`, `LabelPreview.tsx`),
  `ui/infobox/LabelLinkRows.tsx`, `ui/furniture/FurnitureLabels.tsx`, `ui/infopanel/view-groups.tsx`.
- **P3:** `window/plan-tags.ts`, `plan-draw.ts`, `schedule/source-windows.ts`, `interaction/tools/select/window-tag-mode.ts` (dosah
  kliknutí podle tvaru), `ui/display-settings/ItemFields.tsx`.
- **P4:** `tag/draw.ts`, `tag/types.ts`, `ui/infobox/WallTags.tsx`, `style/presets/layer-tree.ts`, `style/package.ts`.
- **P5:** `furniture/label-place.ts`, `commands/follow.ts`, `transform/movers-draft.ts`, `interaction/section/drafts.ts`.

### 8.3 Rizika

| Riziko | Co s ním |
|---|---|
| Zásah do zdrojů výkazů rozbije výkazy | nejdřív samostatný commit beze změny chování; stávající testy výkazů musí projít bez úprav |
| Rychlost: hodnoty prvku by se počítaly pro každou popisku znovu | spočítat jednou na model (`modelMemo`), jako dnes `allFurnitureFacts` |
| Šířka textu je v jádře jen odhad, rámeček a kroužek nemusí sednout u širšího písma | rezerva jako v razítku výkresu (1,25), v maketě a e2e zkusit nejdelší text; kroužek s pevnou velikostí text nezmenšuje, náhled upozorní |
| Dlouhý název v popisce překryje okolí | výplň barvou papíru; automatické vyhýbání popisek návrh neřeší |
| Souběh se sessions nábytku, šablon a 3D tvarů | P1 začít až po sloučení `nahledy/oznaceni-druhu`; P2 až po dokončení úprav Editoru typů, pokud nějaké běží |
| Dvě volby typu (styl, kus) uživatele zmatou | v panelu vždy slovy „Podle stylu – název“; nová popiska vlastní typ nedostane |

## 9. Rozhodl Code (k potvrzení)

1. Typ popisky patří do nastavení zobrazení, ne k typům prvků: přenáší se se stylem.
2. Kus nemá vlastní písmo ani barvu; jiný vzhled = duplikát typu (Revit).
3. Generované popisky oken a dveří zůstávají generované a zapíná je styl, nestanou se z nich vložené anotace.
4. Prázdný údaj zmizí i s předponou, příponou a prázdným řádkem. Pomlčka je volba.
5. Popiska smazaného kusu nábytku zůstává s posledním textem (schváleno v I1c), i když Archicad ji maže.
6. Čísla v popisce nábytku jsou bez mezery v tisících jako dnes ve výpisu, u dveří s mezerou jako dnes na výkrese; mění se v typu.
7. Tvar se nekreslí v Editoru 2D; vlastní obrys až po ED7.
8. Popiska, která zůstane úplně prázdná, ukáže „?“.

## 10. Otázka pro uživatele

**Smí mít stejný nábytek na různých výkresech různou popisku?**

- **Ano, podle stylu pohledu (doporučuji).** V půdorysu stavby stačí A01, ve výkresu nábytku je A01 a pod ním rozměr
  nebo materiál. Popiska se vloží jednou a každý výkres si ji ukáže po svém. Kdo nic nenastaví, má ji všude stejnou.
- **Ne, všude stejná.** O jedno nastavení méně. Podrobnější popiska ve výkresu nábytku by pak byla druhá popiska
  téhož kusu, zapínaná vrstvou.

Rozhodnutí mění data už v etapě P1, proto je potřeba před ní. Maketa okna na něm závisí jen v informačním panelu (stav 9).
