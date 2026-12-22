---
id: schodiste
nazev: Schodiště
oddil: Prvky stavby
poradi: 42
nastroje: [stair]
skupiny: [Schodiště]
---
**Schodiště** se v BIM-light zadává **čárou** od nástupu k výstupu (jako v Archicadu): program z ní sám spočítá
ramena, podesty a stupně. Výška se bere z podlaží – schodiště vede z podlaží, kde začíná, do podlaží nad ním
(*Výška prázdná = podlaží*). Když změníš výšku podlaží, stupně se přepočítají.

## Jak na to

1. Nástroj **Schodiště** v paletě vlevo (ikona stupňů, *Shift+S*).
2. V info boxu nahoře je **Kontrola ČSN 73 4130** pro výšku podlaží; nastav *Výstupní čáru* (vlevo / osa /
   vpravo), *V zalomení*, šířku ramene, výšku (prázdné = do podlaží nad) a typ.
3. Metoda **Výstupní čárou**: kreslíš čáru se šířkou ramene, která leží na **levém okraji, v ose nebo na pravém
   okraji** (*Mezerník* přepíná, jako strana stěny). Klik = nástup, každý další klik = **konec ramene** – hrana
   ramene je přesně tam, kde klikneš. Konec se chytá na **celé stupně**, na **líc stěny** a na **hranu otvoru ve
   stropě**. **Podesta** za ramenem vznikne sama podle směru dalšího kliku: rovně = mezipodesta, doleva / doprava
   = podesta v rohu (do L), zpět vedle = podesta přes obě ramena (do U, mezera *Zrcadlo (U)*). V zalomení
   *Zabíhavé stupně* se roh do L vyplní kosými stupni. U kurzoru je **Stupně 9 / 18 · b · h · 2h + b · Délka**
   a zbylé stupně jsou **šedě** za koncem ramene. Jakmile jsou nakreslené všechny stupně, schodiště se vytvoří
   samo (Enter / dvojklik dřív, *Backspace* ubere poslední rameno). Uloží se **stopa ze zón** – hranice jdou potom
   táhnout úchopy.
4. Metoda **Předvolba tvaru** (rovné, s mezipodestou, do L, U – s podestou i se zabíhavými stupni): klik nástup, druhý klik směr výstupu.
5. *Správce typů…* otevře Editor typů › Schodiště (konstrukce, zobrazení v půdorysu, ramena a stupně). U každé
   sekce je vlevo **obrázek volby** – viz Obrázky voleb v Editoru typů.

## Obrázky voleb v Editoru typů

**Co to je:** v Editoru typů › Schodiště má každá sekce vlevo obrázek, který ukazuje, co volba dělá a jak
schodiště s tvou hodnotou vypadá – zakončení dole a nahoře v řezu u nástupu a výstupu, tloušťky na pár stupních,
schodnice v příčném řezu, zobrazení v půdorysu. To, co volba mění, je **barevně**; pod obrázkem je jedna věta.
Obrázek kreslí program z malého vzorového schodiště stejně jako výkres (styl a materiály tvého projektu).

**Jak na to:** najeď myší na pole (nebo do něj přejdi klávesou Tab) – obrázek sekce se přepne na tuto volbu.
Změň hodnotu – obrázek se hned překreslí (např. *Zakončení dole › Tvar*: na nosnou desku / do líce / ozub).

**Typický postup:** vyber skladbu, projdi díly odshora a u každého pole se podívej na obrázek; zakončení nastav
podle řezu u nástupu a výstupu. Vzorové schodiště je ukázka `schodiste-obrazky-typu`.

## Výpočet stupňů

Typ schodiště se jmenuje podle konstrukce a stupně, např. **Monolitické 170/290**: *max. výška stupně* 170 a *min. hloubka
stupně* 290 mm. Počet stupňů je nejmenší, při kterém výška stupně h = výška schodiště / počet nepřesáhne 170.
Výška stupně se nezaokrouhluje, šířka stupně je **b = 630 − 2h** dolů na celé milimetry (ne méně než min.
hloubka). Popis ramene je ve tvaru **18 × 166,7/296** (počet × výška / šířka).

## Stopa, dělení stupňů a špendlíky

Nakreslené schodiště si pamatuje svou **stopu** – půdorysný tvar složený ze **zón**: rameno má levý a pravý okraj,
podesta svůj obrys. Stopa je **pevná, nic se samo neposouvá**: když změníš výšku podlaží nebo typ, stupně se do
stopy rozdělí znovu, ale ramena se sama neprodlouží ani nezkrátí. Co nevyjde, řekne *Kontrola* dole a u nálezu
nabídne **opravy** – tlačítka, která změnu rovnou provedou (např. *rameno 1 prodloužit o 256 mm*, *o výšku méně*,
*podestu dát na 1377,8 mm*). Každá oprava je jeden krok Zpět.

