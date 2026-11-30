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

Výška čela se měří od spodku čela (horní líc hlavní střechy, u fasády spodek stěny) ke spodnímu líci krokví
vikýře. Když se vikýř do roviny střechy nevejde (je moc vysoký nebo blízko hřebene), nástroj ho nevloží
a napíše proč.

## Úpravy

- Klikni na stěnu nebo střechu vikýře → info box **Vikýř**: všechna pole, poloha středu čela od začátku okapu
  a spočítané výšky. Změna přepočítá všechny díly; okna v čele se rozloží poměrně se šířkou.
- **Úchyty v půdorysu:** kolečko uprostřed čela posune vikýř, kolečka na koncích čela mění šířku (pohne se
  uchopený konec). Číslo a Enter zadá posun nebo šířku přesně.
- Díl upravený ručně (např. posun bočnice) se **zamkne** – vikýř ho dál nepřepisuje. *Vrátit generátoru*
  zámky zruší, *Odpojit* nechá díly jako samostatné prvky (nepravidelný stávající vikýř), *Smazat vikýř*
  smaže díly i okna a střecha se zase uzavře.
- Okno v čele je běžné okno (info box okna: typ, parapet, otevírání).

## Krov a výměny

Když má hlavní střecha **krov** (generátor krovu), dostane u otvoru vikýře krajní krokve, krokve v otvoru se
přeruší na **dolní a horní výměně** a pozednice pod čelem v líci fasády se rozdělí. Výměny a krajní krokve
jsou nové prvky i ve stávajícím krovu. Střecha vikýře dostane vlastní krokve. Vše je v **Kusovníku krovu**.

## Typický postup – půdní vestavba s vikýřem

1. Stávající krov z generátoru (předvolba stojaté stolice, stav stávající), viz Krov.
2. Nadezdívku v místě vikýře přeruš (vikýř s čelem v líci fasády stojí od podlahy).
3. Nástroj Vikýř, čelo *V líci fasády*, šířka, výška čela, 2 okna, klik na okap.
4. Řez vikýřem (nástroj Řez) a výkaz Kusovník krovu pro tesaře.
