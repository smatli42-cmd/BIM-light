---
id: vykres-interieru
nazev: Výkres interiéru – kóty, text a popisky nábytku
oddil: Anotace a pohledy
poradi: 21
nastroje: [draftText, draftLabel]
skupiny: []
---
**Výkres interiéru** kreslíš přímo v pohledu nebo řezu, který si položíš před skříň (nástroj Řez, druh pohled). Kóty,
texty, popisky a výškové kóty patří tomu pohledu a skupině anotací stylu – v půdorysu se neukážou.

**Sada Nábytek:** v přepínači stylů je styl *Nábytek* (1 : 25, jemná podrobnost, nábytek černě, stavba
šedě, kóty modře, kóty skříní po dílcích, skryté hrany čárkovaně, řez nábytkem tlustou čarou). Má vlastní skupinu anotací
*Anotace nábytku*, takže kóty interiéru nepletou výkresy stavby.
Značky řezů a pohledů jsou v Nábytku vidět (nový řez hned najdeš); v konkrétním pohledu je skryješ
v panelu **Vrstvy** vypnutím skupiny *Řezy a pohledy*.

**Kóty nábytku běžnou kótou:** stejný nástroj **Kóta** jako u stavby – v půdorysu i v pohledu a řezu.
Chytí se hran, rohů a **os dílců** (střednice boku, příčky, police), takže řetěz po osách polic nebo boků
vyjde bez tloušťky lamina. Klikej cíle za sebou, každý další přidá kótu do řetězu; **klik do volna** řetěz
usadí (jeden krok Zpět), Esc vrátí poslední cíl. U malého přiblížení splývá hrana a osa 18mm desky –
přibliž kolečkem. Odkazové čáry vedou od dílce ke kótovací čáře jako u ostatních kót. Kóta drží odkaz
na dílec: posunutá nebo změněná skříň ji vezme s sebou, smazaný dílec ji smaže. Kóty se vybírají klikem
na kótovací čáru; pero, barvu, čáru a písmo mají ze stylu pohledu jako všechny kóty – změníš je přes
**Kótovací styl…** v info boxu vybrané kóty (nebo pravým tlačítkem na kótě).

**Zarovnání kót:** když usazuješ řetěz (nebo táhneš kótovací čáru) kousek vedle rovnoběžné kóty, čára se
přichytí na její přímku a ukáže se čárkované vodítko přes obě. Tak srovnáš kótu jedné části skříně, mezeru
a kótu druhé části bez ručního zarovnávání. Platí v půdorysu (tam Alt zarovnání vypne), pohledu i řezu
a pro všechny kóty.

**Text:** nástroj Text, klik do výkresu a napiš text (Enter potvrdí). Výška písma je v mm na papíře,
takže se při změně měřítka nemění. Výchozí výšku a písmo nových textů a popisek má styl pohledu:
**Nastavení kót › Texty a popisky** (výchozí 2,5 mm a písmo výkresu stylu).

**Popiska:** nástroj Popiska, první klik = hrot (na dílec), druhý klik = zalomení; text stojí nad
vodorovnou poličkou. Klikneš-li hrotem na dílec skříně, políčko předvyplní roli a dekor dílce (např. „nast. police – bílá“).
Označení celé skříně (kolečko A01) dá *Přidat popisku* v info boxu skříně nebo bez výběru *Popsat všechen
nábytek*; víc v [Nábytek](napoveda:nabytek)
a [Popisky prvků](napoveda:popisky-prvku).
Popiska může mít **víc odkazových čar**: vyber ji a v info boxu dej *Přidat odkazovou čáru*, hrot přetáhni na další místo.
Při posunu textu hroty zůstanou na svých místech. AI: `draft.addLeader`, `draft.removeLeader`.

**Úprava textu a popisky:** vyber je (i víc najednou) a v info boxu změň text, písmo, výšku písma,
tučně, kurzívu a barvu; u textu zarovnání, u popisky barvu textu zvlášť od čáry, pero čáry a zakončení
(tečka, šipka, nic). Za čtvereček úchytu je přetáhneš – během tažení vidíš text v nové poloze.

**Automatické kóty skříně** (celková výška, šířka, hloubka) se v řezu a pohledu výchozí nekreslí – kótuješ
sám nástrojem Kóta. Zapnout je jde zaškrtnutím *Kóty skříní po dílcích* u pohledu nebo položkou stylu
*Kóty skříně*.

**Vlastní kótovací styl:** Nastavení zobrazení › Kóty › Čáry – kromě per a zakončení i *Barva kót* a *Typ čáry
kót*; platí pro ruční kóty, kóty skříní po dílcích i kóty v editoru skříně a uloží se se stylem.

**Položky stylu nábytku:** *Skryté hrany nábytku* (zapnout / vypnout, typ čáry, pero, barva – i v pohledu
z boku) a *Řez nábytkem tlustou čarou* (pero, typ čáry a barva obrysu řezaných skříní, pracovních desek a předmětů;
vypnuto = stejně tence jako pohledové hrany). Ve všech sadách je zapnutá; starší projekt má v sadě Nábytek dál to, co má uložené.

Ukázka: [Šatna – výkres interiéru](ukazka:interier).

## Související

[Nábytek na míru](napoveda:nabytek) · [Kresba 2D](napoveda:kresba-2d) · [Styly a sady](napoveda:styly-sady)
· [Nastavení kót](napoveda:nastaveni-kot)
