# BIM-light – Editor popisek prvků: průzkum a návrh

**Stav: návrh ke schválení (2026-12-22).** Jen dokument, žádný kód. Po schválení následuje maketa okna (kap. 5),
pak etapy (kap. 8). Stav kódu: `main` 40a86188.

## 0. Shrnutí

**Přání uživatele (2026-12-22):** „Libil by se mi editor popisek jednotlivych prvku (nabytek, okna, dvere atd),
protoze pravdepodobne se popiska nabytku bude menit tak by nebylo spatne mit editor popisek, na druhou stranu pokud
ti napisu at popisku predelas tak to take nebude problem.“

**Doplněno (uživatel, 2026-12-22):** „popiska nabytku bude kolecko a v nem text. odkazova cara se udela automaticky
pokud se s popiskou odjede mimo skrin ale bude se dat vypnout. az bude editor popisek tak se bude dat menit pozadovana
velikost na vykrese“. Kolečko samotné už dělá session *popiska-nabytku*, tento návrh na ni navazuje.

**Jak je to dnes.** Každá popiska je napsaná zvlášť v programu. Obsah a vzhled se dají změnit jen zčásti a pokaždé jinde.
Popiska nábytku umí jen jeden řádek a v `main` při posunu skříně zůstává stát na starém místě.

**Co navrhuji.** Vznikne **typ popisky**, stejně jako je dnes typ stěny nebo okna. Typ říká:

- **co v popisce stojí** – řádky z údajů prvku a pevného textu, třeba `A01` a pod tím `600 × 560`,
- **jak vypadá** – kolečko, rámeček, elipsa, polička nebo jen text; písmo, pero, barva,
- **jak je velká na výkrese** – v mm na papíře, stejně ve všech měřítcích,
- **kdy má odkazovou čáru** – sama, když popiska leží mimo prvek, nebo nikdy.

**Popiska nábytku je kolečko s označením** (A01). Leží na skříni bez čáry. Když ji odtáhneš mimo skříň, čára se
nakreslí sama, a když ji vrátíš, zmizí. Vypnout jde u celého typu i u jedné popisky. Stejně se chovají okna a dveře.

**Změna typu změní všechny jeho popisky na všech výkresech.** Typů může být na jeden druh prvku víc a vybírá se mezi nimi
v informačním panelu. Údaje jsou tytéž jako ve výkazech, takže číslo v popisce a ve výpisu se nemůže rozejít.

**Jak se to bude ovládat.** Okno Editor typů dostane záložku **Popisky**: vlevo seznam typů, uprostřed náhled na skutečném
prvku z projektu, vpravo řádky, velikost a vzhled. Řádek se skládá ze štítků, nic se nekreslí. Druhá cesta je věta pro AI:
„u nábytku ukaž označení a pod ním šířku × hloubku“ je jeden příkaz a jeden krok Zpět.

**Co se nezmění samo.** Kolečko nábytku a dnešní vzhled oken, dveří a stěn budou výchozí typy, takže zavedení editoru
výkresy nezmění. Popis skladby zůstane, jak je schválený.

**Postup:** pět etap, s maketou asi 6,5–7 dní: jádro a nábytek, okno editoru, okna a dveře, stěny a přenos mezi projekty,
řezy a hromadné popsání. Další druhy (krov, střešní okna, elektro, místnosti) až na pokyn.

**Jedna otázka (kap. 10):** má mít nábytek na všech výkresech stejnou popisku, nebo smí být ve výkresu nábytku
podrobnější než v půdorysu stavby? Doporučuji, aby směla být jiná.

## 1. Soupis dneška

### 1.1 Popisky a značky prvků

| Popiska | Co ukazuje | Co jde nastavit a kde | Napevno v kódu | Posun a změna prvku | Řez, pohled |
|---|---|---|---|---|---|
| **Nábytek** – popiska 2D kresby s vazbou `link { elementId, fields }` (`furniture/label.ts`, `drafting/draw-text.ts`) | označení, název, rozměry, materiál, místnost; spojené pomlčkou do jednoho řádku | u každé popisky zvlášť: údaje, výška, písmo, tučně, kurzíva, barva, pero, zakončení; výchozí výška a písmo ve stylu | jeden řádek, oddělovač „ – “, pořadí údajů, text nad poličkou, velikost tečky a šipky, odsazení 5 mm | text živý; **se skříní nejde** (ověřeno v `main`: skříň o 1 m vedle, hrot stojí); smazaný kus nechá poslední text | bez vazby: text se jen předvyplní z dílce a dál je pevný |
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
2. **Čtyři různé seznamy údajů** (výkazy, nábytek, místnost, pevné texty) a kroužek v kódu třikrát s jiným poměrem
   (3,2 / 2,5 / 2,6).
