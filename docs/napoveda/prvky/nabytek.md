---
id: nabytek
nazev: Nábytek na míru (skříň)
oddil: Prvky stavby
poradi: 44
nastroje: [newFurniture]
skupiny: [Nábytek]
---
**Skříň** je prvek nábytku na míru (atyp). Skládá se z **dílců** – obdélníkových desek s **rolí** (bok, dno,
strop, záda, sokl, police pevná / nastavitelná, dvířka, dolištování, zaklopení šikminy), materiálem,
tloušťkou, polohou a natočením. Dílec stojí **svisle podélně** (rovnoběžně s čelem, např. záda, dvířka), **svisle příčně** (bok) nebo leží
**vodorovně** (dno, strop, police).

Vyzkoušej ve scéně [Nábytek na míru](ukazka:nabytek): skříň 820 × 1500 × 280 se soklem a dvoukřídlými dvířky
u štítové stěny a velká skříň pod šikminou podkroví.

## Jak kreslit

1. V paletě vlevo klikni na **Nábytek**. Panel ukáže přehled *Nový kus nábytku* s obrázky: skříně, stoly, sezení, pulty
   a sestavy. Vyber obrázek a uprav míry ([podrobně](napoveda:nabytek-panel)). *Prázdný korpus* je skříň bez polic a dvířek.
2. Klikni do půdorysu. U stěny (do 80 cm od líce) se skříň sama natočí zády ke stěně; jinde stojí rovně. Přichytí se
   bokem k jiné skříni (Alt přichytávání vypne). Hned se otevře její editor.
3. **Korpus** z rozměrů má dílce: boky na podlahu, dno nad soklem, strop, záda mezi boky, sokl,
   rovnoměrně rozložené police a dvířka (dvoukřídlá se spárou 3 mm).

## Lavice, pult, volná deska a police

Přehled *Nový kus nábytku* má i kusy, které nejsou skříň. Vyzkoušej ve scéně
[Lavice a pult](ukazka:lavice-pult).

- **Lavice** – skříňka s čalouněným sedákem a opěrákem, sed 450 mm i s pěnou. Skříňka je otevřená, se zásuvkami nebo
  s dvířky, opěrák jde vypnout.
- **Recepční pult** – pracovní deska 750 mm, nad ní zvýšená deska pro návštěvníka 1100 mm, čelní deska a vedle
  zásuvek místo na nohy.
- **Volná deska na podpěrách** a **police na konzolích** – samostatná deska bez skříňky.

Při změně šířky, hloubky nebo výšky se sedák, opěrák i desky pultu přepočítají se skříňkou. AI: „udělej lavici 1600
s opěrákem“ (`cabinet.createFromTemplate`, úprava `cabinet.setKit`, míry `cabinet.kit`).

**Doplňky na bok:** háčky, věšáková lišta, zrcadlo a polička jdou na bok, příčku i záda z obou stran: v editoru *Přidat › Doplňky*, nebo přes AI
(`cabinet.addFitting` se stranou `side`, `cabinet.addAccessory`): „na pravý bok skříně dej zvenku tři háčky“. Když
doplněk naráží do police, stěny nebo sousední skříně, kontrola to ohlásí.

## Úpravy

- **V editoru** (dvojklik na skříň) mají všechny úpravy obrázek nebo pole: *Přidat* vkládá věci, *Nastavit* mění celý kus,
  nebo to, co je v kresbě vybrané. Popis je na stránce [Panel Přidat a Nastavit](napoveda:nabytek-panel).
- **V info boxu** vybrané skříně v půdorysu jsou označení, název, natočení, výška, rozměry, role a seznam dílců.
- **Rozměry skříně:** *Nastavit* bez výběru – šířka, výška a hloubka. Skříň zády u stěny při změně hloubky drží záda a
  posune čelo, volně stojící drží čelo. Ručně upravené dílce drží zámek a posunou se s ní.
- **Materiály:** *Nastavit › Materiály* – dekory, tloušťky a hrany korpusu, čel, zad a soklu najednou.
- **Dílec:** klikni na něj v kresbě; *Nastavit* ukáže rozměry, polohu, dekor, otvory, tvar hran, název a roli. V kresbě má
  úchopy na středech hran.
- Přesun, kopie, otočení a zrcadlení jako u ostatních prvků; zrcadlení prohodí závěsy dvířek. U vybrané
  skříně se ukážou dočasné kóty k nejbližším stěnám a sousedům ([jak na ně](napoveda:predmety)).
- **Přichytávání:** při tažení se skříň přichytí zády nebo bokem k líci stěny a k jiné skříni – bok k boku,
  zarovnaná čela i záda. Natočení se nemění; Alt přichytávání vypne. Stěna, kóta, Přesunout, Kopírovat a ostatní
  nástroje se v půdorysu chytají rohů, hran, středů hran a středu nábytku, i natočeného a v sestavě.

## Skříň pod šikminou

Skříň v podkroví se sama ořízne **šikminou** – spodním lícem střechy: dílce, které by trčely nad šikminu,
mají ve 3D seříznutý vršek. Šikmina je **zaklopená**: nahoře ji uzavře šikmý dílec **zaklopení** rovnoběžný se
střechou (tloušťka a materiál podle role *zaklopení*), ostatní dílce končí pod ním. V datech zůstávají dílce
obdélníkové (přířez), v seznamu dílců je seříznutý dílec označený `*` a pod názvem má
čistou míru „po seříznutí 582 × 2037/1548 mm“ (u šikmé hrany delší / kratší strana). *Uložit do knihovny* ukáže skříň
seříznutou jako v projektu; po vložení jinam se přizpůsobí střeše nad sebou. Vyzkoušej skříň A12 ve scéně [Nábytek na míru](ukazka:nabytek).
Skříň, která by byla **celá nad střechou**, program nezaloží – sniž výšku nad podlahou nebo zvol jiné místo.

V info boxu skříně část **Šikmina**:

- **Zaklopit šikminu** – zaklopení zapne nebo vypne.
- **Odsazení od střechy** – mezera mezi střechou a zaklopením, měřená kolmo na střechu (např. pro izolaci).
- **Zamknout (ruční šikmina)** – šikmina se přestane brát ze střechy: zůstane, jak je, a můžeš ji nastavit
  ručně – **nízká strana** (vzadu, vpředu, vlevo, vpravo), **sklon** a **výška na nízké straně**. Úprava
  kteréhokoli z těch polí šikminu zamkne sama. Odškrtnutí zámku vrátí šikminu ke střeše. Ruční šikmina jde
  i u skříně, nad kterou střecha není.

## Seznam dílců

V info boxu skříně je **Seznam dílců**: pozice, název, materiál, rozměry přířezu (délka × šířka × tloušťka)
a počet kusů; stejné dílce jsou sečtené (např. dva boky). Totéž vrací dotaz `cabinet.parts` pro AI.

## Zobrazení

- **Studie:** nábytek podrobně – všechny dílce, dílce schované pod jinými (dno, police pod stropem) čárkovaně,
  zaklopení šikminy.
