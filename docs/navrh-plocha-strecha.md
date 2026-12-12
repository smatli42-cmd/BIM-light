# Návrh: plochá střecha a spády (průzkum, 2026-12-12)

Stav: **schváleno** – rozhodnutí uživatele 2026-12-12 doslova „Plocha strecha jako deska s funkci strechy“
(odpověď na otázku v bodě 9); tím jsou schválené etapy P1–P4 a Rozhodl Code v bodě 8. P1 se staví na větvi
`nahledy/plocha-strecha` za přepínačem `?flags=plocha-strecha`. Původní stav: průzkum a návrh etap, bez kódu. Podnět uživatele: „než se bude dělat světlík, je potřeba
udělat rovnou střechu. Udělej si rozbor, jak fungují rovné střechy, jak se na nich dělají spády a podobně.“
Navazuje na `docs/navrh-svetlik.md` (světlík = otvor v desce ploché střechy) a na základy 1–3, 6, 10, 11, 15,
19, 24, 28. Hodnoty z norem jsou převzaté ze zdrojů na konci (plné znění ČSN je placené a nečetl jsem ho).

## 1. Druhy ploché střechy a typické skladby

**Plochá střecha** = střecha se sklonem do 5° (ČSN 73 1901). Hydroizolace je **povlaková** (souvislý pás nebo
fólie), ne skládaná krytina. Skladby níže jsou orientační, od nosné konstrukce nahoru.

### 1.1 Jednoplášťová (teplá) – nejčastější

Jeden plášť bez větrané mezery: izolace leží přímo na nosné desce pod hydroizolací.

| Vrstva | Typicky | Tloušťka |
|---|---|---|
| nosná deska | ŽB, trapézový plech | 200–250 / plech 0,75–1 |
| spádová vrstva | spádový beton, nebo klíny v izolaci (viz 2) | 0–200 |
| parozábrana | asfaltový pás s Al vložkou | 4 |
| tepelná izolace | EPS 100/150 nebo minerální vlna, často dvě vrstvy | 200–300 |
| hydroizolace | 2 asfaltové pásy, nebo fólie PVC / TPO / EPDM | 8–10 / 1,5–2 |
| stabilizace | kotvení, lepení, nebo přitížení štěrkem 16/32 na textilii | štěrk 50–80 |

### 1.2 Dvouplášťová (větraná)

Mezi spodním pláštěm (strop s izolací) a horním pláštěm (nese hydroizolaci) je **větraná vzduchová mezera**,
která odvádí vlhkost. Přívodní větrací otvory mají mít aspoň 1/100 plochy střechy (estav.cz).

| Vrstva | Typicky | Tloušťka |
|---|---|---|
| spodní plášť | ŽB strop nebo trámový strop | 200–250 |
| parozábrana | pás / fólie | 0,2–4 |
| tepelná izolace | minerální vlna, foukaná izolace | 300–400 |
| větraná mezera | spád dává horní plášť (spádové fošny, krokve) | 100 a víc |
| horní plášť | bednění, OSB | 22–25 |
| hydroizolace | fólie nebo pásy | 1,5–10 |

### 1.3 Obrácená (inverzní)

Hydroizolace leží **pod** tepelnou izolací. Je tak chráněná před teplem, UV a poškozením. Izolace musí snést
vodu, proto jen **XPS** (extrudovaný polystyren). Spád musí mít už podklad pod hydroizolací (spádový beton nebo
nosná deska), protože klíny z XPS by vodu svedly nad hydroizolací.

| Vrstva | Typicky | Tloušťka |
|---|---|---|
| nosná deska + spádový beton | ŽB | 200–250 + 30–150 |
| hydroizolace | 2 asfaltové pásy / fólie | 8–10 |
| tepelná izolace | XPS | 160–240 |
| filtrační textilie | geotextilie | – |
| přitížení | štěrk 16/32, nebo dlažba na terčích | 50–80 |

### 1.4 Zelená (vegetační)

Nad hydroizolací (odolnou proti prorůstání kořenů) je **vegetační souvrství**.
- **Extenzivní**: rozchodníky, mechy, bez zálivky. Substrát 60–150 mm, celkem asi 80–160 kg/m².
- **Intenzivní**: trávník, keře, stromy, jako zahrada. Substrát od 300 mm, i 500–1000 mm.

