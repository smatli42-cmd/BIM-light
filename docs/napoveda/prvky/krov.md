---
id: krov
nazev: Krov
oddil: Prvky stavby
poradi: 35
skupiny: [Krov]
---
Krov je soustava **trámů** (krokve, pozednice, vaznice, sloupky, pásky, kleštiny…) pod střechou. Trámy kreslíš
ručně nástrojem Trám, nebo je vytvoří **generátor krovu** z rovin střechy: vyber střechu → info box *Krov* →
*Vytvořit krov…* (také Ctrl+T). Generátor drží vazbu na střechu – změna sklonu nebo přesahu trámy přepočítá.

## Přesná poloha trámu a sloupku: dočasné kóty

Vybraný trám nebo sloupek v půdorysu ukáže světle modré **dočasné kóty** – odstup **osy** od osy nejbližšího
rovnoběžného trámu (sloupku), nebo od líce stěny.

- **Klik na číslo**, nová hodnota a **Enter** trám posune kolmo na jeho osu; soused stojí a výška trámu se nemění.
  **Esc** nic nezmění, Ctrl+Z vrátí.
- Sloupek má kóty ve dvou směrech a posune se jen v tom, který přepíšeš.
- Přiložené trámy (kleština u krokve, pásek pod vaznicí) se přeskočí.
- Trám navázaný na zeď, střechu nebo jiné trámy se posunem uvolní, trám z generátoru se zamkne; hláška řekne, co
  se změnilo a které pásky a sloupky se přizpůsobily.
- Kóty se ukazují i při tažení a při kreslení nástrojem Trám. U více vybraných trámů nejsou.

Typicky: krokev uhni komínu – klikni na ni, na číslo k sousední krokvi a napiš 850. Vyzkoušej ve scéně
[Dočasné kóty trámu a schodiště](ukazka:docasne-koty-prvky).

## Panel vlastností s obrázky

Vybraný trám má nahoře v panelu **obrázek prvku v krovu**, pod ním záložky *V krovu · Průřez · Bok* (u pásku
a kleštiny i jejich schéma) a sekce, které sbalené ukazují souhrn.

- **Najeď na pole** a obrázek ukáže, co pole mění: míra nebo hrana je oranžová, stavový řádek to řekne větou.
  Kurzor v poli obrázek drží a při psaní ho překresluje; **Enter** potvrdí, **Esc** vrátí. Šipky ↑ ↓ mění
  hodnotu po 10 mm (Shift 100, Alt 1), úhel po 1° (Shift 5, Alt 0,1).
- *Prvek a průřez*: prvek z nabídky dvanácti obrázků, typ, stav. *Zakončení*: dlaždice konce otevře nabídku
  osmi řezů s obrázky. *Zarovnání a natočení*: **klik na jeden z devíti bodů průřezu** určí, kudy vede osa –
  trám zůstane na místě.
- **Pruh pod hlavou** říká, že je trám z generátoru; po ruční úpravě zmodrá a nabídne *Vrátit generátoru*.
- **Víc trámů:** dlaždice s počty; klik na dlaždici nechá vybraný jen ten prvek.
- **Nový trám** (nástroj Trám, J): dvanáct dlaždic prvků, na obrázku čísla kliků, *Umístění* jako dlaždice
  metod. Čárkovaná metoda v tomto okně nejde – důvod řekne bublina i stavový řádek.

Vyzkoušej na [krovu se všemi 12 prvky](ukazka:panel-tramu).

Průřez, materiál a výchozí hodnoty nových trámů má **typ trámu**, viz [Typy trámů a zábradlí](napoveda:typy-tramu).

## Plné vazby – stojatá a ležatá stolice

**Plná vazba** je příčná sestava, která nese středové vaznice (sloupky, pásky, kleštiny); mezi plnými vazbami
jsou jen krokve (*prázdné vazby*). V okně *Nastavení krovu* → záložka *Vaznice*:

- *Plné vazby*, *Rozteč plných vazeb* (nejvýš; délka hřebene se dělí rovnoměrně), *Horní líc vaznic k podlaží*.
- *Stolice*: **stojatá** – svislé sloupky pod vaznicemi, vzpěry, dolní kleštiny u sloupků, horní kleštiny,
  hambalek, pásky k vaznici; **ležatá** – šikmé sloupky z podlahy k vaznicím (*Sklon šikmých sloupků*),
  rozpěra mezi hlavami sloupků, pásky od sloupku k rozpěře, kleštiny přes celé rozpětí.
- Tlačítka *Předvolba: Stojatá / Ležatá stolice se 2 vaznicemi* nastaví celou skladbu najednou.

## Stávající krov podle zaměření

Půdní vestavba se zachovaným krovem: krov nevykresluješ trám po trámu, ale **vygeneruješ** a doladíš.

1. *Nastavení krovu…* → předvolba stolice, *Stav nových trámů* = stávající, rozteč a výšky podle zaměření.
2. Klikni na trám plné vazby → v panelu sekce *Plná vazba*: **Poloha na hřebeni** posune
   celou vazbu (sloupky, pásky, vzpěry, kleštiny, hambalek), *Posun svisle o* ji zvedne či sníží. Jednotlivé
   trámy dolaď posunem nebo kótou. Každá ruční úprava trám **zamkne** (modrý zámeček v půdorysu).
3. Info box střechy → *Krov* → **Zamknout vše (zaměřený krov)**: generátor pak krov nepřepočítá, ani když
   změníš střechu (nová skladba nad zachovaným krovem). *Vrátit vše generátoru* zámky zruší.

