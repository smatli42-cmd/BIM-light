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
3. Metoda **Výstupní čárou**: klik nástup, kliky lomy – jakmile se všechny stupně do čáry vejdou, schodiště se
   vytvoří samo (Enter / dvojklik dřív). Tracker ukazuje stupně a kolik čáry ještě chybí.
4. Metoda **Předvolba tvaru** (rovné, s mezipodestou, do L, U – s podestou i se zabíhavými stupni): klik nástup, druhý klik směr výstupu.
5. *Správce typů…* otevře Editor typů › Schodiště (konstrukce, zobrazení v půdorysu, ramena a stupně).

## Výpočet stupňů

Typ schodiště se jmenuje podle konstrukce a stupně, např. **Monolitické 170/290**: *max. výška stupně* 170 a *min. hloubka
stupně* 290 mm. Počet stupňů je nejmenší, při kterém výška stupně h = výška schodiště / počet nepřesáhne 170.
Výška stupně se nezaokrouhluje, šířka stupně je **b = 630 − 2h** dolů na celé milimetry (ne méně než min.
hloubka). Popis ramene je ve tvaru **18 × 166,7/296** (počet × výška / šířka).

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
- točité (po oblouku) a vřetenové schodiště přijdou později.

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

## Kontrola ČSN 73 4130

U každého schodiště se počítají kontroly (stejné jako sekce *Kontrola ČSN 73 4130* v info boxu): krok
**2h + b**, výška a šířka stupně, **sklon**, počet stupňů v rameni, šířka ramene, hloubka mezipodesty, nejužší zabíhavý stupeň
a **podchodná výška** (1500 + 750 / cos α, svisle nad hranou stupně ke spodnímu líci stropu). Kontrola
**upozorní, nebrání** – u rekonstrukcí a půdních vestaveb se norma použije přiměřeně. Meze jsou v **sadě
pravidel** (rodinný dům a byt, bytový dům, vedlejší a do podkroví); hodnoty jsou zatím z učebnic a čekají
na ověření v textu normy – opravíš je příkazem *Upravit pravidla schodiště*.

## Typický postup

1. Založ podlaží nad (2.NP) a strop.
2. AI: „dvouramenné schodiště s podestou z 1.NP do 2.NP, šířka 1000“ – AI si spočítá varianty
   (*Návrh stupňů schodiště*) a založí schodiště z předvolby.
3. Podívej se na kontroly – když nevychází podchodná výška, chybí otvor ve stropě (udělá se sám).
4. Zkontroluj schodiště ve 3D (ŽB monolitická deska).

## Kresba v půdorysu a otvor ve stropě

V podlaží, kde schodiště začíná, se kreslí podle ČSN 01 3420: část **pod rovinou řezu plně**, část **nad ní
dvojčerchovaně**, v místě řezu **šikmá dvojitá čára**, **výstupní čára** s kroužkem na první podstupnici a šipkou na
výstupu. V podlaží nad je celé schodiště plně. Střední podrobnost přidá popis **18 × 166,7/296**, jemná čísla
stupňů. Typ schodiště určuje *Zobrazit* (obě části / jen pod / jen nad rovinou řezu / celé plně), *Rovinu řezu
nad nástupem*, *Čáru řezu* a její *Úhel*.

Schodiště samo **vyřízne otvor ve stropě** nad sebou tam, kde by nevyšla podchodná výška. Když obrys otvoru
upravíš ručně, otvor se **zamkne** a program ho dál nemění – jen kontrola upozorní, když podchodná výška nevyjde.

## Výběr a úpravy

Klik do nášlapu nebo podesty schodiště vybere (v půdorysu, v řezu i ve 3D; Tab přepíná prvky pod kurzorem).
Info box ukáže **Instance / Typ**; sekce **Kontrola ČSN** je na konci. Modré **úchopy** na bodech čáry mění tvar (stupně se
přepočítají), tažení schodiště ho posune. Přesunout, Kopírovat, Otočit a Zrcadlit fungují jako u ostatních
prvků; otvor ve stropě jde se schodištěm. *Delete* schodiště smaže i s jeho otvorem a zábradlím.

## Zábradlí

*Zábradlí po nakreslení* (vlevo / vpravo / obě strany, výchozí obě) přidá k novému schodišti zábradlí, které jde za
schodištěm; kopie schodiště vezme zábradlí s sebou. Podrobně v nápovědě [Zábradlí](napoveda:zabradli).
