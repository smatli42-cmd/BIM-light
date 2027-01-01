---
id: stresni-okna
nazev: Střešní okna
oddil: Prvky stavby
poradi: 37
nastroje: [roofWindow]
skupiny: [Střešní okno]
---
**Střešní okno** leží v rovině šikmé střechy. Otvor pro něj je **kolmý ke střeše**, ne svislý jako komín:
v tloušťce krytiny a tepelné izolace má tvar rámu okna, pod ním je **ostění** – nahoře vodorovné, dole svislé
(víc světla do místnosti, standard výrobců). Okno je běžný **typ okna** s částí *Montáž ve střeše* (označení rozměru
78/118, sklon, kde je ovládání), takže má značku O01 jako ostatní okna. Ukázka [střešní okna](ukazka:stresni-okna).

## Jak na to

1. Nástroj **Střešní okno** v paletě vlevo (vedle Vikýře).
2. V info boxu vyber typ (kyvné, výklopně-kyvné, výlez – rozměr je stavební otvor v cm, např. 78/118) a
   případně **výšku spodní hrany** nad podlahou (SH). Prázdné pole = okno přijde středem do bodu kliku
   a SH se dopočte; vyplněná SH okno posune po spádnici do této výšky.
3. Najeď nad rovinu střechy – ukáže se náhled. Klik = střed okna. Je-li zapnuté *Do pole mezi
   krokve* a střecha má krov, okno se posune doprostřed nejbližšího pole, když se vejde.

Střešní okno jde **jen do střechy**, nikdy do stěny – rozhoduje o tom typ. V nástroji **Okno** jsou
střešní typy ve skupině *Střešní okna (do střechy)*; jejich volba přepne rovnou na nástroj Střešní okno.

**Při změně střechy:** *drží výšku spodní hrany* zachová SH i při změně sklonu nebo skladby (okno se v rovině posune);
*drží polohu ve střeše* zachová vzdálenost od okapu. V půdorysu je rám okna průmětem nad řezem (čárkovaně
s dvěma tečkami) s úhlopříčkami a popisem: značka, rozměr, SH. Popis přesuneš tažením myší,
zpět ho vrátí tlačítko **Popiska na výchozí místo** v info panelu (sekce *Označení*).

## Úpravy

- Klikni na okno → v info panelu *Tento kus* je SH (*Spodní hrana nad podlahou*), *Při změně střechy* a *Do pole mezi krokve*. Varování, když je SH
  pod 850 mm nebo sklon střechy mimo rozsah typu.
- **Upravit typ…** (sekce *Typ* v info panelu) otevře typ v Editoru typů; náhled (půdorys i 3D) ukazuje okno ve výseku šikmé
  střechy 35° se skladbou – kolmo k rovině, s ostěním.
- Okno se mezi krokve nevejde → krov dostane **výměny** nad a pod oknem (jako u vikýře, viz
  [Krov](napoveda:krov)).

## Přesná poloha: dočasné kóty

Vybrané okno v půdorysu ukáže odstupy v **rovině střechy**: do stran ke štítu, nároží,
sousednímu oknu nebo vikýři, po sklonu k okapu a ke hřebeni.

- Čísla po sklonu jsou **skutečná délka na střeše**, ne zkrácený průmět – tak je naměří tesař. Měří se od stavebního
  otvoru.
- Klik na číslo, nová hodnota a **Enter** okno posune; výška spodní hrany se při posunu po sklonu dopočte.

Typicky: dvě okna 600 mm od sebe – klikni na jedno, na číslo k druhému a napiš 600. Vyzkoušej ve scéně [Dočasné kóty dalších prvků](ukazka:docasne-koty-prvky-2).

## Řez, pohled a kontroly

- **Řez** oknem ukáže rám, křídlo a sklo ve sklonu střechy a ostění; **pohled** (fasáda) značku otevírání
  a kliku. Značka se řídí stejnými položkami sady jako okna ve stěně (*Směr otevírání v pohledu*); zvenku je
  otevírání k pozorovateli (křídlo jde ven).
