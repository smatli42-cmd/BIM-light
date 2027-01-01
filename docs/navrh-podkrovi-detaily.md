# Detaily podkroví: pozednice, věnec, okap a podhled vikýře, kaslík

Stav: **návrh z 1. 1. 2027.** Kapitoly 1 (zeď pod pozednicí) a 5 (věnec) jsou hotové a schválené uživatelem 1. 1. 2027. Obrázky jsou vlastní schémata, míry
v příkladech jsou vymyšlené.

## Shrnutí na jednu obrazovku

Pět přání z praxe jsou vlastně čtyři detaily. Zeď pod pozednicí a věnec patří k sobě, protože v řezu sedí na sobě.

| Přání | Co jde už dnes | Co navrhuji |
| --- | --- | --- |
| **1. Zeď pod pozednicí** | Jen oklikou a krokve v přesahu přitom zmizí | Zdivo skončí rovně pod pozednicí, izolace a obklad dojdou pod bednění. **Samo, bez klikání.** |
| **5. Věnec na zdi** | Ano, jako trám ze železobetonu | U zdi zaškrtneš *Věnec*, výška 250. Drží se vršku zdi a má řádek ve výkazu. |
| **3. Okap vikýře** | Skoro: vlastní typ střechy jen pro vikýř, podhled ale nejde posadit níž | U vikýře zvolíš *Okap: dutý bedněný* a zadáš výšku čela. |
| **4. Vikýř s rovným podhledem** | Ano, podhled se kreslí zvlášť a s vikýřem se nehýbe | U vikýře zaškrtneš *Rovný podhled* a zadáš světlou výšku. Rozložený vikýř půjde *Složit zpět*. |
| **2. Kaslík s různou šířkou** | Ano, dva kaslíky za sebou, jeden s ručně zadaným dnem | Jeden kaslík se rozšíří sám tam, kde je ocel. |

**Doporučené pořadí:** zeď u pozednice s věncem → okap vikýře → podhled vikýře → kaslík → složení vikýře zpět.
První dvojice je vidět v každém řezu podkrovím. Složení vikýře je poslední, protože s novým okapem a podhledem ho už většinou nebude proč rozkládat.

**Nejdůležitější rozhodnutí:** 22. 12. 2026 jsi schválil, že zdivo vedle pozednice vystoupá až ke krokvím. Výrobci to kreslí jinak: zdivo nebo
věnec končí rovně v celé šířce a kolem pozednice je izolace [1, 2]. Otázka k tomu je na konci.

## 1. Zeď pod pozednicí po vrstvách

![Dnes zdivo stoupá vedle pozednice, nově končí rovně a izolace jde pod bednění](navrh-podkrovi-1-pozednice.svg)

**Praxe.** Isover kreslí zdivo ukončené věncem, na něm pozednici a fasádní izolaci vytaženou až pod bednění, seříznutou ve sklonu [1].
Rockwool má věnec a zdivo také rovné v celé šířce. Fasádní izolace u něj jde výš u izolace nad krokvemi, u izolace mezi krokvemi končí asi u koruny
věnce a navazuje na ni izolace střechy [2]. **Revit** umí vrstvám zdi zadat přesah nahoru, ale ne u zdi připojené ke střeše [3]. Uživatelé
Revitu i Archicadu si proto pomáhají dvěma zdmi vedle sebe nebo pomocnou střechou [4, 5].

**Jak to jde dnes (oklika):**

1. Pod pozednici nakresli trám ze železobetonu v plné šířce zdiva. Zdivo pod ním skončí rovně.
2. Editor typů › Střechy › typ › u vrstvy krokví *V přesahu pokračuje* = *ne*. Izolace zdi dojde pod bednění.

Cena za to: v přesahu nejsou krokve, nad zdí zůstane bílé místo a vnitřní omítka vyběhne až pod bednění.

**Nově** se zeď připojená ke střeše zachová podle vrstev sama:

| Část zdi | Kam dojde | Dá se změnit |
| --- | --- | --- |
| Nosná vrstva | rovně pod pozednici, v celé své šířce | *Ke sklonu* (jako dnes) |
| Vrstvy vně nosné (izolace, obklad, omítka) | pod bednění, seříznuté ve sklonu | *Pod krokve* (jako dnes) |
| Vrstvy uvnitř (omítka) | k šikmému podhledu, jako dnes | – |
| Místo kolem pozednice | vyplní se izolací | *Bez výplně* |

Nejčastější případ: **nula kroků** navíc, stačí zeď připojit ke střeše. Nastavení je u zdi a jde změnit u více zdí najednou.

- **Řez:** jako vpravo na obrázku. Krokev v přesahu začne až před izolací.
- **Půdorys:** beze změny. Jen když řez půdorysu projde nad korunou zdiva, ukáže izolaci a pozednici.
- **3D:** pod krytinou zmizí zubaté zdivo vedle pozednice. Zvenku jde obklad až pod bednění.
- **Výkaz:** zdiva ubude, izolace přibude. Výplň kolem pozednice má vlastní položku.

**Co má vyjít** (omítka 15, zdivo 300, izolace 150; sklon 30°, krokve 200; pozednice 140 × 140 s vrškem 1 200):

1. Zdivo končí rovně na **1 060** v celé šířce 300. Dnes vedle pozednice stoupá na 1 200 až 1 373.
2. Horní hrana izolace jde od **1 344** vně po **1 431** u zdiva. Dnes končí na 1 113 a 1 200.
3. Na metr délky ubude **0,036 m³** zdiva a přibude **0,035 m³** fasádní izolace. Výplň kolem pozednice má **0,048 m³**.
4. Pozednice vysoká 160: zdivo skončí na 1 040, izolace se nezmění.
5. Stejná zeď bez izolace: zdivo také rovně na 1 060, nad ním výplň až ke krokvím.
6. Štítová zeď a zeď bez pozednice: beze změny.
7. *Nosná vrstva: ke sklonu* vrátí přesně dnešní obrázek.

**Program upozorní**, když je pozednice mimo nosnou vrstvu, nebo když jsou nad jednou zdí dvě pozednice v různé výšce. Pak platí nižší z nich.

**Čemu to může ublížit:** změní se řezy a výkazy hotových projektů. Největší pozor chce místo, kde se potká izolace zdi s krokvemi v přesahu,
rohy pod štítem a nadezdívka přerušená vikýřem.

## 5. Věnec na zdi

![Věnec nahoře ve zdi a věnec pod pozednicí](navrh-podkrovi-5-venec.svg)

**Praxe.** Věnec je železobetonový pás, který svazuje zdi pod stropem nebo krovem. Je v šířce nosného zdiva a izolace jde před ním.
Rockwool a Isover ho pod pozednicí kreslí ve všech listech, které jsem četl [1, 2]. Bývá vysoký asi 200 až 250 mm, keramické zdivo má modul 250 [6]. Betonuje se do bednění,
nebo do věncovek, což jsou tenké tvárnice na líci [7]. **Revit** umí v typu zdi pás měřený od vršku [3].

**Jak to jde dnes:** nakresli na zeď *Trám (obecný)* 300 × 250 ze železobetonu. Zdivo se pod ním zastaví, pokud je zeď připojená ke střeše, a šrafa
je správně. Má dvě slabiny: při změně výšky zdi se neposune a ve výkazu je mezi trámy. Druhou cestou je pás nahoře v typu zdi: pro každou výšku
zdi je potřeba jiný typ a pod pozednicí se beton zase vytáhne vedle ní nahoru.

**Nově:** vyber zdi → *Vlastnosti › Věnec* → zaškrtnout.

| Nastavíš | Výchozí | Spočítá se |
| --- | --- | --- |
| Věnec | vypnuto | šířka = nosná vrstva |
| Výška | 250 | poloha od vršku zdi, pod pozednicí od jejího spodku |
| Materiál | železobeton | délka, objem |

- **Řez:** pás s šrafou železobetonu, izolace i omítka jdou před ním bez přerušení.
- **Půdorys:** věnec je vidět jen tam, kde jím řez půdorysu prochází, tedy hlavně u nízké nadezdívky.
- **3D:** pás jiného materiálu v nosné vrstvě, zpod omítky a izolace není vidět. V rozích se spojí.
- **Výkaz:** vlastní řádek *Věnce* s průřezem, délkou a objemem. Zdivo se o něj zmenší.

