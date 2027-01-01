---
id: presah-strechy
nazev: Přesah střechy a podbití
oddil: Prvky stavby
poradi: 33
skupiny: [Typ střechy]
---
**Přesah** je část střechy za lícem zdi (okap i štít). Ve skutečnosti do něj nepokračuje celá skladba:
tepelná izolace, parozábrana a sádrokarton končí u stěny, **krokve** pokračují a nad nimi jdou **pojistná
hydroizolace, kontralatě, latě a krytina**, zespodu je **podbití**. BIM-light to počítá v jedné střeše (žádné dvě střechy
na sobě jako v Archicadu): přesah je zóna téže střechy se zúženou skladbou.

- **Hranice přesahu** je svislá rovina nad referenční čárou střechy (vnější líc zdi, u střechy podle obrysu
  budovy líc nosného zdiva). V typu střechy ji jde posunout ven (+) nebo dovnitř (−).
- **Vrstvy v přesahu:** u každé vrstvy skladby volba *V přesahu pokračuje* – *auto*, *ano*, *jen
  krokve*, *ne*. Auto = podle polohy: nad nosnou vrstvou pokračuje, **nosná vrstva jen krokve**, pod ní
  končí.
- **Jen krokve** (vrstva „krokve s tepelnou izolací“): izolace končí na hranici přesahu (v řezu svislá čára),
  dál pokračuje dřevo krokví. Na **okapu** jako pás dřeva po celé šířce (v řezu šrafa dřeva hned pod
  pojistnou hydroizolací, podbití na ni přiléhá), na **štítu** jen **krajní krokev** u čela přesahu, mezi ní
  a zdí je dutina. Materiál krokví v přesahu jde zvolit, jinak *Dřevo*. Šířka krajní krokve je v typu
  střechy (výchozí 80 mm); má-li střecha krov, bere se šířka jeho krokví. Platí i bez krovu – v DSP se krov
  obvykle nemodeluje.
- **Podbití okapu a štítu** je nastavení typu střechy: materiál, tloušťka a u okapu poloha *s krokvemi*
  (rovnoběžně pod krokvemi), *vodorovně* (k čelu okapu) nebo *dutý bedněný*. Vodorovný podhled končí na líci fasády
  i s izolací, ne až u zdiva. Podbití štítu je vždy rovnoběžně.
- **Dutý bedněný okap** má svislé čelo z prken a vodorovný podhled, v dutině nejsou krokve. Zadáš **výšku čela**
  (výchozí 300), spodek podhledu se dopočítá; moc nízké čelo program odmítne a napíše, kolik nejméně jde. Čelní prkno
  typu na okapu nahradí, na štítu zůstane. Jen pro vikýř se zapíná u [vikýře](napoveda:vikyr).

- **Napojení na stěnu:** nad stěnou připojenou ke střeše (info box stěny › *Připojit vršek ke střeše*) skončí
  vrstvy, které v přesahu nepokračují (sádrokarton, parozábrana), na vnitřním líci stěny a dál přes zeď nepokračují.
  Vršek stěny (omítka, zdivo, zateplení) dojde sám až ke spodní ploše krokví – zateplení stěny se potká
  s izolací krokví. *Odsazení od spodního líce střechy* u stěny je jen přídavek (výchozí 0).
- **Jen horní vrstvy v přesahu:** Editor typů › Střechy › typ › sekce *Přesah* a *Podbití*:
  u vrstvy krokví *V přesahu pokračuje* = *ne*, *Podbití okapu* = *bez podbití* a vypni *Podbití štítu*.

Platí v řezu, pohledu, 3D, v popisu skladby (v přesahu jen vrstvy, které tam jsou – „Krokve – Dřevo“, na
štítu „Krajní krokev 80 – Dřevo / dutina“) a v IFC (podbití jako `IfcCovering`, krokve v přesahu jako tělesa
roviny střechy). Typ střechy podbití sám nemá – kreslí se jen vrstvy skladby; podbití zapneš u typu (výchozí
prkna 20 mm rovnoběžně s krokvemi).

## Jak na to

1. Editor typů › Střechy › vyber typ (např. R1).
2. U vrstvy zvol *V přesahu pokračuje* (nebo nech *auto*); u *jen krokve* případně *Materiál krokví*.
3. V sekci *Přesah*: *Hranice od líce zdi*, *Krajní krokev u štítu*. V sekci *Podbití*: *Podbití okapu*
   (*bez podbití* / *s krokvemi* / *vodorovně* / *dutý bedněný*, materiál, tloušťka) a *Podbití štítu*.
4. Změna platí pro všechny střechy typu (skladba je sdílená – i pro typy se stejnou skladbou).

Zkus si to ve scéně [přesah střechy](ukazka:presah-strechy).

## Výkaz střech, klempířské prvky, čelní prkno a žlab

- **Výkaz střech** (Obsah › Výkazy › zdroj *Roviny střech*): u každé roviny celá plocha ve sklonu, **hlavní
  plocha** nad stavbou (po hranici přesahu), **přesah** a plocha podbití okapu a štítu, vše v m².
  Na objednávku tašek zapni v nastavení výkazu sloupec **Plocha krytiny**: rovina pokračuje kousek pod střechu vikýře,
  krytina ne. Bez vikýře jsou obě čísla stejná.
- **Klempířské prvky** (zdroj *Hrany střech*): délky okapů, štítů, hřebenů, nároží a úžlabí ve sklonu, seskupené
  podle druhu a prvku (žlab nebo okapnice, závětrná lišta, hřebenáč, nárožní hřebenáč, úžlabní plech).
  Oplechování atiky má vlastní řádek: délka po vnitřním líci stěn, plocha ani rozvinutá šířka plechu se nepočítá.
  Řádek se objeví i ve výkazu založeném dřív a zvětší jeho součet.
- **Čelní prkno a okapní žlab** jsou profil po hraně střechy (jako *Fascia* a *Gutter* v Revitu): nastavení
  typu střechy, platí pro všechny jeho střechy. Prkno (výchozí dřevo 24 × 200) jde na okapy, volitelně i na štíty;
  žlab (půlkruhový nebo hranatý 100 / 125 / 150) na okapy, před prknem. V rozích valby se profily potkají na pokos.
  Kreslí se v řezu, pohledu, půdorysu (obrys, nad rovinou řezu čárkovaně), 3D a jdou do IFC (žlab
  `IfcPipeSegment`, prkno `IfcCovering`). Zapínají se v Editoru typů › Střechy v sekci *Čelní prkno a žlab*, nebo přes AI
  („dej střeše R1 hranatý žlab 150 a čelní prkno i na štíty“).

Zkus si to ve scéně [výkaz střech a žlab](ukazka:strechy-p3).

## Časté potíže

- *Izolace v přesahu nekončí* – zkontroluj funkci vrstev: nosná vrstva (krokve) musí mít funkci *Nosná*,
  jinak auto nepozná, co je nad a co pod krokvemi.
- *V přesahu je prázdno mezi hydroizolací a podbitím* – nosná vrstva má *V přesahu pokračuje* = *ne*; vrať *auto* nebo
  zvol *jen krokve*.
- Střecha vikýře (napojená na hlavní střechu) má zatím v přesahu celou skladbu.

<!-- generuje: prikazy Typ střechy -->
