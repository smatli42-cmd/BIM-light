---
id: zaklady
nazev: Základy
oddil: Prvky stavby
poradi: 32
nastroje: [footing, footingPad, footingOpening]
skupiny: [Základy]
---
**Základový pas** je pruh betonu pod nosnou stěnou. Pas v BIM-light patří ke své stěně: když ji posuneš, prodloužíš
nebo jí změníš tloušťku, pas jde s ní. V rohu a v místě, kde se stěny potkávají, se pasy spojí samy a beton se
počítá jen jednou. Ztracené bednění (tvárnice nad pasem vylité betonem) je součást pasu.

Vyzkoušej si to na
[domě před založením](ukazka:zaklady-dum), hotový stav je v ukázce [pasy pod stěnami](ukazka:zaklady).
**Základová patka** je blok betonu pod sloupkem: ukázka [patky, zídka a schodiště](ukazka:zaklady-patky).

## Založit celý dům

1. V paletě zvol **Základy › Založit pod stěnami…**, nebo v info boxu nástroje stejnojmenné tlačítko.
2. V okně jsou nosné stěny nejnižšího podlaží, které základ ještě nemají. Příčky jsou odškrtnuté, stojí na desce.
   Najeď na řádek a stěna se ukáže v půdorysu. **Vybrat stěny v půdorysu** pustí klikání do výkresu.
3. Zkontroluj typ, horní líc a **základovou spáru** (úroveň, na které pas stojí, od ±0,000).
4. **Založit** přidá pasy i základovou desku, pokud pod domem ještě není. Celé je to jeden krok Zpět.
   Stěnu, jejíž pas by celý ležel v jiném základu (stěny přes sebe), program přeskočí;
   důvod je v okně u té stěny už předem.

Po založení se otevře **půdorys základů**.

## Jeden pas

Nástroj **Základy** a klik na stěnu. Modře je stěna, čárkovaně budoucí pas, u kurzoru jeho typ a délka osy.
**Tab** přepne typ, **Esc** nástroj ukončí. Osu, přesah konce a výšky nastavíš předem v info boxu.

**Stav nových prvků (fáze)** platí i pro základy: *podle pohledu* je ve fázi *stávající stav* základ stávající, jinde
nový. Platí pro pas pod stěnou i čarou, patku a pro okno **Založit pod stěnami** včetně desky. Stav hotového základu změníš
v jeho info boxu.

## Pas čarou

Pod zídku nebo plot, kde stěna není: s nástrojem **Základy › Pas** klikni na volné místo a kresli od bodu k bodu.
Pomůcky jsou stejné jako u stěny: přichytávání, délka číslem, **Tab** úhel, **M** druh úseku (úsečka, oblouk),
klik na první bod čáru uzavře, **Backspace** vrátí úsek a **Enter** končí. Každý úsek je jeden pas, rohy se spojí.
Metoda **Volná čára** v info boxu kreslí i přes stěny a má pole **Šířka zdi nad pasem**.

## Patka

Nástroj **Základy › Patka** a klik na sloupek. Patka má střed pod sloupkem, jde s ním a natočí se s ním. Klik na volné
místo založí samostatnou patku, její natočení nastavíš předem v info boxu. Patky pod schodištěm patří schodišti:
v půdorysu základů a ve výkazu jsou, upravují se u schodiště.

## Základová deska

Deska pod domem má v editoru typů funkci *základová*. Štěrk pod ní končí u líce základů a beton, kde se deska potká
s pasem nebo patkou, se počítá jednou.

## Půdorys základů

Vlastní druh pohledu: jen základy, jejich osy, kóty, popisky a značky řezů, bez stěn a nábytku. Šrafu má jen
sklopený řez. Vznikne s prvním pasem
a najdeš ho v *Obsah › Pohledy*. Další založíš tamtéž přes **+** ▸ *Nový prázdný půdorys…*, druh **Půdorys základů**. Klávesa **Home** ukáže celý výkres
i s patkami mimo dům.
Kótuje se a na výkres se dává jako každý jiný půdorys. V běžném půdorysu podlaží se základy nekreslí.

## Popsat základy

V půdorysu základů, když není nic vybrané, klikni v info boxu na *Popsat najednou › Popsat základy*. Program doplní:

- **popis** každého druhu pasu a patky; stejné kusy mají jeden popis, u patek s počtem,
- **rámeček výšek**: nahoře horní líc, dole základová spára,
- popis **zemnicího pásku**, **kóty** a jeden **sklopený řez** pro každý typ pasu.

Podruhé doplní jen to, co chybí. Hotový výkres i s detailem je v ukázce [výkres základů](ukazka:zaklady-vykres).