- **Projekt:** nábytek zjednodušeně – obrys skříně.
- **Jemná podrobnost:** jako Studie. Obrys korpusu s jednotlivými dvířky si zapneš položkou
  *Nábytek › Korpus a dvířka*; vše jde doladit v Nastavení zobrazení a uložit do šablony.
- **Značka otevírání** vypadá jako u oken: otevřené křídlo je drobně čárkovaná tenká přímka v plné šířce dvířek
  a oblouk zpět k zavřenému křídlu; dvoukřídlá dvířka mají dvě značky od krajů ke středu. Kreslí se ve všech
  stylech; vypne se položkou *Nábytek › Otevírání dvířek*.
- **Zásuvka** má v půdorysu místo oblouku čárkovaný obdélník vysunuté zásuvky před čelem (v šířce čela,
  hloubka ¼ hloubky korpusu) a šipku ze středu čela ven; zásuvky nad sebou mají jednu značku, platí i pro
  nezávislá čela. Hloubku nastavíš u položky *Nábytek › Vysunutí zásuvky* (% hloubky korpusu), šipku vypne
  *Nábytek › Šipka vysunutí zásuvky*.
- Ve 3D je každý dílec samostatné těleso ve své barvě materiálu.

## Pohled a řez skříní

Skříň se kreslí i v **řezech a pohledech** (výkres skříně, etapa N2). Polož řez před skříň a dívej se na čelo:
uvidíš dílce, na dvířkách **úhlopříčky otevírání** – čáry vycházejí z rohů u pantů a sbíhají se uprostřed strany úchytky; čelo zásuvky má úhlopříčky do kříže a police
schované za dvířky **čárkovaně**. Svislý řez skříní ukáže každý proříznutý dílec zvlášť se šrafou materiálu,
i se šikminou a zaklopením. Položky *Nábytek › Otevírání dvířek v pohledu* a *Dílce za dvířky* jdou ve stylu
vypnout. Ve scéně [Nábytek na míru](ukazka:nabytek) jsou řezy **Pohled A14** a **Řez A14**.

## Editor skříně

**Knihovna skříní:** tlačítko *Uložit do knihovny…* v hlavě editoru uloží kus do *Moje atypy*. Na stránce *Nastavit ›
Uložit do knihovny* jde navíc uložit *Typ skříně v projektu*; ten přenáší šablona i *Převzít nastavení* (část Typy skříní).
Obojí je v přehledu *Nový kus nábytku* pod dlaždicí *Moje atypy*.

Vyber skříň a v info boxu klikni **Upravit v editoru** (nebo na skříň dvakrát klikni, případně Ctrl+T). Editor
se otevře jako **záložka pracovního okna**: vlevo paleta zkratek a **panel Přidat a Nastavit** místo Vlastností, uprostřed
velká kresba a vpravo malé **čelo**, **řez**, **půdorys** a **3D** – klik na malý pohled ho prohodí s velkým (otáčení tažením má
velké 3D). Číslo potvrdí Enter nebo odchod z pole, Esc ho vrátí. Skupina *Vnitřek* ukáže skříň bez
dvířek, *Čela* a *Vzhled čel* s nimi. Upozornění (rozpětí polic, čela) a karta zapnutého nástroje jsou dole pod dlaždicemi, takže se dlaždice při klikání nehnou. Velké 3D
má **režim zobrazení** jako 3D okno projektu (Materiály, Bílý model, Čárový, Skryté hrany, Skica). Klik do
kresby vybere přihrádku, další klik na totéž místo dílec – pak panel ukáže jeho rozměry, roli a dekor.
Nabídka **Další ▾** v záhlaví má knihovnu, legendu, 3D, obnovu a seznam dílců. Editor je jen jiný pohled na
tentýž model: změna je hned i v půdorysu a ve 3D, Ctrl+Z ji vrátí. Okno zavřeš křížkem na
záložce. Řez jde vybranou přihrádkou, dokud ho v půdorysu neposuneš.

### Přihrádky

**Přihrádka** je vnitřní prostor korpusu mezi deskami. Skříň nedělíš po deskách, ale po přihrádkách – desky
vzniknou samy. Klik do přihrádky na čele ji vybere (zmodrá), **Tab** vybere nadřazené dělení (až celou
skříň), **Shift** přidá další přihrádku, Esc výběr zruší. V panelu:

- **Čela** – otevřená, dvířka vlevo nebo vpravo, pár dvířek, výplň, **zásuvky** a jejich počet. Počet
  nastavitelných polic je v *Nastavit*. Zásuvka = čelo + korpus zásuvky (bočnice, dno, záda) na výsuvu 13 mm od boku.
- **Pant** čela: *naložený* (výchozí, čelo zvenku přes bok; na příčce sdílené s dalším čelem k ose),
  *polonaložený* (každé čelo přes polovinu boku i příčky), *vložený* (čelo uvnitř korpusu mezi boky,
  spára 3 mm). Je ve skupině *Čela* hned pod dvířky (bez výběru platí pro celou skříň), ve skupině *Vzhled čel* a v *Nastavit*
  u vybrané přihrádky s čelem i u vybraného čela, kde je i strana pantu. *Najít funkci* ho najde pod slovy „pant“ a „závěs“.
- **Rozdělit** – *Vnitřek › Příčka* nebo *Pevná police*: každý klik na obrázek přidá jednu a řadu srovná, Ctrl + klik ubere; zaměřovač v rohu obrázku ji dá na místo kliknutí. *Víc naráz* ji rozdělí na
  stejné díly. *Sloučit přihrádky* zruší přepážku, na kterou klikneš. *Rozdělit jen dvířka* udělá jen spáru v čele – třeba
  dvoje dvířka nad sebou – a uvnitř nepřibude police ani příčka.
- **Světlé rozměry** v *Nastavit* – šířka a výška mezi deskami. *Rovnoměrná* přihrádka si dělí zbytek s ostatními,
  *Srovnat na stejné* udělá všechny díly dělení stejné.

**Výběr.** Klik vybere přihrádku nebo dílec v kterémkoli pohledu; další klik na stejné místo
projde dílce pod kurzorem, **Ctrl** (nebo Shift) přidá další část. Panel pak nabídne jen to, co k vybrané věci patří.
Vkládá se **po jedné**: jeden klik je jedna deska, police nebo tyč. Smaže ji koš v panelu nebo Delete.

**Úchytky** jsou kování přihrádky, ne dílec: ve skupině *Úchytky* je *madlo* (rozteč 96 – 320 mm),
*knoflík*, *lišta v hraně* po horní hraně čela, *na zatlačení* a *bez úchytky*. Madlo dvířek je svisle
40 mm od hrany na straně úchytky – u spodní skříňky nahoře, u horní dole, u vysoké ve výšce 1050 mm; na
zásuvce vodorovně uprostřed. Úchytky jsou v pohledu i ve 3D a v seznamu dílců jako řádky kování (K1, K2…).

Každá úchytka je **typ předmětu** (značka UCH1, UCH2…, šablony *Madlo*, *Knoflík*, *Úchytková lišta*): stejné
madlo na více skříních je jeden typ, jiná rozteč nebo kopie typu („Madlo nerez“) je jiný typ a v kování má
vlastní řádek. Změníš-li v seznamu typů předmětů rozteč typu, změní se madla na všech čelech, která ho
používají. Typ úchytky nejde smazat, dokud ho má nějaké čelo, a samostatně se do půdorysu nevkládá.
Ukázka: `?ukazka=uchytky`.

