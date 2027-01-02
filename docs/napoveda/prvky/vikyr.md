---
id: vikyr
nazev: Vikýř
oddil: Prvky stavby
poradi: 36
nastroje: [dormer]
---
**Vikýř** je nástavba v šikmé střeše s oknem v čele. BIM-light dělá **pultový vikýř** jako sestavu dílů, které
se počítají najednou: **čelní stěna**, dvě **bočnice** (trojúhelníky mezi hlavní střechou a střechou vikýře),
**pultová střecha vikýře**, **otvor v hlavní střeše** a **výměny v krovu**. Každý díl je samostatný prvek
(výkaz stěn, střech, kusovník krovu), ale mění se společně z nastavení vikýře.

## Jak na to

1. Nástroj **Vikýř** v paletě vlevo (ikona střechy s vikýřem).
2. V info boxu nastav **Čelo**: *Na střeše* (vikýř v ploše střechy, parapet nad krytinou), nebo *V líci
   fasády* (čelo stojí od podlahy a přeruší okap – francouzská okna do podlahy). Dál šířku, výšku čela, sklon
   a přesahy střechy vikýře, počet oken v čele a okno.
3. Najeď nad rovinu střechy – ukáže se náhled celého vikýře. Klik = střed čela. U čela v líci fasády se čelo
   posune na okap (líc zdi).

**Střecha vikýře** dobíhá výchozím nastavením **na hřeben**: horní líc vzadu leží přesně na hřebeni hlavní
střechy a sklon se dopočítá z výšky čela (*Pod hřebenem o* ji sníží). Volba *Zadaným sklonem* nechá sklon
na tobě – střecha vikýře pak končí v ploše hlavní střechy. V obou případech se vrstvy střechy vikýře
seříznou horním lícem hlavní střechy (žádný klín ani překryv v řezu ani ve 3D). Přesah vikýře se chová jako přesah
hlavní střechy (viz [Přesah střechy](napoveda:presah-strechy)): krokve v něm jsou dřevo, podhled končí u stěny.

Výška čela se měří od spodku čela (horní líc hlavní střechy, u fasády spodek stěny) ke spodnímu líci krokví
vikýře. Když se vikýř do roviny střechy nevejde (je moc vysoký nebo blízko hřebene), nástroj ho nevloží
a napíše proč.

**Vikýř přes celou délku budovy** je jeden prvek: šířka jde zadat až do 60 m a do čela dáš řadu až 40 oken
(pole *Okna v čele (počet)*). Skutečnou šířku hlídá střecha. Na valbě vikýř nepřejde přes nároží – hláška řekne,
jak nejvýš může být na tom místě široký; nižší čelo nebo strmější střecha dovolí víc. Přesahuje-li přes
nároží jen boční přesah střechy, vikýř vznikne a hláška napíše, jaký přesah se vejde. Vyzkoušej ve scéně
[Vikýř přes celou délku budovy](ukazka:vikyr-siroky).

## Okap vikýře

**Okap** vikýře je buď *Jako typ střechy*, nebo **Dutý bedněný**: rovné svislé čelo z prken, vodorovný podhled od čela
k líci fasády a mezi nimi dutina bez krokví.

1. Vyber stěnu nebo střechu vikýře, v info boxu **Vikýř** zvol *Okap › Dutý bedněný*.
2. Zadej **Výšku čela okapu** (výchozí 300). Horní hrana čela je pod krytinou a zůstane, spodek podhledu se dopočítá
   a pod poli je vidět jako výška nad podlahou.
3. *Prkna okapu* je tloušťka čela i podhledu, *Materiál okapu* je výchozím nastavením stejný jako podbití.

Podhled nejde posadit výš, než je střecha nad zdí: moc nízké čelo program odmítne a napíše nejmenší výšku. Klesne-li
podhled pod horní hranu okna v čele, upozorní na to. Na bocích vikýře jde čelo i podhled ve sklonu střechy. Žlab zůstane
podle typu střechy, půdorys a hlavní střecha se nemění. Výkaz střech počítá m² podhledu, *Klempířské prvky* mají řádek
*Čelo okapu* s rozvinutou šířkou podle výšky.

Zkus si to ve scéně [Okap vikýře](ukazka:okap-vikyre). Hlavní okap nastavíš stejně v typu střechy, viz
[Přesah střechy](napoveda:presah-strechy).