Sekce **Dělení stupňů** v info boxu vybraného schodiště ukazuje počet výšek po ramenech (např. *9 + 9 = 18*;
rameno s 9 výškami má 8 stupnic, devátý nášlap je podesta nebo podlaha). Do výpočtu zasáhneš **špendlíkem**:

- **Počet výšek (špendlík)** u ramene – rameno dostane přesně tolik výšek, zbytek se rozdělí mezi ostatní;
- **Podesta: výška nad nástupem (špendlík)** – podesta bude přesně v zadané výšce, i když pak stupně pod ní
  a nad ní vyjdou různě vysoké (kontrola to ohlásí).

Prázdné pole znamená *dopočítat*. Špendlík platí vždy; norma jen upozorňuje.

**Stávající schodiště mimo normu** (zaměřené při rekonstrukci): typu nastav sadu pravidel *Stávající schodiště
(bez kontrol)* – kontrola pak nehlásí nic – a každému stupni můžeš dát vlastní zaměřenou výšku (příkaz *Výjimka
stupně*, zatím přes AI nebo konzoli; ukázka `?ukazka=schodiste-stavajici`).

Okraje zón a obrys podesty jdou zatím měnit jen příkazem *Stopa schodiště* (AI, konzole); nástroj a úchopy pro
úpravu hranic myší přijdou v další etapě. Schodiště nakreslené čárou se dál upravuje čárou, šířkou a úchopy bodů.

## Konstrukce (typy)

S prvním schodištěm jsou v projektu **čtyři typy** – vybereš je v info boxu (*Instance › Typ a konstrukce*) a
změna se hned projeví ve 3D, řezu i půdorysu:

- **Monolitické** – celistvá železobetonová deska ramene se stupni;
- **Trámové (schodnicové)** – nášlapy nesené jednou středovou nebo dvěma schodnicemi pod stupni (rovnými nebo
  zubovými); v půdorysu se schodnice kreslí skrytou čarou;
- **Konzolové** – stupně vetknuté do stěny bez spodní podpory; stěna u okraje ramene se naváže sama (jde
  změnit v info boxu), kontrola hlásí, když stěna chybí;
- **S bočními schodnicemi** – nášlapy uložené mezi dvěma bočními schodnicemi (ocelové venkovní schodiště).

U typu nastavíš **nášlapy** (otevřené, tloušťka, přesah, materiál – třeba dřevo na oceli), **schodnice**
(počet, tvar, tloušťka a výška plechu, materiál) a **podestu** (deska / rám s pochozí vrstvou). Další typ
přidáš v *Editoru typů › Schodiště › Nový typ z knihovny*. Do IFC jde schodiště jako **IfcStair** s rameny
(IfcStairFlight), podestami (IfcSlab LANDING) a schodnicemi (IfcMember STRINGER). Ukázka:
[konstrukce schodiště](ukazka:schodiste-konstrukce).

## Skladba a díly (monolit, obklad, schodnice, pásy)

**Co to je.** Skladba je seznam **dílů** typu schodiště: *těleso pod stupni* (ŽB deska se stupni), *schodnice*
(boční, nebo pásy pod stupni), *stupnice* a *podstupnice*. Každý díl má vlastní materiál a rozměry a upravuje
se sám – na železobetonové desce může ležet dřevěný obklad a změna obkladu desku nezmění (deska se o tloušťku
stupnice sníží a o podstupnici ustoupí, hotové hrany stupňů zůstávají). Díly se kreslí ve 3D, v řezu, v půdorysu
a jdou do IFC.

**Jak na to.** Vyber schodiště › záložka *Typ* › sekce **Skladba** › *Skladba z knihovny*:

- **ŽB deska** – tloušťka (kolmo od kořenů stupňů), spodek *rovný* (se sklonem), *zubatý* (lomenice) nebo
  *vodorovný* (plné stupně);
- **ŽB deska s obkladem** – deska a dřevěná stupnice s přesahem a podstupnice, každá zvlášť;
- **Dvě bočnice se stupnicemi** – stupnice mezi bočnicemi, bez podstupnic;
- **Dva středové pásy se stupnicemi** – ocelové pásy pod stupni (počet, odsazení od okrajů, tloušťka × výška,
  rovná / zubová horní hrana), dřevěné stupnice, které mohou přesahovat do stran.