**Skutečné tvary** – úchytky, háčky, věšáková lišta, kolečka a nožky se kreslí tvarem výrobku (madlo je tyč na
nožkách, knoflík má krček a hlavu), nohy a lamely z jeklu nebo trubky mají v řezu dutinu a rámová dvířka
s *profilem vlysu* jeho tvar i hranu v čele. Podrobnost řídí styl pohledu: hrubá (*Studie*) ukáže jen vnější
obrys a plné profily, střední a jemná všechny díly; v půdorysu je kování vidět v jemné (*Nábytek*). Vypnout ho
jde v nastavení zobrazení, položky *Skutečné tvary kování a profilů* a *Kování a dutiny profilů*.
Ukázka [skutečné tvary](ukazka:tvary-profilu).

**Šatní tyč** (*Vnitřek*) je kování přihrádky: oválná tyč 30 × 15 mm přes celou světlou šířku,
osa 60 mm pod horní deskou, uprostřed hloubky. V seznamu dílců je délka tyče.
Tyč jde vybrat klikem v čele, řezu i půdorysu (opakovaný klik projde části pod kurzorem), Delete ji
odebere, Ctrl+Z vrátí.

**Dekor** (bílá, šedá, antracit, černá, buk, dub, ořech – zjednodušeně jedna barva, hned i ve 3D) dáš celé skříni v
*Nastavit › Materiály*, klikáním na dílce nástrojem *Obarvit klikáním*, nebo vybranému dílci ve vzorcích v patce panelu, kde
zvolíš, na co platí: *Výběr*, *Čela*, *Role* nebo *Skříň*. Dekor role nebo
skříně zruší vlastní dekor jejích dílců; zrcadlo a sklo nechá *Skříň* beze změny. Materiál se do projektu načte z knihovny sám.

**Tah na čele:** chyť příčku nebo pevnou polici a táhni – světlost přihrádky se mění a kóty se hned
přepočítají; přichytí se k polovině páru přihrádek, jinak po 10 mm. Nastavitelná police se táhne po 32 mm
od dna přihrádky (systém 32) a dostane zámek. Stejně se táhne deska korpusu, úchytka (nahoru / dolů – u středu
čela se přichytí „uprostřed“), výřez dílce (k hranám a osám dílce) a značka řezu v půdorysu a v čele. Při tahu je u bodu
přichycení modrý čtvereček s popiskem a tečkované vodítko. **Číslo** napsané během tahu posune o přesnou délku
ve směru tahu (Backspace maže znak, Enter potvrdí), **Alt** = bez přichycení (po 1 mm), **Esc** tah zruší,
Ctrl+Z vrátí celý tah.

**Šablony a atypy** (skupina v *Přidat*) nabídnou obrázky: skříň s dvířky, šatní skříň (tyč + police),
podkrovní, kuchyňská spodní a horní (spodek 1450 mm nad podlahou), komoda se zásuvkami. Šablona nastaví
rozměry a rozdělení přihrádek; poloha skříně zůstane a vše jde pak změnit (Ctrl+Z vrátí celou šablonu).

**Ukázat ve 3D otevřenou** (Další ▾ v záhlaví editoru) ukáže 3D pohled celého projektu se skříněmi
s otevřenými dvířky (o 90° na straně pantu) a povysunutými zásuvkami; je to jen zobrazení, model se nemění.
Položka **Ukázat ve 3D projektu** vrátí zavřené. 3D samotné skříně dáš do velkého okna klikem na malé 3D.

**Kóty skříně** se kreslí samy jen hlavní, v celých mm: na čele celková šířka a výška, v řezu a půdorysu
celková hloubka. **Vybraná přihrádka** ukáže svou světlou šířku a výšku (v řezu výšku): klikni na číslo a napiš novou
míru – zadaná drží, ostatní rovnoměrné přihrádky si rozdělí zbytek. Šedé číslo je jen údaj, mění ho rozměr skříně.
Ostatní (čela, úchytky) si okótuješ sám řetězovou kótou. Klik na číslo kótu
vybere, Delete smaže – smazaná zůstane smazaná i po změně skříně; klik na vybranou kótu otevře políčko
a nové číslo změní rozměr skříně. *Nastavit › Kóty a výkres › Obnovit kóty* vrátí smazané. Jsou to položky kresby
„Kóty skříně“ – ve stylu je jde vypnout i v řezech projektu (výchozí jen v jemné podrobnosti).

**Varování s označením dílce** (třeba „Police d8: rozpětí…“): najeď na označení a dílec se v kresbě zvýrazní, klikem ho
vybereš. **Výkres kusu** nahoře v editoru založí pohledy jen na tento kus.

**Smazané dílce** (dvířka, police, zásuvka, záda, sokl…) zůstanou smazané při každé přestavbě – po
rozdělení, sloučení, přidání polic i změně rozměrů. Vrátí je *Nastavit › Zámky a smazané díly*, nebo nový
obsah přihrádky téhož druhu (třeba nová dvířka v přihrádce).

**Sokl** má víc druhů (skupina *Sokl a nohy*); kuchyňský sokl s lištou je
[Sokl na nožkách](napoveda:sokl-na-nozkach). *Ustoupený* (výchozí; v info boxu *Sokl zapuštěný*) stojí mezi boky v rovině za čely. *Lícující* (v info boxu *Předsazený*)
vede přes celou šířku skříně: u naložených a polonaložených dvířek má líc v líci dvířek (zakryje spodek
boků), u vložených dvířek nebo bez dvířek v líci korpusu – boky pak stojí na soklu. Při různých čelech
nad soklem rozhoduje to nejvíc předsazené.
Projeví se v pohledu, řezu, půdorysu, 3D i v legendě (délka soklu). Se změnou šířky skříně se sokl
prodlouží (i ručně upravený); natočení se u soklu nenastavuje.

**Dolištování** = lišty v líci čel, které vyplní mezeru mezi skříní a stěnou (vlevo, vpravo – od podlahy
po vršek) a stropem (nahoře – přes celou šířku). Zapneš je a šířku zadáš ve skupině *Lišty a šikmina*
(druhý klik lištu odebere), nebo je změří program – bok ke stěně nebo sousední skříni do 300 mm, vršek ke stropu
místnosti: *Dotáhnout ke stěnám* natáhne všechny strany naráz. Lišty jsou v kresbě, 3D
i v legendě dílců (role dolištování); hlavní kóty dál ukazují rozměr korpusu.

**Zdvojená deska** = dvě desky těsně vedle sebe, typicky dvě skříně v jednom korpusu, každá s vlastním
bokem. Příčku nebo pevnou polici vyber a obrázkem *Zdvojená příčka* ji zdvoj (další klik vrátí jednu desku) –
zdvojení je jen tato výslovná akce, dělení vždy vloží jednu desku. Mezi deskami je nulová spára, pole *Mezera* v oddílu *Zdvojení* vybrané desky ji změní.
Kresba i legenda (obě desky) počítají s oběma deskami. Dvířka každé skříně končí na své desce:
naložená na polovině zdvojení, polonaložená v půlce své desky, vložená u jejího líce.