## Rovný podhled ve vikýři

Zaškrtni u vikýře **Rovný podhled** a zadej **Světlou výšku** od podlahy místnosti (výchozí 2 500). Podhled jde od čela
mezi bočnicemi dozadu a posouvá se s vikýřem. Vzadu skončí sám jedním ze tří způsobů:

- dojde k šikmině hlavní střechy,
- je-li níž, zavře ho svislé čelo až k šikmině,
- má-li místnost podhled ve stejné výšce, naváže na něj a je z toho jedna plocha bez čáry a čela.

Pod poli je vidět hloubka podhledu, výška čela a nejvyšší možná světlá výška. Vyšší hodnotu program odmítne, podhled by
byl ve střeše vikýře. Skladbu má stejnou jako podhled místnosti, zateplení zůstane ve střeše vikýře. Je-li v tom místě
jiný podhled v jiné výšce, program upozorní. V půdorysu je vidět jen hrana zadního čela tence čárkovaně, plocha je ve
výkazu podhledů a místnost má pod vikýřem světlou výšku podhledu. Podhled upravený ručně zůstane, jak ho necháš, dokud
nedáš *Vrátit generátoru*. Smazáním se *Rovný podhled* vypne.

Zkus si to ve scéně [Rovný podhled ve vikýři](ukazka:podhled-vikyre).

## Podhled pod boční zdí

U zděného vikýře v líci fasády jde podhled šikminy pod boční zdí až k jejímu vnitřnímu líci a zeď začíná nad ním. Stejně
pod ní projde rovný strop podkroví a kaslík na trámu, zdola je tedy vidět souvislý podhled. Nic se nenastavuje a platí to
i pro odpojený vikýř. Zkus si to ve scéně [Podhled pod boční zdí vikýře](ukazka:podhled-bok-vikyre).

## Složit odpojený vikýř

*Odpojit* rozloží vikýř na samostatné stěny, střechu a otvor. Zpátky ho složíš takhle:

1. Vyber kterýkoli jeho díl: čelo, bočnici, střechu, otvor v hlavní střeše nebo podhled.
2. V info boxu klikni na **Složit zpět na vikýř**.

Program najde ostatní díly podle tvaru a polohy, přečte z nich míry a udělá zase vikýř se stejnými okny. Jde to i u vikýře
odpojeného dřív nebo nakresleného ručně, jen musí být pultový a jeho stěny připojené ke střeše (*Připojit ke střeše*). Díl, který se od spočítaného liší (jiný typ stěny, posunutí),
zůstane, jak je, a vikýř ho nepřepíše. *Vrátit generátoru* ho srovná. Chybí-li některý díl nebo jich nesedí víc než tři,
program nic nezmění a napíše, která stěna, která míra a o kolik nesedí; levá a pravá bočnice se myslí při pohledu na čelo
zvenku.

Zkus si to ve scéně [Složit zpět na vikýř](ukazka:slozit-vikyr).

**Složit s odchylkami** (zatím ve zkoušení): když díly nesedí, program nejdřív ukáže seznam odchylek a nic nezmění. U každého
dílu je dnešní míra, míra podle vikýře a rozdíl.

- **Srovná se podle vikýře:** nepřesnost do 10 mm, zadní konec bočnice schovaný ve střeše do 300 mm a obrys střechy vikýře
  nakreslený až po okraj přesahu. Viditelný tvar střechy se nezmění. Bočnice se nezkrátí tak, aby pod střechou zůstala mezera.
- **Zůstane ruční, jak je:** větší posun, jiný typ stěny, otvor jiného tvaru, střecha, která končí dřív. Takový díl vikýř
  nepřepisuje.
- **Výměry ve výkazech se změní:** typy a materiály, kterým složení změní délku, plochu nebo objem. Když tu část není, výkazy
  zůstanou stejné.

Tlačítko *Složit s odchylkami* vikýř složí, jeden krok Zpět vrátí všechno. Okna, skladby, obklady, kóty a popisky zůstanou.
Liší-li se nějaká míra o víc než 600 mm, chybí-li díl nebo se vikýř do střechy nevejde, složit nejde a program napíše proč.
Vyzkoušej ve scéně [Složit vikýř s odchylkami](ukazka:slozit-odchylky).