Mezi tím je polointenzivní (80–300 mm). Skladba nad hydroizolací: ochranná textilie, drenážní a
hydroakumulační vrstva (nopová fólie nebo deska, 25–100), filtrační textilie, substrát, vegetace. Spodek je
jednoplášťová nebo obrácená skladba. U okrajů a vpustí se nechává **kačírkový pás** šířky asi 500 (bez
vegetace, kvůli kontrole a požáru).

### 1.5 Pochozí terasa (dlažba na terčích)

Spodní skladba je jednoplášťová (izolace pevnější, EPS 150/200) nebo obrácená. Nahoře je **dlažba na
rektifikačních terčích**: stavitelné podložky výšky asi 10–200 mm. Dlažba (betonová 600 × 600 × 40, keramická
20 mm) leží **vodorovně**, voda propadá spárami 3–5 mm a teče po spádované hydroizolaci pod ní. Terče tedy
spád vyrovnají. Varianta: dlažba do štěrkového lože 30–50. U dveří na terasu se hydroizolace vytahuje
150 mm nad povrch; při bezbariérovém prahu je před dveřmi odvodňovací žlab.

## 2. Spády

### 2.1 Proč a kolik

- Střecha bez spádu se neosvědčila. Konstrukce se dotvaruje (průhyb), vzniká **stojatá voda** a poruchy
  hydroizolace (Isover).
- **ČSN 73 1901 (Navrhování střech):** sklon povlakové hydroizolace **nejméně 1°, tj. asi 1,75 %**. Hodnotu
  cituje Isover i časopis DEK. Norma je dnes rozdělená na části: ČSN 73 1901-1 (základní ustanovení, 2020)
  a ČSN 73 1901-3 (střechy s povlakovou hydroizolací, 2020).
- **Praxe:** hlavní plochy **2 %** (nejčastější spád klínů), často 2–3 %. Někteří doporučují i přes 3 %
  (lmstrechy.cz). Klíny se vyrábějí po 0,5 % (1; 1,5; 2; 2,5 %…).
- **Úžlabí** (průnik dvou spádových ploch, po kterém voda teče k vpusti) má menší sklon než plochy kolem.
  - DEK: aby úžlabí mělo 1°, musí mít plochy kolem **aspoň 2,5 %**.
  - Nejmenší dovolený podélný sklon žlabů a úžlabí je **0,5 %**.
  - Spád v úžlabí nesmí být nulový. Doporučuje se kolem 2 %.
- **Kategorie a třídy těsnosti** se týkají hlavně pojistné hydroizolace pod skládanou krytinou (třídy 1–6,
  ČSN 73 1901-2). U ploché střechy se spolehlivost řeší druhem a počtem vrstev hydroizolace (ČSN 73 1901-3).
  Pro BIM-light stačí text ve vlastnostech typu.

**Rozhodl Code (k potvrzení):** výchozí spád 2 %; varování pod 1,75 % u hlavní plochy a pod 0,5 % v úžlabí.
Obě hranice jsou v nastavení projektu.

### 2.2 Jak se spád vytvoří

1. **Spádové klíny z izolace** (EPS, minerální vlna): dnes nejpoužívanější.
   - Jde o suchý proces, lehký, a spád je zároveň izolace.
   - Dodavatel podle podkladů (půdorys, poloha vpustí, výšky atik, nejmenší tloušťka izolace) zpracuje
     **kladečský plán**. Je to výkres, kde má každá deska písmeno (řady klínů A, B, C, D + podklady), aby
     navazovaly tloušťky.
   - Nejmenší tloušťka izolace se drží **u vpusti** (příklad Isover: u vtoku min. 220 mm). Nad ní se klíny
     zvedají.
   - Limity: EPS do plochy nejvýš 6 %. **Rozháněcí klíny** (malé dvouspádové klíny mezi vpustmi a u atik, které
     „rozženou“ vodu kolem překážky) do 20 %, s nejmenší tloušťkou 10 mm (Sika).
   - Šedý EPS potřebuje pod hydroizolací 50 mm bílého EPS.