**Police pevná a nastavitelná.** *Nastavitelná police* leží na kolících v řadě děr po 32 mm;
v pohledu má pod konci kroužky kolíků a na čele ji jde táhnout myší
nahoru a dolů – skáče po 32 mm (Alt = volně), kóty se během tahu schovají. *Pevná police*
je konstrukční, drží korpus a dělí přihrádku na dvě (jedna nastavitelná se stane pevnou). V legendě dílců jsou pevné a nastavitelné police zvlášť, kolíky (4 na polici) mezi kováním.

**Legenda dílců** (*Nastavit › Kóty a výkres* nebo Další ▾) otevře výkaz „Legenda dílců nábytku“ – po skupinách dílců
(korpus a záda, dvířka a čela, sokl a dolištování, police, korpusy zásuvek, kování), s materiálem, tloušťkou,
dekorem, hranou, počtem a plochou. Je to obyčejný výkaz (Obsah → Výkazy): sloupce a seskupení jde změnit,
zdroj „Dílce nábytku“ dá i seznam dílců po kusech.

**3D v editoru:** vpravo pod půdorysem je malý 3D pohled skříně; klik ho dá do velkého okna, kde se otáčí tažením a má
zaškrtávátko *otevřít dvířka*. Prostřední tlačítko myši
posouvá pohled v každém okně editoru, kolečko přibližuje ve velkém.

**Řez** má v půdorysu a v čele editoru modrou značku; šipky ukazují, kam se řez dívá, a nadpis to říká slovy
(*Řez – pohled doleva*). Řezané dílce jsou silně, všechno za rovinou řezu (tyče, police, zásuvky, kování, nožky)
tence, zakryté čárkovaně. Co je na opačné straně, než kam míří šipky, v řezu vidět není – řez otoč. Vyzkoušej ve scéně
[Řez nábytkem](ukazka:rez-nabytku).

- **Posunout řez:** ve velkém čele nebo půdorysu táhni značku (v čele za konec, v půdorysu i za čáru). Přichytí se ke
  středu skříně a přihrádek, Alt přichycení vypne. Přesně: číslo *Poloha od levého boku* nad velkým řezem.
- **Otočit směr:** klikni na šipku značky, nebo dej *Otočit směr* nad velkým řezem.
- Poloha i směr se uloží se skříní a Ctrl+Z je vrátí. Nový **výkres kusu** je převezme.

**Řetězová kóta:** *Nastavit › Kóty a výkres › Přidat kótu*, pak klikej body za sebou (přichytí se k rohu nebo hraně dílce). Od druhého
bodu nese kurzor kótovací čáru; klik mimo dílce nebo **Enter** ji usadí – i libovolně daleko mimo skříň.
Kóta patří pohledu skříně a pohne se s ní; kótovací čáru jde později přetáhnout myší, u vybrané kóty
(klik na číslo) i jednotlivé body za kroužky. Delete smaže, Esc nástroj ukončí.

Kolem čela jsou hlavní **kóty** – celá šířka a výška; **klik na číslo** otevře políčko a nový rozměr
skříně potvrdíš Enterem. Stejně funguje šířka a výška stolu; přesah desky a nohy pod ním jsou jen k přečtení.
Světlost přihrádky změníš v *Nastavit* přihrádky. Dílec, který ručně upravíš, dostane **zámek 🔒** (v seznamu
dílců sloupec 🔒) a změny přihrádek ho nepřepíšou; při změně rozměrů skříně se posune a natáhne s ní
(ruční odchylka zůstane). Tlačítko *Zamknout* dílec zamkne úplně – stojí i při změně rozměrů, *Odemknout*
ho vrátí přihrádce. Ukázka:
[Editor skříně](ukazka:editor-skrine).

## Atyp: řídicí kóty, tah hran a Na plochu

Ukázka [atyp A1](ukazka:atyp-a1). Editor skříně dovolí upravit
jednotlivé dílce volně, jak to potřebuje výrobce atypu.

- **Řídicí kóta** – kóta nakreslená nástrojem Kóta k hraně dílce si dílec pamatuje (*odkaz*): po posunu
  police se kóta drží police, se smazaným dílcem zmizí. Vyber dílec (kóty k němu zmodrají) a klikni na
  číslo – nové číslo dílec posune, druhý konec kóty stojí. Bez vybraného dílce se číslo zeptá, který
  dílec posunout. Příčka a pevná police změní velikost přihrádky, nastavitelná police jde po 32 mm, jiný
  dílec se posune a zamkne. Jeden přepis = jeden krok Zpět (`cabinet.setDimValue`).
- **Plné kótování** – kóta se váže i k hranám otvoru (výřezu) v dílci. Číslo k hraně otvoru otvor posune,
  číslo s oběma konci u jednoho dílce nebo otvoru (šířka otvoru, délka police) změní jeho rozměr – levý /
  spodní konec stojí. Takové číslo se přepíše rovnou, bez výběru.
- **Tvorba kóty** – nástroj Kóta ukazuje značku přichycení s popiskem (roh, střed hrany, hrana, i otvoru),
  obrys dílce nebo otvoru a zvýrazněnou hranu, ke které se bod váže. Vybraná kóta zvýrazní hrany svých
  konců. Kótu vybereš klikem na kótovací čáru, **Delete** ji smaže.
- **Vybrat a Esc** – nástroj (Kóta, Na plochu) zůstává zapnutý, dokud ho nevypne **Esc** nebo druhý klik
  na jeho obrázek; Esc platí i po kliknutí do panelu.
- **Přitažené dílce** – police, která končí na líci příčky (boku, dna), jde s ním: posuneš-li příčku
  myší, číslem kóty nebo tahem, police se prodlouží nebo zkrátí a mezera nevznikne. Hýbe se jen hrana
  přitažená k líci; dílec kratší než 50 mm program odmítne hláškou. Jedna akce = jeden krok Zpět.
- **Výběr ve 3D** – ve velkém 3D okně editoru klik vybere dílec (Ctrl / Shift přidá), tažení otáčí.
  Vybraný dílec se zvýrazní, ukáže se jeho panel a Delete ho smaže; úchopy hran jsou v čele, řezu
  a půdorysu.
- **Zámek kóty** – ikona zámku vedle čísla úseku mezi dvěma dílci. Zamčený úsek drží rozměr: posuneš-li
  jeden dílec, druhý jde s ním (`cabinet.lockDim`). Kruh zámků se odmítne hláškou.
- **Tah hrany** – vybraný dílec má úchopy na středech hran (v čele, řezu i půdorysu). Tah mění jen tu hranu;
  hrana se přichytí na líc jiného dílce, popisek ukazuje délku dílce. Alt = bez přichycení po 1 mm, číslo
  během tahu = posun o přesnou délku, Esc zruší (`cabinet.setBoardEdge`).