Vyzkoušej na [stávajícím krovu podle zaměření](ukazka:krov-vazby) a [ležaté stolici](ukazka:krov-lezata).

**Kleštiny u vikýře.** Krokev, kterou vikýř nebo střešní okno přeruší, v otvoru není, proto se pár kleštin, který by
k ní vedl, vynechá celý; pod vikýřem mezi dvěma celými krokvemi kleština zůstane. V dosavadním projektu se to změní až
přepočtem krovu a program napíše, kolik párů ubylo. Zamčená kleština zůstane a **Kontrola** na ni upozorní.

## Výstupy pro tesaře – kusovník a výkresy krovu

- **Pozice** prvku: stejné prvky (role, průřez, materiál, délka řeziva na 10 mm, stav) mají stejné číslo;
  čísluje se od pozednic, vaznic a sloupků ke krokvím a ztužení. Panel trámu ji ukáže v hlavě (*poz.*).
- **Kusovník krovu** (Obsah → Výkazy): řádek za pozici – prvek, průřez, délka kusu, počet, celková délka,
  objem m³, materiál, stav. **Řezivo po průřezech**: počet, délka a objem m³ za každý průřez (objednávka).
  Oba jsou obyčejné výkazy – sloupce, filtr (např. jen nové prvky) i export CSV jdou upravit.
- **Výkresy krovu** (info box střechy → *Krov* → *Výkresy krovu*): vznikne pohled **Půdorys krovu** (1:50,
  rovina řezu nad krovem = pohled shora) a řez **Příčná vazba** první plnou vazbou s kótami os pozednic
  a sloupků a výškovými kótami horních líců. V obou je u prvků kroužek s číslem pozice a popis
  („krokev 100/160“).
- Značky a popisy jsou položky sady (*Nastavení › Zobrazení…*, skupina *Krov*): ve výkresech krovu zapnuté, v běžných
  půdorysech vypnuté; zapneš je kdekoli.

Vyzkoušej na [kusovníku a výkresech krovu](ukazka:krov-kusovnik).

## Trámy v řezu a v pohledu

- **Trám procházející konstrukcí** (stropní deska, skladba střechy, stěna) se z jejího řezu odečte: šrafa
  a výplň konstrukce trám obtéká, trám má vlastní obrys perem řezu a v hrubé a střední podrobnosti křížek
  (příčný řez dřevem podle ČSN), v jemné šrafu dřeva.
- **Trám z jiného materiálu** (betonový věnec, plná ocel) kříž nemá: od střední podrobnosti má v řezu šrafu a výplň
  svého materiálu jako stěna nebo deska. Stejně se kreslí **betonový sloup v půdorysu**, ve Studii
  je šedý jako stěny. Ocelové profily se v hrubé a střední podrobnosti vyčerní.
- **Zeď pod pozednicí:** u zdi připojené ke střeše končí nosná vrstva rovně pod pozednicí v celé své šířce. Izolace
  a obklad vně jdou až pod bednění, místo kolem pozednice vyplní izolace (ve výkazu *výplň kolem pozednice*)
  a krokev v přesahu začne až před izolací zdi. Nic se nenastavuje. Jinak to chceš jen někde: vyber zdi →
  *Výška a úroveň* → *Nosná vrstva u pozednice: ke sklonu* (podoba do vydání 5), *Vrstvy vně nosné: pod krokve*,
  *Místo kolem pozednice: bez výplně*. Na volném konci zdi výplň zakryje omítka nebo obklad, který tam zahne přes čelo. Kontrola upozorní na pozednici mimo zdivo a na dvě různě vysoké nad jednou zdí.
- **Věnec na zdi:** vyber zdi → *Vlastnosti* → zaškrtni *Věnec* (výška 250, železobeton). Je v šířce nosné vrstvy, drží na
  vršku zdi a pod pozednicí končí jejím spodkem; když zeď zvýšíš, posune se s ní. Izolace a omítka jdou před ním. Délku
  a objem dá výkaz *Věnce* (Obsah → Výkazy → nový výkaz → *Věnce na zdech*), zdivo se o beton zmenší. Okno, které do věnce
  zasahuje, ohlásí Kontrola. U betonového stropu bývá věnec součástí desky, tam ho nezapínej. Vyzkoušej ve scéně
  [Věnec na zdi](ukazka:venec).
- **Jiný trám × stěna:** kleština nebo vaznice zastaví zeď jen v šířce trámu, vedle něj jde zeď až k šikmině.
- **Trám × trám:** prvek, na kterém jiný leží, ho ořízne – pozednice, vaznice a vazný trám mají přednost před
  sloupkem, nárožní krokví, krokví a ztužením (osedlání krokve na pozednici). Ocel × dřevo rozhoduje
  priorita spojování materiálu (Nastavení → Priority spojování…). Průnik se kreslí jen jednou.
- **Pohled:** krov pod střechou se nekreslí, vidět jsou jen paty krokví pod okapem a krokve v přesahu štítu.

Vyzkoušej na [trámu v řezu](ukazka:tram-v-rezu) a [krovu v pohledu](ukazka:krov-pohled-zakryt).

## Příkazy

<!-- generuje: prikazy Krov -->

## Krov založený ve špatném podlaží

Trám hodně vysoko nad svým podlažím ukáže ve vlastnostech upozornění. Tlačítko **Nastavit výšku podlaží** zvedne
podlaží na strop pod trámem a **konstrukce nechá na místě** (jedno Zpět vrátí vše). Má-li podlaží místnosti, nábytek
nebo propojenou skupinu, tlačítko se nenabídne – výšku pak změň v okně Nastavení podlaží, prvky půjdou s ním.