2. **Spádový beton / lehčený beton** (polystyrenbeton, keramzitbeton): vrstva na nosné desce.
   - Je tuhý podklad, nutný pro obrácenou střechu.
   - Je těžký a mokrý proces: musí vyzrát a nutné je posouzení únosnosti.
   - Tloušťka od asi 30 mm u vpusti.
3. **Spád nosné konstrukce:** šikmo uložená deska nebo nosníky, spádové fošny v dvouplášťové střeše.
   Izolace pak má stálou tloušťku.

### 2.3 Tvar spádových ploch

- **Jednosměrný (pultový) spád** ke žlabu za atikou nebo k řadě vpustí u okraje.
- **Spád k vpustem v ploše:** kolem každé vpusti je **obrácený jehlan**.
  - Čtyři rovinné plochy klesají k vpusti, po úhlopříčkách vznikají úžlabí. Úžlabí na úhlopříčce má sklon
    asi spád / √2, tedy 2 % → 1,41 %.
  - Mezi sousedními vpustmi vzniká **hřbet (rozvodí)**: nejvyšší čára, odkud voda teče na obě strany.
- **Úžlabní klíny:** řada vpustí podél úžlabí, plochy klesají k úžlabí a úžlabí ke vpustem.
- **Kontraspád:** u atiky, která stojí v cestě vodě, a u prostupů (světlík, šachta) se klíny skloní opačně,
  aby se u nich voda nedržela. Vznikne krátké úžlabí podél překážky.

## 3. Odvodnění, atiky, přepady

- **Vpusti (vtoky):**
  - Jsou v nejnižších místech, mírně pod okolní hydroizolací.
  - U vnitřního odvodnění **aspoň dvě vpusti, nebo jedna vpust a pojistný přepad**.
  - Vpusť patří aspoň 1 m od atik, nástaveb a komínů a ne do závětrných koutů (zanáší se sněhem a nečistotami).
  - Vzdálenost vpusti od atiky a od rozvodí orientačně nejvýš 15 m (FA ČVUT). Jiný zdroj uvádí nejvýš 20 m mezi
    vpustmi a 10 m ke kraji.
  - Počet se počítá podle průtoku (ČSN EN 12056-3 / ČSN 75 6760). Jedna vpusť DN 100 zvládne řádově stovky m².
- **Druhy vpustí:**
  - **jednoúrovňová**;
  - **dvouúrovňová**: spodní díl odvodní parozábranu (vrstvu pod izolací), nástavec hlavní hydroizolaci;
  - **vyhřívaná**: proti zamrznutí, u vnitřních svodů a vždy u zelených střech v zimě;
  - **chrlič / okapová vpusť** přes atiku do žlabu nebo svodu venku;
  - **podtlakový systém**: potrubí plné vody, méně svodů, velké střechy.
- **Pojistný přepad** odvede vodu, když se vpusť ucpe. Typicky je to **chrlič v atice** nad úrovní vpusti
  (těsně nad hydroizolací v nejnižším místě u atiky), tak aby voda na střeše nevystoupila výš než po
  vytaženou hydroizolaci. Při výpočtu se počítá s jiným součinitelem pro střechu s jednou a se dvěma vpustmi.
- **Atika** = stěna vytažená nad střechu po obvodu.
  - Hydroizolace se na ni **vytahuje aspoň 150 mm nad povrch střechy** (nad štěrk / dlažbu).
  - Koruna atiky má **spád do střechy**, aby voda nestékala po fasádě. Kryje ji **oplechování** s přesahem
    přes líce a okapním nosem.
  - U pochozí střechy je potřeba zábradlí 1000 (nebo atika této výšky).
- **Bez atiky:** okraj s okapním plechem (závětrná lišta) a žlab, nebo zaatikový žlab.

## 4. Výkres střechy (jak se to kreslí)

**Výkres střechy** je půdorys pohledu shora na střechu, v měřítku 1:100 nebo 1:50. Obsahuje:

- **obrys** střechy, atik (dvojitá čára tloušťky atiky), oplechování, nástaveb, prostupů a světlíků;
- **hranice spádových ploch**: hřbety (rozvodí) a úžlabí, tenkou čarou. Často jsou čárkovaně, protože jde
  o tvar spádové vrstvy pod hydroizolací;