- **Na plochu** – skupina *Desky a tvary*: *Rozdělit desku* (klik na dílec ho rozdělí v místě
  kurzoru, Shift druhým směrem; `cabinet.splitBoard`), *Otvor nebo výřez* (výřez 100 × 60 v místě kliku,
  rozměr pak na stránce *Výřezy desky*; jen v pohledu, kde dílec leží v rovině) a *Deska k ploše* (klik na bok
  přidá polici až k nejbližší příčce, klik na dno příčku; bez protějšku 400 mm; `cabinet.addBoardAt`).
  Náhled ukáže výsledek, Esc nástroj vypne.

## Atyp: šatní tyče a nezávislá čela

Ukázka [atyp A2](ukazka:atyp-a2).

- **Šatní tyče** – přihrádka může mít víc tyčí. Ve skupině *Vnitřek* přidej **pevnou**
  (oválná přes šířku přihrádky; další se přidá 900 mm pod nejnižší) nebo **výsuvnou** (kování kolmo
  k čelu pod horní deskou, délka podle hloubky po 50 mm, 250–550). Výška osy se ukládá od spodku skříně,
  panel vybrané tyče ji ukáže i **nad podlahou**. Výšku změníš tahem tyče v čele nebo řezu (po 10 mm,
  přichytí se k 1 000 / 1 700 / 2 000 nad podlahou, Alt po 1 mm), číslem v panelu nebo **řídicí kótou**
  k ose tyče (`cabinet.setRails`). V seznamu dílců je pevná tyč s délkou a 2 držáky, výsuvná zvlášť.
- **Tvar tyče** – tyč se kreslí skutečným průřezem: výchozí ovál 30 × 15, nebo řez vybraný obrázkem v *Nastavit* tyče
  (*Vlastní* ho otevře v Editoru 2D), i kruh, jekl s dutinou nebo nesouměrný tvar. V řezu editoru je profil otočený
  jako v editoru profilů (čelo vlevo, záda vpravo). Úprava profilu se hned projeví ve všech skříních. Na koncích
  jsou držáky, výsuvná tyč má lištu a pod ní vodicí tyč. Ukázka: šatna A23.
- **Nezávislá čela** – *Čela › Čelo nezávislé*: dnešní čela se zkopírují
  do vlastní mřížky čel (jako v Polyboardu) a dál se mění zvlášť – vnitřek skříně se nehne. Vyber dvířka:
  čelo (dvířka, pár, zásuvky, výplň, otevřené), pant, druh pantu, úchytka, prosklení, šířka, **Rozdělit
  jen čelo** (*Nad sebou* / *Vedle sebe*) a **Sloučit s vedlejším**. Tah hrany dvířek nebo kóta k ní posune spáru mezi čely, soused se
  zmenší (`cabinet.setFrontsIndependent`, `splitFront`, `setFront`, `setFrontSize`).
- **Hlášky** – nesoulad s vnitřkem se nezakazuje, jen ohlásí: pant bez boku nebo příčky za hranou závěsu
  („pant na příčce chybí“), dvířka přes příčku, zásuvky přes dvě přihrádky (výsuv podle přihrádky, kterou
  čelo víc překrývá). Druhý klik vrátí čela podle přihrádek – ruční dělení se ztratí, vrátí ho Zpět.

## Atyp: tvarované dílce, profil hrany a lišty

Ukázka [atyp A3b](ukazka:a3b).

- **Dílec z obrysu** – vyber dílec a v *Nastavit › Tvar a hrany* klikni na **Upravit v Editoru 2D**: obrys desky se otevře
  v okně Editoru 2D se všemi nástroji (Zaoblit, Oříznout, oblouk, kóty, úchopy F3). Bod vložení je roh
  dílce, x po délce, y po šířce. **Hotovo** obrys zkontroluje (uzavřený, bez křížení) a uloží – řez, pohled,
  3D i seznam dílců se přepočítají; ve výpisu je obalový rozměr a poznámka „tvar dle výkresu“. **Zpět na
  obdélník** tvar zruší. Tah hrany tvarovaný dílec protáhne (posune se strana za středem).
- **Profil hrany** – na téže stránce vyber u přímé hrany (přední, zadní…) profil z Knihovny › Symboly 2D,
  např. šablonu *Hrana R3*. V řezu je hrana zaoblená, ve výpisu „hrana: R3 (přední) 1200 mm“. Oblý roh mezi
  dvěma rovnými hranami se stejným profilem ho dostane sám a jeho délka se počítá. Profil hrany je pás
  hrany: levá strana se napojí na desku, pravá je líc hrany; jiná tloušťka desky ho protáhne.
- **Profilové dílce** – *Sokl a nohy › Profilovaný* a *Lišty a šikmina › Profil kolem*: zvol profil (šablona *Sokl
  tvarovaný*) a strany (levý bok, čelo, pravý bok); lišta jde vně skříně, v rozích
  pokos. Ve výpisu je každý kus zvlášť s délkou na dlouhé straně pokosu (`cabinet.addProfilePart`).
- **Lišta po křivce** (ozdobná lišta, zaoblené čelo recepce) – *Desky a tvary › Profil po dráze*: zvol
  **rovinu dráhy** (půdorys, čelo, levý / pravý bok) a nakresli dráhu; otevře se v okně
  Editoru 2D. Nakresli jeden navazující tah – čáry, oblouky i volnou křivku, otevřený nebo uzavřený (x doprava,
  y nahoru v pohledu na rovinu; v půdorysu y dozadu). **Hotovo** dráhu uloží. Profil se táhne kolmo k dráze:
  vpravo od směru dráhy, nahoru k divákovi roviny (v půdorysu nahoru, na čele dopředu). Po oblouku a křivce
  jde lišta plynule, v ostrém lomu je pokos a nový kus. Ve výpisu je rozvinutá délka a u křivky
  „tvar dle výkresu“.
- **Profilovaná hrana stolu** – rovná hrana desky: *Profil hrany* (Hrana R3). Zaoblené rohy profil obejde sám;
  hrana po dlouhém oblouku (vypouklé čelo): tvar desky **Vlastní obrys** a na oblouk lišta po stejné dráze (nákližek z profilu).

## Atyp: ohýbaná deska a lamely

Ukázka [pult recepce](ukazka:a3d).

- **Ohýbaná deska** – svislý pás po dráze v půdorysu (rovné úseky i oblouky), např. zaoblené čelo pultu.
  *Desky a tvary › Ohýbaná deska*: zvol desku, podle které jde (pracovní deska), v obrázku její hrany
  a **odsazení** (např. 25 = čelo 25 mm za hranou desky). Deska pak obrys sleduje: změníš-li oblouk desky v Editoru 2D, čelo i lamely jdou s ním.
  **Nakreslit dráhu** otevře dráhu v okně Editoru 2D (vlastní tvar; vazba na obrys se tím zruší).
- **Kusy** – v tečných bodech se pás dělí: rovný úsek je obyčejná deska (materiál role), oblouk je ohýbaný
  kus z materiálu ohybu (**Ohyb**: ohýbaná překližka, flexi MDF, nářezy; vrstvy). Ve výpisu je u oblouku
  poloměr, úhel a délka obou líců („vnější líc 1 570,8, vnitřní 1 542,5; tvar dle výkresu“). **Celý pás
  ohýbaný** = jeden ohýbaný kus po celé délce.