- **Jak okno vypadá:** dřevěný rám s křídlem a izolačním sklem, nahoře hliníkové krycí profily, kolem
  lemování na krytině. Při *standardní* montáži stojí rám nad krytinou jako u skutečného okna; *zapuštěná*
  montáž (volba typu) ho posune o 40 mm níž.
- **Vnitřní obložení** ostění je díl typu s materiálem a tloušťkou (sekce *Ostění a obložení* v editoru typu,
  výchozí sádrokarton 12,5 mm, např. dřevo 18 mm). Ostění je jím uzavřené – skladba střechy pod ním
  neprosvítá; v řezu se obložení šrafuje svým materiálem.
- **Lemování** (oplechování kolem rámu) je ve 3D vždy, v řezu a pohledu podle položky *Lemování střešního
  okna* (Studie ne, Projekt ano). Typ s volbou *bez lemování* ho nemá.
- **Kontroly** (varování, ne zákaz): spodní hrana pod 850 mm u otevíravého okna, horní hrana pod 1850 mm
  (výhled vestoje), sklon mimo rozsah typu, otvor přes hranu roviny (hřeben, nároží, úžlabí) a dvě okna
  blíž než 100 mm. Výlez výšky nehlídá. Hranice změníš v info boxu okna tlačítkem **Meze kontroly**
  (`project.setRoofWindowRules`); platí pro celý projekt a převezmou se i ze šablony.
- **Zkontrolovat podlaží** (info box pohledu › *Kontrola*) navíc upozorní na dvě okna v jedné rovině, mezi která se
  nevejde krokev: řekne která, jaká je mezera a kolik je potřeba. Klik je vybere; nic se neposouvá.

## Přesun, 3D, výpis a IFC

- Okno se posouvá a kopíruje běžným přesunem (výběr › Posun, `slabOpening.move`): posun v půdorysu se
  převede na posun v rovině střechy a nové SH.
- **Ve 3D** nástroj Střešní okno vkládá klikem do plochy střechy; klik na okno ho vybere.
  Ovládání je vidět vždy: madlo nahoře, nebo klička dole podle typu.
- **Okna bez střechy:** vypni ve 3D vrstvu *Střechy* – střešní okna zůstanou na místě a jdou vybrat i upravit, stejně
  na výkrese s 3D pohledem. Okna skryje vrstva *Okna*. Skryješ-li jen jednu střechu (Alt+H), zmizí i s okny.
- **Výkazy:** *Výpis oken* má i střešní okna (druh „střešní“), předvolba *Výpis střešních oken*
  ukáže kód, SH a horní hranu, ovládání, lemování a sklon.
- **IFC:** okno je `IfcWindow` typu SKYLIGHT, otvor `IfcOpeningElement` kolmo ke střeše vyřízne `IfcRoof`.
- **Osvětlení:** dotaz `room.daylight` sečte sklo oken ve stěnách a střešních oken nad místností a porovná
  ho s podlahou; pod 1/10 (obytná místnost) dá varování.

Když okno po změně sklonu nebo obrysu střechy přejede přes hřeben či nároží, program to hned napíše a najde to i
*Kontrola* v panelu půdorysu. Stejně hlásí vikýř, který se do změněné střechy nevejde: zůstane v původním tvaru, dokud
mu nezměníte míry.

## Kótování v půdorysu

Nástroj Kóta měří střešní okno podle **rámu**, tedy podle rozměru okna; podrobně
[Kóty oken a dveří](napoveda:koty-oken#osa-okna-jádro-stěny-střešní-okno).

## Typický postup – podkroví

1. Střecha a krov z generátoru (krokve po ~1 m), viz Krov.
2. Nástroj Střešní okno, kyvné 78/118, *Do pole mezi krokve*, klik do roviny nad místností tam, kde má
   okno být (nebo SH 1000 v info boxu – pak rozhoduje výška).
3. Řez oknem (nástroj Řez) – otvor kolmý ke střeše s ostěním.

<!-- generuje: prikazy Střešní okno -->