- **šipky spádu** ve směru stékání (dolů, k vpusti) s hodnotou **„2 %“** nad šipkou;
- **výškové kóty** horního líce hydroizolace v rámečku (+x,xxx):
  - v nejvyšších bodech (hřbety, rohy u atik);
  - v nejnižších bodech (u vpustí);
  - na koruně atiky;
- **vpusti**: kroužek se značkou a popiskem (DN, druh), **přepady** (chrlič, šipka přes atiku);
- odkazy na **řezy** a detaily, značky skladeb (S1, S2…) s legendou, kotvicí body a záchytný systém,
  rozměry a kóty poloh vpustí od os.

Kladečský plán klínů (rastr desek s písmeny) kreslí dodavatel. Projekt (DSP / DPS) ho obvykle nemá, jen tvar
spádů a výšky. V **řezu** je vidět proměnná tloušťka spádové vrstvy, výšky v nejvyšším a nejnižším místě,
atika s vytažením hydroizolace a oplechováním.

## 5. Jak to řeší Archicad a Revit

### Archicad

- **Deska (Slab)** má vždy vodorovný horní i spodní líc. Šikmé mohou být jen hrany (od verze 13).
  Sklonitý horní povrch deska neumí. Novou funkci v verzích 28/29 jsem nenašel.
- Spádování se proto modeluje obcházkou:
  - **nosné vrstvy** jako vrstvená deska a **spádové vrstvy** jako jednorovinné střechy (Roof tool), které
    desku ořežou operací těles (SEO);
  - nebo plochou **Mesh** (terén) s výškou v každém bodě. Ta ale nenese vrstvenou skladbu a doplněk
    „Mesh to Roof“ ji převede na střechy;
  - nebo **Shell** klasifikovanou jako deska.
- Kvalita výkazu a řezu závisí na kázni uživatele. Pro klíny existují objekty a doplňky třetích stran
  (neověřoval jsem).
- Plochá střecha bez spádu je běžně **deska** klasifikovaná jako střecha (IFC: IfcSlab ROOF).

### Revit

- Plochá střecha je **Střecha půdorysem (Roof by Footprint)** bez sklonu u hran, nebo podlaha / deska.
- **Úpravy tvaru (Shape Editing)** fungují jen na vodorovném prvku bez sklonu u hran a bez šipky sklonu:
  - **Add Point**: bod s výškou, absolutní nebo odsazenou od povrchu;
  - **Add Split Line**: čára, která rozdělí plochu na samostatně skloněné části (hřbety, úžlabí);
  - **Pick Supports**: rozdělí plochu podle nosníků;
  - **Modify Sub Elements**: úprava výšek bodů a hran;
  - **Reset Shape**: vrácení tvaru.
- **Proměnná vrstva (Variable)** ve skladbě typu: spodek a vrstvy pod ní zůstanou rovné. Mění se tloušťka
  této vrstvy a vrstvy nad ní jdou se sklonem. Tak se v Revitu dělají **spádové klíny (tapered
  insulation)**, nápověda 2026 je uvádí jako hlavní použití.
- Upravený prvek nevykazuje skutečnou tloušťku. Při velké odchylce Revit varuje.
- Revit 2025 přidal ukázání výšky u kurzoru, 2026 nastavení, od čeho se výšky měří. Samostatný nástroj
  „Tapered Insulation“ nemá.
- Vpusti jsou rodiny (instalace), ve výkresu Spot Slope (šipka spádu s %) a Spot Elevation.
- Uživatelé si stěžují, že hřbet / úžlabí se zadává výškami bodů, ne spádem v %.

**Poučení pro BIM-light:**
- převzít z Revitu **proměnnou vrstvu ve skladbě** (spodek rovný, klíny nahoře);
- převzít z Archicadu **desku jako nositele** ploché střechy;
- spád zadávat **v %** a výšky dopočítat, ne obráceně (slabina obou programů).

## 6. Co BIM-light má dnes (kód ve worktree `stresni-okna`)

**Existuje:**

