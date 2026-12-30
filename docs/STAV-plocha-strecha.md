# Stav – plochá střecha (deska s funkcí Střecha, spády, vpusti)

Zadání: `docs/navrh-plocha-strecha.md` (schváleno uživatelem 2026-12-12: „Plocha strecha jako deska s funkci
strechy“). Větev `nahledy/plocha-strecha`, přepínač `?flags=plocha-strecha`, scéna `?ukazka=plocha-strecha`.

## P1 – spádová vrstva a spád k vpustem (2026-12-12)

Akceptační list (odpovídá návrhu, bod 7 P1):

1. Deska 12 × 8 m s funkcí Střecha, skladba s vrstvou EPS označenou **Spádová**, jedna vpusť uprostřed, spád
   2 %: u vpusti je horní líc v zadané výšce (`topOffset`), v rohu o 2 % × 6 000 = 120 mm výš (vzdálenost
   „čtvercově“ v rastru podle nejdelší hrany); spodek desky je všude rovný.
2. Dvě vpusti (3 m a 9 m od kraje na ose): mezi nimi hřbet (rozvodí) v polovině, na hřbetu na ose +60 mm;
   kolem vpustí úžlabí po úhlopříčkách.
3. Spád „rovina“ se směrem 0°: nejnižší okraj vpravo (x = 12 m), vlevo o 240 mm výš; bez hřbetů a úžlabí.
4. Řez přes vpusti: spádová vrstva má proměnnou tloušťku, vrstvy nad ní jdou šikmo, vrstvy pod ní rovně;
   3D ukáže totéž.
5. Půdorys střechy: v každé ploše šipka spádu dolů s textem „2 %“, hřbety a úžlabí tenkou čárkovanou čarou,
   vpusť kroužkem s křížkem; šipky i hranice jsou položky kresby (styl je vypne, pero ze stylu).
6. Výšková kóta v půdorysu v rohu střechy ukáže výšku povrchu v tom bodě (o 120 výš než u vpusti).
7. AI: `slab.setDrainage`, `drain.place` / `drain.move` / `drain.delete`, dotaz `slab.drainage` (plochy, hřbety,
   úžlabí, nejvyšší a nejnižší bod, objem spádové vrstvy); krok scénáře „vyspáduj střechu na 2 % ke dvěma
   vpustem“ – stejný výsledek jako myš.
8. Vpusť mimo desku nejde osadit (chyba); smazání desky smaže její vpusti, posun, otočení, zrcadlení i kopie desky je
   vezmou s sebou (kopie desky dostane kopie vpustí, směr roviny se otočí); vpusť, která po změně obrysu
   zůstane mimo desku, hlásí dotaz i info box („vpusť leží mimo desku“).

## Rozhodl Code (k potvrzení, vše nastavitelné)

1. `topOffset` desky se spádem = horní líc v **nejnižším** místě (u vpusti / u nižšího okraje), jak píše návrh.
2. Spádová je první vrstva skladby s příznakem `variable` (příznak „Proměnná“ už má stěna). Bez ní deska
   spád nemá a info box to napíše („skladba nemá spádovou vrstvu“).
3. Vpusť v P1 nemá typ, jen jmenovitou světlost DN (výchozí 100); typy vpustí a výkaz až v P3.
4. Funkci Střecha a sekci Spád ukazuje info box jen se zapnutým přepínačem; data (funkce `roof`,
   `drainage`, `drains`) jsou v náhledu bez přepínače (`SCHEMA_VERSION` +1).
5. Otvory a ostrovy v šikmé desce se ve 3D zatím nevyřezávají (otevřená otázka návrhu, vyřeší se u světlíku);
   v řezu a půdorysu ano.
6. Změna funkce desky ze Střechy na jinou nechá spád i vpusti v datech (skryté); po návratu na Střechu
   se vrátí. Stejně jako Archicad nechává parametry, které funkce právě nepoužívá.

## Otevřená rizika (z kontroly rozdílu, mimo P1)