Pod výběrem je sekce každého dílu (pole se tvoří z popisu příkazu), *Odebrat díl* a *Přidat díl…*. Skladba mění
**celý typ**; když ji přes AI měníš u jednoho schodiště, jehož typ sdílí i jiná, typ se nejdřív zkopíruje.
*Bez skladby* vrátí dosavadní konstrukci typu (sekce *Konstrukce*, *Nášlapy*, *Schodnice*).

**Zakončení dole a nahoře** (nosné díly – těleso a schodnice): *uložení na nosnou desku* (vodorovná dosedací
plocha dané délky), *do líce* (svislý řez – díl visí na nosníku či stěně) nebo *ozub* (nos pod nosnou úrovní,
leží na ozubu desky). *Nosná úroveň pod podlahou* = tloušťka skladby podlahy – díl dosedá na nosnou desku, ne
na hotovou podlahu. Tvar konce se jen zakreslí; jak se díl prolne s deskou (tělesové operace), se řeší zvlášť.

**Podle skladby podlahy.** Zaškrtni u zakončení *Podle skladby podlahy* a nosnou úroveň vezme program z desek
modelu: najde nosnou desku pod podlahou před nástupem a za výstupem (nejvýš 600 mm pod hotovou podlahou)
a hloubku spočítá sám – změníš-li podlahu, díl se přizpůsobí. Bez nosné desky platí zadané číslo. *Kontrola*
pak ukáže, o kolik je **hrubý první stupeň vyšší a poslední nižší** (skladba podlahy minus obklad stupnice);
když díl počítá s jinou skladbou, než je v modelu, nabídne opravu „podle skladby podlahy“. Ukázka:
[schodiště z návrhu s podlahami](ukazka:schodiste-navrh).

**Podrobnost.** Hrubá: v řezu jeden obrys se šrafou nosného materiálu, v půdorysu bez schodnic. Střední: díly
po materiálech, pásy pod stupni osou skrytou čarou. Jemná: oba líce pásů. Boční schodnice a přesah stupnic do
stran jsou vidět vždy od střední.

**Typický postup.** Nakresli schodiště → *Typ › Skladba* (nebo AI: „dva ocelové pásy pod stupni a dubové
stupnice“) → uprav díly (odsazení pásů, tloušťku stupnic) → nastav zakončení podle skladby podlahy → zkontroluj
řez. Ukázky: [čtyři skladby](ukazka:schodiste-skladby), [zkouška Z3 – dva ocelové pásy](ukazka:schodiste-z3).

## Sloupek pod podestou a patky (ocelové schodiště)

Venkovní ocelové schodiště často nese podestu **sloupek** a nástup stojí na **betonové patce**. Obojí je díl
schodiště: jde s ním při přesunu, kopii i zrcadlení a nekreslí se zvlášť.

1. Vyber schodiště, v info boxu *Instance › Podpory a patky* klikni **Přidat sloupek pod podestu** – sloupek se
   postaví pod vnější roh první podesty (líc jeklu v líci podesty).
2. **Profil** vybereš z ocelových typů trámů (jekl, IPE, U, L); výchozí je jekl 100/100/5. **Spodek pod
   nástupem** posune spodek sloupku níž (k terénu), **Patka** přidá betonový blok 500 × 500 × 800 pod něj.
3. Polohu změníš **úchopem** sloupku v půdorysu (čtvereček za body čáry). Vršek sloupku sahá vždy ke spodku
   podesty (rámu, desky) nad ním; když sloupek pod schodištěm neleží, ohlásí to Kontrola.
4. **Patka pod nástupem** – zaškrtni a zadej délku napříč ramenem, šířku ve směru výstupu a výšku. Horní líc
   patky je nástup schodiště (zvedni schodiště *Úrovní* o výšku patky, když má patka stát na terénu).

Kresba: v půdorysu je sloupek proříznutý rovinou řezu vyčerněný (v jemné podrobnosti šrafa oceli), patky
a sloupek pod podestou skrytou čarou (od střední podrobnosti). V řezu se ocelové díly vyčerní jako ocelové trámy.
Do IFC jde sloupek jako IfcMember POST a patky jako IfcFooting. Zábradlí kotvené z boku na schodišti s bočními
schodnicemi stojí za vnějším lícem schodnice a kotví se od její horní hrany. Ukázka:
[ocelové schodiště](ukazka:schodiste-ocelove).

## Tvary

- **rovné jednoramenné**, **rovné s mezipodestou**, **do L s podestou**, **dvouramenné lomené s podestou (U)**
  se zrcadlem mezi rameny; dvouramenné má při lichém počtu stupňů první rameno o stupeň delší;