- **Deska** (`packages/core/src/slab/types.ts`):
  - funkce `structure` / `floor` / `ceiling`;
  - obrys s ostrovy, hrany navázané na stěny (`edges`, základ 24), vazba na místnost;
  - horní líc `topOffset` vůči podlaží, tloušťka jde dolů;
  - napojení stropu na šikmou střechu (`roofJoin`).
  - IFC jen třídou: `IfcSlab`, u podlahy `IfcCovering` (`commands/slab/create.ts`). **PredefinedType**
    (FLOOR / ROOF) se neukládá.
- **Plochá střecha** je dnes deska se skladbou, například typ „Plochá střecha R1“ (ŽB 250 + EPS 200 + štěrk 50)
  v ukázce `vyskova-sipka` (`samples/scenes-vyskova-sipka.ts`). Nemá spád, hydroizolaci ani parozábranu
  jako vrstvu.
- **Skladba** (`composition/types.ts`) je sdílená pro stěnu, desku a střechu. Vrstva (`WallLayer`) už má
  příznak **`variable`**, „proměnná vrstva lichoběžníkové stěny (jako Variable v Revitu)“. Ten se hodí i pro
  spádovou vrstvu.
- **Střecha** (`roof/types.ts`):
  - vícerovinná s kostrou (`skeleton.ts`), sklon po hranách;
  - **`MIN_ROOF_SLOPE = 1`°** (pod 1° „by hřeben utekl do nekonečna“), `MAX_ROOF_SLOPE = 85`,
    `DEFAULT_ROOF_SLOPE = 35`, kontrola `checkSlope` v `commands/roof/shared.ts`;
  - referenční rovina = spodní líc nosné vrstvy, takže se celá skladba nakloní (u ŽB ploché střechy
    nereálné);
  - pultová střecha 1° (1,75 %) jde už dnes, ale bez klínů a bez úžlabí.
- **Výšková kóta** (`level-dim/`):
  - v řezu praporek / šipka, asociativní k hornímu / spodnímu líci prvku a k hranici vrstev skladby
    (`kind: 'layer'`, u střechy výška v místě kóty);
  - v půdorysu **rámeček** (`level-dim/plan.ts`) s výškou horního líce desky v bodě, přes `pointInSlab`
    a `slabLevels`. Dnes je deska rovná, takže výška je jedno číslo.
- **Atika** jde nakreslit jako stěna s vrškem nad deskou (výška vázaná na podlaží, vazba vršku na desku
  `wall-height/attach.ts`). Typ stěny umí výškové pásy (základ 10 jmenuje atiku).
- **Otvor v desce** s výplní (`slab-opening/`) je hostitel budoucího světlíku.

**Chybí:**
- spádová vrstva s proměnnou tloušťkou a tvar horního líce;
- vpusti, přepady;
- šipka spádu s %;
- výšková kóta ve skloněném bodě;
- oplechování atiky, napojení hydroizolace na atiku (vytažení 150);
- kontrola spádů a odvodnění;
- funkce desky „střecha“ (IfcSlab ROOF);
- vzory skladeb ploché střechy (jednoplášťová, obrácená, zelená, terasa);
- výkres střechy jako připravený pohled.

Nápověda (`docs/napoveda/prvky/`) plochou střechu nepopisuje. V `docs/rozhodnuti-bim-light.md` je k tématu
jen základ 10 (pás typu stěny pro atiku); slova „plochá“, „spád“ v rozhodnutích nejsou.

## 7. Návrh etap

Společné zásady:
- plochá střecha = **deska s funkcí `roof`** (IFC `IfcSlab` PredefinedType ROOF; víc desek se dá sdružit
  do `IfcRoof` až s exportem IFC);
- vše přes příkazy z registru + dotazy pro AI + krok ve scénáři AI;
- kresba přes styly a grafiku (nové položky kresby, ne pevná pera);
- funkce za `?flags=plocha-strecha`;
- změny formátu: `SCHEMA_VERSION` +1 bez migrace (vývojová fáze, dnes 88).

### P1 – Spádová vrstva a spád k vpustem (velká věc, 3–4 funkce)

**Co uživatel uvidí:**
- Deska s funkcí **Střecha** a skladbou, ve které je jedna vrstva označená **Spádová**.
- V info boxu desky je sekce **Spád**:
  - druh: *k vpustem* / *rovina (pultový)* / *bez spádu*;
  - spád v % (výchozí 2 %);
  - nejmenší tloušťka spádové vrstvy u vpusti;
  - u roviny směr šipkou.