Popisek přetáhneš myší a smažeš klávesou Delete, jeho obsah změníš v *Editoru typů › Popisky*. Text se mění se
základem. Poznámka prostupu a rámeček spáry u odskoku jdou přetáhnout také; zpátky je dá v info boxu pasu
**Vrátit poznámky na místo**.

## Sklopený řez

Příčný řez pasem otočený přímo do půdorysu, se šrafou materiálu. V info boxu pasu dej *Výkres a izolace › Přidat sklopený
řez*. Řez táhni podél pasu, nebo napiš vzdálenost od jeho začátku.

## Zemnicí pásek

Pásek zapneš v typu pasu, sekce **Zemnicí pásek**: rozměr a krytí betonem. Vede v ose pasů a v rozích se spojí sám.
**Vývody** (kroužky) zadáš v info boxu pasu vzdálenostmi od začátku, oddělenými středníkem. Délku najdeš ve výkazu základů.
Pro jeden pohled ho vypneš ve vrstvě *Zemnič* nebo ve stylu. Pásek je jen kresba a délka, návrh patří do projektu elektro.

## Izolace základu a detail paty

V typu pasu, sekce **Izolace základu**, přidej vrstvy od zdiva ven, třeba hydroizolaci a XPS. Jdou od pasu po spodek
stěny, kde na ně naváže sokl. Mají je jen pasy pod vnějšími stěnami; u jednoho pasu to změníš v info boxu
(*Výkres a izolace › Izolace základu*).

Detail udělej jako řez přes patu stěny v měřítku 1 : 20. Info box řezu má skupinu **Základ v řezu**: skladbu
od stěny po zásyp. Najetím na řádek se vrstva v řezu zvýrazní a naopak. Zásyp, zeminu a chodník dokresli ve 2D.

## Úpravy

Klikni na pas v půdorysu základů, v řezu nebo ve 3D. Info box ukáže:

- **Vazba na stěnu** – pod kterou stěnou pas je, odsazení osy (kladně ven z domu) a přesah volného konce.
  Vypnuté *Jde se stěnou* pas osamostatní.
  Posunutý pas nebo patku vrátí na místo tlačítko **Vrátit pod stěnu** (**Vrátit pod sloupek**); vlastní šířka zůstane.
- **Výšky** – horní líc (spodek základové desky, spodek stěny, nebo vlastní) a základová spára.
- **Výsledek** – délka osy, beton a plocha ztraceného bednění.

U patky je místo stěny **Vazba na sloupek** s odsazením X a Y a natočením.

**Tažení** v půdorysu základů: bok pasu mění šířku, volný konec přesah, konec pasu kresleného čarou jeho délku a roh
patky její rozměr. Číslo jde při tažení napsat. Rozměr se mění v typu, tedy u všech stejných základů; s klávesou
**Alt** jen u taženého. **Shift** pustí šířku a délku patky zvlášť.

Co změníš ručně, zůstane i po přepočtu. **Zrušit ruční úpravy** vrátí hodnoty podle typu a založení.

## Odskok základové spáry

Ve svahu pas klesá po schodech: horní líc zůstává, spára jde dolů. Vyzkoušej na scéně
[odskoky a prostupy](ukazka:zaklady-odskoky).

1. Klikni na pas v půdorysu základů a v info boxu dej **Přidat odskok**.
2. Vedle půdorysu se otevře **Rozvinutý pas**, tedy pas narovnaný po délce. Svislou hranu odskoku táhni do stran
   (vzdálenost od začátku pasu) nebo nahoru a dolů (výška). Číslo jde při tažení napsat, **Alt** vypne přichytávání.
3. Kótu úseku pod pasem přepíšeš kliknutím. Vzdálenost i výšku přepíšeš také v tabulce **Odskoky**; záporná výška
   spáru zvedne.

Výška jde po celých tvárnicích. Napíšeš-li 300, program nabídne 250 nebo 500. Beton vyššího úseku přesahuje nad nižší
o **překrytí** (výchozí 600 mm z typu). V půdorysu je odskok čárkovaně a každý úsek má výšku spáry v rámečku. Stejně se
kreslí místo, kde se potkají dva pasy v různých výškách.

## Prostup základem

Otvor v pasu pro kanalizaci nebo vodu: nástroj **Základy › Prostup základem**, v info boxu nastav tvar, rozměr, dno
a co jím vede, a klikni na pas. Číslo a **Enter** udělá prostup přesně v zadané vzdálenosti od začátku pasu.

Prostup jde s pasem a drží vzdálenost od jeho začátku. Beton se odečte z výkazu, v IFC je jako otvor. Upravíš ho
v info boxu pasu v části **Prostupy**, nebo tažením v okně Rozvinutý pas. Kontrola základů upozorní na prostup blízko
rohu, odskoku nebo spáry; posoudí ho statik.