- Pás šrafy (`band`) šikmé vrstvy v řezu má tloušťku z začátku úseku – mnohoúhelník je přesný, šrafa
  orientovaná podle pásu jen přibližně.
- Deska navázaná na stěny jde při otočení / zrcadlení za stěnami – vpusti se v tom případě zatím neotočí.

## P2 – atika a oplechování (2026-12-12)

Schválil uživatel 2026-12-12 („Atika OK“), přepínač `atika` zapnut natrvalo; scéna `?ukazka=atika`.
Akceptační list (návrh, bod 7 P2):

1. **Atika = stěna po obvodu, napojení je uložený vztah.** Na podlaží Střecha stojí stěny po obvodu (výška
   1000 nad podlažím) a deska střechy je na nich založená (`slab.create {walls}`): hrany desky jsou navázané na
   vnitřní líc atiky (vazba hrany ke stěně, základ 24). Posun atiky posune hranu střechy. Dotaz `wall.coping`
   u takové stěny vrátí `parapet` = deska střechy a výška koruny nad povrchem střechy.
2. **Vytažení hydroizolace.** V Řezu A se hydroizolace (vrstva skladby z hydroizolačního materiálu) u každé
   atiky vytáhne svisle po líci atiky do výšky povrch + 150 mm. `slabType.update {upturn: 300}` → 300 mm.
3. **Oplechování koruny.** `wall.setCoping {wallIds, coping: {}}` dá stěně oplechování s výchozími hodnotami:
   materiál Ocel (pozinkovaný plech), přesah vně 50, dovnitř 50, spád koruny 3° do střechy. V řezu je plech
   nad korunou: u 300 mm atiky je vnější hrana o 300 × tan 3° ≈ 16 mm výš než vnitřní, na obou koncích okapní
   nos 40 mm. `coping: null` oplechování zruší.
4. **Výkres střechy a 3D.** V půdorysu podlaží Střecha kreslí oplechování obrys 50 mm za oběma líci atiky,
   v rozích navazuje (položka kresby `wall.coping`, pero a typ čáry ze stylu). 3D ukáže plech na koruně.
5. **Kontrola – nízká atika.** Atika jen 100 mm nad povrchem střechy → `model.check` hlásí `parapet`
   „Atika je jen 100 mm nad povrchem střechy – hydroizolace se vytahuje 150 mm“ (hranice = vytažení z typu).
6. **Kontrola – pochozí střecha.** `slabType.update {walkable: true}` a atika 600 nad povrchem → `model.check`
   hlásí `fallGuard` (atika nebo zábradlí pod 1000 mm). Zábradlí výšky 1000 po té hraně hlášku odstraní.
7. **IFC.** Stěna s oplechováním má `IfcCovering` COPING s materiálem plechu, vztah `IfcRelCoversBldgElements`
   ke stěně, umístěný v podlaží.
8. **AI.** `wall.setCoping`, `slabType.update {upturn, walkable}`, dotaz `wall.coping`; krok scénáře AI
   „oplechuj atiku a vytáhni hydroizolaci 200 mm“ dá stejný výsledek jako info box.

### Rozhodl Code (revize výstupů 2026-12-29, k potvrzení)

- Oplechování atiky je v IFC4 `USERDEFINED` s názvem `COPING` (výčet IFC4 ho nemá). Střešní okno se ve výkazu
  odečítá z plochy roviny šikmé střechy stejně jako vikýř a komín.
- Otvory a ostrovy v desce se spádem se ve 3D vyřezávají svisle celou skladbou (dřív bod 5 v P1 „zatím ne“); výkaz
  a IFC je odečítaly už předtím.
- Stěna, která nad plochou střechu nevyčnívá, končí pod ní (deska s nosným jádrem na ní leží, jako strop); atika
  vyčnívá a střechu dál ořízne. Dřív zdivo a příčky prostupovaly až na povrch střechy (zkušební stavby 10-3).