- Nástroj **Vpusť**: klik do desky. Spádová vrstva se hned přepočte: kolem každé vpusti obrácený jehlan
  s úžlabími po úhlopříčkách, mezi vpustmi hřbety.
- 3D a řez ukážou proměnnou tloušťku. Půdorys střechy (výkres) ukáže hřbety a úžlabí tenkou čárkovanou
  čarou, **šipky spádu s %** v každé ploše a vpusti.
- Výšková kóta (rámeček v půdorysu, praporek v řezu) ukáže výšku v daném bodě skloněného povrchu.

**Formát dat:**
- `SlabFunction` + `'roof'`.
- `Slab.drainage?`:
  - `mode` (`'drains' | 'plane' | 'none'`), `slope` (%), `minThickness` (mm);
  - u roviny `direction` (úhel) a `lowEdge`;
  - natočení rastru jehlanů `angle` (výchozí podle nejdelší hrany).
- Spádová vrstva = vrstva skladby s `variable: true` (příznak už existuje).
- **Vpusť** je nový prvek kategorie `drain`, hostovaný v desce (`hostId`, `point`, `typeId`).
  - IFC: `IfcWasteTerminal` ROOFDRAIN.
  - Typ vpusti: DN, druh (jednoúrovňová / dvouúrovňová / vyhřívaná), značka.

**Geometrie (jádro):**
- Výška spádové vrstvy v bodě = min. tloušťka + spád × vzdálenost k nejbližší vpusti. Vzdálenost se měří
  „čtvercově“ (větší z |dx|, |dy| v natočeném rastru), takže plochy jsou rovinné jako u klínů.
- Výsledkem jsou rovinné trojúhelníky. Nad nimi vrstvy jdou se sklonem, pod nimi zůstává vše rovné
  (jako Revit Variable).
- `topOffset` nově znamená horní líc v **nejnižším** místě (u vpusti).

**Ovládání:**
- `slab.setDrainage {slabId, mode, slope, minThickness, direction?, angle?}`;
- `drain.place {slabId, point, typeId?}`, `drain.move`, `drain.delete`;
- dotaz `slab.drainage {slabId}` → plochy, hřbety, úžlabí, výšky (nejvyšší, nejnižší), objem spádové vrstvy
  (m³);
- krok ve scénáři AI: „vyspáduj střechu na 2 % ke dvěma vpustem“.

**Vlastní kresba:** šipky spádu a čáry hřbetů / úžlabí jsou **odvozená kresba desky** (neukládá se, základ
4). Styl je zapíná a vypíná a dává jim pero. Ruční šipka spádu (anotace podlaží) až podle potřeby.

**Ukázka:** `?ukazka=plocha-strecha`: přízemní dům 12 × 8 m, atika, dvě vpusti, skladba jednoplášťová
s klíny EPS, Řez A přes vpusť.

**Odhad:** 1 500–2 000 řádků i s testy (spádová plocha, řez a 3D s proměnnou vrstvou, kresba, kóty, vpusť).

### P2 – Atika a oplechování (funkce, 1–2 funkce)

**Co uživatel uvidí:**
- Stěna po obvodu ploché střechy jako atika.
- Hydroizolace střechy se v řezu **vytáhne po líci atiky** do zadané výšky (výchozí 150 nad povrch).
- Koruna nese **oplechování** se spádem do střechy a přesahy.
- Výkres střechy kreslí oplechování.
- Kontrola hlásí atiku nižší než povrch + 150, a u pochozí střechy atiku nebo zábradlí pod 1000.

**Formát dat:**
- `Wall.coping?` (oplechování koruny): materiál, přesah vně / uvnitř (výchozí 50 / 50), spád koruny do
  střechy (výchozí 3°).
- Napojení desky střechy na atiku je **uložený vztah** (jako hrany desky ke stěně, základ 24). Výška
  vytažení je v typu desky.
- IFC: oplechování `IfcCovering` COPING.

**Ovládání:** `wall.setCoping`, `slabType.update {upturn}`, dotaz `wall.coping`.

**Odhad:** 600–900 řádků.