**Co má vyjít:**

1. Zeď vysoká 2 750, zdivo 300: zdivo do **2 500**, věnec 2 500 až 2 750, izolace od 0 do 2 750.
2. Stejná zeď zvýšená na 3 000: věnec se přesune na 2 750 až 3 000, typ zdi zůstane.
3. Nadezdívka z příkladu 1, věnec 200: beton **860 až 1 060**, zdivo do 860.
4. Dům 10 × 6 m přes líc zdiva 300, věnec 250 na všech zdech: délka **30,8 m**, objem **2,31 m³**.
5. Okno s horní hranou 2 600 ve zdi z příkladu 1: program upozorní, že zasahuje 100 mm do věnce. Sám nic neřeže.
6. Dosavadní věnce z trámů zůstanou, jak jsou.

**Čemu to může ublížit:** okna a překlady těsně pod stropem a výkaz zdiva. U betonového stropu bývá věnec součástí desky, tam ho nezapínej.

## 3. Okap vikýře

![Okap s viditelnými krokvemi a dutý bedněný okap](navrh-podkrovi-3-okap.svg)

**Praxe.** Rockwool má v obou listech dutý bedněný okap: vodorovný podhled z prken níž než konec krokve, svislé čelo, žlab a uvnitř dutinu [2].
Německy se mu říká *Kastengesims*. U vikýře se v diskusích radí okap nízký, aby nad oknem nevznikl těžký pás [8]. V Chief Architectu se výška podhledu řídí
výškou čela a uživatele mate, že se hýbe sama [9]. Proto má být ta výška vidět jako číslo. Podbití nesmí zavřít větrání, mřížka patří ke každému
poli mezi krokvemi [10].

**Jak to jde dnes:**

1. Editor typů › Střechy: zkopíruj typ střechy a pojmenuj ho třeba *Vikýř*.
2. U vrstvy krokví *V přesahu pokračuje* = *ne*, *Podbití okapu* = *vodorovně*, zapni *Čelní prkno* a zadej výšku.
3. V typu vikýře vyber tenhle typ střechy.

Dutina i čelo vyjdou správně. Podhled ale zůstane v jedné výšce, i když čelo prodloužíš.

**Nově:** u vikýře *Okap › Dutý bedněný*. Stejná volba bude i u typu střechy, aby hlavní okap a vikýř šly nastavit stejně.

| Nastavíš | Výchozí | Spočítá se |
| --- | --- | --- |
| Okap | jako typ střechy | – |
| Výška čela | 300 | výška spodku podhledu |
| Prkna | 20, materiál podbití | konec podhledu na líci fasády |
| Žlab | jako typ střechy | – |

- **Řez:** jako vpravo na obrázku, v dutině nejsou krokve.
- **Půdorys:** beze změny. **3D a pohled:** rovné čelo a rovný podhled, na bocích vikýře čelo ve sklonu.
- **Výkaz:** m² podhledu a m čela v dosavadních řádcích, rozvinutá šířka čela podle výšky.

**Co má vyjít** (přesah 450, sklon vikýře 6°, krokve 200, čelo vikýře 2 700):

1. Čelo 300: horní hrana 2 933, spodek podhledu **2 633**.
2. Čelo 350: horní hrana zůstane, spodek podhledu **2 583**.
3. Čelo 200: program odmítne a napíše, že nejméně jde **247**. Výš by podhled narazil do střechy nad zdí.
4. Přesah 300 místo 450: podhled je o 150 užší. Čelo 300 zůstane, spodek se posune na 2 649.
5. Podhled skončí na líci izolace. Dnes u vodorovného podbití počítaný tvar zajíždí až ke zdivu, u izolace 150 tedy o 150 mm dál.
6. Hlavní střecha se při změně okapu vikýře nezmění.

**Program upozorní**, když podhled klesne pod horní hranu okna v čele. **Čemu to může ublížit:** napojení čela na boky vikýře a délky žlabů.