- Oplechování atiky se kreslí i v pohledu na fasádu a za rovinou řezu (dřív jen v řezu, půdorysu a 3D); čáru má
  jako hrana stěny (`wall.view`) a výšková kóta nejvyššího bodu počítá i s plechem, jako v řezu.

### Rozhodl Code P2 (k potvrzení, vše nastavitelné)

1. Atika je obyčejná stěna, nový prvek ani nástroj nevzniká. Napojení střechy na atiku je **existující vazba
   hrany desky ke stěně** (`SlabEdgeLink`, základ 24): Revit i Archicad také kreslí atiku jako stěnu a desku
   k ní vážou hranou. Atikou je stěna, na kterou je navázaná hrana desky s funkcí Střecha a jejíž vršek je
   nad povrchem střechy.
2. Vytahuje se **hydroizolace** = nejvyšší vrstva skladby z materiálu se šrafou „izolace proti vodě“
   (Hydroizolace asfaltová). Skladba bez ní nic nevytahuje a dotaz to napíše. Výška vytažení je v typu desky
   (`upturn`, výchozí 150 mm nad povrch střechy v místě hrany).
3. Oplechování je **vlastnost stěny** (`Wall.coping`), ne samostatný prvek (jako parapetní plech
   u okna); výchozí materiál Ocel (pozinkovaný plech), titanzinek přijde s knihovnou plechů. Tloušťka plechu
   1 mm a okapní nos 40 mm jsou pevné; přesahy a spád jsou v datech.
4. „Dovnitř“ = strana, na které leží navázaná deska střechy; stěna bez navázané střechy má „dovnitř“ na
   straně tloušťky (protilehlý líc). Oplechování umí jen přímá stěna (oblouková atika později).
5. Hranice kontroly nízké atiky = výška vytažení z typu (výchozí 150). Pochozí střecha = příznak typu desky
   (`walkable`); hrana je chráněná, když je atika ≥ 1000 nad povrchem, nebo zábradlí do 1 m od hrany má
   výšku ≥ 1000 (zábradlí bez zadané výšky se počítá jako 1000).
6. V řezu se vytažení kreslí jako svislý pás tloušťky hydroizolace uvnitř obrysu desky u líce atiky;
   ve 3D se vytažení zatím nekreslí (10 mm u líce, vidět jen v řezu).
7. Přepínač `atika` schová jen ovládání (info box Oplechování, pole typu desky). Vytažení hydroizolace v řezu
   a kontrola atik plynou z dat (střecha navázaná na stěny se skladbou s hydroizolací), takže je náhled
   ukazuje i bez přepínače – proto P2 jde náhledem `nahledy/atika`, ne do `main` za přepínačem.
8. Oplechování umí jen stěna se stálou tloušťkou (lichoběžníková a stěna z obrysu ho odmítnou).

### Otevřená rizika P2 (kontrola rozdílu)

- Výchozí materiál plechu se hledá podle názvu „Ocel“ (záloha: první kov projektu).
- Výpočet použití materiálu prochází i všechny prvky (oplechování) – u velkého modelu ověřit rychlost.

## P3 – vpusti, přepady a kontrola odvodnění (2026-12-12)

Schváleno uživatelem 2026-12-12, přepínač `odvodneni` zapnut natrvalo; scéna `?ukazka=odvodneni`.
Akceptační list (návrh, bod 7 P3):

1. **Typy vpustí a výkaz.** `drainType.create {name: 'V1', kind: 'double', diameter: 100}` a
   `drain.update {drainIds, typeId}`: dvě vpusti typu V1 (dvouúrovňová DN 100) a jedna V2 (vyhřívaná DN 125)
   → výkaz „Výpis vpustí“ (zdroj Vpusti) má dva řádky: V1 dvouúrovňová DN 100, 2 ks; V2 vyhřívaná DN 125, 1 ks.
   Vpusť bez typu je ve výkazu „bez typu“ se svým DN.