- zadaná čára může ležet v **ose** ramene, nebo na **levém / pravém** okraji (ve směru výstupu);
- v zalomení je **podesta** (čtverec šířky ramene), nebo **zabíhavé stupně**; u schodiště s více lomy jde
  v info boxu (*Lom 1*, *Lom 2*…) zvolit každý lom zvlášť; předvolby **do L** a **do U se zabíhavými stupni**;
- **točité** (rameno po oblouku kolem volného zrcadla) a **vřetenové** (kolem vřetena), viz níže.

## Zabíhavé stupně

Ramena spojená zabíhavými lomy jsou **jedno rameno**: stupně se počítají po **výstupní čáře**, která v lomu
jde po oblouku kolem vnitřního rohu. Podle ČSN 73 4130 leží u zakřiveného ramene 300 mm od vnějšího okraje
(šířka do 900), 400 mm (do 1200), ve třetině šířky (do 1800), u širších v ose. Na výstupní čáře mají všechny
stupně stejnou šířku *b*; u vnitřního okraje se kosé stupně zužují. **Vyrovnání stupňů** rozhodne jak:
*metoda úměrnosti* (zúžení roste k lomu) nebo *metoda rozvinutí* (rovnoměrně po vnitřním okraji). Pásmo kosých
stupňů se rozšiřuje, dokud nejužší stupeň u vnitřního okraje nemá aspoň 130 mm (nebo b/2). Kontrola ČSN
ukáže **nejužší zabíhavý stupeň**; když se kosé stupně do lomu nevejdou, schodiště napíše, ať prodloužíš ramena
nebo dáš podestu. Zábradlí sleduje okraj a stoupá s kosými stupni. Ukázka:
[zabíhavé stupně](ukazka:schodiste-zabihave).

**Zabíhavá zóna ve stopě po zónách.** Schodiště nakreslené nástrojem má zabíhavé stupně v jedné zóně se dvěma
okraji, které můžou mít různý počet lomů (zkosený vnější roh, U bez zrcadla, lom pod libovolným úhlem).
Výstupní čára je vnější okraj posunutý o normovou vzdálenost, v každém rohu oblouk; **b se měří po tětivě**
(rovná vzdálenost dvou sousedních bodů na výstupní čáře). Polohu čáry jde změnit v *Dělení stupňů* (od levého
či pravého okraje, od osy). **Typický postup:** v nástroji Schodiště zvol *V zalomení: Zabíhavé stupně*
a nakresli L nebo U (rovná mezipodesta zůstane podestou). U hotového schodiště přepneš v sekci *Stopa* každý
lom zvlášť (*Lom 1: Podesta / Zabíhavé stupně*) – ramena a podesta se sloučí v jednu zónu, nebo zóna rozdělí
v ohybu; jeden krok Zpět. Když je kosý stupeň užší než 130 mm, *Kontrola ČSN* nabídne opravy: podestu v lomu,
nebo druhou metodu vyrovnání, pokud pomůže. Ukázka: [zabíhavé stupně ze dvou okrajů](ukazka:schodiste-zabihave-zony).

## Točité schodiště (rameno po oblouku)

Rameno po oblouku je zóna stopy, jejíž okraje jsou dva soustředné oblouky kolem **středu**; hrany stupňů leží
na paprscích ze středu (klínové stupně). Zadává se středem, **vnitřním poloměrem** (zrcadlo), šířkou ramene
a **středovým úhlem** (nejvýš jedna otáčka, 360°). Výstupní čára je kružnice: u ramene širokého do 1 100 mm
leží 400 mm od vnějšího okraje (u užšího v ose), u širšího 300 mm od vnitřního okraje. Na ní mají všechny
stupně stejné *b* (po tětivě). Kontrola ČSN hlídá **nejužší stupeň u vnitřního okraje** (aspoň 130 mm, nebo
b/2) a nabídne opravu – větší vnitřní poloměr. Rameno po oblouku může navazovat na přímé rameno přes podestu.

**Jak na to:** nástroj *Schodiště › Předvolba › Točité*, nastav *Vnitřní poloměr* a *Středový úhel* (prázdné =
úhel vyjde z počtu stupňů a b typu), klikni nástup (střed první podstupnice) a směr výstupu; *Otočení* (doleva / doprava)
určí, kde je střed. U hotového schodiště má rameno po oblouku tři úchopy: **konec** (mění úhel, začátek stojí)
a **vnitřní / vnější okraj** (mění poloměr). AI zadá totéž příkazy `stair.createPreset` (`shape: "curved"`,
`radius`, `sweep`), `stair.create` se zónou `arc: {center, sweep}` (kladný úhel = doleva) a `stair.setFootprint`
(`sweep`, `inner`, `outer`). V 3D má monolit šroubový podhled složený z rovinných plošek.