## 4. Vikýř s rovným podhledem a složení zpět

![Rovný podhled s čelem vzadu a podhled, který dojde k šikmině](navrh-podkrovi-4-vikyr.svg)

**Praxe.** U pultového vikýře se výška čela odvozuje od toho, kde má být uvnitř rovný strop [11]. **Chief Architect** má vikýř jako jeden
prvek a výška stropu uvnitř je jedno z jeho základních polí. Rozložený vikýř už složit neumí [12]. V **Archicadu** uživatelé řeší hlavně
napojení vrstev vikýře na střechu [13]. Detail pultového vikýře s rovným podhledem od českého výrobce se najít nepodařilo.

**Jak to jde dnes:** nástrojem *Podhled* udělej v místnosti podhled se zadanou světlou výškou, nebo obkresli jen plochu vikýře. Pro zateplený
strop je *Strop podkroví* a nástroj *Spojit (E)*, střecha nad ním pak zůstane bez izolace. Při posunu vikýře se musí obojí upravit ručně.

**Nově, podhled:** u vikýře *Rovný podhled* a *Světlá výška* (výchozí 2 500 od podlahy místnosti).

- Podhled jde od čela mezi bočnicemi dozadu a posouvá se s vikýřem.
- Vzadu se ukončí sám: dojde k šikmině, naváže na stejně vysoký podhled místnosti, nebo dostane svislé čelo.
- Skladba je stejná jako podhled místnosti, izolace zůstává ve střeše vikýře.
- **Řez:** jako na obrázku. **Půdorys:** jen hrana čela tence čárkovaně. **3D:** zevnitř rovná plocha, zvenku beze změny.
- **Výkaz:** m² v řádku podhledů, místnost dostane světlou výšku pod vikýřem.

**Nově, složení zpět:** vyber kterýkoli díl → *Složit zpět na vikýř*. Program najde čelo, dvě bočnice, střechu a otvor, přečte z nich
míry a udělá vikýř. Nejde-li to, napíše proč a nic nezmění. Díl, který je jiný než vypočtený, zůstane ručně upravený se zámkem.

**Co má vyjít** (hlavní střecha 35°, vikýř šířky 3 400, čelo 2 700, sklon 6°):

1. Světlá výška 2 500: podhled hluboký **1 851** od líce čela, vzadu čelo vysoké **161**.
2. Světlá výška 2 690: podhled hluboký **1 892**, dojde k šikmině, bez čela.
3. Světlá výška 2 750: program odmítne, podhled by byl ve střeše. Napíše nejvyšší možnou výšku.
4. Místnost má rovný podhled také 2 500: jedna plocha bez čáry a bez čela.
5. Vikýř posunutý o 600: podhled jde s ním, jeden krok Zpět.
6. Rozložit a hned složit: stejné míry, okna i výkaz jako předtím.
7. Rozložit, bočnici dát jiný typ a složit: vikýř má původní míry, bočnice zůstane ručně upravená.
8. Chybí bočnice: program nic nezmění a napíše *Chybí levá bočnice*.

**Čemu to může ublížit:** místnosti pod vikýřem (světlá výška, plocha) a ručně nakreslenému podhledu na stejném místě. Na ten program upozorní.

## 2. Kaslík s různou šířkou

![Kaslík užší u trámu a širší u oceli](navrh-podkrovi-2-kaslik.svg)

**Praxe.** Zdroj k různé šířce kaslíku jsem nenašel, vychází to z přání a z běžné práce se sádrokartonem: obklad kopíruje, co je
uvnitř, a dno zůstává rovné. Krátké zúžení se nedělá, protože by vznikl zub navíc.

**Jak to jde dnes:** jeden kaslík na trám zkrať (*odsazení konce*) k začátku oceli, druhý založ jen na ocelové profily po obou stranách. Šířka
vyjde, dno druhého kaslíku ale přepiš ručně na stejnou výšku. V místě styku se kaslíky o pár centimetrů překryjí a počítají se jako dva.

