---
id: plocha-strecha
nazev: Plochá střecha a spády
oddil: Prvky stavby
poradi: 45
nastroje: [drain, drainageLine, scupper]
skupiny: [Plochá střecha]
---
**Plochá střecha** (sklon do 5°) je v BIM-light **deska s funkcí Střecha** – jako v Archicadu. Má skladbu jako
každá deska (ŽB, izolace, hydroizolace, štěrk). **Spád** dělá jedna vrstva skladby označená jako **spádová
vrstva** (klíny z EPS, spádový beton): spodek desky zůstává rovný, vrstvy nad spádovou vrstvou jdou se
sklonem. Spád se zadává v **%** (výchozí 2 %), výšky se dopočítají. Ukázka [plochá střecha](ukazka:plocha-strecha).

## Jak na to

1. **Typ:** Editor typů › desky – skladba ploché střechy, v sekci *Spádová vrstva* vyber vrstvu izolace (klínů) a *ve spádu*.
   Její tloušťka v typu je ta **nejmenší** (u vpusti).
2. **Deska:** nástroj Deska, typ ploché střechy; v info boxu *Funkce* = *Plochá střecha*. Horní líc
   (odsazení) platí v **nejnižším místě** – u vpusti.
3. **Vpusti:** v info boxu desky sekce **Spád** › *Osadit vpusť…* (nebo nástroj Vpusť v paletě) a klik do
   střechy. Kolem každé vpusti vznikne **obrácený jehlan** – čtyři roviny klesají k vpusti, po úhlopříčkách
   jsou **úžlabí**, mezi vpustmi **hřbet** (rozvodí).
4. **Spád:** v sekci Spád *Druh* – k vpustem / rovina (pultový, se směrem stékání) / bez spádu; *Spád (%)*
   a *Nejmenší tloušťka* klínů. Souhrn ukáže horní líc v nejnižším a nejvyšším bodě a objem klínů.

## Přesná poloha vpusti: dočasné kóty

Klik na značku vpusti v půdorysu ji vybere. Světle modré **dočasné kóty** ukážou odstup její
**osy** ve dvou směrech – k atice, hraně střechy, otvoru nebo k další vpusti.

- **Klik na číslo**, nová hodnota a **Enter** vpusť posune jen v tom směru, spád se hned přepočte. Ctrl+Z vrátí.
- Vpusť jde i táhnout; mimo střechu ji program nepustí. **Delete** ji smaže, info box změní typ a DN.

Typicky: vpusť metr od atiky – klikni na ni, na číslo k atice a napiš 1000. Vyzkoušej ve scéně [Dočasné kóty dalších prvků](ukazka:docasne-koty-prvky-2).

## Zobrazení

- **Půdorys** (podlaží nad střechou, např. *Střecha*): v každé ploše šipka spádu dolů s hodnotou „2 %“,
  hřbety a úžlabí tenkou čárkovanou čarou, vpusti kroužkem s křížkem. Jsou to položky kresby desky
  (*Šipky spádu*, *Hřbety a úžlabí spádu*, *Vpusti*) – styl je vypne nebo jim dá jiné pero.
- **Řez:** spádová vrstva má proměnnou tloušťku, vrstvy nad ní jdou šikmo. **3D** ukáže skloněný povrch.
- **Výšková kóta** v půdorysu i v řezu ukáže výšku povrchu v kótovaném bodě.
- **IFC:** deska je `IfcSlab` typu ROOF, vpusť `IfcWasteTerminal` druhu ROOFDRAIN ve svém podlaží: válec o světlosti DN
  od povrchu střechy po spodek desky, s typem (V1, V2…) a stavem.

## Atika a oplechování

Ukázka [atika](ukazka:atika).

- **Atika** je obyčejná stěna po obvodu střechy (na podlaží *Střecha*, vršek nad povrchem). Střechu na ni
  založ deskou *na stěnách* – hrany desky se navážou na vnitřní líc atiky a posun atiky je posune s sebou.
- **Vytažení hydroizolace:** v řezu se hydroizolace (vrstva skladby z materiálu *Hydroizolace asfaltová*)
  u atiky vytáhne po jejím líci. Výška nad povrch je v typu desky (Editor typů › *Okraj a provoz* › *Vytažení hydroizolace*,
  výchozí 150 mm).