- **Nejmenší poloměr** – překližka R 80, flexi MDF R 100, nářezy R 300 (orientačně, ověř vzorkem). Menší
  poloměr dá jen hlášku u desky i ve výpisu, nic se nezablokuje.
- **Lamely** – *Desky a tvary › Latě a lamely*, nebo rovnou u vybrané svislé desky (předvolí se vnější strana). Jdou na
  ohýbanou desku nebo líc svislého dílce; grafika na téže ploše leží na lamelách. Profil je z *Knihovna › Symboly 2D* (šablony
  *Lamela 27 × 13*, *Lamela 40 × 20*, *Půlkulatá lamela 30*). Lamely stojí svisle kolmo na dráhu na černém
  filcu 9 mm; na oblouku se v pohledu samy zhustí. **Rozmístění** jako mřížka v Revitu: *pevná rozteč*
  (zbytky podle zarovnání na střed / od začátku / od konce), *pevný počet* (rozteč se dopočítá), *největší
  rozteč* (rovnoměrně, nejvýš zadaná). Rozteč se měří po líci filcu.
- **Výpis** – lamely jedním řádkem „počet × délka, rozteč, celkem bm“, filc pás s plochou v m²; s nákupem
  i počet panelů nebo prutů. Na vyduté ploše hlídá, zda se lamely vpředu nedotknou.
- V půdorysu se lamely kreslí jako dílce skříně: v sadě Studie a v podrobné kresbě každá lamela, v sadě Projekt
  (skříň obrysem) obal s čarou líce lamel. Lamely pod přesahem pracovní desky jsou těsně u její hrany –
  přibliž si je.
- Čelo podle obrysu drží svou hranu i po změně obrysu desky (sražení rohu, nová hrana). Zmizí-li hrana,
  čelo zůstane na místě s pevnou dráhou a program to ohlásí.
- AI: `cabinet.addBentBoard` (path + arcs / follow), `cabinet.setBentBoard`, `cabinet.editBentPath`,
  `cabinet.addSlats`, `cabinet.setSlats`; dotazy `cabinet.bentBoards`, `cabinet.slats`.

## Pult o dvou výškách, výsuvné police, kolize

Ukázka [pult recepce o dvou výškách](ukazka:pult-2v).

- **Návštěvnická deska** – dílec téže skříně podél vybraných hran pracovní desky i po oblouku (horní líc
  1 100, hloubka 300, přesah 50). Čelo pod ní zvedni výškou ohýbané desky.
- **Výsuvné police** – *Vnitřek › Výsuvná police*: spodní police přihrádky na výsuvech (užší o výsuvy, bez kolíků).
  Zásuvka nad dvířky bez pevné police: rozděl jen čelo.
- **Kování** – výpis má i závěsy dvířek (podle výšky) a páry výsuvů zásuvek a polic (podle délky).
- **Kolize** – skříň ve stěně nebo v jiné skříni hlásí kontrola modelu; dotyk do 2 mm a horní skříňka nad
  spodní kolize nejsou.
- AI: `cabinet.addLedge`, `cabinet.setSpace › pullOuts`, `cabinet.splitSpace › frontOnly`, `cabinet.check`.

## Pult knihovny: volná deska, konzoly, kolečka

Ukázka [pult knihovny](ukazka:pult-knihovna). Volnou desku na podpěrách vložíš z přehledu
*Nový kus nábytku*, desku s vlastním obrysem a bez podpěr zatím zakládá jen AI; ostatní jde i myší v editoru:

- **Volná deska** – pracovní deska s vlastním obrysem bez skříní pod ní; konzoly a nohy se přidají jako dílce.
- **Konzola** (*Desky a tvary › Trojúhelníková podpěra*) – dílec s tvarem trojúhelník; materiál ocel lakovaná, nerez nebo dub černý z palety.
- **Nestejné zásuvky** (*Čela › Zásuvky různé*) – výšky čel zvlášť, přes AI i v poměru (např. 2 : 1 : 1).
- **Kolečka a nožky** pod dnem – *Sokl a nohy*.
- **Ohýbaná deska po části hrany** – začátek a konec v poměru nebo v mm od začátku hrany.
- **Řezy výkresu** – poloha řezu a další řezy přes zúžení nebo konzolu ([Výkres kusu](napoveda:vykres-kusu)).
- AI: `cabinet.createTop`, `cabinet.addBoard › triangle`, `cabinet.setSpace › drawerHeights`,
  `cabinet.addFitting › caster / foot`, `follow › fromAt / toAt`, `pieceDrawing.addView › at`.

## Atyp: styly čel

Ukázka [kuchyňská sestava se styly čel](ukazka:a3c).

- **Styl čela** – vzhled dvířek a čel zásuvek jako položka knihovny projektu: *hladké*, *rámové* (svislé
  a vodorovné vlysy kolem výplně) nebo *celoskleněné*. Jeden styl může mít víc dvířek i zásuvek; úprava stylu
  změní všechna čela s ním (jako typ v Revitu).
- **Jak na to** – v editoru skříně ve skupině *Vzhled čel* klikni na obrázek stylu (*Hladké*, *Rámové* na pokos nebo na čep, *Se sklem*, *S lamelami*,
  *Celoskleněné*); *Použít na* určí, jestli platí pro všechna čela, nebo jen vybrané. U rámového stylu nastavíš šířku svislých a vodorovných vlysů, **spoj** (pokos 45° nebo
  tupý / na čep s délkou čepu) a **výplň**: deska, sklo, nebo svislé lamely (šířka a mezera). Výplň sedí
  v drážce vlysů 8 mm.
- **Výpis dílců** – vlys svislý a vodorovný zvlášť (u pokosu plná délka, u čepu mezi svislými + 2 × čep),
  výplň deska / sklo / lamely s rozměry. Kresba v pohledu, řezu i 3D jde ze stejného stylu.
- **Prosklení bez stylu** ze starších skříní jde dál upravit u vybraných dvířek; přiřazení stylu ho zruší.
- Výřez v rámových nebo skleněných dvířkách se odečte z výplně; přes rám ho program odmítne.
- Styl, který čela používají, nejde smazat. Vlysy, které se do čela nevejdou, program odmítne.
- AI: `frontStyle.create` (ze šablony nebo vlastní), `frontStyle.update`, `frontStyle.delete`,
  `cabinet.setFrontStyle` (styleId nebo template); dotaz `frontStyle.list`.

## Pracovní deska

**Pracovní deska** je samostatný prvek přes víc skříněk (kuchyňská linka, deska do L). Obrys a výšku bere ze
skříněk pod sebou: jde přes celou řadu i přes mezeru na myčku a posune se se skříňkami. Výchozí tloušťka je
38 mm a přesah vpředu 20 mm (přes čela).

1. Jediná skříňka: v jejím editoru *Vestavby › Pracovní deska*. Víc skříněk: vyber je (Shift + klik), *Seskupit (N. sestava)*,
   *Upravit v editoru* a tam *Pracovní deska*.