## Typ pasu

Typ říká, z čeho pas je a jak je široký. Změna typu se projeví na **všech** pasech, které ho mají. Otevřeš ho v info boxu
pasu tlačítkem **Upravit v editoru typů…**, nebo přes *Editor typů › Základy*. Vyzkoušej na scéně
[typy pasů a výkaz](ukazka:zaklady-typy).

- **Části a tvar** – části shora dolů, každá s materiálem, výškou a šířkou. Šířka je buď *stěna + přesah* (mění se
  s tloušťkou stěny), nebo pevná. **Přidat část** přidá podkladní vrstvu pod vybranou část.
- **Osa, rohy a konce** – kde pas pod stěnou leží a o kolik přesahuje její volný konec.
- **Výšky a odskoky** – kde je horní líc a která část vyplní zbytek výšky. *Modul* je výška tvárnice ztraceného bednění,
  *Překrytí v odskoku* přesah betonu mezi dvěma úrovněmi.
- **Zemnicí pásek** a **Izolace základu** – viz výše.
- **Beton a výkaz** – třída betonu a betonáž do bednění, nebo přímo do výkopu.

U **typu patky** nastavíš tvar (obdélník, stupňovitá, zkosená), šířku, délku, výšku a podkladní vrstvy.

**Zkosený tvar** pasu i patky má šířku dole, šířku nahoře, výšku svislé části a výšku zkosení (u patky i délku nahoře).
Změna jedné výšky nechá druhou být a celková se dopočítá. Když je základ vyšší než typ, prodlouží se svislá část, zkosení
zůstane u horního líce. V rozích, v T a u odskoku se zkosené boky potkají samy, i s obdélníkovým nebo stupňovitým pasem.
Vyzkoušej na scéně [zkosené pasy a patky](ukazka:zaklady-zkosene).

Kótu v náhledu přepíšeš kliknutím. **Duplikovat** založí kopii typu, **Upravit jen kopii…** založí kopii
a nabídne ji přiřadit vybraným pasům.

## Výkaz základů

V *Obsah › Projekt* klikni u skupiny **Výkazy** na **+** a vyber **Základy**. Tabulka ukáže pasy, patky (i schodišťové), ztracené bednění,
desku a štěrk: délku, beton v m³ a bednění v m². Beton v rohu a v místě, kde se pasy potkávají, je jen jednou.
Betonuje-li se přímo do výkopu, je přirážka 3,5 % ve vlastním sloupci a do objemu se nepočítá.

## Kontrola základů

V půdorysu základů klikni v info boxu na *Kontrola › Zkontrolovat podlaží*. Program najde:

- nosnou stěnu nebo sloupek u země, které nemají základ,
- pas nebo patku, jejichž spára je mělčí, než je zadáno,
- pas nebo patku, které leží mimo stěnu či sloupek nebo je málo přesahují,
- pas nebo patku, které celé leží v jiném základu, a nemají proto vlastní tvar.

Místa jsou v půdorysu červeně a s číslem. Pod varováním je oprava, když jde udělat jedním krokem (**Založit pas**,
**Vrátit pod stěnu**, **Smazat pas**). Čísla, která program hlídá, změníš ve skupině **Zadané meze**. Program jen upozorňuje: hloubku
a rozměry určí geolog a statik. Vyzkoušej na scéně [kontrola základů](ukazka:zaklady-kontrola).

## 3D jen se základy

Ve 3D okně zvol v info boxu *Podlaží › Jen základy*. Zůstanou pasy, patky se sloupky a deska a skupina *Základy* ukáže součty betonu.

## Export IFC

Pas i patka jdou do IFC jako `IfcFooting` i s vazbou na stěnu nebo sloupek, základová deska jako `IfcSlab` BASESLAB. Podkladní vrstva, beton a ztracené bednění jsou v něm zvlášť,
každé se svým materiálem a objemem; součty sedí s výkazem základů. Izolace základu je `IfcCovering` INSULATION po vrstvách u svého pasu, zemnicí pásek
`IfcCableSegment` jako vodič; počet vývodů je ve vlastnostech.

## Časté potíže

- **Pas v půdorysu podlaží nevidím.** Kreslí se jen v půdorysu základů, v řezu a ve 3D.
- **Deska nevznikla.** Obvodové stěny netvoří uzavřený obrys; pasy vzniknou i tak.
- **„Bednění nevyšlo na celé tvárnice.“** Výška nad pasem není násobkem 250 mm. Uprav spáru, nebo to nech být.
- **Hloubka v zemi** se zatím počítá od kót terénu v půdorysu, bez nich od −0,300. Potřebnou hloubku určí statik.

## Příkazy

<!-- generuje: prikazy Základy -->