### P3 – Vpusti, přepady a kontrola odvodnění (funkce, 1–2 funkce)

**Co uživatel uvidí:**
- Typy vpustí ve výkazu (počet, DN, druh).
- **Pojistný přepad / chrlič** jako otvor v atice s výplní (mechanismus otvoru v hostiteli, základ 19),
  osazený nad nejnižším místem u atiky.
- **Kontrolu odvodnění** (varování, hranice v nastavení projektu):
  - méně než 2 vpusti bez přepadu;
  - vpusť blíž než 1 m k atice / prostupu;
  - plocha k vpusti nad nastavenou mez (orientačně, bez hydraulického výpočtu);
  - spád pod 1,75 %, úžlabí pod 0,5 %;
  - přepad výš než vytažení hydroizolace.
- Ruční **body a dělicí čáry** spádu (jako Revit Add Point / Split Line, ale zadané spádem): hřbet, úžlabí,
  kontraspád u prostupu.

**Formát:** typy vpustí, `Slab.drainage.lines?` (úžlabí / hřbet), přepad jako otvor stěny s výplní `scupper`.

**Ovládání:** `scupper.place`, `slab.addDrainageLine`, dotaz `roof.drainageCheck`.

**Odhad:** 800–1 200 řádků.

### P4 – Skladby: obrácená, zelená, terasa (funkce, 1 funkce)

- **Vzory skladeb** (knihovna typů desek, základ 21) s funkcemi vrstev: jednoplášťová s klíny,
  dvouplášťová, obrácená (spád ve spádovém betonu, XPS), extenzivní zelená, intenzivní zelená, terasa na
  terčích.
- Nová vlastnost vrstvy **„vyrovnávací“** (terče, štěrkové lože). Mění tloušťku opačně než spádová vrstva,
  takže horní líc dlažby je vodorovný.
- Kačírkový pás u okrajů zelené střechy se kreslí jako zóna (mechanismus dělení ploch).
- **Formát:** `WallLayer.variable` z ano / ne na `'slope' | 'level'`. Jen jedna vrstva každého druhu.
- **Odhad:** 400–600 řádků.

### Pak – světlík (E4, `docs/navrh-svetlik.md`)

- Hostitel je deska s funkcí `roof`.
- Nástavec se měří od skutečného povrchu v místě světlíku (z P1).
- Prostup dostane kontraspád (P3).

## 8. Rozhodl Code (k potvrzení, vše nastavitelné)

1. Plochá střecha je **deska s funkcí Střecha** (IfcSlab ROOF), ne prvek Střecha se sklonem 0°. Deska už umí
   hrany ke stěnám, otvory (světlík) a výšková kóta k ní vede. Prvek Střecha zůstává pro šikmé střechy
   (sklon ≥ 1°).
2. Spád dělá **jedna proměnná vrstva skladby** (klíny nebo spádový beton). Spodek desky zůstává rovný jako
   v Revitu (Variable). Spád nosné konstrukce = rovina na celé desce, až podle potřeby.
3. Spád se zadává **v %** (výchozí 2 %), výšky se dopočítají. Tvar „k vpustem“ = obrácené jehlany v rastru
   natočeném podle nejdelší hrany desky.
4. Kladečský plán klínů (písmena desek) BIM-light nekreslí, je to práce dodavatele. Výkaz dá objem a nejmenší
   / největší tloušťku spádové vrstvy.
5. Šipky spádu a hranice ploch jsou odvozená kresba ze stylu. Ruční šipka se doplní, až bude potřeba.
6. Vpusť je samostatný prvek (IfcWasteTerminal ROOFDRAIN) hostovaný v desce, ne otvor.
7. Hranice kontrol: spád 1,75 %, úžlabí 0,5 %, vytažení hydroizolace 150 mm, vpusť ≥ 1 m od atiky,
   nejméně 2 vpusti nebo vpusť + přepad.

## 9. Rozhodující otázka (rozhodnuto)

**Souhlasíte, že plochá střecha bude deska s funkcí „Střecha“ (jako v Archicadu), a ne prvek Střecha se
sklonem 0° (jako v Revitu)?** Podle toho se P1 staví na desce (otvory, světlík, kóty už má), nebo se musí
rozšířit prvek Střecha.