3. **Ve výkazu oken chybí označení O01.** Pole *Značka* je značka typu (O1), kroužek na výkrese ukazuje označení
   instance. Pole *Označení* a *Průchod* dveří se do výkazu doplní (P3).
4. **Pole v textu už program zná** z razítka výkresu: `{Číslo výkresu}` (`sheet/field-text.ts`). Zápis pro AI bude stejný.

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
- **Potíže:** úprava znamená otevřít editor rodin; zalomení za prázdným parametrem nefunguje a zůstávají díry ([Revit
  Ideas](https://forums.autodesk.com/t5/revit-ideas/label-linebreak-liability/idi-p/14121850)).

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
- Společný typ popiska nemá, vzhled si nese každý kus [zkušenost, v nápovědě neověřeno].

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
- **Neověřeno:** ČSN 01 3420 a 01 3610 nejsou volně dostupné; předpis tvaru popisky nábytku jsem nenašel.

### 2.4 Ardit Designer

Na [designer.ardit.cz](https://designer.ardit.cz/) ani na [ardit.cz](https://www.ardit.cz/) o popiskách nic není. Ze snímků
uživatele víme: popisky mají vrstvy podle stupně dokumentace a **velikost značky se zadává v mm na papíře**, stejně jako tady.

### 2.5 Co z toho bereme

| Zásada | Odkud |
|---|---|
| typ popisky, kus nese jen polohu a volbu čáry | Revit |
| údaj = pole s předponou, příponou, jednotkou; prázdný údaj zmizí **i se svým řádkem** | Revit, opravená vada |
| popiska jde s prvkem; popsat najednou vše, co popisku nemá | Revit, Archicad |
| jednotky podle projektu, v typu jdou přepsat | Archicad |
| úprava přímo v programu, náhled na skutečném prvku, bez editoru rodin a programování | navíc proti oběma |
| označení v kolečku; šířka nad čarou, výška pod ní | české výkresy oken a dveří |

## 3. Návrh: typ popisky

### 3.1 Tři pojmy

- **Typ popisky** – obsah a vzhled. Data projektu, dá se přenášet.
- **Místo popisky** – kde a jak popiska u prvku sedí. Je pevně v programu, protože jde o geometrii: *volně na prvku
  i vedle něj* (nábytek), *před lícem v ose* (okno, dveře), *v ose otvoru přes stěnu* (dveře), *u líce stěny* (stěna),
  *podél prvku* (krov). Do každého místa jde dát libovolný typ téhož druhu prvku.
- **Popiska** – jeden kus: prvek, poloha, případně vlastní typ a vypnutá čára.

### 3.2 Obsah typu

| Vlastnost | Hodnoty | Poznámka |
|---|---|---|
| Název, druh prvku | nábytek, okno, dveře, stěna, později další | určuje, jaká pole se nabízejí; po vytvoření nejde změnit |
| **Řádky** | 1 až 6, v pořadí | řádek = štítky polí a pevného textu |
| – pole | klíč pole výkazu | „Označení“, „Šířka“, „Materiál“ |
| – poloha řádku | v tvaru / pod tvarem | jen kolečko, elipsa, rámeček: A01 v kolečku, `600 × 560` pod ním |
| – předpona, přípona | text | patří poli: zmizí s ním, když je prázdné |
| – jednotka, místa | podle projektu / mm / cm / m; 0–3 | jen u čísel; oddělení tisíců podle kót nebo bez mezery |
| – velikost písmen | jak je / VELKÁ / malá | „ZÁDA DUB“ |
| – vzhled řádku | výška podle popisky nebo vlastní, tučně | číslo místnosti je větší a tučné |
| – podmínka | nepovinná | řádek jen když platí, třeba parapet > 0 |
| Prázdný údaj | vynechat (výchozí) / pomlčka | vynechaný údaj vezme i řádek, který by zůstal prázdný |
| **Tvar** | kolečko, elipsa, rámeček, polička, nic | polička = vodorovná čára, na kterou navazuje odkazová čára |
| – čára za řádkem | žádná, nebo za 1., 2.… | u poličky text nad a pod, u kroužku a rámečku dělicí čára |
| – výplň | bez / barva papíru / vlastní | barva papíru zakryje kresbu pod textem |
| **Velikost na výkrese** | mm na papíře, výchozí 8 | průměr kolečka, u ostatních výška tvaru; bez tvaru výška písma |
| – dlouhý text | protáhnout do oválu (výchozí) / zmenšit písmo | ovál drží výšku i čitelnost: A05.12 |
| **Písmo** | rodina, výška na papíře, tučně, kurzíva, barva | výška nevyplněná = podle velikosti v poměru typu (kolečko 8 mm → písmo 2,5 mm), ostatní podle stylu |
| Zarovnání řádků | od čáry / vlevo / na střed / vpravo | od čáry = podle strany, na které text stojí |
| **Čára** | pero (číslo), barva, typ čáry | nevyplněné = z funkce grafiky (základy 11, 32) |
| **Odkazová čára** | automaticky / vypnuto; rovná / lomená; konec tečka, šipka, nic | pravidlo v 3.6 |
| Natočení | vodorovně / podle prvku, čitelně | dveře: podle prvku |

Prázdná celá popiska ukáže „?“ na obrazovce i v tisku, jako dnes stěna bez značky. Chybějící označení má být vidět.

### 3.3 Pole jsou pole výkazu

- Seznam polí druhu prvku = pole jeho zdroje výkazu (`SCHEDULE_SOURCE_DEFS`). Nové pole se přidá jednou a je na obou
  místech. Pole, která dávají smysl jen v tabulce (Počet, Pořadí), se v popisce nenabízejí.
- Zdroj výkazu dnes vrací řádky bez id prvku. Doplní se funkce „hodnoty jednoho prvku“, ze které se složí řádek výkazu
  i popiska. Je to hlavní zásah do dnešního kódu.
- **Společné filtrování.** Podmínka „pole – porovnání – hodnota“ (je, není, větší, menší, obsahuje, je prázdné) bude jedna
  funkce jádra pro podmínku řádku, hromadné popsání a později filtr výkazu.

### 3.4 Který typ se použije

1. **Vlastní typ kusu**, když ho někdo popisce výslovně dal.
2. **Typ podle stylu pohledu** (Studie, Projekt, Nábytek…), když ho styl má nastavený.
3. **Výchozí typ projektu** pro daný druh a místo.

Nová popiska se vkládá „podle stylu“. Kdo styly nenastavuje, má všude výchozí typ a o pravidle neví. Rozhodnutí
v kap. 10. Karta „proč“ (základ 11) řekne, odkud typ je.

### 3.5 Chování kusu

- Kus má jen polohu, volbu typu, vypnutí čáry a zámek. Jiný vzhled nebo velikost jedné popisky = **Duplikovat typ**,
  jinak by změna typu nepřepsala všechno.
- **Popiska jde s prvkem.** Ukládá se posun od středu kusu v jeho osách (jako `tagOffset` okna), ne bod na výkrese.
  Při otočení skříně zůstane text vodorovně.
- **Smazaný prvek:** zůstává schválené chování z I1c – popiska nábytku nechá poslední text i místo a
  Kontrola modelu ji ukáže. Popisky stěn, oken a dveří mizí s prvkem jako dnes.
- **Přepis textu na výkrese:** dvojklik na označení v popisce přepíše označení prvku (Revit), ne text. U vypočtených
  údajů (rozměr, místnost) se nenabízí. Pevný text = *Zrušit vazbu*, jako dnes.
- Viditelnost řídí skupina anotací a strom vrstev jako dnes. Popisky nábytku se přesunou z větve Texty do větve
  **Anotace › Popisky › Nábytek**, aby šly vypnout bez poznámek; v pohledech, kde jsou Texty skryté, se jejich stav převezme.
- Hromadné popsání nabídne volbu *jen jednou za stejné označení v místnosti* (výchozí vypnuto).

### 3.6 Odkazová čára

- **Automaticky:** čára se kreslí, když popiska leží **celá mimo obrys prvku** v půdorysu nebo pohledu. Dokud se ho dotýká, je
  jasné, čí je, a čára by jen překážela. Posuzuje se v měřítku pohledu: kolečko 8 mm je v 1 : 100 větší než v 1 : 50.
- Vede od okraje tvaru nejkratší cestou ke středu prvku a končí **uvnitř obrysu tečkou** (šipka na hraně, když ji typ má). Při
  tažení se čára ukazuje živě. Žádný bod čáry se neukládá, po posunu skříně se spočítá znovu.
- **Vypnuto** v typu platí pro všechny jeho popisky, u kusu jen pro něj. Kus může mít *Podle typu / Automaticky / Vypnuto*.

| Prvek | Výchozí | Proč |
|---|---|---|
| Nábytek | automaticky | rozhodl uživatel |
| Okno, dveře – kolečko | automaticky | kolečko leží před stěnou, čára tedy zůstane jako dnes; po přetažení na okno zmizí |
| Dveře – šířka / výška | bez čáry | popiska má vlastní čáru v ose otvoru |
| Stěna | vypnuto | kolečko sedí u líce, s čarou by se výkresy změnily; automatika se hodí, až půjde značka odtáhnout |
| Krov, střešní okno, elektro (P6) | automaticky | u sloupku v půdorysu to tak krov dělá už dnes |
| Místnost (P6) | automaticky | malá místnost, razítko vedle; ručně lomená čára zůstane |

### 3.7 Výchozí typy

| Typ | Druh, místo | Řádky | Tvar |
|---|---|---|---|
| Nábytek – kolečko **(výchozí)** | nábytek, volně | `{Označení}` | kolečko, čára automaticky |
| Nábytek – kolečko a rozměr | nábytek, volně | `{Označení}` · pod tvarem `{Šířka} × {Hloubka}` | kolečko, čára automaticky |
| Nábytek – text s čarou (dnešní) | nábytek, volně | `{Označení}` | polička, tečka |
| Okno – kolečko **(výchozí)** | okno, před lícem | `{Označení}` | kolečko 8 mm |
| Dveře – kolečko **(výchozí)** | dveře, před lícem | `{Označení}` | kolečko 8 mm |
| Dveře – šířka / výška **(výchozí)** | dveře, v ose | `{Průchod}` · `{Výška otvoru}` | čára za 1. řádkem |
| Stěna – značka typu **(výchozí)** | stěna, u líce | `{Značka}` | kolečko 6,25 mm |

Vzhled výchozího kolečka (velikost, výplň, pero) se převezme z náhledu *popiska-nabytku*, až ho uživatel schválí. Velikosti
v tabulce platí pro dnešní výšku popisu 2,5 mm. *Vrátit výchozí* obnoví tovární podobu.

### 3.8 Kde jsou typy uložené a jak se přenášejí

- V **nastavení zobrazení** projektu (`display.labelTypes`) vedle šraf a stylů. Tím jdou se stylem v balíčku JSON
  (základ 31), v šabloně projektu a v *Převzít nastavení* (nová část „Typy popisek“, při stejném názvu přepsat).
- **Schránka:** popiska vložená do jiného projektu si vezme svůj typ stejně jako stěna svůj; při shodě názvu a rozdílném
  obsahu vznikne „(2)“.
- **Knihovna** = vestavěné typy s odkazem na zdroj (základ 21); v pravém panelu Knihovna nic nepřibude.

### 3.9 Typy textu (TX) a společný základ

Typy textu jsou zatím jen záměr (`STAV-vykresy.md`, riziko 8). Písmo v typu popisky proto dostane **stejný tvar dat, jaký
TX použije**, a později na typ textu smí odkázat. Volný text a razítko výkresu se tímto návrhem nemění.

## 4. Co převést kdy

| Popiska | Kdy | Proč |
|---|---|---|
| **Nábytek** (skříně, předměty, spotřebiče, zařizovací předměty) | hned, P1 | přání uživatele; navazuje na *popiska-nabytku* |
| **Okna a dveře** | hned, P3 | stejný kroužek, chybí volba obsahu |
| **Značka typu stěny** | hned, P4 | malá, odstraní třetí kopii kroužku |
| Dílce skříně v pohledu | později, P6 | tabulka textů podle role; patří k `navrh-vykres-interieru.md` 4.4, řádky a pole to umějí |
| Razítko místnosti | později, P6 | už dnes má volbu údajů; převod přidá rámeček a předpony, je na něm ale závislých nejvíc výkresů |
| Střešní okna, krov, elektro | později, P6 | fungují, stačí převést obsah |
| Deska, střecha, obecně „popiska čehokoli s výkazem“ | později, P6 | nová schopnost, dnes neexistuje |
| **Popis skladby** | nechat | schválený tvar podle výkresu uživatele, seznam vrstev není řádek polí |
| Schodiště, zkratka spotřebiče, kóty, značky řezů, vpusti a spád | nechat | vlastní mechanismy, formát podle normy |

## 5. Okno editoru (podklad pro maketu)

### 5.1 Seznam řádků, nebo kreslení v Editoru 2D?

**Doporučuji seznam řádků a předvolby tvaru.** Kreslit popisku v Editoru 2D by znamenalo řešit, jak se obrys natáhne podle
textu, a AI by musela kreslit, místo aby napsala dva řádky. Přesně to lidem vadí na editoru rodin v Revitu. Zvláštní obrys
(šestiúhelník, praporek) může přijít po etapě ED7 jako tvar „Vlastní“ = blok z Editoru 2D s textovými poli.

### 5.2 Kde se otevře

- **Editor typů › záložka Popisky** (`TypeEditorDialog`, za Povrchy, před Materiály). Okno, hlavička, záložky a patička
  zůstávají, mění se jen tělo o třech sloupcích.
- Z **informačního panelu** popisky a prvku tlačítkem *Upravit typ…*; otevře se rovnou na použitém typu.
- Z **Nastavení zobrazení** u položek *Popiska okna*, *Popiska dveří*, *Označení dveří*: vedle zaškrtnutí je výběr typu
  a odkaz *Upravit typ…*.

### 5.3 Rozvržení (okno 1366 × 768, 1 rem = 12 px)

Okno asi 1311 × 691 px. Sloupce: seznam 22 rem, náhled zbytek, vlastnosti 42 rem (ostatní záložky 28 a 46 rem).

**Vlevo – seznam typů.** Nahoře pole *Hledat typ…*. Pod ním skupiny **Nábytek, Okna, Dveře, Stěny**; nadpis skupiny
v `--muted`. Řádek typu, výška 4,4 rem: malý obrázek popisky 5 × 3 rem, název, pod ním „výchozí · 14 popisek“ nebo
„nepoužitý“. Vybraný řádek `--accent-soft` s rámem `--accent`. Dole tlačítko **Nový typ ▾** (levý klik: Nábytek, Okno,
Dveře, Stěna) a „Další ▾“ (Duplikovat, Nastavit jako výchozí, Vrátit výchozí podobu, Smazat).

**Uprostřed – náhled.** Bílý papír (`--preview-bg`), popiska aspoň čtyřikrát zvětšená, za ní šedě skutečný prvek v
půdorysu. Nahoře řádek: vlevo výběr **Ukázat na: A01 Šatní skříň ▾** (prvky projektu, na konci *Vzorový prvek*), vpravo
přepínač **Detail / Na výkrese 1 : 50**. Druhá poloha ukáže popisku ve skutečné velikosti vůči okolí. Klik na řádek textu
v náhledu vybere tentýž řádek vpravo. Popisku jde v náhledu **odtáhnout** a vyzkoušet čáru. Pod náhledem věta v `--muted`: „Změna se
projeví u 14 popisek v 6 pohledech.“

**Vpravo – vlastnosti.** Nahoře název typu (pole) a pod ním druh prvku. Pak čtyři sekce podle příručky, kap. 5:

1. **Obsah** (otevřená). Každý řádek popisky je jeden rámeček přes celou šířku: vlevo úchop pro změnu pořadí, uprostřed
   štítky, vpravo ×.
   - Štítek pole má podklad `--accent-soft` a český název: `Šířka`. Pevný text je mezi štítky psaný přímo: ` × `.
   - **+ Pole ▾** na konci řádku otevře nabídku polí druhu po skupinách (Označení, Rozměry, Materiál, Umístění, Stav)
     s hledáním; vpravo v řádku nabídky je hodnota ukázkového prvku („Šířka – 600 mm“).
   - **Klik na štítek** otevře malou kartu: Předpona, Přípona, Jednotka, Desetinná místa, Písmena (Aa / AA / aa), Odebrat.
   - Pod řádky **+ Řádek** a přepínač **Prázdný údaj: Vynechat / Pomlčka**.
   - Vybraný řádek ukáže pod sebou ještě: Poloha (V tvaru / Pod tvarem), Výška písma (podle popisky), Tučně, *Jen když…* (podmínka).
2. **Tvar a velikost** (po startu také otevřená). Pět obrázkových tlačítek v řadě: Kolečko, Elipsa, Rámeček, Polička, Nic. Pod
   nimi **Velikost na výkrese** – číslo v mm s tlačítky − a + po 0,5 mm (rozsah 4 až 20) a vedle šedě „v 1 : 50 je to 400 mm“.
   Dál *Dlouhý text* (Ovál / Zmenšit), *Čára za řádkem* (Žádná / 1 / 2…), *Výplň* (Bez / Papír / Barva).
3. **Písmo a čára.** Písmo, Výška (mm; „podle velikosti“), Tučně, Kurzíva, Zarovnání, Barva textu, Pero, Barva čáry. Hodnota
   převzatá ze stylu je v `--muted` s textem „podle stylu“; vlastní hodnota má křížek zpět.
4. **Odkazová čára.** Segmenty *Automaticky / Vypnuto*, pod nimi šedá věta „Kreslí se, když je popiska mimo prvek.“ Dál *Rovná /
   Lomená* a zakončení *Tečka / Šipka / Nic*. U místa bez čáry sekce chybí.

Sbalená sekce ukazuje souhrn hodnotami: „A01 / 600 × 560“, „kolečko 8 mm“, „2,5 mm, pero 1“, „automaticky, tečka“.

**Patička:** vpravo *Hotovo*. Každá změna platí hned a jde vrátit Zpět, tlačítko Použít není.

### 5.4 Stavy, které má maketa ukázat

| č. | Stav | Motiv |
|---|---|---|
| 1 | výchozí kolečko nábytku na skříni A01, bez čáry; Obsah a Tvar otevřené | světlý |
| 2 | A01 v kolečku a „600 × 560“ pod ním, otevřená karta štítku Šířka | světlý |
| 3 | nabídka + Pole ▾ s hledáním a hodnotami | světlý |
| 4 | kolečko odtažené mimo skříň, čára se nakreslila; sekce Odkazová čára otevřená | tmavý |
| 5 | dveře: šířka nad čarou, výška pod ní, náhled v ose otvoru | světlý |
| 6 | prázdný údaj: skříň bez materiálu, řádek v náhledu chybí, vpravo „u tohoto prvku prázdné“; vedle něj řádek bez pole a textu s `--warn` „Nekreslí se.“ | tmavý |
| 7 | smazání používaného typu: okno `sm` „Typ používá 14 popisek. Převést je na: [typ ▾]“ | světlý |
| 8 | informační panel vybrané popisky (5.5) | světlý |
| 9 | okno při velikosti Velké, 1366 × 768, velikost popisky 12 mm a dlouhé označení v oválu | tmavý |

### 5.5 Informační panel

- **Popiska nábytku:** hlava „Popiska · A01 Šatní skříň“. Sekce *Typ*: výběr s obrázkem (první volba „Podle stylu –
  Nábytek – kolečko“), *Upravit typ…*, pod ním šedě velikost „8 mm (z typu)“. Sekce *Poloha*: Odkazová čára
  *Podle typu / Automaticky / Vypnuto*, *Výchozí místo*, zámek. Dole *Zrušit vazbu*. Údaje a písmo tu nejsou, jsou v typu.
- **Skříň, okno, dveře, stěna:** v sekci s označením řádek *Popiska* s názvem typu a *Upravit typ…*.
- **Bez výběru** zůstává skupina *Popsat najednou*; každý řádek dostane ▾ s výběrem typu a místnosti.
- **Nástroj Popiska** se nemění: klik do prvku vloží jeho popisku, klik jinam obyčejný text s čarou.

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
| `label.move { labelIds, offset \| null }` | posun od výchozího místa; null = zpět |
| `label.setLeader { labelIds \| elementIds, leader: auto \| off \| null }` | čára u kusu; null = podle typu |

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
  "params": { "target": "furniture", "rows": ["{Označení}", "{Šířka} × {Hloubka}"] } }
```

Výsledek: všechny popisky nábytku s výchozím typem ukážou A01 v kolečku a pod ním 600 × 560 (u kolečka jde
druhý a další řádek pod tvar, pokud příkaz neřekne jinak). Odpověď řekne, kolik popisek se změnilo a kolik má vlastní typ.

Další věty do scénáře: „popisky nábytku zvětši na 10 mm“, „u A03 vypni čáru“, „označení oken dej do rámečku“, „u dveří
přidej D01 nad šířku“, „ve výkresu nábytku přidej materiál, v půdorysu ho nech být“, „popiš jen skříně v kuchyni“.

## 7. Data

```ts
interface LabelType {                      // display.labelTypes
  id; name; source?: LibraryRef; target: LabelTarget; // 'furniture' | 'window' | 'door' | 'wall' | …
  rows: LabelRow[]; lineAfter: number | null; empty: 'skip' | 'dash';
  shape: { kind: 'none' | 'shelf' | 'rect' | 'circle' | 'ellipse'; fill: null | 'paper' | string; long: 'oval' | 'shrink' };
  size: { mm: number | null; ratio: number }; // mm na papíře; ratio = velikost : výška písma (3,2; stěna 2,5)
  text: TextStyleData;                     // rodina, výška, tučně, kurzíva, barva; null = podle stylu; stejný tvar pro TX
  align: 'leader' | 'left' | 'center' | 'right'; rotation: 'horizontal' | 'element';
  line: { pen: number | null; color: string | null; lineType: LineType | null };
  leader: { show: 'auto' | 'off'; path: 'straight' | 'elbow'; end: 'dot' | 'arrow' | 'none' };
}
interface LabelRow { parts: LabelPart[]; below?: boolean; height?: number; bold?: boolean; when?: FieldCondition }
type LabelPart = { text: string }
  | { field: string; prefix?: string; suffix?: string; unit?: 'mm' | 'cm' | 'm'; decimals?: number; case?: 'upper' | 'lower' };
```

- **Popiska nábytku:** převezme se zápis, který zavede *popiska-nabytku*. Návrh od něj potřebuje jen `elementId`, `typeId?`,
  `offset?` (posun od středu kusu) a `leader?`. Vlastní výšku, písmo a pero navázaná popiska přestane číst.
- **Velikost v okně je vždy v mm.** Vestavěný typ má `mm: null` = výška popisu stylu × `ratio`, aby se výkresy s jinou výškou
  popisu nezměnily; první přepsání uloží mm a výška písma se dopočítá zpět (mm : `ratio`).
- **Značka stěny** dostane `typeId?`. **Okna a dveře** typ u kusu nemají, `tagOffset` zůstává, přibude `leader?`.
- **Styl** dostane `labelTypes?: { 'furniture': id, 'window.tag': id, 'door.tag': id, 'door.label': id, 'wall': id }`.
- **Verze:** `SCHEMA_VERSION` +1 a `DISPLAY_SCHEMA_VERSION` +1 v P1; podle potřeby znovu +1 v P3, P4 a P5. Číslo se určí až při
  slučování (dnes 141).
- **Převod:** vývojová fáze převod nežádá. Navrhuji přesto jeden malý (do 40 řádků), protože zadání říká „nic se nemá samo
  změnit“: kolečko s označením dostane výchozí typ, popiska s dalšími údaji založí typ se stejným obsahem. Ruční
  písmo a barva jednotlivé popisky se nepřevedou. Koordinátor ho může škrtnout.

## 8. Etapy

Každá etapa má scénu `?ukazka=`, stránku nápovědy a krok ve scénáři AI. P1 mění formát, proto jde do `nahledy/`; ostatní za
přepínačem `?flags=popisky`, pokud samy nemění formát.

| Etapa | Obsah | Dní |
|---|---|---|
| **P1 Jádro a nábytek** | typ popisky, hodnoty jednoho prvku ze zdroje výkazu, skládání řádků, společná kresba, velikost, čára, výchozí typy, příkazy a dotazy; staví na *popiska-nabytku* | 1,5 |
| **Maketa** | okno podle kap. 5 (před P2, souběžně s P1) | 0,5 |
| **P2 Okno editoru** | záložka Popisky, náhled, informační panel, výběr typu při vložení | 1,5 |
| **P3 Okna a dveře** | kresba z typu, výběr typu ve stylu, pole Označení a Průchod ve výkazu | 1 |
| **P4 Stěny a přenos** | značka stěny z typu, Převzít nastavení, balíček zobrazení, schránka, větev Popisky › Nábytek ve stromu vrstev | 1 |
| **P5 Řezy a hromadné popsání** | popiska v řezu a pohledu, popsat s podmínkou, přepis označení dvojklikem | 1–1,5 |
| P6 Další druhy (na pokyn) | podle kap. 4, po druzích; tvar „Vlastní“ z Editoru 2D a napojení na typy textu | 0,5–1 na druh |

Že popiska jde se skříní, patří už do *popiska-nabytku*: kolečko ležící na skříni nesmí zůstat stát. Jinak se to doplní v P1.

### 8.1 Akceptační příklady

**P1**
1. Scény nábytku se po zavedení kreslí stejně jako po sloučení *popiska-nabytku*, zlaté snímky se nezmění.
2. `labelType.update { target: 'furniture', rows: ['{Označení}', '{Šířka} × {Hloubka}'] }`: skříň 600 × 560 má v kolečku
   A01 a pod ním 600 × 560. Tři stejné skříně mají stejnou popisku. Jeden krok Zpět vrátí všechno.
3. Skříň rozšířená na 800 má 800 v popisce i ve výpisu. Řádek `{Materiál}` s předponou „mat.: “ u kusu bez materiálu zmizí i s předponou a nenechá mezeru.
4. Neznámé pole `{Šířkaa}` se odmítne s nabídkou „Šířka“. Popiska s vlastním typem se změnou výchozího typu nezmění.
5. Kolečko na skříni čáru nemá; odtažené celé mimo ji má; vrácené ji ztratí. `label.setLeader` *off* ji u tohoto kusu
   schová, u ostatních zůstane.
6. Velikost 8 → 12 mm: kolečka i písmo se zvětší ve všech pohledech, v 1 : 50 i 1 : 100 mají na papíře 12 mm.

**P2**
1. Editor typů › Popisky: + Řádek, + Pole Šířka, text „ × “, + Pole Hloubka dá stejná data jako příkaz z P1/2.
2. Smazání typu se 14 popiskami se zeptá na náhradu; po potvrzení jich má 14 nový typ.
3. V 1366 × 768 a ve velikosti Velké není vodorovný posuvník.

**P3**
1. Scéna `okna-popisky` beze změny snímku.
2. Typ dveří se změní na `{Označení}` / `{Průchod} / {Výška otvoru}`: v ose dveří stojí D01 a pod ním 800 / 1 970.
3. Styl Studie má jiný typ okna než Projekt: přepnutí stylu změní kroužek na rámeček, data okna se nezmění.
4. Výkaz oken nabídne pole Označení a ukáže O01.

**P4**
1. Kroužek S1 beze změny snímku; typ stěny `{Značka}` / `{Tloušťka}` ukáže S1 / 300.
2. Balíček stylu Projekt vložený do jiného projektu přinese i jeho typy popisek; totéž skříň vložená schránkou.
3. Vypnutí vrstvy Popisky › Nábytek nechá volné texty vidět.

**P5**
1. Popiska nábytku v řezu ukazuje totéž co v půdorysu a změní se s ním.
2. „Popiš jen skříně vyšší než 2 m“ popíše jen je; druhé spuštění nepřidá nic.

### 8.2 Dotčené soubory

- **P1:** nová složka `packages/core/src/label/` (typy, výchozí, skládání řádků, rozvržení, kresba, podmínka); `schedule/fields.ts`,
  `source-furniture.ts`; `furniture/label.ts`, `drafting/draw-text.ts`, `text.ts`, `types.ts`; `commands/label/`,
  `commands/furniture/labels.ts` (zrušit), `commands/draft/shared.ts`; `queries/label-types.ts`; `style/types.ts`, `package-schema.ts`;
  `standards/parts.ts`, `clipboard/def-rules.ts` (zařazení nové části hlídá test).
- **P2–P5:** `apps/web/src/ui/type-editor/`, `ui/infobox/`, `ui/furniture/FurnitureLabels.tsx`; `window/plan-tags.ts`,
  `schedule/source-windows.ts`, `tools/select/window-tag-mode.ts`; `tag/`, `style/`; `furniture/label-place.ts`, `section/drafts.ts`.

### 8.3 Rizika

| Riziko | Co s ním |
|---|---|
| Zásah do zdrojů výkazů rozbije výkazy | nejdřív samostatný commit beze změny chování; stávající testy výkazů musí projít bez úprav |
| Rychlost: hodnoty prvku by se počítaly pro každou popisku znovu | spočítat jednou na model (`modelMemo`), jako dnes `allFurnitureFacts` |
| Šířka textu je v jádře jen odhad, rámeček a kroužek nemusí sednout u širšího písma | rezerva jako v razítku výkresu (1,25), v maketě a e2e zkusit nejdelší text; dlouhý text dá ovál |
| Horní skříňka nad spodní: kolečka obou padnou na stejné místo | *Popsat vše* položí druhé vedle prvního; obecné vyhýbání popisek návrh neřeší |
| Souběh se sessions nábytku, šablon a 3D tvarů | P1 začít až po sloučení `nahledy/popiska-nabytku`; P2 až po dokončení úprav Editoru typů, pokud nějaké běží |

## 9. Rozhodl Code (k potvrzení)

1. Typ popisky patří do nastavení zobrazení, ne k typům prvků: přenáší se se stylem.
2. Kus nemá vlastní písmo, barvu ani velikost; jiný vzhled = duplikát typu (Revit). Výjimka je vypnutá čára (rozhodl uživatel).
3. Generované popisky oken a dveří zůstávají generované a zapíná je styl, nestanou se z nich vložené anotace.
4. Prázdný údaj zmizí i s předponou, příponou a prázdným řádkem. Pomlčka je volba.
5. Popiska smazaného kusu nábytku zůstává s posledním textem (schváleno v I1c), i když Archicad ji maže.
6. Čísla v popisce nábytku jsou bez mezery v tisících jako dnes ve výpisu, u dveří s mezerou jako dnes na výkrese; mění se v typu.
7. Tvar se nekreslí v Editoru 2D; úplně prázdná popiska ukáže „?“.
8. „Mimo skříň“ = celá popiska mimo obrys, ne jen její střed. Stejné chování čáry mají i okna a dveře; stěna má čáru vypnutou, aby se výkresy nezměnily.
9. S velikostí popisky se mění i písmo, dokud výška písma není zadaná zvlášť. Dlouhé označení dá ovál, ne menší písmo.

## 10. Otázka pro uživatele

**Smí mít stejný nábytek na různých výkresech různou popisku?**

- **Ano, podle stylu pohledu (doporučuji).** V půdorysu stavby stačí kolečko A01, ve výkresu nábytku je pod ním rozměr
  nebo materiál. Popiska se vloží jednou a každý výkres si ji ukáže po svém. Kdo nic nenastaví, má ji všude stejnou.
- **Ne, všude stejná.** O jedno nastavení méně. Podrobnější popiska ve výkresu nábytku by pak byla druhá popiska
  téhož kusu, zapínaná vrstvou.

Rozhodnutí mění data už v etapě P1, proto je potřeba před ní. Maketa okna na něm závisí jen v informačním panelu (stav 8).