**Nově** se nenastavuje nic: vyber trám i ocel → *Kaslík na trám*. Program šířku počítá po částech. Kdo chce jednu šířku, zadá ji jako dnes číslem.

- **Řez:** v každém místě skutečná šířka. **Půdorys:** čárkovaný obrys se zubem.
- **3D:** jeden souvislý kaslík s příčným čelem v místě změny. **Výkaz:** jeden řádek, skutečná plocha.

**Co má vyjít** (trám 160 × 240 délky 5 000, ocel 80 × 200 po obou stranách od 3 000 do konce, mezera 10, deska 12,5):

1. Šířka **205** v délce 3 000 a **365** v délce 2 045. Dnes je 365 všude.
2. Dno je po celé délce stejné, **2 438**, podle nejnižšího trámu.
3. Plocha dna **1,36 m²**, dnes 1,84 m².
4. Ocel jen na jedné straně: 285, kaslík se rozšíří jen tam.
5. Ocel od 200 do konce: celý kaslík má 365, kousek kratší než 300 se neužší.
6. Trám bez oceli: nic se nezmění.

**Čemu to může ublížit:** dosavadní kaslíky na trámech různé délky se v delší části zúží. Hlídat se musí navázání šikminy na hranu kaslíku.

## Rozhodl Code (změnitelné)

1. Věnec je vlastnost **zdi**, ne jejího typu. Stejné zdivo bývá jednou pod věncem a jednou pod deskou a typů by bylo dvakrát tolik.
   *Potvrdil uživatel 1. 1. 2027.*
2. Výplň kolem pozednice je z materiálu izolace zdi; nemá-li zeď izolaci, minerální vata. *Potvrdil uživatel 1. 1. 2027.*
3. Pozednice je trám s rolí *Pozednice* v ploše nosné vrstvy. Ostatní trámy zeď zastaví jen ve své šířce jako dnes.
   *Potvrdil uživatel 1. 1. 2027.*
4. Štítové zdi se nemění. *Potvrdil uživatel 1. 1. 2027.*
5. Okap zadává výška čela, ne výška podhledu. Čelo je vidět na fasádě a architekt ho kreslí jako první.
6. Na bocích vikýře jde podhled okapu ve sklonu, vodorovný je jen vpředu.
7. Podhled vikýře je ve výchozím stavu vypnutý, aby se hotové vikýře nezměnily.
8. Složení zpět pozná vikýř podle tvaru dílů, ne podle uložené paměti. Funguje tak i na vikýře rozložené dřív.
9. Kaslík nemění šířku při rozdílu pod 20 mm a v kusu kratším než 300 mm.

## Co nedělat

- Obecná pravidla „která vrstva projde kterou“ jako v Archicadu. Jsou mocná, ale právě na ně si lidé stěžují.
- Dvě zdi vedle sebe nebo druhou střechu pro přesah.
- Výztuž věnce, věncovky, věšáky podhledu a větrací mřížky jako prvky. Patří do popisku nebo detailu ve 2D.
- Sedlový a jiný vikýř. Návrh platí pro pultový.
- Tepelný výpočet a posouzení větrání. Mez z normy se nehlídá, rozhoduje projektant.

## Dopad a rozsah

| Krok | Nové údaje v souboru | Dávky práce | Kde se může něco pokazit |
| --- | --- | --- | --- |
| Zeď u pozednice | ano | 2 | řez, 3D, výkaz, IFC, místnosti |
| Věnec | ano | 1 | okna pod stropem, výkaz zdiva, IFC |
| Okap vikýře | ano | 1 až 2 | boky vikýře, žlaby |
| Podhled vikýře | ano | 2 | místnosti, podhledy |
| Kaslík | ne | 1 | navázání šikminy |
| Složit zpět | ne | 1 | rozpoznání upravených dílů |

Celkem **8 až 9 dávek**. Dávka je jedna funkce s ukázkou, nápovědou a schválením. Starší soubory se otevřou beze ztráty. Soubor uložený novou verzí ale
starší vydání neotevře, proto by nové údaje měly přijít společně v jednom vydání. Všechno půjde zadat i přes AI jedním příkazem. Další etapy
vikýře (krov, skladby) jsou podle [návrhu vikýře](navrh-vikyre.md) pozastavené a tohle je neotevírá.

