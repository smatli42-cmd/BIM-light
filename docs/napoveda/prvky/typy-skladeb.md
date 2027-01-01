---
id: typy-skladeb
nazev: Typy stěn, desek a střech
oddil: Prvky stavby
poradi: 12
---
**Typ** stěny, desky nebo střechy určuje hlavně **skladbu** – vrstvy materiálů a jejich tloušťky. Změna typu se
projeví na všech jeho kusech v modelu.

## Editor typů s velkým náhledem

Otevřeš ho v panelu vpravo: **Knihovna › Typy › Otevřít Editor typů** (dole).

*Editor typů ▸ Stěny / Desky / Střechy* má vlevo **seznam typů** s obrázkem a počtem kusů, uprostřed **velký
náhled** a vpravo sekce; zavřené ukazují souhrn. Vyzkoušej na [ukázce typů](ukazka:editor-typu-skladby).

- **Najeď na vrstvu** v seznamu nebo v řezu – zvýrazní se obojí. Kótu v náhledu přepíšeš kliknutím; **Enter**
  zapíše, **Esc** vrátí.
- **Pořadí vrstev:** stěna **zvenku dovnitř**, deska a střecha **shora dolů** – stejně jako v řezu. Příkazy, AI
  a výkaz *Typy stěn* je počítají obráceně, od vnitřní nebo spodní strany (vrstva 0 je uvnitř / dole).
- **Klikni na číslo vrstvy** (nebo na vrstvu v řezu): pod řádkem se ukáže posun, *Rozdělit*, *Kopie*, *Smazat*,
  funkce a další podrobnosti. **Tažením za číslo** vrstvu přesuneš. *Přidat vrstvu* ji dá pod vybranou.
- **Střecha se měří od spodku nosné vrstvy.** Smažeš-li vrstvu pod ní, krytina zůstane na místě. Zesílíš-li nosnou
  vrstvu, krytina se zvedne a program napíše, o kolik snížit referenční čáru, aby zůstala.
- **Skladbu sdílí víc typů?** Věta pod seznamem to řekne; *Jen pro …* dá typu vlastní kopii.
- **Nový ▾** ukáže vzory jako obrázky. **⋯** typ smaže – použitý nejdřív nahradíš jiným – nebo vyčistí všechny
  nepoužité typy. *Upravit jen kopii…* změní jen kusy, které máš v modelu vybrané.
- **Ctrl+Z** v okně vrací po jednom kroku.

## Co má který druh

- **Stěna:** *Celá výška* ukazuje prodloužení vrstev nahoře a dole, *Půdorys* referenční čáru – po ní se kreslí
  nové stěny. **Výškové pásy** a **zakončení vrstev** jsou popsané níž.
- **Plochá střecha** (deska druhu *plochá střecha*): pohled *Od vpusti k atice*, **spádová vrstva** s nejmenší
  tloušťkou u vpusti, vytažení hydroizolace a pochozí provoz. Víc na stránce
  [Plochá střecha](napoveda:plocha-strecha).
- **Šikmá střecha:** pohledy *Okap* a *Štít*, přesah, podbití, **čelní prkno** a **okapní žlab**. Délku přesahu
  má každá hrana svou, viz [Přesah střechy](napoveda:presah-strechy). U vrstvy, která v přesahu pokračuje *jen
  krokve*, se pod ní vybírá i materiál krokví.

## Čára vrstvy v řezu

Sada *Studie* kreslí řez jako jednu šedou plochu. Chceš-li v ní vidět třeba jen parotěsnou fólii, zapni jí ve skladbě
čáru. Vyzkoušej na [ukázce s fólií](ukazka:cara-vrstvy).

- *Editor typů ▸ Skladba* → klikni na číslo vrstvy → **Čára v řezu**. U **fólie** (do 5 mm) stačí *ano*, v řezu je
  vždy jedna čára. U tlustší vrstvy vyber hranu: u střechy a desky *nahoře* nebo *dole*, u stěny *vně* nebo *uvnitř*.
- **Fólie ve skladbě není?** Dej čáru jedné ze sousedních vrstev, třeba bednění *dole*. Vyjde mezi bedněním a izolací.
- Platí pro všechny prvky se stejnou skladbou, v řezu i v půdorysu stěny, a ve všech sadách. Kde se kreslí všechny hranice
  vrstev, čára se nezdvojí.
- **Vypnout všechny čáry v jedné sadě:** *Nastavení zobrazení*, skupina *Stěny*, *Desky* nebo *Střechy*, položka
  *Čáry vrstev zvolené ve skladbě*. Tam se mění i číslo pera.

**Typický postup:** řez ve Studii → *Editor typů ▸ Střechy* → typ střechy → číslo u pojistné hydroizolace → *Čára
v řezu ▸ ano* → totéž u typu střechy vikýře.

## Výškové pásy stěny

**Výškový pás** je část stěny s vlastní skladbou – nejčastěji **sokl**: dole tenčí nenasákavá izolace, nad ním hlavní
pás. Vyzkoušej na [ukázce se soklem](ukazka:steny-pasy).

- *Editor typů ▸ Stěny ▸ Výškové pásy ▸ Přidat pás* založí pás 300 mm pod hlavním, se stejnými vrstvami. Výšku přepiš
  v řádku nebo v kótě obrázku *Celá výška*. Nejvyšší pás je **hlavní** a vyplní zbytek výšky stěny.
- **Klikni na číslo pásu**: pod řádkem se ukáže *Rozdělit* a *Smazat* a *Skladba* přejde na jeho vrstvy. Pás přepíná
  i *Skladba ▸ Pás stěny*.
- **Ustoupení soklu** posune vnější líc soklu za líc hlavního pásu (okapní hrana). Změní se tloušťka vnější izolace,
  jádro zůstane nad sebou. Pás bez izolace se posune celý.
- **Půdorys** ukazuje pás ve výšce roviny řezu, řez a 3D všechny, pohled čáru mezi nimi. Výkazy, U a IFC počítají
  každý pás zvlášť.

## Zakončení vrstev

*Zakončení vrstev* určuje, která **povrchová** vrstva (omítka, obklad) zahne do otvoru a která překryje **volný konec**
stěny: žádná, vnější, vnitřní, nebo obě. Tvar ostění a zateplení přes rám nastavuje typ okna.

**Typický postup:** sokl domu → otevři typ obvodové stěny → *Výškové pásy ▸ Přidat pás* → výška 300 → *Skladba ▸ Pás
stěny ▸ Sokl* → u izolace vyber XPS → *Výškové pásy ▸ Ustoupení soklu* 20.

## Tepelná technika

**U** (součinitel prostupu tepla: čím menší, tím líp konstrukce izoluje) se počítá z tloušťky a λ materiálů. Je
orientační – bez tepelných mostů. Materiál bez λ se nezapočte a editor ho vyjmenuje; λ doplníš v *Materiály…*.
Hodnoty požadované normou program neukazuje, ověř je v platném znění ČSN 73 0540-2.

**Typický postup:** tlustší zateplení jen na severní stěně → vyber ji v modelu → *Editor typů ▸ Stěny* →
*Upravit jen kopii…* → u vrstvy izolace přepiš tloušťku → *Tepelná technika* ukáže nové U.

## Příkazy

<!-- generuje: prikazy Skladba, Typ stěny -->