## Typ vikýře

**Typ vikýře** určuje tvar a **skladby dílů**: typ stěny čela, typ stěny bočnic a typ střechy vikýře
(*Jako hlavní střecha* = stejná skladba jako hlavní střecha). Vikýř sám nese jen rozměry a polohu – stejně
jako okno (typ + instance). První vikýř v projektu přinese výchozí typ **V1 Pultový – dřevěná rámová stěna**
(rámová stěna 260: omítka, EPS, OSB, KVH s minerální vatou, parozábrana, sádrokarton).

- Typ vyber v info boxu nástroje Vikýř nebo vybraného vikýře (pole *Typ vikýře*).
- *Upravit typ vikýře…* otevře **Editor typů › Vikýře** s velkým náhledem, viz
  [Typy schodišť a vikýřů](napoveda:typy-schodist). **Změna typu přestaví všechny vikýře toho typu.**
- Rohy čela a bočnic jsou **napojené** jako běžný roh stěn – vrstvy se v rohu potkají podle priorit (styl
  rohu jde změnit jako u každého rohu).
- Čelo **v líci fasády** přeruší nadezdívku pod sebou samo: stěna dostane prázdný otvor v šířce čela, který
  se posouvá s vikýřem. Smazaný otvor se už nevytvoří.

## Úpravy

- **Výkazy:** plocha hlavní střechy je bez otvoru pod vikýřem, okap se počítá jen tam, kde není přerušený, a výkaz
  povrchů má vnitřní líc čela a boků.
- Klikni na stěnu nebo střechu vikýře → info box **Vikýř**: všechna pole, poloha středu čela od začátku okapu
  a spočítané výšky. Změna přepočítá všechny díly; okna v čele se rozloží poměrně se šířkou.
- **Úchyty v půdorysu:** kolečko uprostřed čela posune vikýř, kolečka na koncích čela mění šířku (pohne se
  uchopený konec). Číslo a Enter zadá posun nebo šířku přesně.
- **Tah za otvor** (klik dovnitř vikýře) nebo **za střechu vikýře** posune také celý vikýř.
- Díl upravený ručně (např. posun bočnice) se **zamkne** – vikýř ho dál nepřepisuje. *Vrátit generátoru*
  zámky zruší, *Odpojit* nechá díly jako samostatné prvky (nepravidelný stávající vikýř), *Smazat vikýř*
  smaže díly i okna a střecha se zase uzavře. Přepis barvy nebo čáry díl nezamkne.
- **Kopie střechy vikýře** je samostatná střecha; vikýř ji nepřepočítává.
- Okno v čele je běžné okno (info box okna: typ, parapet, otevírání). Když se okno do čela nevejde, vikýř vznikne bez něj a hláška řekne proč.

## Přesná poloha: dočasné kóty

Klik na stěnu nebo střechu vikýře ukáže odstup jeho bočnic podél okapu – ke štítu, nároží,
střešnímu oknu nebo dalšímu vikýři. Klik na číslo, nová hodnota a **Enter** posune **celý vikýř** i s otvorem
ve střeše. Odstup od okapu se zadává v info boxu. Vyzkoušej ve scéně [Dočasné kóty dalších prvků](ukazka:docasne-koty-prvky-2).

## Krov a výměny

Když má hlavní střecha **krov** (generátor krovu), dostane u otvoru vikýře krajní krokve, krokve v otvoru se
přeruší na **dolní a horní výměně** a pozednice pod čelem v líci fasády se rozdělí. Výměny a krajní krokve
jsou nové prvky i ve stávajícím krovu. Střecha vikýře dostane vlastní krokve. Vše je v **Kusovníku krovu**.

## Typický postup – půdní vestavba s vikýřem

1. Stávající krov z generátoru (předvolba stojaté stolice, stav stávající), viz Krov.
2. Nástroj Vikýř, typ vikýře (skladby), čelo *V líci fasády*, šířka, výška čela, 2 okna, klik na okap –
   nadezdívka pod čelem se přeruší sama.
3. V Editoru typů › Vikýře dolaď skladbu čela, bočnic a střechy vikýře (přestaví všechny vikýře typu).
4. Řez vikýřem (nástroj Řez) a výkaz Kusovník krovu pro tesaře.