## Jak jsem ověřoval a co zbývá

„Jde dnes“ a dnešní míry jsou ze zkušebních modelů ve vydání 5 (pozednice, věnec, okap, strop a podhled ve vikýři, kaslíky). Nové míry jsou dopočtené
z téže geometrie, program je zatím neumí. Podhled obkreslený jen v ploše vikýře a řádky výkazu jsem nezkoušel, ty jsou podle nápovědy a kódu.

Přečtené zdroje:

- [1] Isover, [detail okapu šikmé střechy](https://www.isover.cz/dokumenty/sikma-strecha-nadkrokevni-izolace/zelena-strecha-sikma-nadkrokevni-izolace-okapova-hrana.pdf)
- [2] Rockwool, [detaily šikmé střechy](https://www.rockwool.com/syssiteassets/rw-cz/dokumenty/cad-detaily/rw-detaily-sikme-strechy.pdf), listy 1.1.1.01 a 1.1.2.02
- [3] Autodesk Revit, [vrstvy zdi](https://help.autodesk.com/cloudhelp/2020/ENU/Revit-Model/files/GUID-93F44C38-8158-4F7D-94E3-C076E1367786.htm)
  a [pásy zdi](https://help.autodesk.com/cloudhelp/2020/ENU/Revit-Model/files/GUID-50482AF3-42C3-4993-A7B5-EB3E1C17FAE1.htm)
- [7] Estav, [pozední věnec a časté chyby](https://www.estav.cz/cz/10941.jak-spravne-udelat-a-vyztuzit-zelezobetonovy-pozedni-venec-domu-kde-se-delaji-nejcastejsi-chyby)
- [10] TZB-info, diskuse o [větrání okapu](https://forum.tzb-info.cz/142615-odvetrani-stresni-konstrukce)
  a [pozednici](https://forum.tzb-info.cz/114331-detail-u-pozednice-kotveni-provetrani-pultove-strechy)
- [12] Chief Architect, [automatický vikýř](https://www.chiefarchitect.com/support/article/KB-00648/creating-an-automatic-dormer.html)

Jen z výsledků hledání, stránky samotné jsem nečetl:

- [4] Fórum Revit, [připojit jen nosné vrstvy](https://forums.autodesk.com/t5/revit-architecture-forum/attach-top-bottom-core-layers-only/td-p/11872192)
- [5] Fórum Archicad, [skladby zdí a střech](https://community.graphisoft.com/t5/Modeling/Joining-Composite-Walls-and-Composite-Roofs/m-p/706539)
- [6] Wienerberger, [podklad pro navrhování](https://www.wienerberger.cz/content/dam/wienerberger/czech-republic/marketing/documents-magazines/instructions-guidelines/CZ_Podklad_pro_navrhovani.pdf)
- [8] Bauexpertenforum, [úzké čelo pultového vikýře](https://www.bauexpertenforum.de/threads/gedaemmte-schleppgaube-mit-schmaler-stirnseite-moeglich.146614/)
- [9] ChiefTalk, [měnící se výška podhledu](https://chieftalk.chiefarchitect.com/topic/30674-roof-soffits-changing-the-level)
- [11] Fine Homebuilding, [pultový vikýř](https://finehomebuilding.com/2008/11/12/frame-a-classic-shed-dormer)
- [13] Fórum Archicad, [napojení vikýře na střechu](https://community.graphisoft.com/t5/Modeling/Composite-Dormers-cleanly-connected-to-Roof/td-p/670237)

Nenašlo se: český detail pultového vikýře s rovným podhledem, zdroj k šířce kaslíku a výška věnce jako předpis.

## Otázka k rozhodnutí

**Má zdivo končit pod pozednicí rovně v celé šířce u všech zdí, i v rozdělaných projektech?** Doporučuji ano: je to běžný detail a nic se
nenastavuje. Řezy a výkazy rozdělaných projektů se tím trochu změní. Druhá možnost je zapnout to jen u nových zdí a staré přepínat ručně.