2. **Pojistný přepad.** `scupper.place {wallId}` u atiky střechy s jednou vpustí: ve stěně vznikne průchozí
   otvor 200 × 100 s výplní chrlič (vyložení 150 mm), osazený v místě nejnižšího povrchu střechy podél atiky;
   spodní hrana 50 mm nad povrchem v tom místě. Půdorys kreslí chrlič přes atiku se šipkou ven.
3. **Kontrola – počet vpustí.** Střecha s jednou vpustí bez přepadu → `roof.drainageCheck` (a `model.check`)
   hlásí `drainCount` „Jen 1 vpusť a žádný pojistný přepad“. Přepad v atice nebo druhá vpusť hlášku odstraní.
4. **Kontrola – vpusť u atiky.** Vpusť 600 mm od líce atiky (nebo od otvoru v desce) → `drainEdge`
   „Vpusť je 600 mm od atiky – má být aspoň 1000 mm“.
5. **Kontrola – plocha k vpusti.** Deska 30 × 20 m, jedna vpusť DN 100 a přepad → `drainArea` „K vpusti V1
   teče 600 m² – mez 250 m² (DN 100)“. Mez roste s plochou průřezu (DN 125 → 391 m²).
6. **Kontrola – spády.** Spád 1,5 % → `slope` „Spád 1,5 % je pod 1,75 %“; ruční úžlabí se spádem 0,3 %
   → `valley` „Úžlabí má spád 0,3 % – nejméně 0,5 %“. Spád 2 % a úžlabí jehlanů (1,41 %) hlášky nemají.
7. **Kontrola – přepad.** Přepad se spodní hranou 200 mm nad povrchem a vytažení hydroizolace 150 → `scupper`
   „Přepad je 200 mm nad nejnižším místem u atik, hydroizolace je vytažená jen 150 mm“. Hranice kontrol
   3–7 nastaví `project.setDrainageRules` (spád 1,75 %, úžlabí 0,5 %, odstup 1000 mm, plocha 250 m² na DN 100).
8. **Dělicí čáry spádu.** `slab.addDrainageLine {slabId, kind, a, b, slope?}` (jako Revit Split Line, ale
   spádem): `valley` úžlabí – voda z boků stéká k čáře a po ní k nižšímu konci se spádem `slope`;
   `counter` kontraspád u překážky – počítá se jako úžlabí podél ní; `ridge` hřbet (rozháněcí klín za
   prostupem) – vodorovný ve výšce nejvyššího bodu pod ním, boky se spádem `slope` (výchozí 10 %). Půdorys a dotaz `slab.drainage` ukáží nové hřbety, úžlabí
   a šipky; výška povrchu je spojitá (žádný schod). `slab.removeDrainageLine {slabId, index}` čáru smaže.
   AI: krok scénáře „přidej úžlabí, přepad a zkontroluj odvodnění“ – stejný výsledek jako myš.

### Rozhodl Code P3 (k potvrzení, vše nastavitelné)

1. Typ vpusti je položka projektu (`model.drainTypes`: název = značka, druh, DN); vpusť na něj odkazuje
   `typeId`. Druhy: jednoúrovňová, dvouúrovňová, vyhřívaná, podtlaková. DN vpusti s typem bere typ.
2. Přepad je **otvor ve stěně s výplní chrlič** (`Opening.scupper`, základ 19), ne nový prvek: hostitel je
   atika, otvor ji vyřízne v řezu, 3D i půdorysu. Výchozí 200 × 100, spodní hrana 50 mm nad povrchem
   v nejnižším místě u atiky, vyložení 150 mm (praxe výrobců chrličů). Chrlič se ve 3D zatím nekreslí, jen
   otvor; IFC otvor bez výplně.
3. Přepad patří střeše, jejíž atikou je hostitelská stěna. „Výš než vytažení“ = spodní hrana přepadu nad
   nejnižším povrchem u atik střechy víc než vytažení hydroizolace (voda vystoupá k přepadu).
4. Mez plochy k vpusti je orientační bez hydraulického výpočtu: 250 m² pro DN 100 (intenzita deště
   0,03 l/s·m², vpusť DN 100 asi 7,5 l/s, ČSN 75 6760), u jiného DN úměrně ploše průřezu. Plocha k vpusti =
   plochy spádu, které k ní tečou (úžlabí k vpusti u svého nižšího konce).