2. Desku vybereš klikem na její hranu nebo do přesahu, případně klávesou Tab nad skříňkou.
3. V editoru sestavy v **Nastavit** určíš tloušťku, přesahy (vpředu, vzadu a na volném levém a pravém konci, v rohu L – kolmá
   řada do 1 m – se boční přesah nedává), materiál a **spoje** (vzdálenosti od levého konce v mm). Spoje dělí desku na kusy a každý
   kus je řádkem legendy dílců (skupina *7 pracovní desky*).
4. Smazaná skříňka z desky vypadne; deska bez skříněk zanikne.

Vyzkoušej ve scéně [Kuchyň do L](ukazka:kuchyn).
Spoj v rohu na pokos nebo do T, deska ve skupině: [Spoje desky](napoveda:nabytek-deska-spoje).

## Výřezy a skříňka pod dřez

**Výřez** je průchozí otvor v pracovní desce nebo v dílci skříně (obdélník se zaoblenými rohy nebo kruh).
Kreslí se v půdorysu, ve 3D je v desce otvor a v legendě dílců je u dílce poznámka („výřez 560 × 460, R10“).

1. **Od předmětu:** dřez nebo umyvadlo (předmět *Dřez / umyvadlo do desky*) leží na pracovní desce (nebo
   na stropu skříňky bez desky) a výřez udělá sám podle dílu výřez svého modelu; vanou sedne do desky.
   Posuneš-li dřez nebo skříňku pod ním, výřez jde s ním; smažeš-li ho, výřez zmizí. Rozměr výřezu dává
   model (menší než obrys – lem leží na desce), viz [Výřez z modelu](napoveda:predmety).
2. **Ručně:** v editoru *Otvor nebo výřez* a klik do desky (náhled s mírami, Esc zruší); u pracovní desky v editoru
   sestavy totéž. *Otvory a výřezy* vybraného dílce mají i **výřez pro sifon** (záda, police nebo dno). U ručního výřezu upravíš tvar (obdélník / kruh), odstup
   **Od přední hrany** a **Od levé hrany**, délku, šířku, zaoblení a natočení (Enter zapíše); šipky ← ↑ ↓ →
   ho posunou o rozměr z pole „o (mm)“, v editoru sestavy „po“ (↑ = dozadu od čela); ✕ ho odebere.
   **V půdorysu:** vyber desku a klikni do výřezu – ukážou se kóty od jeho hran k hranám desky; klik na
   číslo zadá odstup. Tažením výřez posuneš; přichytí se k hranám desky, bokům a osám skříněk a hranám
   jiných výřezů (Alt přichycení vypne).
3. **Libovolný tvar:** nakresli 2D kresbou v půdorysu uzavřený tvar nad deskou (řetězová čára, kružnice,
   šrafa) a v editoru na stránce **Výřezy desky** vyber **Výřez podle tvaru**. Totéž u vodorovného dílce skříně (dno, police).
   Výřez podle tvaru jde posunout a natočit; jiný rozměr = uprav tvar v kresbě a převezmi ho znovu.
4. Šablona skříně **Kuchyňská pod dřez** má nahoře nosné lišty místo stropu a falešné čelo, dole zásuvku
   zkrácenou před sifon a výřez pro sifon v zádech. Délku výsuvu zásuvek nastavíš u přihrádky (250–650 mm).
   Mezi falešným čelem a zásuvkou je **pevná police** – v editoru skříně ji na čele chytíš a táhneš nahoru
   nebo dolů (Alt bez přichycení); přihrádky nad ní a pod ní se přizpůsobí. Novou pevnou polici dá
   *Vnitřek › Pevná police*, desku na libovolné místo *Volná deska*.

**Poloha úchytky:** ve skupině *Úchytky* zvolíš *Kde na čele* obrázkem (*U boku*, *Nahoře*, *Střed*, *Dole*; knoflík jen výšku) a odsazení od boční hrany (osa svislé úchytky, výchozí 40 mm) a od horní /
dolní hrany (výchozí 60 mm). Prázdné = výchozí pravidlo (dvířka svisle u hrany, výška podle polohy skříňky).

Vyzkoušej ve scéně [Kuchyň do L](ukazka:kuchyn) – dřez nad skříňkou K2, výřez podle tvaru nad pravou řadou, madlo K1.

## Police, šatní deska a prosklená dvířka

- **Korpus bez zad:** vyber v editoru záda a smaž je (Delete) – dno, strop a police se protáhnou do plné
  hloubky, bez mezery po zádech. Šablona **Korpus bez zad (regál)** je tak hned od začátku.
- **Police:** šablony **Police na konzolích** (v editoru *Police nástěnná*) a **Police plovoucí** (35 mm na skrytých trnech) v přehledu
  *Nový kus nábytku* nebo v editoru *Šablony a atypy*. Konzole jsou dvě 100 mm od konců, další přibude od
  rozpětí 800 mm; počet i tvar jde změnit u vybrané konzole, i na [vlastní díl](napoveda:predmety).
- **Průhyb:** je-li rozpětí police mezi podporami větší, než dovoluje tabulka (DTD 18: 800, DTD 25: 1 000,
  MDF 19: 750, masiv 20: 900, sklo 8: 600 mm), editor ukáže hlášku, např. „Police d1: rozpětí 1 100 mm, pro
  DTD 18 doporučeno do 800 mm“. Pomůže další konzole nebo silnější deska. Tabulku jde upravit (příkaz
  *Tabulka rozpětí polic*).
- **Šatní deska na stěnu:** šablona **Šatní deska na stěnu** = obkladová deska 18 mm se zrcadlem 4 mm,
  háčky a poličkou. Ve skupině *Doplňky* jsou háčky (počet, rozteč,
  výška), věšáková lišta, zrcadlo nebo polička. Háčky, lištu i zrcadlo táhni v pohledu na čelo: přichytí se
  na střed desky, k jejím hranám a do řady s jiným kováním, u kurzoru je odstup od kraje a výška; Alt
  přichycení vypne, Esc tah zruší.
- **Skleněná police:** v *Název, role, natočení* změň roli na *sklo* (výchozí tloušťka 8 mm, materiál Sklo).
- **Prosklená dvířka:** ve *Vzhled čel* zvol **Se sklem** (šířka
  svislých a vodorovných vlysů zvlášť, sklo čiré / satinato / kouřové / reflexní, 4 mm) nebo **Celoskleněné**
  (sklo 6 mm, závěsy na sklo). V legendě se dvířka rozpadnou na vlysy a sklo (světlost + 2 × 8 mm drážka);
  v pohledu je sklo označené šikmými čárkami (položka grafiky *Sklo nábytku*, zrcadlo *Zrcadlo*), ve 3D je
  průhledné.

Vyzkoušej ve scéně [Předsíň s policemi](ukazka:police).

## Posuvné dveře skříně

V levém panelu nábytku otevři **Čela › Posuvné dveře** a klikni na obrázek kování. Dveře se rovnou nasadí.

1. **Kování:** *Mezi boky* pro desku nebo pro rám se zrcadlem či sklem, *Před korpusem*, *Malá skříňka* mezi boky nebo
   s dveřmi vpředu. Obrázek je řez kolejnicí. Skříň do 1500 mm výšky dostane malé kování sama.