**Rozhodnutí uživatele 2026-12-12:** „Plocha strecha jako deska s funkci strechy“ – plochá střecha je deska
s funkcí Střecha (IfcSlab ROOF); prvek Střecha zůstává pro šikmé střechy.

## Zdroje

- Isover, Spádování plochých střech pomocí EPS nebo MW (ČSN 73 1901: min. 1°, klíny po 0,5 %, kladečský plán):
  https://www.isover.cz/dokumenty/katalogy-prospekty/isover-spadovani-plochych-strech-prospekt.pdf
- Časopis DEKTIME (sklon povlakové hydroizolace 1°; úžlabí a žlaby min. 0,5 %; plochy 2,5 % pro úžlabí 1°):
  https://cdn1.idek.cz/file/dektime200903-2603f884.pdf, https://cdn1.idek.cz/dek_cz/document/482543444
- LM Střechy, Spád ploché střechy (plochá do 5°, úžlabí kolem 2 %, 2 vpusti nebo vpusť + přepad):
  https://lmstrechy.cz/spad-ploche-strechy/
- Estav.cz, Skladba ploché střechy jednoplášťové a dvouplášťové:
  https://www.estav.cz/cz/5745.skladba-ploche-strechy-jednoplastove-a-dvouplastove
- Sika / Parabit, spádování EPS (max. 6 %, rozháněcí klíny 20 %, min. 10 mm):
  https://cze.sika.com/dms/getdocument.get/92a7e1fe-139e-428a-a398-2f6bc64b2c4b/cs-parabit-EPS-spadovani.pdf
- FA ČVUT, Pozemní stavitelství IV – ploché střechy, skladby a detaily (vpusti ≥ 1 m od atik, ≤ 15 m):
  https://www.fa.cvut.cz/studium/predmety/pozemni-stavitelstvi-iv/prednasky/psiv_2021_02-ploche-strechy-skladby.pdf,
  https://www.fa.cvut.cz/studium/predmety/pozemni-stavitelstvi-iv/prednasky/psiv_2021_03-ploche-strechy-detaily.pdf
- VŠTE, Defekty budov 2023 (vpusti ne do koutů a k atice):
  https://defektybudov.vstecb.cz/wp-content/uploads/2023/12/04_Dvoz†k-Lezanina-DEFEKTY-BUDOV-2023.pdf
- Izomat, výpočet gravitačního odvodnění (součinitele pro přepady):
  https://izomat.cz/out/media/vypocet-gravitacniho-odvodneni-cz.pdf
- Vegetační souvrství zelených střech – Standardy 2019:
  https://novazelenausporam.cz/files/documents/storage/2020/04/02/1585808609_Vegetacni_souvrstvi_zelenych_strech_Standardy_%202019_web-1.pdf
- ČSN 73 1901-1 a -3 (2020), anotace: https://www.tzb-info.cz/normy/csn-73-1901-1-2020-10,
  https://www.tzb-info.cz/normy/csn-73-1901-3-2020-10; STN 73 1901:2026 (obsah, přílohy G a H tvar,
  odvodnění, detaily): https://normy.normoff.gov.sk/norma/141619/nahlad
- Autodesk Revit 2026, Shape Editing Tools (Variable layer, tapered insulation, vpusti):
  https://help.autodesk.com/cloudhelp/2026/ENU/Revit-HaveYouTried/files/GUID-A4C780C3-C1B7-4540-94AC-85C6F0481A26.htm;
  Revit LT 2025 What's New – Shape Editing:
  https://help.autodesk.com/cloudhelp/2025/ENU/RevitLT-WhatsNew/files/GUID-08EA3D9D-78BA-42AF-B643-06226A30FBC2.htm
- Graphisoft Community, Flat slab with sloping top surface / Slab sloping varies (deska bez šikmého líce,
  Mesh, Roof + SEO): https://community.graphisoft.com/t5/Modeling/Flat-slab-with-sloping-top-surface/td-p/121183,
  https://community.graphisoft.com/t5/Modeling/Slab-sloping-varies/m-p/642271
- BIMpedia, Insulation: sloped insulation: https://www.bimpedia.eu/articles/15948-insulation-sloped-insulation/