5. Odstup vpusti 1 m se měří k hranám střechy u atik a k otvorům a ostrovům desky (prostupy).
6. Kontraspád se počítá stejně jako úžlabí (voda podél překážky k nižšímu konci), liší se názvem a značkou
   ve výkresu. Výchozí spád úžlabí = hlavní spád / √2 (jako úžlabí jehlanu), nejvýš hlavní spád.
   Hřbet je **rozháněcí klín** (sedlo za prostupem, Sika: klíny do 20 %): boky výchozí 10 %, aby rychle
   dosedly na okolní spád a nezvedly sousední vpusť. Rozvodí mezi vpustmi vzniká samo (P1), ručně se jeho
   poloha neposouvá – posunutý hřbet by při stejném spádu na obou stranách nebyl spojitý.
7. Hlášky odvodnění jsou varování (nebrání), jdou do `model.check` i do sekce Spád v info boxu.
8. Přepínač `odvodneni` schová ovládání (nástroje Přepad a Dělicí čára, typy vpustí, čáry, přepady
   a hlášky v sekci Spád); data (`drainTypes`, `drainage.lines`, `scupper`), kresba z nich a hlášky
   v Kontrole podlaží (`model.check`) jsou bez přepínače – proto náhled `nahledy/odvodneni` (SCHEMA +1).
9. Přepad bez zadaného bodu jde do nejnižšího místa u atik; je-li nejnižší místo rovný úsek (úžlabí podél
   atiky), doprostřed úseku. Nástroj Přepad osadí přepad v místě kliku.
10. Úžlabí mění povrch jen mezi svými konci a do stran; za nižším koncem platí jehlan jako u vpusti.

### Otevřená rizika P3 (kontrola rozdílu)

- Dělicí čára hlídá jen konce v obrysu při zadání; po pozdější změně obrysu může ležet mimo desku nebo přes
  otvor (spád se k ní dál počítá, uživatel ji smaže).
- Kontrola odvodnění je v `model.check` bez přepínače (Rozhodl Code P3-8) – ploché střechy z P1 s jednou
  vpustí bez přepadu po sloučení dostanou varování „Jen 1 vpusť“. Výpis vpustí je mezi výchozími výkazy
  nových projektů.
- Plocha k vpusti odečítá otvory orientačně (celý otvor vpusti platné v jeho těžišti).

## P4 – skladby: obrácená, zelená, terasa (2026-12-17)

Zadání: návrh, kapitola P4. Přepínač `?flags=plocha-strecha-p4`, scéna `?ukazka=plocha-strecha-p4`, náhled
`nahledy/plocha-strecha-p4` (mění formát: `WallLayer.variable` z ano / ne na `'slope' | 'level'`, SCHEMA +1). Schváleno uživatelem 2026-12-17 („Schvaluji obě“), přepínač zapnut natrvalo.
Akceptační list:

1. **Vzory skladeb.** `slabType.library` vrátí šest vzorů ploché střechy: jednoplášťová s klíny,
   dvouplášťová, obrácená, extenzivní zelená, intenzivní zelená, terasa na terčích. `slabType.load
   {key: 'flat-inverted'}` přidá typ s funkcí Střecha: spádový beton (spádová vrstva) pod hydroizolací, XPS
   nad ní. Chybějící materiály (XPS, substrát, kačírek, terče…) se doplní z knihovny materiálů; druhé
   načtení téhož vzoru je chyba „už v projektu je“.
2. **Vyrovnávací vrstva.** Terasa 12 × 8 m, spád 2 % k vpusti uprostřed, terče v typu 150 mm: u vpusti mají
   terče 150 a horní líc dlažby je v `topOffset`; v rohu (+120 spádového betonu) mají terče 30 a horní líc
   dlažby je ve stejné výšce – dlažba je vodorovná.