**Typický postup:** zvol vnitřní poloměr podle místa (zrcadlo 300–600 mm), nech úhel vyjít z výpočtu a podívej
se do Kontroly; je-li nejužší stupeň u zrcadla úzký, přijmi opravu nebo zvětši šířku. Ukázky:
[točité kolem zrcadla](ukazka:schodiste-tocite), [rameno po oblouku za podestou](ukazka:schodiste-oblouk-rameno).

## Vřetenové schodiště

Vřetenové schodiště má klínové stupně kolem **vřetena** – svislé trubky ve středu oblouku, která stupně nese.
Vřeteno je díl skladby typu (*Prut (vřeteno)*: průměr, přesah nad poslední stupeň, uložení dole); v půdorysu
je obrys kruhu, ve 3D trubka, v IFC sloupek. Schodiště může mít až **dvě otáčky** (vysoké podlaží) – kde
stupně leží nad sebou, Kontrola měří **podchodnou výšku** k vyššímu stupni. U vřetena se stupně sbíhají ze své
podstaty, proto se posuzuje *b* na výstupní čáře; Kontrola hlídá, aby vřeteno nezasahovalo do stupňů
(oprava: vnitřní poloměr na líc vřetena).

**Jak na to:** nástroj *Schodiště › Předvolba › Vřetenové*, klikni nástup a směr výstupu. Program sám vezme
(nebo založí) typ **Vřetenové** – vřeteno Ø 160, dřevěné stupnice, pravidla pro vedlejší schodiště – a středový
úhel spočítá tak, aby nad sebou vyšla podchodná výška; úhel jde zadat i ručně. AI: `stair.createPreset`
(`shape: "spiral"`). **Typický postup:** vřetenové dej do rohu nebo do kruhového otvoru, zábradlí na vnější
straně; ve vysokém podlaží nech úhel přes 360° a podívej se do Kontroly. Ukázky:
[vřetenové](ukazka:schodiste-vretenove), [450° ve vysokém podlaží](ukazka:schodiste-vretenove-450).

**Díly skladby po oblouku a na zabíhavých stupních.** Těleso, obklad stupnic a čel, pásy pod stupni i boční
schodnice se na rameni po oblouku a se zabíhavými stupni skládají z rovných plošek po stupních – každý díl
s vlastním materiálem. Přesah stupnice a tvar zakončení (ozub, svislý řez) se tu zatím nepoužijí. Ukázka:
[díly po oblouku](ukazka:schodiste-oblouk-skladba).

## Atyp stupně (vlastní tvar)

Nástupní stupeň s obloučkem, rozšířený první stupeň nebo stupeň obejitý kolem sloupu má **vlastní obrys**. Program
ho nekreslí sám od sebe: tvar buď **nakreslíš 2D kresbou** (uzavřená lomená čára, kružnice, šrafa), nebo
**rozšíříš** vypočtený stupeň.

1. Vyber schodiště, v info boxu *Instance › Atyp stupně* zvol **Stupeň** (číslo od nástupu).
2. **Rozšíření** vlevo / vpravo / dopředu (mm) a **Zaoblení** předních rohů – stupeň se zvětší
   od vypočteného tvaru. Nebo vyber **Tvar z 2D kresby** – obrys se zkopíruje (kresbu pak můžeš smazat).
3. **Zamknout tvar**: zamčený stupeň drží svůj tvar, i když se schodiště přepočítá (výchozí); odemčený se
   posouvá s hranou stupně, když změníš počet stupňů nebo stopu. **Vrátit vypočtený tvar** atyp zruší.

V půdorysu se kreslí obrys stupně, ve 3D blok stupně (od stupně pod ním) se stupnicí podle skladby. Přenos,
kopie a zrcadlení schodiště nesou atypy s sebou. AI: „první stupeň rozšiř o 300 vlevo a zaobli“, nebo nakresli
tvar a napiš „tohle je tvar prvního stupně“ (AI najde tvar dotazem *Nakreslené tvary* a předá jeho id).
Ukázky: [atyp nástupního stupně](ukazka:schodiste-atyp), [tvar nakreslený pro AI](ukazka:schodiste-ai-atyp).

## Kontrola ČSN 73 4130