2. **Výplň:** deska, zrcadlo nebo sklo. Zrcadlo a sklo jsou v hliníkovém rámu.
3. **Křídla shora:** 2 až 6 stejně širokých křídel ve 2 nebo 3 kolejích (před korpusem nejvýš 2). *Překrytí na šířku* říká, o kolik jedno křídlo
   zakryje druhé. *Mezera v hloubce* je vzduch mezi předním a zadním křídlem.
4. **Kolejnice v řezu:** odsazení dveří, šířka a výška horní a dolní kolejnice. Řez nad poli ukazuje právě nastavené míry
   a pole, do kterého píšeš, svoji kótu zesílí. *Vrátit míry podle kování* ruční hodnoty zruší.

- **Odsazení** se mezi boky měří od přední hrany boku, u dveří před korpusem mezi korpusem a zadním křídlem.
- **Před korpusem** visí dveře na pojezdu na hraně stropu a dole je vede vodítko pod dnem. Obojí je za křídly, zepředu není
  vidět. Skříň potřebuje sokl aspoň 60 mm (malá skříňka 30), nohy, nebo má viset.
- Nemožnou míru program odmítne a řekne proč. Křídlo mimo rozsah výrobců dostane jen upozornění.
- Přihrádky za dveřmi vlastní dvířka nemají, police a zásuvky ustoupí za kolejnice.
- Vestavěný spotřebič stojí v líci korpusu. Když by do něj křídla narazila, panel to napíše; přesunout ho musíš sám.
- **Jiný druh čela** (dvířka, výklop, sklopná, výplň, otevřená) posuvné dveře rovnou sundá a ostatní přihrádky dostanou
  zpět svá čela. Zásuvky dveře nesundají, zůstanou za nimi.
- **Kresba:** v půdorysu osy kolejí, dolní kolejnice čárkovaně a šipky posunu; v pohledu šipka na křídle. V řezu a ve 3D je
  průřez kolejnic, v jemné podrobnosti i vozíky; Studie je vynechá. *Ukázat ve 3D otevřenou* přední křídla odsune přes zadní.
- **Výpis:** kolejnice s průřezem a délkou, vozíky, vodítka a hliníkové rámy.
- AI: příkaz *cabinet.setSliding* (`sliding: null` vrátí otvíravá dvířka), použité míry vrací *cabinet.parts*.

Vyzkoušej ve scéně [Posuvné dveře skříně](ukazka:posuvne-dvere).

## Označení a výpis nábytku

- **Označení:** každá skříň na míru dostane při vložení označení atypu **A01, A02…**, volný předmět
  (židle, stůl, postel) **N01, N02…** – vždy nejmenší volné číslo. Za sebou podle polohy je srovná *Popsat*
  a *Přečíslovat* (níže). Označení přepíšeš v info boxu (u skříně
  *Označení atypu*, u předmětu řádek *Označení a poloha*); označení, které už má jiná skříň nebo předmět, program odmítne. Zapsané označení (K1) číslování nemění; vymaž ho a kus se
  zase čísluje sám.
- **Stejné skříně mají stejné označení i popisku** (jako Type Mark v Revitu): tři stejné skříně jsou všechny
  A01 a výpis je sečte do jednoho řádku. Platí pro kopie, jiné podlaží, schránku i vložení z knihovny. Když
  jednu z nich upravíš (rozměr, přihrádky, čela, kování, materiál), dostane nové číslo; když se tím shodne
  s jinou skříní, převezme její. Poloha, natočení, podlaží, stav a název nevadí. Zrcadlená skříň (levá /
  pravá) je jiná a jiná je i skříň seříznutá střechou. Přepis označení změní všechny stejné skříně najednou;
  info box ukáže, kolik jich je. Kopie volného předmětu (židle) dostane nové číslo jako dřív.
- **Sestavy:** stejné sestavy mají stejné označení (A05) a stejné kusy uvnitř také (dvakrát A05.1).
- **Místnost** se kusu zjistí sama z polohy (střed půdorysu v obrysu místnosti) a info box ji ukáže.
- **Výpis nábytku:** Obsah › Projekt, u skupiny *Výkazy* **+** a *Nábytek*. Sloupce označení, název,
  rozměry š × h × v, materiál, podlaží, místnost a počet; v nastavení výkazu filtr *Podlaží* a *Místnost*.
  Stejné kusy jsou na jednom řádku s počtem; *Každý prvek na řádku* je rozepíše. Liší-li se u nich podlaží
  nebo místnost, buňka zůstane prázdná.
- **Popiska nábytku = kolečko s označením** (A01) jako u oken. Vloží se na střed kusu, bez odkazové čáry.
  Delší označení (A05.1) kolečko zvětší nebo protáhne do oválu.
- **Přidat popisku jedním klikem:** vyber skříň nebo předmět (i víc kusů) a v info boxu klikni **Přidat
  popisku**. V info boxu místnosti **Popsat nábytek**, bez výběru v oddílu *Popsat najednou* **Popsat všechen
  nábytek** – v půdorysu, řezu i pohledu. Kus, který v tomto výkresu popisku už má, další nedostane; celé
  jde vrátit jedním Zpět. Nástrojem *Popiska* klikni do kusu a podruhé tam, kde má kolečko být.
- **Popsat čísluje za sebou:** kusy bez popisky dostanou při *Popsat nábytek* čísla A01, A02… bez mezer podle
  polohy, ať byly vložené v jakémkoli pořadí nebo z knihovny. Jde se po podlažích odspodu, po místnostech podle
  čísla a v místnosti po řadách: u stěny zleva doprava při pohledu na čela, další stěny po směru hodin od levého
  horního rohu, volně stojící kusy nakonec. V řezu a pohledu zleva doprava. Sestava má jedno číslo, její kusy podřízená po řadách (linka do L přes roh). Kus, který
  už popisku na některém výkrese má, si číslo nechá; nový dostane další volné.
- **Přečíslovat nábytek** (bez výběru, *Popsat najednou*) srovná čísla v celém projektu znovu od A01 a N01,
  i u popsaných kusů – hodí se po smazání nebo přesunu skříní. Ručně zapsaná označení zůstanou, popisky a výpis
  se přepíšou. Čísla platí jen v tomto projektu, do knihovny se neukládají.
- **Odkazová čára sama:** odtáhni celou popisku mimo kus a čára se objeví; vrať ji a zmizí. Vypneš ji v info
  boxu popisky.
- **Popiska jde s kusem;** změní-li se označení, přepíše se.
- **Co v popisce stojí, tvar a velikost** má její typ: vyber popisku › *Upravit typ…*, víc
  v [Popisky prvků](napoveda:popisky-prvku).

Vyzkoušej ve scénách [Popiska v kolečku](ukazka:popiska-nabytku),
[Stejné skříně, stejné označení](ukazka:oznaceni-druhu) a
[Nábytek I1c – označení a výpis](ukazka:i1c).

## Příkazy

<!-- generuje: prikazy Nábytek -->

## Související

[Materiály](napoveda:materialy) · [Okna a dveře](napoveda:okna-dvere) · [Čalounění desky](napoveda:calouneni)