3. **Jedna vrstva každého druhu.** `slabType.updateLayer {variable: 'level'}` na jiné vrstvě sejme
   „vyrovnávací“ z předchozí, spádová zůstane (a naopak). Vyrovnávací vrstva pod spádovou nic nedělá
   a dotaz `slab.drainage` to řekne (`levelProblem`).
4. **Řez a 3D.** Řez terasou přes vpusť: spádový beton klínovitý, hydroizolace šikmo, terče opačně
   klínovité, dlažba vodorovně. 3D: horní líc dlažby vodorovný, hřbety a úžlabí na horním líci spádové
   části (pod terči), ne na dlažbě.
5. **Kontrola.** Terče 100 a přírůstek spádu 120 → kontrola hlásí `levelShort` „Vyrovnávací vrstva nestačí
   – v nejvyšším místě chybí 20 mm“; povrch tam vystoupí o 20 mm (terče tloušťky 0).
6. **Výkaz a dotaz.** Výkaz Desky má pole Skladba: „… Spádový beton 30–150 + … + Terče 30–150 + Dlažba
   40“ (rozsah tlouštěk proměnných vrstev u desky se spádem). Dotaz `slab.drainage` vrací
   `level {minThickness, maxThickness, volume}`. Popis skladby v řezu uvede u proměnných vrstev rozsah.
7. **Kačírkový pás.** `slab.setEdgeStrip {slabId, width: 500}` u zelené střechy → v půdorysu pás 500 mm
   podél celého obrysu (i u tvaru L) se šrafou kačírku; dotaz `slab.drainage` vrátí plochu pásu
   a plochu vegetace; `width: 0` pás zruší, Zpět ho vrátí.
8. **AI.** Krok scénáře „terasa na terčích a zelená střecha s kačírkovým pásem“ (slabType.load,
   slab.setDrainage, slab.setEdgeStrip) – stejný výsledek jako myš.

### Rozhodl Code P4 (k potvrzení, vše nastavitelné)

1. Tloušťka vyrovnávací vrstvy v typu = tloušťka v **nejnižším** místě (u vpusti, nejvyšší terč); směrem ke
   hřbetu ubývá o přírůstek spádu. Horní líc nad ní je tak vodorovný ve výšce `topOffset` (horní líc
   v nejnižším místě, P1 Rozhodl Code 1) a spodek desky se nemění. Spádová vrstva má v typu naopak
   nejmenší tloušťku (Revit Variable). Revit ani Archicad vyrovnávací vrstvu nemají (terasy se modelují
   zvlášť), proto vlastní pravidlo.
2. Vyrovnávací vrstva působí jen nad spádovou vrstvou. Když nestačí, má tloušťku 0 a povrch vystoupí
   (varování `levelShort`).
3. Vzory se do nového projektu nekopírují (jako knihovna typů stěn): načítají se příkazem `slabType.load`
   a v Editoru typů tlačítkem „Ze vzoru“. Nový projekt se tím nemění.
4. **Kačírkový pás není dělení ploch.** Dělení ploch (D1–D3) je mřížka svislých a vodorovných čar na
   plochách místností; pás stejné šířky po obvodu obecného obrysu (L, šikmé hrany) by v něm nešel.
   Pás je proto zóna desky odvozená z obrysu (`Slab.edgeStrip {width, materialId}`, odsazení obrysu dovnitř)
   – ukládá se jen šířka a materiál (základ 4). Kreslí ho půdorys (šrafa materiálu), plochu dává dotaz.
   V řezu a 3D zatím ne (kačírek a substrát mají stejnou výšku). Odchylka od návrhu – k potvrzení.
5. Pás širší než půl desky (nebo než úzká část tvaru L) – celá deska je pás, vegetace 0 (odsazený obrys by
   se převrátil přes střed). Vyrovnávací vrstva jen u desky: `wallType.*` s `variable: 'level'` je chyba.
6. Ukázkový dům se nemění (vzory se nekopírují, RC 3); P4 ukazuje samostatná scéna `plocha-strecha-p4`.