U každého schodiště se počítají kontroly (stejné jako sekce *Kontrola ČSN 73 4130* v info boxu): krok
**2h + b**, výška a šířka stupně, **sklon**, počet stupňů v rameni, šířka ramene, hloubka mezipodesty, nejužší zabíhavý stupeň
a **podchodná výška** (1500 + 750 / cos α, svisle nad hranou stupně ke spodnímu líci stropu). Kontrola
**upozorní, nebrání** – u rekonstrukcí a půdních vestaveb se norma použije přiměřeně. Meze jsou v **sadě
pravidel** (rodinný dům a byt, bytový dům, vedlejší a do podkroví, stávající schodiště bez kontrol); hodnoty jsou zatím z učebnic a čekají
na ověření v textu normy – opravíš je příkazem *Upravit pravidla schodiště*.

**Kolize se stěnami a dveřmi.** Kontrola hlídá i to, zda schodiště (stupně, desky, schodnice, sloupky)
**nezasahuje do stěny** – napíše o kolik a které stupně – a zda nestojí v **prostoru před dveřmi** (šířka dveří
× 1000 mm na obě strany, nastavitelné v sadě pravidel jako *Prostor před dveřmi*): stupně v prostoru, schodiště
nad dveřmi níž než nadpraží, rameno hned za prahem bez podesty. Konzolové schodiště do své stěny a bourané stěny
se nehlásí. Opravy (posunout schodiště od stěny či dveří, zkrátit rameno u stěny) se nabídnou jen ty, které
program nanečisto vyzkoušel a kolize po nich zmizí; ani jiné opravy (prodloužit rameno) nevedou za líc stěny.
Kliknutím na nález se vybere stěna nebo dveře. Ukázka: [kolize se stěnou a dveřmi](ukazka:schodiste-kolize).

## Návrh tvaru z prostoru (AI)

Když nevíš, jaký tvar schodiště zvolit, napiš AI „navrhni schodiště do haly“. Program (dotaz *Návrh tvaru
schodiště z prostoru*) zkusí předvolby – rovné, s mezipodestou, do L, do U, se zabíhavými stupni – ve čtyřech
směrech podél stěn, vloží je do rohů prostoru (nebo k zadanému nástupu), nechá jen ty, které se vejdou,
a každou nanečisto zkontroluje. Vrátí 3–5 variant s n × h/b, rozměry a nálezy; přednost mají varianty bez
nálezů, mimo prostor před dveřmi a s výstupem blíž tam, kam chceš. Vybranou variantu AI založí jako stopu po
zónách se zábradlím na volné straně – pak ji doladíš jako každé jiné schodiště. Nic se nezapíše, dokud
variantu nevybereš. Ukázka: [prázdná hala pro AI](ukazka:schodiste-ai-navrh).

## Typický postup

1. Založ podlaží nad (2.NP) a strop.
2. AI: „dvouramenné schodiště s podestou z 1.NP do 2.NP, šířka 1000“ – AI si spočítá varianty
   (*Návrh stupňů schodiště*) a založí schodiště z předvolby.
3. Podívej se na kontroly – když nevychází podchodná výška, chybí otvor ve stropě (udělá se sám).
4. Zkontroluj schodiště ve 3D (ŽB monolitická deska).

## Kresba v půdorysu a otvor ve stropě

V podlaží, kde schodiště začíná, se kreslí podle ČSN 01 3420: část **pod rovinou řezu plně**, část **nad ní
čerchovaně se dvěma tečkami**, v místě řezu **jedna tenká čára se zalomením**. **Výstupní čára** se kreslí u každého
ramene zvlášť: kroužek na hraně nástupního stupně, šipka na hraně výstupního; přes podestu nevede. Střední
podrobnost přidá nad výstupní čáru každého ramene popis **9 × 166,7 × 296** (počet výšek × výška × délka stupně)
a čísla **prvního a posledního stupně** ramene. V podlaží nad je celé schodiště plně a bez popisu. Když schodiště
končí **výstupním stupněm v úrovni podlahy**, jeho zadní hrana se nekreslí a šipka končí tam, kde se vystoupí na
podlahu. Když v podlaží nad leží nástup ramene přesně pod hranou podlahy (typicky první rameno U), začíná výstupní
čára **půlkroužkem** – druhá polovina je pod podlahou. **Čísla stupňů** jdou podle ČSN **průběžně od nejnižšího
podlaží**: schodiště, které navazuje na schodiště pod sebou (začíná ve výšce jeho konce a leží nad ním), číslo
pokračuje (po 18 výškách dolního začne horní číslem 19). Ukázka: `?ukazka=schodiste-pulkrouzek-cisla`.