- **Oplechování:** klikni na atiku, v info boxu sekce **Oplechování koruny** – přesah vně a dovnitř
  (výchozí 50 / 50 mm), spád koruny do střechy (výchozí 3°), materiál plechu. Kreslí ho řez (plech s okapními
  nosy), půdorys střechy (obrys za líci, položka kresby *Oplechování koruny*) i 3D; IFC `IfcCovering` COPING.
- **Kontrola** (Kontrola podlaží, dotaz `model.check`): atika nižší než vytažení hydroizolace; u **pochozí**
  střechy (Editor typů › *Okraj a provoz* › *pochozí*) atika nižší než 1000 mm bez zábradlí 1000 mm do 1 m od hrany.

## Vpusti, přepady a kontrola odvodnění

Ukázka [odvodnění](ukazka:odvodneni). Vše je v info boxu střechy,
sekce **Spád**.

- **Typy vpustí:** *Nový typ* vytvoří V1, V2… (druh jednoúrovňová / dvouúrovňová / vyhřívaná / podtlaková,
  DN). U každé vpusti vyber typ; značka se kreslí u kroužku. Obsah › Výkazy › **Výpis vpustí** sečte kusy
  podle typů. Koš u typu ho smaže; používá-li ho nějaká vpusť, program předem řekne, že zůstane bez typu se svým DN.
- **Pojistný přepad** (chrlič): *Osadit přepad…* a klik k atice. Do atiky přijde otvor 200 × 100 se spodní
  hranou 50 mm nad povrchem v místě kliku; AI ho bez bodu osadí do nejnižšího místa u atiky. Výkres střechy
  kreslí chrlič přes atiku se šipkou ven. Velikost a výšku změníš jako u otvoru.
- **Dělicí čáry spádu:** *úžlabí*, *kontraspád*, *hřbet* a dva kliky (konce čáry; přichytí se k vpusti).
  Úžlabí odvede vodu z boků k čáře a po ní k nižšímu konci (spád podél čáry výchozí hlavní / √2, AI zadá
  jiný). Kontraspád je úžlabí podél překážky (atika, prostup). Hřbet je **rozháněcí klín** za prostupem:
  vodorovný, boky 10 %. Plochy se přepočtou, povrch zůstane spojitý.
- **Kontrola odvodnění** (v sekci Spád, v Kontrole podlaží a dotazem `roof.drainageCheck`): méně než 2 vpusti
  bez přepadu; vpusť blíž než 1 m k atice nebo prostupu; plocha k vpusti nad 250 m² (DN 100, jiné DN úměrně);
  spád pod 1,75 %; úžlabí pod 0,5 %; přepad výš nad nejnižším místem u atik než vytažení hydroizolace.
  Hranice změníš tlačítkem **Meze kontroly** hned u výsledků (`project.setDrainageRules`); platí pro celý projekt.

## Vzory skladeb, terasa na terčích a zelená střecha

Ukázka [terasa a zelená střecha](ukazka:plocha-strecha-p4).

- **Ze vzoru…** (Editor typů › Desky, u skladby ploché střechy, nebo *Nový ▾*): načte hotovou skladbu ploché střechy – S1 jednoplášťová s klíny,
  S2 dvouplášťová, S3 obrácená (spád ve spádovém betonu, XPS nad hydroizolací), S4 extenzivní zelená,
  S5 intenzivní zelená, S6 terasa na terčích. Typ je kopie s odkazem na knihovnu; upravíš ho jako jiný.
- **Tloušťka** u vrstvy desky: *ve spádu* ji mění podle spádu (klíny, spádový beton),
  *vyrovnává* (terče, štěrkové lože) opačně – tloušťka v typu platí v nejnižším místě, nahoře ubývá
  a vrstvy nad ní (dlažba) zůstanou vodorovné. Každý druh nejvýš jednou; vyrovnávací musí ležet nad spádovou.
- Info box ukáže rozsah vyrovnávací vrstvy; když v nejvyšším místě nestačí, hlásí Kontrola „chybí … mm“
  a dlažba tam vystoupí. Řez, 3D, výkaz Desky (pole *Skladba*) i popis skladby uvádějí rozsah „30–150“.
- **Kačírkový pás** (sekce Spád, šířka v mm; 0 = bez pásu): pás kačírku podél okraje zelené střechy.
  Půdorys ho šrafuje (položka kresby *Kačírkový pás*), `slab.drainage` vrátí plochu pásu a vnitřní plochy.

## Zatím ne

Chrlič se ve 3D zatím nekreslí, jen otvor.

<!-- generuje: prikazy Plochá střecha -->