**Značka schodiště** (info box vybraného schodiště) patří **stylu pohledu**, ne schodišti – změna platí pro všechna
schodiště v pohledech s tímto stylem: *Zlom* (se zalomením / dvojitá šikmá / jednoduchá / bez), *Popis* (po ramenech /
jeden za schodiště / bez), *Čísla stupňů* (první a poslední / všechna / bez), *Číslování* (průběžně od
nejnižšího podlaží / každé schodiště od 1) a *Výstupní čára i přes podestu*.
Typ schodiště určuje *Zobrazit* (obě části / jen pod / jen nad rovinou řezu / celé plně), *Rovinu řezu nad
nástupem*, *Úhel* čáry řezu a může zlom určit sám (*Čára řezu* jiná než „podle stylu“).

**Tloušťka čar:** celé schodiště se v půdorysu kreslí tenkou čarou (pero 1) pod i nad rovinou řezu; nad ní
dvojčerchovaně, zakryté díly čárkovaně. Pero změníš v [Nastavení zobrazení](napoveda:nastaveni-zobrazeni) ›
*Významy čar* › řádky *Schodiště a zábradlí…* Ukázka: `?ukazka=schodiste-tenke-cary`.

Schodiště samo **vyřízne otvor ve stropě** nad sebou tam, kde by nevyšla podchodná výška. Když obrys otvoru
upravíš ručně, otvor se **zamkne** a program ho dál nemění – jen kontrola upozorní, když podchodná výška nevyjde.

## Výkres schodiště (kóty, řez, detaily, výpis)

**Co to je:** podklady pro DPS podle ČSN 01 3420 – kóty schodiště v půdorysu a řez schodištěm. Nic se nekreslí
ručně: kóty i řez se počítají ze schodiště a jdou s ním, když stopu upravíš.

**Jak na to:** vyber schodiště, v info boxu › **Výkres**:

- **Okótovat schodiště** – v půdorysu podlaží nástupu přidá řadu kót podél nástupního ramene (délky ramen
  a hloubky podest, pod ní celková délka prostoru), příčnou řadu před nástupem (šířky ramen a zrcadlo, pod ní
  celková šířka) a **výšku podesty v rámečku**. Kóty jsou běžné kóty podlaží ve skupině anotací – jdou posunout,
  zamknout i smazat. Opakované kliknutí nahradí jen kóty z minula; ručně přidané a zamčené zůstanou. Ruční kótu
  na hranu schodiště (nástupní a výstupní hrana, okraj ramene, hrana podesty) dáš nástrojem Kóta.
- **Řez schodištěm** – založí řez v měřítku 1 : 50 vedený **nástupním ramenem** a otevře ho. Řezané části jsou
  tlustě se šrafou, části v pohledu tence, hrany schodiště zakryté řezaným ramenem **čárkovaně**. Podél sklonu
  každého ramene je popis **9 × 172,2 × 275** (výstupní stupeň jiné délky „+ h × b“). U každé podesty praporek
  **čisté** úrovně (nášlap) nad čarou a **hrubé** (bez pochozí vrstvy) pod ní a **světlá výška** od podlahy
  u nástupu ke stropu. **Točité a vřetenové** schodiště se neřeže – čára řezu leží vně a schodiště je celé
  v pohledu.

Popis ramen v řezu vypneš ve stylu: *Značka schodiště › Popis ramen v řezu*.

**Materiály dílů v řezu a priority spojování:** každý díl skladby (těleso, stupnice, podstupnice, schodnice) se
v řezu kreslí šrafou a barvou svého materiálu (ve střední a jemné podrobnosti; v hrubé jen obrys). Kde se
schodiště potká s deskou, podlahou nebo stěnou, rozhoduje tabulka **Nastavení › Priority spojování**: materiál
z vyšší úrovně prořízne nižší – ŽB těleso tak prořízne potěr, izolaci i dřevěnou podlahu u nástupu a výstupu.
**Stejný materiál** (ŽB schodiště, ŽB deska, ŽB podesta) se spojí v jeden celek bez dělicí čáry. Při stejné
úrovni a jiném materiálu ustoupí schodiště desce a stěně. Chceš jiné pořadí? Přesuň úroveň v okně Priority
spojování – řez se hned překreslí. Ukázka: `?ukazka=schodiste-materialy-rez`.

- **Detaily nástupu a výstupu** – dva krátké řezy 1 : 20 v jemné podrobnosti: podlaha před nástupem s prvními
  třemi stupni a poslední tři stupně s napojením na strop; výška je oříznutá jen na to podstatné.
- **Výpis schodišť** a **Výpis dílů** – běžné výkazy projektu (Obsah › Výkazy): značka, typ, podlaží,
  n × h × b, sklon, šířka, výška, počet ramen a podest; díly skladby s materiálem, počtem kusů a objemem.
  Výpis je jeden na projekt – další klik ho jen otevře.

**Úprava značky v půdorysu:** když popis ramene nebo zlom koliduje s jinou kresbou (příčka v patře nad),
vyber schodiště a **táhni popis** nebo **čáru zlomu** – zlom skáče po stupních. V info boxu › *Úprava značky*
zadáš *Zlom na stupni č.*, natočení zlomu a popisu; *Zamknout úpravu* zakáže změny, *Obnovit výchozí* vrátí zlom
podle roviny řezu a popis na místo. Úprava patří schodišti a jde s ním.

**Podlaží nad:** ve stylu *Značka schodiště › Podlaží nad* zvolíš *celé schodiště* (výchozí) nebo *jen od
zlomu výš* – v půdorysu podlaží nad je pak vidět jen část nad zlomem se zlomem.

**Typický postup:** nakresli schodiště → *Okótovat schodiště* → *Řez schodištěm* → *Detaily* → *Výpis
schodišť* → doplň kóty v řezu podle potřeby. Ukázky: `?ukazka=schodiste-vykres`, `?ukazka=schodiste-rez-tocite`,
`?ukazka=schodiste-detaily`, `?ukazka=schodiste-znacka-uprava`.

## Výběr a úpravy

Klik do nášlapu nebo podesty schodiště vybere (v půdorysu, v řezu i ve 3D; Tab přepíná prvky pod kurzorem).
Info box ukáže **Instance / Typ**; sekce **Kontrola ČSN** je na konci. Tažení schodiště ho posune.

**Úpravy hranic (úchopy):** schodiště se stopou po zónách má modré úchopy na **konci a začátku každého ramene**,
na jeho **levém a pravém okraji** (uprostřed hrany) a v **bodech obrysu podesty** – jako obrys desky. Hýbe se jen
uchopená hranice, ostatní stojí: když prodloužíš rameno, druhé rameno zůstane a podesta se zmenší (u U dostane
zub, aby vyplnila přesně to, co rameno uvolnilo nebo zabralo). Totéž platí pro **začátek druhého ramene U**:
táhni ho do podesty nebo ven, první rameno stojí a podesta dostane zub na straně druhého ramene; vnější okraj ramene vezme s sebou i bok podesty.
Při *b = přizpůsobit* se stupně natáhnou, při pevném b zůstanou a přibude vodorovný kus (podesta). Každé tažení je
jeden krok Zpět a jde také příkazem `stair.setFootprint`. Starší schodiště zadané čárou má úchopy na bodech čáry
(stupně se přepočítají z čáry). Přesunout, Kopírovat, Otočit a Zrcadlit fungují jako u ostatních
prvků; otvor ve stropě jde se schodištěm. *Delete* schodiště smaže i s jeho otvorem a zábradlím.

## Přesná poloha: dočasné kóty

Vybrané schodiště v půdorysu ukáže světle modré **dočasné kóty** – světlou vzdálenost obrysu stupňů a podest ke
stěnám, jinému schodišti, sloupku a nábytku. Zatím se zapínají adresou `?flags=docasne-koty-prvky`.

- **Klik na číslo**, nová hodnota a **Enter** posune celé schodiště i s otvorem ve stropě, zábradlím a kótami; soused
  stojí. **0** ho přirazí ke stěně, **Esc** nic nezmění.
- Kóty se ukazují i při tažení a při vkládání. Schodiště vybrané z podlaží nad ním je nemá.

Typicky: vyber schodiště, klikni na číslo ke stěně a napiš 20 (spára). Vyzkoušej ve scéně
[Dočasné kóty trámu a schodiště](ukazka:docasne-koty-prvky).

## Zábradlí

*Zábradlí po nakreslení* (vlevo / vpravo / obě strany, výchozí obě) přidá k novému schodišti zábradlí, které jde za
schodištěm; kopie schodiště vezme zábradlí s sebou. Podrobně v nápovědě [Zábradlí](napoveda:zabradli).

U schodiště zadaného **po zónách** (nakresleného čárou se šířkou) vede zábradlí po **skutečném okraji každého
ramene** – i když jsou ramena různě široká – a mezi rameny po obrysu podesty. Stejně tak čáry bočních schodnic
v půdorysu. Nášlapy, schodnice a sloupky zábradlí berou výšku každého stupně z kostry, takže sedí i stupeň
s vlastní výškou (výjimka stupně).
